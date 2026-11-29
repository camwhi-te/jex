import { useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { format, formatDistanceToNowStrict, parse } from 'date-fns';
import classNames from 'classnames';
import {
    BanknotesIcon,
    DocumentTextIcon,
    ExclamationCircleIcon,
    ReceiptPercentIcon,
    ShoppingBagIcon,
    ArrowTrendingUpIcon,
} from '@heroicons/react/24/outline';
import { useCustomerBilling } from '@/api/routes/admin/billing';
import { httpErrorToHuman } from '@/api/http';
import type { BillingTimelineEvent } from '@definitions/admin';
import { Context } from '@admin/management/users/UserRouter';
import Spinner from '@/elements/Spinner';
import { Alert } from '@/elements/alert';
import { useStoreState } from '@/state/hooks';
import OrdersTable from '@admin/modules/billing/orders/OrdersTable';
import InvoicesTable from '@admin/modules/billing/invoices/InvoicesTable';
import BillingExceptionsTable from '@admin/modules/billing/exceptions/BillingExceptionsTable';
import {
    EmptyState,
    OrderLink,
    Panel,
    ProductLink,
    RiskBadge,
    SectionHeader,
    ServerLink,
    StatCard,
    StatusBadge,
    TypeLabel,
    useMoney,
} from '@admin/modules/billing/shared';

const when = (iso: string) => format(new Date(iso), 'd MMM yyyy');
const ago = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true });

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className={'flex items-start justify-between gap-4 py-2 text-sm'}>
        <dt className={'text-neutral-400'}>{label}</dt>
        <dd className={'text-right text-neutral-100'}>{children}</dd>
    </div>
);

/** Twelve monthly bars in the theme colour, with a table view for screen readers. */
const SpendChart = ({
    months,
    money,
}: {
    months: { month: string; total: number }[];
    money: (v: number) => string;
}) => {
    const max = Math.max(...months.map(m => m.total), 0);
    const label = (month: string) => format(parse(month, 'yyyy-MM', new Date()), 'MMM');

    if (max === 0) return <EmptyState>No payments in the last 12 months.</EmptyState>;

    return (
        <>
            <div className={'flex h-40 items-end gap-1.5'} aria-hidden>
                {months.map(m => (
                    <div key={m.month} className={'group flex h-full flex-1 flex-col items-center justify-end gap-1'}>
                        <div
                            className={
                                'w-full max-w-[24px] rounded-t bg-theme-primary transition-opacity group-hover:opacity-80'
                            }
                            style={{ height: `${Math.max((m.total / max) * 100, m.total > 0 ? 3 : 0)}%` }}
                            title={`${format(parse(m.month, 'yyyy-MM', new Date()), 'MMMM yyyy')}: ${money(m.total)}`}
                        />
                        <span className={'text-[10px] text-neutral-500'}>{label(m.month)}</span>
                    </div>
                ))}
            </div>
            <table className={'sr-only'}>
                <caption>Paid per month</caption>
                <tbody>
                    {months.map(m => (
                        <tr key={m.month}>
                            <th scope={'row'}>{m.month}</th>
                            <td>{money(m.total)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
};

const TIMELINE_ICONS: Record<BillingTimelineEvent['kind'], ComponentType<{ className?: string }>> = {
    order: ShoppingBagIcon,
    invoice: DocumentTextIcon,
    exception: ExclamationCircleIcon,
};

const TimelineItem = ({ event, money }: { event: BillingTimelineEvent; money: (v: number) => string }) => {
    const Icon = TIMELINE_ICONS[event.kind];

    return (
        <li className={'relative flex gap-3 py-2.5 pl-1'}>
            <span
                className={classNames(
                    'z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-4 ring-black/20',
                    event.kind === 'exception' ? 'bg-red-500/20 text-red-300' : 'bg-white/10 text-neutral-300',
                )}
            >
                <Icon className={'h-4 w-4'} />
            </span>
            <div className={'min-w-0 flex-1 text-sm'}>
                {event.kind === 'order' && (
                    <>
                        <p className={'flex flex-wrap items-center gap-x-2 gap-y-1'}>
                            <OrderLink id={event.order.id} />
                            <TypeLabel type={event.order.type} />
                            <StatusBadge status={event.order.status} />
                            <span className={'ml-auto font-medium tabular-nums text-neutral-100'}>
                                {money(event.order.total)}
                            </span>
                        </p>
                        <p className={'mt-0.5 truncate text-xs text-neutral-500'}>
                            {event.server ? <ServerLink server={event.server} billing /> : event.description}
                            {event.product && (
                                <>
                                    {' '}
                                    &middot; <ProductLink product={event.product} withCategory />
                                </>
                            )}
                        </p>
                    </>
                )}
                {event.kind === 'invoice' && (
                    <p className={'text-neutral-300'}>
                        Invoice <span className={'font-mono'}>{event.invoice.number ?? `#${event.invoice.id}`}</span>{' '}
                        generated for <OrderLink id={event.order_id} />
                    </p>
                )}
                {event.kind === 'exception' && (
                    <p className={'text-neutral-300'}>
                        <span className={'text-red-300'}>{event.title}</span>{' '}
                        <span className={'text-xs capitalize text-neutral-500'}>({event.exception_type})</span>
                        {event.order_id && (
                            <>
                                {' '}
                                on <OrderLink id={event.order_id} />
                            </>
                        )}
                    </p>
                )}
                <p className={'text-xs text-neutral-500'} title={format(new Date(event.at), 'PPpp')}>
                    {ago(event.at)}
                </p>
            </div>
        </li>
    );
};

export default () => {
    const user = Context.useStoreState(state => state.user!);
    const enabled = useStoreState(state => state.everest.data!.billing.enabled);
    const money = useMoney();
    const { data, error } = useCustomerBilling(user.id);
    const [tab, setTab] = useState<'orders' | 'invoices' | 'exceptions'>('orders');

    if (error) {
        return <Alert type={'danger'}>Billing details couldn&apos;t be loaded: {httpErrorToHuman(error)}</Alert>;
    }

    if (!data) return <Spinner size={'large'} centered />;

    const { stats, subscriptions } = data;

    return (
        <div className={'space-y-4'}>
            {!enabled && <Alert type={'warning'}>The billing module is disabled. This is historical data only.</Alert>}

            <div className={'grid gap-4 sm:grid-cols-2 xl:grid-cols-4'}>
                <StatCard
                    label={'Lifetime spend'}
                    icon={BanknotesIcon}
                    value={money(stats.lifetime_spend)}
                    footer={
                        <span className={'text-neutral-400'}>
                            {stats.last_paid_at ? `Last paid ${ago(stats.last_paid_at)}` : 'Never paid'}
                        </span>
                    }
                />
                <StatCard
                    label={'Recurring revenue'}
                    icon={ArrowTrendingUpIcon}
                    value={`${money(subscriptions.mrr)}/mo`}
                    footer={
                        <span className={'text-neutral-400'}>
                            {subscriptions.servers.length} billed{' '}
                            {subscriptions.servers.length === 1 ? 'server' : 'servers'}
                        </span>
                    }
                />
                <StatCard
                    label={'Orders'}
                    icon={ShoppingBagIcon}
                    value={`${stats.paid_orders} / ${stats.orders}`}
                    footer={
                        <span className={'text-neutral-400'}>
                            paid &middot; {stats.failed_orders} failed &middot; {stats.abandoned_orders} abandoned
                            {stats.pending_orders > 0 && <> &middot; {stats.pending_orders} pending</>}
                        </span>
                    }
                />
                <StatCard
                    label={'Average order'}
                    icon={ReceiptPercentIcon}
                    value={stats.average_order === null ? '—' : money(stats.average_order)}
                    footer={
                        <span className={'inline-flex items-center gap-2 text-neutral-400'}>
                            Highest fraud score {stats.highest_threat_index ?? 0}/100
                            <RiskBadge index={stats.highest_threat_index ?? 0} />
                        </span>
                    }
                />
            </div>

            <div className={'grid gap-4 xl:grid-cols-3'}>
                <Panel title={'Spend over the last 12 months'} className={'xl:col-span-2'}>
                    <SpendChart months={data.spend_by_month} money={money} />
                </Panel>
                <Panel title={'Customer'}>
                    <dl className={'divide-y divide-white/5'}>
                        <Fact label={'Account'}>
                            <Link to={`/admin/users/${user.id}`} className={'hover:text-theme-primary'}>
                                {data.user.username}
                            </Link>
                            {data.user.suspended && <span className={'ml-2 text-xs text-red-300'}>Suspended</span>}
                        </Fact>
                        {data.user.created_at && <Fact label={'Customer since'}>{when(data.user.created_at)}</Fact>}
                        <Fact label={'First order'}>{stats.first_order_at ? when(stats.first_order_at) : '—'}</Fact>
                        <Fact label={'Discount codes'}>
                            {stats.discount_codes.length === 0
                                ? 'None used'
                                : stats.discount_codes.map(d => (
                                      <span
                                          key={d.code}
                                          className={'ml-1 rounded bg-white/10 px-1.5 py-px font-mono text-xs'}
                                      >
                                          {d.code}
                                          {d.uses > 1 && ` ×${d.uses}`}
                                      </span>
                                  ))}
                        </Fact>
                        <Fact label={'Exceptions'}>
                            {data.exceptions_count === 0 ? (
                                'None'
                            ) : (
                                <button
                                    type={'button'}
                                    onClick={() => setTab('exceptions')}
                                    className={'text-red-300 hover:underline'}
                                >
                                    {data.exceptions_count} raised
                                </button>
                            )}
                        </Fact>
                        <Fact label={'Also see'}>
                            <Link to={`/admin/users/${user.id}/servers`} className={'hover:text-theme-primary'}>
                                Servers
                            </Link>
                            {' · '}
                            <Link to={`/admin/users/${user.id}/activity`} className={'hover:text-theme-primary'}>
                                Activity
                            </Link>
                        </Fact>
                    </dl>
                </Panel>
            </div>

            <div className={'grid gap-4 xl:grid-cols-3'}>
                <Panel
                    title={'Subscriptions'}
                    description={'Servers billed against a product.'}
                    className={'xl:col-span-2'}
                >
                    {subscriptions.servers.length === 0 ? (
                        <EmptyState>This customer has no billed servers.</EmptyState>
                    ) : (
                        <ul className={'divide-y divide-white/5'}>
                            {subscriptions.servers.map(server => (
                                <li
                                    key={server.uuid}
                                    className={'flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm'}
                                >
                                    <div className={'min-w-0 flex-1'}>
                                        <ServerLink server={server} billing className={'font-medium'} />
                                        {server.suspended && (
                                            <span
                                                className={
                                                    'ml-2 rounded bg-red-500/10 px-1.5 py-px text-xs text-red-300'
                                                }
                                            >
                                                Suspended
                                            </span>
                                        )}
                                        <p className={'truncate text-xs text-neutral-500'}>
                                            <ProductLink product={server.product} withCategory />
                                        </p>
                                    </div>
                                    <div className={'text-right'}>
                                        <p className={'tabular-nums text-neutral-100'}>
                                            {money(server.amount)}
                                            <span className={'text-neutral-500'}>
                                                /{server.cycle === 'yearly' ? 'yr' : 'mo'}
                                            </span>
                                        </p>
                                        <p
                                            className={'text-xs text-neutral-500'}
                                            title={
                                                server.renewal_date
                                                    ? format(new Date(server.renewal_date), 'PPpp')
                                                    : undefined
                                            }
                                        >
                                            {server.renewal_date
                                                ? `Renews ${ago(server.renewal_date)}`
                                                : 'No renewal date'}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
                <Panel title={'Recent activity'} description={'Orders, invoices and exceptions.'}>
                    {data.timeline.length === 0 ? (
                        <EmptyState>No billing activity yet.</EmptyState>
                    ) : (
                        <ol className={'relative max-h-[28rem] overflow-y-auto'}>
                            <span aria-hidden className={'absolute bottom-3 left-[18px] top-3 w-px bg-white/10'} />
                            {data.timeline.map((event, i) => (
                                <TimelineItem key={`${event.kind}-${i}`} event={event} money={money} />
                            ))}
                        </ol>
                    )}
                </Panel>
            </div>

            <div>
                <SectionHeader
                    title={'All records'}
                    actions={
                        <div className={'glass inline-flex rounded-xl p-1'} role={'tablist'}>
                            {(['orders', 'invoices', 'exceptions'] as const).map(option => (
                                <button
                                    key={option}
                                    type={'button'}
                                    role={'tab'}
                                    aria-selected={tab === option}
                                    onClick={() => setTab(option)}
                                    className={classNames(
                                        'rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition-colors duration-150',
                                        tab === option
                                            ? 'bg-theme-primary/20 text-neutral-50 ring-1 ring-theme-primary/40'
                                            : 'text-neutral-400 hover:text-neutral-100',
                                    )}
                                >
                                    {option}
                                </button>
                            ))}
                        </div>
                    }
                />
                {tab === 'orders' && <OrdersTable userId={user.id} />}
                {tab === 'invoices' && <InvoicesTable userId={user.id} />}
                {tab === 'exceptions' && <BillingExceptionsTable userId={user.id} />}
            </div>
        </div>
    );
};
