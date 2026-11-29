import { useContext, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { ChevronRightIcon, DocumentTextIcon } from '@heroicons/react/24/outline';
import { useGetOrders, OrderContext, OrderFilters } from '@/api/routes/admin/billing';
import AdminTable, {
    ContentWrapper,
    Pagination,
    TableHead,
    TableHeader,
    TableBody,
    TableRow,
    Loading,
    NoItems,
    useTableHooks,
} from '@/elements/AdminTable';
import Spinner from '@/elements/Spinner';
import useFlash from '@/plugins/useFlash';
import {
    CustomerLink,
    ProductLink,
    RiskBadge,
    ServerLink,
    StatusBadge,
    TypeLabel,
    billingPaths,
    useMoney,
} from '@admin/modules/billing/shared';

const cell = 'px-6 py-3 text-sm';

interface Props {
    /** Embedded on a user's page: hide the customer column. */
    userId?: number;
    /** Embedded on a server's page: hide the server column and the risk score. */
    serverId?: number;
}

function OrderTable({ userId, serverId }: Props) {
    const money = useMoney();
    const { data: orders, error } = useGetOrders();
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const { setSort, sort, setPage, sortDirection, setFilters } = useContext(OrderContext);

    const direction = (key: string) => (sort === key ? (sortDirection ? 1 : 2) : null);
    // Keep the embedding scope when searching.
    const scope: OrderFilters = {
        ...(userId ? { user_id: userId } : {}),
        ...(serverId ? { server_id: serverId } : {}),
    };

    const onSearch = (query: string): Promise<void> => {
        setFilters(query.length < 2 ? (Object.keys(scope).length ? scope : null) : { ...scope, description: query });

        return Promise.resolve();
    };

    useEffect(() => {
        if (!error) {
            clearFlashes('admin:billing:orders');
            return;
        }

        clearAndAddHttpError({ key: 'admin:billing:orders', error });
    }, [error]);

    return (
        <AdminTable>
            <ContentWrapper onSearch={onSearch}>
                <Pagination data={orders} onPageSelect={setPage}>
                    <div className={'overflow-x-auto'}>
                        <table className={'w-full table-auto'}>
                            <TableHead>
                                <TableHeader name={'Order'} direction={direction('id')} onClick={() => setSort('id')} />
                                {!userId && <TableHeader name={'Customer'} />}
                                {!serverId && <TableHeader name={'Server'} />}
                                <TableHeader name={'Product'} />
                                <TableHeader name={'Status'} />
                                {!serverId && (
                                    <TableHeader
                                        name={'Risk'}
                                        direction={direction('threat_index')}
                                        onClick={() => setSort('threat_index')}
                                    />
                                )}
                                <TableHeader
                                    name={'Placed'}
                                    direction={direction('created_at')}
                                    onClick={() => setSort('created_at')}
                                />
                                <TableHeader
                                    name={'Amount'}
                                    direction={direction('total')}
                                    onClick={() => setSort('total')}
                                />
                                <TableHeader />
                            </TableHead>
                            <TableBody>
                                {orders?.items.map(order => (
                                    <TableRow key={order.id}>
                                        <td className={cell}>
                                            <Link to={billingPaths.order(order.id)} className={'group block min-w-0'}>
                                                <span className={'flex items-center gap-2'}>
                                                    <span
                                                        className={
                                                            'font-mono text-xs text-neutral-400 group-hover:text-theme-primary'
                                                        }
                                                    >
                                                        #{order.id}
                                                    </span>
                                                    <TypeLabel type={order.type} />
                                                    {order.invoice && (
                                                        <DocumentTextIcon
                                                            className={'h-3.5 w-3.5 text-neutral-500'}
                                                            aria-label={`Invoice ${order.invoice.number ?? ''}`}
                                                        />
                                                    )}
                                                </span>
                                                <span
                                                    className={
                                                        'block max-w-xs truncate text-neutral-200 group-hover:text-neutral-50'
                                                    }
                                                    title={order.description}
                                                >
                                                    {order.description}
                                                </span>
                                            </Link>
                                        </td>
                                        {!userId && (
                                            <td className={cell}>
                                                <CustomerLink
                                                    user={order.user}
                                                    fallback={`User #${order.user_id} (deleted)`}
                                                />
                                            </td>
                                        )}
                                        {!serverId && (
                                            <td className={`${cell} max-w-[12rem] truncate`}>
                                                <ServerLink server={order.server} billing />
                                            </td>
                                        )}
                                        <td className={`${cell} whitespace-nowrap`}>
                                            <ProductLink product={order.product} withCategory />
                                        </td>
                                        <td className={cell}>
                                            <span className={'inline-flex items-center gap-1.5'}>
                                                <StatusBadge status={order.status} />
                                                {order.exceptions_count > 0 && (
                                                    <span
                                                        className={
                                                            'rounded-full bg-red-500/10 px-1.5 text-xs text-red-300 ring-1 ring-red-500/30'
                                                        }
                                                        title={`${order.exceptions_count} billing exception(s)`}
                                                    >
                                                        {order.exceptions_count}!
                                                    </span>
                                                )}
                                            </span>
                                        </td>
                                        {!serverId && (
                                            <td className={cell}>
                                                {order.threat_index < 0 ? (
                                                    <span
                                                        className={
                                                            'inline-flex items-center gap-2 text-xs text-neutral-400'
                                                        }
                                                    >
                                                        <Spinner size={'small'} /> Scanning
                                                    </span>
                                                ) : (
                                                    <span className={'inline-flex items-center gap-2'}>
                                                        <span className={'tabular-nums text-neutral-300'}>
                                                            {order.threat_index}
                                                            <span className={'text-neutral-500'}>/100</span>
                                                        </span>
                                                        <RiskBadge index={order.threat_index} />
                                                    </span>
                                                )}
                                            </td>
                                        )}
                                        <td
                                            className={`${cell} whitespace-nowrap text-neutral-400`}
                                            title={format(order.created_at, 'PPpp')}
                                        >
                                            {formatDistanceToNowStrict(order.created_at, { addSuffix: true })}
                                        </td>
                                        <td
                                            className={`${cell} whitespace-nowrap font-semibold tabular-nums text-neutral-50`}
                                        >
                                            {money(order.total)}
                                        </td>
                                        <td className={'pr-4'}>
                                            <Link
                                                to={billingPaths.order(order.id)}
                                                aria-label={`View order ${order.id}`}
                                                className={
                                                    'flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-white/10 hover:text-neutral-100'
                                                }
                                            >
                                                <ChevronRightIcon className={'h-5 w-5'} />
                                            </Link>
                                        </td>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </table>
                        {orders === undefined ? <Loading /> : orders.items.length < 1 ? <NoItems /> : null}
                    </div>
                </Pagination>
            </ContentWrapper>
        </AdminTable>
    );
}

export default ({ userId, serverId }: Props) => {
    const hooks = useTableHooks<OrderFilters>({
        ...(userId ? { user_id: userId } : {}),
        ...(serverId ? { server_id: serverId } : {}),
    });

    return (
        <OrderContext.Provider value={hooks}>
            <OrderTable userId={userId} serverId={serverId} />
        </OrderContext.Provider>
    );
};
