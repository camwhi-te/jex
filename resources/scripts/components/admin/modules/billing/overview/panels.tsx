import type { ComponentType } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames';
import { format, formatDistanceToNowStrict } from 'date-fns';
import {
    CheckCircleIcon,
    ExclamationCircleIcon,
    ExclamationTriangleIcon,
    InformationCircleIcon,
    ChevronRightIcon,
} from '@heroicons/react/20/solid';
import type { BillingAnalytics } from '@definitions/admin';
import type { OrderStatus } from '@/api/routes/account/billing/orders/types';
import type { PeriodSummary, ProductPerformance } from './metrics';
import {
    CustomerLink,
    Dot,
    EmptyState,
    OrderLink,
    Panel,
    ProductLink,
    RiskBadge,
    ServerLink,
    STATUS_META,
    StatusBadge,
    TypeLabel,
} from '../shared';

type Money = (value: number) => string;

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 });

/* ------------------------------------------------------------------ Order status */

// Pending and processing share the warning colour, so they are one segment here.
const STATUS_GROUPS: { label: string; color: string; statuses: OrderStatus[] }[] = [
    { label: STATUS_META.processed.label, color: STATUS_META.processed.color, statuses: ['processed'] },
    { label: 'Pending', color: STATUS_META.pending.color, statuses: ['pending', 'processing'] },
    { label: STATUS_META.failed.label, color: STATUS_META.failed.color, statuses: ['failed'] },
    { label: STATUS_META.expired.label, color: STATUS_META.expired.color, statuses: ['expired'] },
];

export const OrderStatusPanel = ({ summary, period }: { summary: PeriodSummary; period: string }) => {
    const groups = STATUS_GROUPS.map(group => ({
        ...group,
        count: group.statuses.reduce((sum, status) => sum + (summary.statusCounts[status] ?? 0), 0),
    }));

    return (
        <Panel title={'Order outcomes'} description={`Every checkout started in the ${period}.`}>
            {summary.allOrders === 0 ? (
                <EmptyState>No orders were placed in this period.</EmptyState>
            ) : (
                <>
                    <p className={'text-3xl font-semibold tracking-tight text-neutral-50'}>
                        {percent.format(summary.conversion ?? 0)}
                        <span className={'ml-2 text-sm font-normal text-neutral-400'}>completed</span>
                    </p>
                    <div
                        className={'mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full'}
                        role={'img'}
                        aria-label={groups.map(g => `${g.label}: ${g.count}`).join(', ')}
                    >
                        {groups
                            .filter(group => group.count > 0)
                            .map(group => (
                                <span
                                    key={group.label}
                                    title={`${group.label}: ${group.count}`}
                                    className={'h-full first:rounded-l-full last:rounded-r-full'}
                                    style={{ backgroundColor: group.color, flexGrow: group.count }}
                                />
                            ))}
                    </div>
                    <ul className={'mt-4 space-y-2 text-sm'}>
                        {groups.map(group => (
                            <li key={group.label} className={'flex items-center gap-2'}>
                                <Dot color={group.color} />
                                <span className={'text-neutral-300'}>{group.label}</span>
                                <span className={'ml-auto tabular-nums text-neutral-100'}>{group.count}</span>
                                <span className={'w-10 text-right tabular-nums text-neutral-500'}>
                                    {percent.format(group.count / summary.allOrders)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </Panel>
    );
};

/* ------------------------------------------------------------------ Top products */

export const TopProductsPanel = ({ products, money }: { products: ProductPerformance[]; money: Money }) => (
    <Panel
        title={'Top products'}
        description={'By paid revenue this period.'}
        action={{ to: '/admin/billing/categories', label: 'Products' }}
    >
        {products.length === 0 ? (
            <EmptyState>Paid orders will rank your products here.</EmptyState>
        ) : (
            <ol className={'space-y-4'}>
                {products.map((product, index) => (
                    <li key={product.id}>
                        <div className={'flex items-baseline gap-3 text-sm'}>
                            <span className={'w-4 shrink-0 text-neutral-500 tabular-nums'}>{index + 1}</span>
                            <div className={'min-w-0 flex-1'}>
                                <p className={'truncate font-medium'}>
                                    <ProductLink
                                        product={{
                                            id: product.id,
                                            name: product.name,
                                            category:
                                                product.categoryId !== null
                                                    ? { id: product.categoryId, name: product.category ?? '' }
                                                    : null,
                                        }}
                                    />
                                </p>
                                <p className={'truncate text-xs text-neutral-500'}>
                                    {product.category ?? 'Uncategorised'} &middot; {product.orders}{' '}
                                    {product.orders === 1 ? 'order' : 'orders'}
                                </p>
                            </div>
                            <span className={'shrink-0 font-medium tabular-nums text-neutral-100'}>
                                {money(product.revenue)}
                            </span>
                        </div>
                        <div className={'ml-7 mt-2 h-1.5 overflow-hidden rounded-full bg-white/5'}>
                            <div
                                className={'h-full rounded-full bg-theme-primary'}
                                style={{ width: `${Math.max(product.share * 100, 2)}%` }}
                                title={`${percent.format(product.share)} of revenue`}
                            />
                        </div>
                    </li>
                ))}
            </ol>
        )}
    </Panel>
);

/* ------------------------------------------------------------------ Renewals */

export const RenewalsPanel = ({
    subscriptions,
    money,
}: {
    subscriptions: BillingAnalytics['subscriptions'];
    money: Money;
}) => {
    const { overdue, next_7_days: week, next_30_days: month } = subscriptions.renewals;

    const tiles = [
        { label: 'Overdue', ...overdue, alert: overdue.count > 0 },
        { label: 'Next 7 days', ...week, alert: false },
        { label: 'Next 30 days', ...month, alert: false },
    ];

    return (
        <Panel title={'Upcoming renewals'} description={'Expected income from active servers.'}>
            <div className={'grid grid-cols-3 gap-2'}>
                {tiles.map(tile => (
                    <div
                        key={tile.label}
                        className={classNames(
                            'rounded-lg px-3 py-2.5',
                            tile.alert ? 'bg-red-500/10 ring-1 ring-red-500/30' : 'glass-inset',
                        )}
                    >
                        <p className={classNames('text-xs', tile.alert ? 'text-red-300' : 'text-neutral-400')}>
                            {tile.label}
                        </p>
                        <p className={'mt-1 truncate font-semibold tabular-nums text-neutral-50'}>
                            {money(tile.amount)}
                        </p>
                        <p className={'text-xs text-neutral-500'}>
                            {tile.count} {tile.count === 1 ? 'server' : 'servers'}
                        </p>
                    </div>
                ))}
            </div>

            {subscriptions.upcoming.length === 0 ? (
                <div className={'mt-4'}>
                    <EmptyState>No renewals due in the next 30 days.</EmptyState>
                </div>
            ) : (
                <ul className={'mt-4 divide-y divide-white/5'}>
                    {subscriptions.upcoming.map(renewal => (
                        <li key={renewal.server.uuid} className={'flex items-center gap-3 py-2.5 text-sm'}>
                            <div className={'min-w-0 flex-1'}>
                                <ServerLink server={renewal.server} billing className={'block truncate font-medium'} />
                                <p className={'truncate text-xs text-neutral-500'}>
                                    <CustomerLink user={renewal.user} /> &middot; {renewal.product}
                                    {renewal.cycle === 'yearly' && (
                                        <span className={'ml-1.5 rounded bg-white/10 px-1 py-px text-neutral-300'}>
                                            Yearly
                                        </span>
                                    )}
                                </p>
                            </div>
                            <div className={'shrink-0 text-right'}>
                                <p className={'font-medium tabular-nums text-neutral-100'}>{money(renewal.amount)}</p>
                                <p
                                    className={'text-xs text-neutral-500'}
                                    title={format(new Date(renewal.renewal_date), 'PPpp')}
                                >
                                    {formatDistanceToNowStrict(new Date(renewal.renewal_date), { addSuffix: true })}
                                </p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Panel>
    );
};

/* ------------------------------------------------------------------ Recent orders */

export const RecentOrdersPanel = ({ orders, money }: { orders: BillingAnalytics['recent_orders']; money: Money }) => (
    <Panel title={'Recent orders'} action={{ to: '/admin/billing/orders', label: 'All orders' }}>
        {orders.length === 0 ? (
            <EmptyState>New orders will appear here as customers check out.</EmptyState>
        ) : (
            <ul className={'-mx-2 divide-y divide-white/5'}>
                {orders.map(order => (
                    <li key={order.id} className={'flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm'}>
                        <div className={'min-w-0 flex-1'}>
                            <p className={'flex items-center gap-2'}>
                                <CustomerLink user={order.user} className={'truncate font-medium'} />
                                <OrderLink id={order.id} className={'shrink-0 text-xs'} />
                            </p>
                            <p className={'mt-0.5 flex items-center gap-2'}>
                                <TypeLabel type={order.type} />
                                <span className={'truncate text-xs text-neutral-500'}>{order.name}</span>
                            </p>
                        </div>
                        <div className={'flex shrink-0 flex-col items-end gap-1'}>
                            <span className={'font-medium tabular-nums text-neutral-100'}>{money(order.total)}</span>
                            <span className={'flex items-center gap-1.5'}>
                                <RiskBadge index={order.threat_index} />
                                <StatusBadge status={order.status} />
                            </span>
                        </div>
                        <span
                            className={'hidden w-16 shrink-0 text-right text-xs text-neutral-500 sm:block'}
                            title={format(new Date(order.created_at), 'PPpp')}
                        >
                            {formatDistanceToNowStrict(new Date(order.created_at), { addSuffix: true })}
                        </span>
                    </li>
                ))}
            </ul>
        )}
    </Panel>
);

/* ------------------------------------------------------------------ Attention */

export interface AttentionItem {
    level: 'critical' | 'warning' | 'info';
    message: string;
    to?: string;
}

const LEVELS: Record<AttentionItem['level'], { icon: ComponentType<{ className?: string }>; classes: string }> = {
    critical: { icon: ExclamationCircleIcon, classes: 'text-red-300 bg-red-500/10 ring-red-500/30' },
    warning: { icon: ExclamationTriangleIcon, classes: 'text-yellow-200 bg-yellow-500/10 ring-yellow-500/30' },
    info: { icon: InformationCircleIcon, classes: 'text-sky-200 bg-sky-500/10 ring-sky-500/30' },
};

export const AttentionStrip = ({ items }: { items: AttentionItem[] }) => {
    if (items.length === 0) {
        return (
            <div className={'glass flex items-center gap-2 rounded-xl px-4 py-3 text-sm text-neutral-300'}>
                <CheckCircleIcon className={'h-5 w-5 text-[#53c556]'} aria-hidden />
                Nothing needs your attention right now.
            </div>
        );
    }

    return (
        <ul className={'grid gap-2 sm:grid-cols-2 xl:grid-cols-3'} aria-label={'Needs attention'}>
            {items.map(item => {
                const { icon: Icon, classes } = LEVELS[item.level];
                const body = (
                    <>
                        <Icon className={'h-5 w-5 shrink-0'} aria-hidden />
                        <span className={'flex-1 text-neutral-100'}>{item.message}</span>
                        {item.to && <ChevronRightIcon className={'h-4 w-4 shrink-0 opacity-70'} aria-hidden />}
                    </>
                );
                const className = classNames(
                    'flex items-center gap-3 rounded-xl px-4 py-3 text-sm ring-1 backdrop-blur',
                    classes,
                    item.to && 'transition-colors duration-150 hover:bg-white/10',
                );

                return (
                    <li key={item.message}>
                        {item.to ? (
                            <Link to={item.to} className={className}>
                                {body}
                            </Link>
                        ) : (
                            <div className={className}>{body}</div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
};
