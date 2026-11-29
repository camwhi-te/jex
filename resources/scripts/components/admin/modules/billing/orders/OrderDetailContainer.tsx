import { useState, type ComponentType, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { format, formatDistanceToNowStrict } from 'date-fns';
import classNames from 'classnames';
import {
    ArrowLeftIcon,
    DocumentArrowDownIcon,
    ExclamationCircleIcon,
    ServerIcon,
    ShoppingBagIcon,
    UserIcon,
} from '@heroicons/react/24/outline';
import { downloadInvoice, useOrder } from '@/api/routes/admin/billing';
import { httpErrorToHuman } from '@/api/http';
import AdminContentBlock from '@/elements/AdminContentBlock';
import CopyOnClick from '@/elements/CopyOnClick';
import Spinner from '@/elements/Spinner';
import { Button } from '@/elements/button';
import {
    CustomerLink,
    EmptyState,
    OrderLink,
    Panel,
    ProductLink,
    RiskBadge,
    ServerLink,
    StatusBadge,
    TypeLabel,
    billingPaths,
    useMoney,
} from '@admin/modules/billing/shared';

const when = (iso: string) => format(new Date(iso), 'd MMM yyyy, HH:mm');
const ago = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true });

/** A label/value row inside a panel. */
const Row = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className={'flex items-start justify-between gap-4 py-2 text-sm'}>
        <dt className={'shrink-0 text-neutral-400'}>{label}</dt>
        <dd className={'min-w-0 text-right text-neutral-100'}>{children}</dd>
    </div>
);

const ConnectedCard = ({
    icon: Icon,
    label,
    children,
}: {
    icon: ComponentType<{ className?: string }>;
    label: string;
    children: ReactNode;
}) => (
    <div className={'glass rounded-xl p-4'}>
        <p className={'mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-neutral-500'}>
            <Icon className={'h-4 w-4'} /> {label}
        </p>
        <div className={'min-w-0'}>{children}</div>
    </div>
);

export default () => {
    const params = useParams<'orderId'>();
    const id = Number(params.orderId);
    const money = useMoney();
    const { data, error, mutate } = useOrder(id);
    const [downloading, setDownloading] = useState(false);

    if (error) {
        return (
            <div className={'glass flex flex-col items-center gap-4 rounded-xl px-6 py-12 text-center'}>
                <p className={'text-neutral-100'}>Order #{id} couldn&apos;t be loaded.</p>
                <p className={'text-sm text-neutral-400'}>{httpErrorToHuman(error)}</p>
                <div className={'flex gap-2'}>
                    <Link to={'/admin/billing/orders'}>
                        <Button.Text>All orders</Button.Text>
                    </Link>
                    <Button onClick={() => mutate()}>Try again</Button>
                </div>
            </div>
        );
    }

    if (!data) return <Spinner size={'large'} centered />;

    const { order, user, customer, server, product, invoice, exceptions, history } = data;
    const cycle = order.metadata.billing_cycle ?? server?.billing_cycle;
    const subtotal = order.metadata.subtotal !== undefined ? Number(order.metadata.subtotal) : null;
    const deploymentFee = Number(order.metadata.deployment_fee ?? 0);

    const download = () => {
        if (!invoice) return;
        setDownloading(true);
        downloadInvoice(invoice.id, `${invoice.number ?? invoice.id}.pdf`).finally(() => setDownloading(false));
    };

    return (
        <AdminContentBlock title={`Order #${order.id}`}>
            <Link
                to={'/admin/billing/orders'}
                className={'mb-4 inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-theme-primary'}
            >
                <ArrowLeftIcon className={'h-4 w-4'} /> All orders
            </Link>

            {/* Header */}
            <div className={'glass mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl p-5'}>
                <div className={'min-w-0'}>
                    <div className={'flex flex-wrap items-center gap-3'}>
                        <h3 className={'text-2xl font-semibold text-neutral-50'}>Order #{order.id}</h3>
                        <StatusBadge status={order.status} />
                        <TypeLabel type={order.type} />
                        <RiskBadge index={order.threat_index} />
                    </div>
                    <p className={'mt-1 text-sm text-neutral-400'}>
                        {order.description} &middot; placed {ago(order.created_at)} ({when(order.created_at)})
                    </p>
                </div>
                <div className={'text-right'}>
                    <p className={'text-3xl font-semibold tracking-tight text-neutral-50'}>{money(order.total)}</p>
                    {cycle && <p className={'text-sm capitalize text-neutral-400'}>{cycle} billing</p>}
                </div>
            </div>

            <div className={'grid gap-4 xl:grid-cols-3'}>
                <div className={'space-y-4 xl:col-span-2'}>
                    {/* Connected records */}
                    <div className={'grid gap-4 md:grid-cols-3'}>
                        <ConnectedCard icon={UserIcon} label={'Customer'}>
                            <CustomerLink user={user} className={'font-medium'} />
                            {user && <p className={'truncate text-xs text-neutral-500'}>{user.email}</p>}
                            {user && (
                                <p className={'mt-2 text-xs text-neutral-400'}>
                                    {customer.orders} {customer.orders === 1 ? 'order' : 'orders'} &middot;{' '}
                                    {money(customer.spend)} lifetime
                                </p>
                            )}
                        </ConnectedCard>
                        <ConnectedCard icon={ServerIcon} label={'Server'}>
                            <ServerLink server={server} className={'font-medium'} />
                            {server && (
                                <>
                                    <p className={'text-xs text-neutral-500'}>
                                        {server.suspended ? 'Suspended' : 'Active'} &middot; {server.billing_cycle}
                                    </p>
                                    <p className={'mt-2 text-xs text-neutral-400'}>
                                        {server.renewal_date ? `Renews ${ago(server.renewal_date)}` : 'No renewal date'}{' '}
                                        &middot;{' '}
                                        <Link
                                            to={billingPaths.serverBilling(server.id)}
                                            className={'hover:text-theme-primary'}
                                        >
                                            Billing
                                        </Link>
                                    </p>
                                </>
                            )}
                        </ConnectedCard>
                        <ConnectedCard icon={ShoppingBagIcon} label={'Product'}>
                            <ProductLink product={product} className={'font-medium'} />
                            {product && (
                                <>
                                    <p className={'text-xs text-neutral-500'}>
                                        {product.category ? (
                                            <Link
                                                to={billingPaths.category(product.category.id)}
                                                className={'hover:text-theme-primary'}
                                            >
                                                {product.category.name}
                                            </Link>
                                        ) : (
                                            'Uncategorised'
                                        )}
                                    </p>
                                    <p className={'mt-2 text-xs text-neutral-400'}>
                                        Currently {money(product.price)}/mo
                                        {product.yearly_price !== null && ` · ${money(product.yearly_price)}/yr`}
                                    </p>
                                </>
                            )}
                        </ConnectedCard>
                    </div>

                    {/* Server billing history */}
                    <Panel
                        title={'Billing history for this server'}
                        description={server ? `Every other order for ${server.name}.` : undefined}
                        action={
                            server ? { to: billingPaths.serverBilling(server.id), label: 'Server billing' } : undefined
                        }
                    >
                        {!server ? (
                            <EmptyState>This order isn&apos;t linked to a server (yet).</EmptyState>
                        ) : history.length === 0 ? (
                            <EmptyState>This is the only order for this server.</EmptyState>
                        ) : (
                            <ol className={'relative ml-2 border-l border-white/10'}>
                                {history.map(item => (
                                    <li key={item.id} className={'relative py-2 pl-5'}>
                                        <span
                                            aria-hidden
                                            className={
                                                'absolute -left-[5px] top-4 h-2.5 w-2.5 rounded-full bg-white/20 ring-2 ring-black/40'
                                            }
                                        />
                                        <div className={'flex flex-wrap items-center gap-x-3 gap-y-1 text-sm'}>
                                            <OrderLink id={item.id} />
                                            <TypeLabel type={item.type} />
                                            <StatusBadge status={item.status} />
                                            <span className={'ml-auto tabular-nums text-neutral-100'}>
                                                {money(item.total)}
                                            </span>
                                            <span
                                                className={'w-28 text-right text-xs text-neutral-500'}
                                                title={when(item.created_at)}
                                            >
                                                {ago(item.created_at)}
                                            </span>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </Panel>

                    {exceptions.length > 0 && (
                        <Panel
                            title={'Exceptions'}
                            description={'Problems raised while processing this order.'}
                            action={{ to: '/admin/billing/exceptions', label: 'All exceptions' }}
                        >
                            <ul className={'space-y-2'}>
                                {exceptions.map(exception => (
                                    <li
                                        key={exception.uuid}
                                        className={
                                            'flex gap-3 rounded-lg bg-red-500/10 p-3 text-sm ring-1 ring-red-500/30'
                                        }
                                    >
                                        <ExclamationCircleIcon className={'h-5 w-5 shrink-0 text-red-300'} />
                                        <div className={'min-w-0'}>
                                            <p className={'font-medium text-neutral-100'}>
                                                {exception.title}
                                                <span className={'ml-2 text-xs capitalize text-red-300'}>
                                                    {exception.exception_type}
                                                </span>
                                            </p>
                                            <p className={'text-neutral-300'}>{exception.description}</p>
                                            <p className={'mt-1 text-xs text-neutral-500'}>
                                                {when(exception.created_at)}
                                            </p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </Panel>
                    )}
                </div>

                <div className={'space-y-4'}>
                    <Panel title={'Payment'}>
                        <dl className={'divide-y divide-white/5'}>
                            {subtotal !== null && subtotal !== order.total && (
                                <Row label={'Subtotal'}>{money(subtotal)}</Row>
                            )}
                            {deploymentFee > 0 && <Row label={'Deployment fee'}>{money(deploymentFee)}</Row>}
                            {order.metadata.discount_code && (
                                <Row label={'Discount code'}>
                                    <span className={'rounded bg-white/10 px-1.5 py-px font-mono text-xs'}>
                                        {order.metadata.discount_code}
                                    </span>
                                </Row>
                            )}
                            <Row label={'Total'}>
                                <span className={'font-semibold'}>{money(order.total)}</span>
                            </Row>
                            <Row label={'Status'}>
                                <StatusBadge status={order.status} />
                            </Row>
                            <Row label={'Transaction'}>
                                {order.transaction_id ? (
                                    <CopyOnClick text={order.transaction_id}>
                                        <span className={'block truncate font-mono text-xs text-neutral-300'}>
                                            {order.transaction_id}
                                        </span>
                                    </CopyOnClick>
                                ) : (
                                    <span className={'text-neutral-500'}>None</span>
                                )}
                            </Row>
                            <Row label={'Fraud score'}>
                                <span
                                    className={classNames('tabular-nums', order.threat_index >= 50 && 'text-red-300')}
                                >
                                    {order.threat_index < 0 ? 'Scanning' : `${order.threat_index}/100`}
                                </span>
                            </Row>
                        </dl>
                    </Panel>

                    <Panel title={'Invoice'}>
                        {invoice ? (
                            <div className={'flex items-center justify-between gap-3'}>
                                <div>
                                    <p className={'font-mono text-sm text-neutral-100'}>
                                        {invoice.number ?? `#${invoice.id}`}
                                    </p>
                                    {invoice.generated_at && (
                                        <p className={'text-xs text-neutral-500'}>
                                            Generated {when(invoice.generated_at)}
                                        </p>
                                    )}
                                </div>
                                <Button.Text size={Button.Sizes.Small} onClick={download} loading={downloading}>
                                    <DocumentArrowDownIcon className={'h-4 w-4'} /> PDF
                                </Button.Text>
                            </div>
                        ) : (
                            <p className={'text-sm text-neutral-400'}>
                                {order.status === 'processed'
                                    ? 'No invoice was generated for this order.'
                                    : 'Invoices are generated once an order is paid.'}
                            </p>
                        )}
                    </Panel>

                    <Panel title={'Details'}>
                        <dl className={'divide-y divide-white/5'}>
                            <Row label={'Reference'}>
                                <span className={'font-mono text-xs'}>{order.name}</span>
                            </Row>
                            <Row label={'Placed'}>{when(order.created_at)}</Row>
                            <Row label={'Last updated'}>{when(order.updated_at)}</Row>
                            {order.metadata.node_id && (
                                <Row label={'Requested node'}>
                                    <Link
                                        to={`/admin/nodes/${order.metadata.node_id}`}
                                        className={'hover:text-theme-primary'}
                                    >
                                        Node #{order.metadata.node_id}
                                    </Link>
                                </Row>
                            )}
                            {order.metadata.egg_id && <Row label={'Requested egg'}>Egg #{order.metadata.egg_id}</Row>}
                        </dl>
                    </Panel>
                </div>
            </div>
        </AdminContentBlock>
    );
};
