import { useCallback, useContext, useEffect, useState } from 'react';
import { debounce } from 'debounce';
import tw from 'twin.macro';
import {
    CustomerLink,
    OrderLink,
    ProductLink,
    ServerLink,
    StatusBadge,
    TypeLabel,
    useMoney,
} from '@admin/modules/billing/shared';
import Input from '@/elements/Input';
import CopyOnClick from '@/elements/CopyOnClick';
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
import useFlash from '@/plugins/useFlash';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { InvoiceContext, InvoiceFilters, useGetInvoices, downloadInvoice } from '@/api/routes/admin/billing';
import { DownloadIcon } from '@heroicons/react/outline';

const FilterField = ({
    label,
    placeholder,
    value,
    onChange,
}: {
    label: string;
    placeholder: string;
    value: string;
    onChange: (value: string) => void;
}) => {
    const [text, setText] = useState(value);

    useEffect(() => {
        setText(value);
    }, [value]);

    // eslint-disable-next-line react-hooks/exhaustive-deps
    const debounced = useCallback(
        debounce((query: string) => onChange(query), 250),
        [onChange],
    );

    return (
        <label css={tw`flex flex-col w-full sm:w-52`}>
            <span css={tw`mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400`}>{label}</span>
            <Input
                css={tw`h-8`}
                placeholder={placeholder}
                value={text}
                onChange={e => {
                    setText(e.currentTarget.value);
                    debounced(e.currentTarget.value);
                }}
            />
        </label>
    );
};

interface Props {
    /** Embedded on a user's page: hide the customer column and filter. */
    userId?: number;
    /** Embedded on a server's page: hide the server column. */
    serverId?: number;
}

function InvoicesTable({ userId, serverId }: Props) {
    const money = useMoney();
    const { data: invoices, error } = useGetInvoices();
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const { setSort, sort, setPage, sortDirection, filters, setFilters } = useContext(InvoiceContext);
    const [downloading, setDownloading] = useState<number | null>(null);

    const direction = (key: string) => (sort === key ? (sortDirection ? 1 : 2) : null);

    const onSearch = (query: string): Promise<void> => {
        setFilters(current => ({ ...current, number: query || undefined }));

        return Promise.resolve();
    };

    const download = (id: number, number: string | null) => {
        setDownloading(id);

        downloadInvoice(id, `${number ?? id}.pdf`)
            .catch(error => clearAndAddHttpError({ key: 'admin:billing:invoices', error }))
            .then(() => setDownloading(null));
    };

    useEffect(() => {
        if (!error) {
            clearFlashes('admin:billing:invoices');
            return;
        }

        clearAndAddHttpError({ key: 'admin:billing:invoices', error });
    }, [error]);

    return (
        <AdminTable>
            <div css={tw`flex flex-wrap items-end gap-4 px-6 py-4`}>
                {!userId && (
                    <FilterField
                        label={'Billed To'}
                        placeholder={'Filter by username or email...'}
                        value={filters?.user ?? ''}
                        onChange={value => setFilters(current => ({ ...current, user: value || undefined }))}
                    />
                )}
                <FilterField
                    label={'Status'}
                    placeholder={'pending, processed, failed, expired...'}
                    value={filters?.status ?? ''}
                    onChange={value => setFilters(current => ({ ...current, status: value || undefined }))}
                />
            </div>
            <ContentWrapper onSearch={onSearch}>
                <Pagination data={invoices} onPageSelect={setPage}>
                    <div className={'overflow-x-auto'}>
                        <table className={'w-full table-auto'}>
                            <TableHead>
                                <TableHeader
                                    name={'Invoice'}
                                    direction={direction('number')}
                                    onClick={() => setSort('number')}
                                />
                                {!userId && <TableHeader name={'Billed to'} />}
                                <TableHeader name={'Order'} />
                                {!serverId && <TableHeader name={'Server'} />}
                                <TableHeader name={'Status'} />
                                <TableHeader
                                    name={'Generated'}
                                    direction={direction('generated_at')}
                                    onClick={() => setSort('generated_at')}
                                />
                                <TableHeader name={'Total'} />
                                <TableHeader />
                            </TableHead>
                            <TableBody>
                                {invoices?.items.map(invoice => (
                                    <TableRow key={invoice.id}>
                                        <td className={'px-6 py-3 text-sm'}>
                                            <CopyOnClick text={invoice.number ?? invoice.id}>
                                                <span className={'font-mono text-neutral-200'}>
                                                    {invoice.number ?? `#${invoice.id}`}
                                                </span>
                                            </CopyOnClick>
                                            {invoice.product && (
                                                <span className={'block text-xs text-neutral-500'}>
                                                    <ProductLink product={invoice.product} withCategory />
                                                </span>
                                            )}
                                        </td>
                                        {!userId && (
                                            <td className={'px-6 py-3 text-sm'}>
                                                <CustomerLink
                                                    user={invoice.user}
                                                    fallback={`${
                                                        invoice.user.username ?? invoice.user.email ?? 'Unknown'
                                                    } (deleted)`}
                                                />
                                            </td>
                                        )}
                                        <td className={'px-6 py-3 text-sm'}>
                                            {invoice.order ? (
                                                <span className={'inline-flex items-center gap-2'}>
                                                    <OrderLink id={invoice.order.id} />
                                                    <TypeLabel type={invoice.order.type} />
                                                </span>
                                            ) : (
                                                <span className={'text-neutral-500'}>
                                                    Order #{invoice.order_id} (deleted)
                                                </span>
                                            )}
                                        </td>
                                        {!serverId && (
                                            <td className={'max-w-[12rem] truncate px-6 py-3 text-sm'}>
                                                <ServerLink server={invoice.server} billing />
                                            </td>
                                        )}
                                        <td className={'px-6 py-3 text-sm'}>
                                            {invoice.status ? <StatusBadge status={invoice.status} /> : '—'}
                                        </td>
                                        <td
                                            className={'whitespace-nowrap px-6 py-3 text-sm text-neutral-400'}
                                            title={
                                                invoice.generated_at ? format(invoice.generated_at, 'PPpp') : undefined
                                            }
                                        >
                                            {invoice.generated_at
                                                ? formatDistanceToNowStrict(invoice.generated_at, { addSuffix: true })
                                                : 'Pending'}
                                        </td>
                                        <td
                                            className={
                                                'whitespace-nowrap px-6 py-3 text-sm font-semibold tabular-nums text-neutral-50'
                                            }
                                        >
                                            {invoice.total !== null ? money(invoice.total) : '—'}
                                        </td>
                                        <td className={'pr-6 text-right'}>
                                            <button
                                                type={'button'}
                                                aria-label={`Download invoice ${invoice.number ?? invoice.id}`}
                                                disabled={downloading === invoice.id}
                                                onClick={() => download(invoice.id, invoice.number)}
                                                className={
                                                    'rounded-lg p-1.5 text-neutral-400 transition-colors duration-150 hover:bg-white/10 hover:text-neutral-100 disabled:opacity-50'
                                                }
                                            >
                                                <DownloadIcon className={'h-5 w-5'} />
                                            </button>
                                        </td>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </table>
                        {invoices === undefined ? <Loading /> : invoices.items.length < 1 ? <NoItems /> : null}
                    </div>
                </Pagination>
            </ContentWrapper>
        </AdminTable>
    );
}

export default ({ userId, serverId }: Props) => {
    const hooks = useTableHooks<InvoiceFilters>({
        ...(userId ? { user_id: userId } : {}),
        ...(serverId ? { server_id: serverId } : {}),
    });

    return (
        <InvoiceContext.Provider value={hooks}>
            <InvoicesTable userId={userId} serverId={serverId} />
        </InvoiceContext.Provider>
    );
};
