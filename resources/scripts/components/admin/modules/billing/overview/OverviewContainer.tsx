import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames';
import {
    BanknotesIcon,
    ReceiptPercentIcon,
    ArrowPathIcon,
    ShoppingBagIcon,
    ArrowTrendingUpIcon,
} from '@heroicons/react/24/outline';
import { useStoreState } from '@/state/hooks';
import { httpErrorToHuman } from '@/api/http';
import { getBillingAnalytics } from '@/api/routes/admin/billing';
import type { BillingAnalytics } from '@definitions/admin';
import SetupStripe from '@admin/modules/billing/guides/SetupStripe';
import { Button } from '@/elements/button';
import RevenueChart from './RevenueChart';
import {
    PERIODS,
    type PeriodDays,
    change,
    ordersBetween,
    periodWindows,
    revenueSeries,
    summarise,
    topProducts,
} from './metrics';
import { COMPACT_MONEY, Delta, Panel, StatCard, useMoney } from '../shared';
import {
    AttentionStrip,
    OrderStatusPanel,
    RecentOrdersPanel,
    RenewalsPanel,
    TopProductsPanel,
    type AttentionItem,
} from './panels';

const Skeleton = () => (
    <div className={'animate-pulse space-y-4'} aria-busy aria-label={'Loading billing overview'}>
        <div className={'glass h-12 rounded-xl'} />
        <div className={'grid gap-4 sm:grid-cols-2 xl:grid-cols-4'}>
            {[0, 1, 2, 3].map(i => (
                <div key={i} className={'glass h-32 rounded-xl'} />
            ))}
        </div>
        <div className={'grid gap-4 xl:grid-cols-3'}>
            <div className={'glass h-80 rounded-xl xl:col-span-2'} />
            <div className={'glass h-80 rounded-xl'} />
        </div>
    </div>
);

export default () => {
    const settings = useStoreState(s => s.everest.data!.billing);
    const [days, setDays] = useState<PeriodDays>(30);
    const [analytics, setAnalytics] = useState<BillingAnalytics>();
    const [error, setError] = useState<string>();
    const [loading, setLoading] = useState(true);

    const load = useCallback(() => {
        setLoading(true);
        setError(undefined);

        getBillingAnalytics()
            .then(setAnalytics)
            .catch(e => setError(httpErrorToHuman(e)))
            .finally(() => setLoading(false));
    }, []);

    useEffect(load, [load]);

    const money = useMoney();
    const compactMoney = useMoney(COMPACT_MONEY);

    const period = PERIODS.find(p => p.days === days)!;

    const metrics = useMemo(() => {
        if (!analytics) return null;

        const { current, previous } = periodWindows(days);
        const now = summarise(ordersBetween(analytics.orders, current.start, current.end));
        const before = summarise(ordersBetween(analytics.orders, previous.start, previous.end));

        return {
            now,
            before,
            series: revenueSeries(analytics.orders, days),
            products: topProducts(
                ordersBetween(analytics.orders, current.start, current.end),
                analytics.products,
                analytics.categories,
            ),
        };
    }, [analytics, days]);

    if (!analytics || !metrics) {
        if (error) {
            return (
                <div className={'glass flex flex-col items-center gap-4 rounded-xl px-6 py-12 text-center'}>
                    <p className={'text-neutral-100'}>The billing overview couldn&apos;t be loaded.</p>
                    <p className={'max-w-lg text-sm text-neutral-400'}>{error}</p>
                    <Button onClick={load} loading={loading}>
                        Try again
                    </Button>
                </div>
            );
        }

        return <Skeleton />;
    }

    const { now, before, series, products } = metrics;
    const { subscriptions, exceptions } = analytics;
    const pending = (now.statusCounts.pending ?? 0) + (now.statusCounts.processing ?? 0);

    const attention: AttentionItem[] = [];
    if (!settings.keys.secret) {
        attention.push({
            level: 'critical',
            message: 'Stripe is not configured, so customers cannot pay.',
            to: '/admin/billing/settings',
        });
    }
    if (exceptions.total > 0) {
        attention.push({
            level: 'critical',
            message: `${exceptions.total} unresolved billing ${exceptions.total === 1 ? 'exception' : 'exceptions'}`,
            to: '/admin/billing/exceptions',
        });
    }
    if (subscriptions.renewals.overdue.count > 0) {
        const { count, amount } = subscriptions.renewals.overdue;
        attention.push({
            level: 'warning',
            message: `${count} active ${count === 1 ? 'server is' : 'servers are'} past renewal (${money(
                amount,
            )} outstanding)`,
        });
    }
    if (now.highRisk > 0) {
        attention.push({
            level: 'warning',
            message: `${now.highRisk} high-risk ${now.highRisk === 1 ? 'order' : 'orders'} in the ${period.name}`,
            to: '/admin/billing/orders',
        });
    }
    if (analytics.products.length === 0) {
        attention.push({
            level: 'info',
            message: 'Add your first product to start selling.',
            to: '/admin/billing/categories',
        });
    } else if (pending > 0) {
        attention.push({
            level: 'info',
            message: `${pending} ${pending === 1 ? 'order is' : 'orders are'} awaiting payment`,
            to: '/admin/billing/orders',
        });
    }

    return (
        <div className={'space-y-4'}>
            <SetupStripe />

            <div className={'flex flex-wrap items-center justify-between gap-3'}>
                <div className={'glass inline-flex rounded-xl p-1'} role={'radiogroup'} aria-label={'Reporting period'}>
                    {PERIODS.map(option => (
                        <button
                            key={option.days}
                            type={'button'}
                            role={'radio'}
                            aria-checked={days === option.days}
                            title={option.name}
                            onClick={() => setDays(option.days)}
                            className={classNames(
                                'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150',
                                days === option.days
                                    ? 'bg-theme-primary/20 text-neutral-50 ring-1 ring-theme-primary/40'
                                    : 'text-neutral-400 hover:text-neutral-100',
                            )}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
                <button
                    type={'button'}
                    onClick={load}
                    disabled={loading}
                    className={
                        'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-neutral-400 transition-colors duration-150 hover:bg-white/5 hover:text-neutral-100 disabled:opacity-50'
                    }
                >
                    <ArrowPathIcon className={classNames('h-4 w-4', loading && 'animate-spin')} aria-hidden />
                    Refresh
                </button>
            </div>

            <AttentionStrip items={attention} />

            <div className={'grid gap-4 sm:grid-cols-2 xl:grid-cols-4'}>
                <StatCard
                    label={'Revenue'}
                    icon={BanknotesIcon}
                    value={money(now.revenue)}
                    footer={<Delta value={change(now.revenue, before.revenue)} period={period.label} />}
                />
                <StatCard
                    label={'Monthly recurring revenue'}
                    icon={ArrowTrendingUpIcon}
                    value={money(subscriptions.mrr)}
                    footer={
                        <span className={'text-neutral-400'}>
                            {subscriptions.active} active {subscriptions.active === 1 ? 'server' : 'servers'}
                            {subscriptions.yearly > 0 && <> &middot; {subscriptions.yearly} yearly</>}
                            {subscriptions.suspended > 0 && <> &middot; {subscriptions.suspended} suspended</>}
                        </span>
                    }
                />
                <StatCard
                    label={'Paid orders'}
                    icon={ShoppingBagIcon}
                    value={now.paidOrders.toLocaleString()}
                    footer={<Delta value={change(now.paidOrders, before.paidOrders)} period={period.label} />}
                />
                <StatCard
                    label={'Average order'}
                    icon={ReceiptPercentIcon}
                    value={now.averageOrder === null ? '—' : money(now.averageOrder)}
                    footer={<Delta value={change(now.averageOrder, before.averageOrder)} period={period.label} />}
                />
            </div>

            <div className={'grid gap-4 xl:grid-cols-3'}>
                <Panel
                    title={'Revenue'}
                    description={`Paid orders over the ${period.name}, by order type.`}
                    className={'xl:col-span-2'}
                >
                    <RevenueChart
                        series={series}
                        totals={now.revenueByType}
                        money={money}
                        compactMoney={compactMoney}
                    />
                </Panel>
                <OrderStatusPanel summary={now} period={period.name} />
            </div>

            <div className={'grid gap-4 xl:grid-cols-3'}>
                <RecentOrdersPanel orders={analytics.recent_orders} money={money} />
                <RenewalsPanel subscriptions={subscriptions} money={money} />
                <TopProductsPanel products={products} money={money} />
            </div>
        </div>
    );
};
