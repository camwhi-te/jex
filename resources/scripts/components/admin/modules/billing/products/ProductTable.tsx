import { useContext, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { PlusIcon, ShoppingBagIcon } from '@heroicons/react/24/outline';
import { ProductContext, ProductFilters, useGetProducts } from '@/api/routes/admin/billing';
import type { Product } from '@definitions/admin';
import AdminTable, {
    ContentWrapper,
    Loading,
    Pagination,
    TableBody,
    TableHead,
    TableHeader,
    TableRow,
    useTableHooks,
} from '@/elements/AdminTable';
import { Button } from '@/elements/button';
import useFlash from '@/plugins/useFlash';
import { useMoney } from '@admin/modules/billing/shared';
import { ProductActions } from './CatalogueActions';

const cell = 'px-6 py-3 text-sm';

const size = (mb: number) => (mb <= 0 ? 'Unlimited' : mb >= 1024 ? `${+(mb / 1024).toFixed(1)} GB` : `${mb} MB`);

/** A compact one-line summary of what a customer gets. */
const limitsSummary = ({ limits }: Product) =>
    [
        `${size(limits.memory)} RAM`,
        `${size(limits.disk)} disk`,
        limits.cpu <= 0 ? 'Unlimited CPU' : `${limits.cpu}% CPU`,
        `${limits.backup} ${limits.backup === 1 ? 'backup' : 'backups'}`,
        `${limits.database} ${limits.database === 1 ? 'database' : 'databases'}`,
        `${limits.allocation} ${limits.allocation === 1 ? 'port' : 'ports'}`,
    ].join(' · ');

function ProductTable() {
    const money = useMoney();
    const params = useParams<'id'>();
    const categoryId = Number(params.id);
    const { data: products, error, mutate } = useGetProducts(categoryId);
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const { setPage, setFilters, sort, setSort, sortDirection } = useContext(ProductContext);

    const direction = (key: string) => (sort === key ? (sortDirection ? 1 : 2) : null);

    useEffect(() => {
        if (!error) {
            clearFlashes('admin:billing:products');
            return;
        }

        clearAndAddHttpError({ key: 'admin:billing:products', error });
    }, [error]);

    const onSearch = (query: string): Promise<void> => {
        return new Promise(resolve => {
            if (query.length < 2) {
                setFilters(null);
            } else {
                setFilters({ name: query });
            }
            return resolve();
        });
    };

    return (
        <AdminTable className={'mb-12'}>
            <ContentWrapper onSearch={onSearch}>
                <Pagination data={products} onPageSelect={setPage}>
                    <div className={'overflow-x-auto'}>
                        <table className={'w-full table-auto'}>
                            <TableHead>
                                <TableHeader
                                    name={'Product'}
                                    direction={direction('name')}
                                    onClick={() => setSort('name')}
                                />
                                <TableHeader
                                    name={'Price'}
                                    direction={direction('price')}
                                    onClick={() => setSort('price')}
                                />
                                <TableHeader name={'Resources'} />
                                <TableHeader
                                    name={'Created'}
                                    direction={direction('id')}
                                    onClick={() => setSort('id')}
                                />
                                <TableHeader />
                            </TableHead>
                            <TableBody>
                                {products?.items.map(product => (
                                    <TableRow key={product.id}>
                                        <td className={cell}>
                                            <Link
                                                to={`/admin/billing/categories/${categoryId}/products/${product.id}`}
                                                className={'group flex items-center gap-3'}
                                            >
                                                {product.icon ? (
                                                    <img
                                                        src={product.icon}
                                                        alt={''}
                                                        className={
                                                            'h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-white/10'
                                                        }
                                                    />
                                                ) : (
                                                    <span
                                                        className={
                                                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10'
                                                        }
                                                    >
                                                        <ShoppingBagIcon className={'h-5 w-5 text-neutral-400'} />
                                                    </span>
                                                )}
                                                <span className={'min-w-0'}>
                                                    <span
                                                        className={
                                                            'block font-medium text-neutral-100 group-hover:text-theme-primary'
                                                        }
                                                    >
                                                        {product.name}
                                                    </span>
                                                    <span
                                                        className={'block max-w-xs truncate text-xs text-neutral-500'}
                                                    >
                                                        {product.description}
                                                    </span>
                                                </span>
                                            </Link>
                                        </td>
                                        <td className={`${cell} whitespace-nowrap`}>
                                            {product.price <= 0 ? (
                                                <span className={'font-medium text-[#53c556]'}>Free</span>
                                            ) : (
                                                <>
                                                    <span className={'font-medium tabular-nums text-neutral-100'}>
                                                        {money(product.price)}
                                                    </span>
                                                    <span className={'text-neutral-500'}> /mo</span>
                                                    {product.yearlyPrice !== null && (
                                                        <span className={'block text-xs tabular-nums text-neutral-400'}>
                                                            {money(product.yearlyPrice)} /yr
                                                        </span>
                                                    )}
                                                </>
                                            )}
                                        </td>
                                        <td className={`${cell} text-xs text-neutral-400`}>{limitsSummary(product)}</td>
                                        <td className={`${cell} whitespace-nowrap text-neutral-400`}>
                                            {format(product.createdAt, 'd MMM yyyy')}
                                        </td>
                                        <td className={'px-4 py-3 text-right'}>
                                            <ProductActions
                                                categoryId={categoryId}
                                                product={product}
                                                onChanged={() => mutate()}
                                            />
                                        </td>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </table>

                        {products === undefined ? (
                            <Loading />
                        ) : products.items.length < 1 ? (
                            <div className={'flex flex-col items-center gap-3 px-6 py-12 text-center'}>
                                <p className={'text-neutral-200'}>No products in this category yet.</p>
                                <p className={'max-w-sm text-sm text-neutral-400'}>
                                    Products set the price and resources customers get when they order.
                                </p>
                                <Link to={`/admin/billing/categories/${categoryId}/products/new`}>
                                    <Button icon={PlusIcon}>Add product</Button>
                                </Link>
                            </div>
                        ) : null}
                    </div>
                </Pagination>
            </ContentWrapper>
        </AdminTable>
    );
}

export default () => {
    const hooks = useTableHooks<ProductFilters>();

    return (
        <ProductContext.Provider value={hooks}>
            <ProductTable />
        </ProductContext.Provider>
    );
};
