import { useContext, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { PlusIcon, ShoppingCartIcon } from '@heroicons/react/24/outline';
import { useGetCategories, CategoryContext, CategoryFilters } from '@/api/routes/admin/billing';
import AdminTable, {
    ContentWrapper,
    Loading,
    NoItems,
    Pagination,
    TableBody,
    TableHead,
    TableHeader,
    TableRow,
    useTableHooks,
} from '@/elements/AdminTable';
import { Button } from '@/elements/button';
import useFlash from '@/plugins/useFlash';
import { Dot, SectionHeader, useMoney } from '@admin/modules/billing/shared';
import { CategoryActions } from './CatalogueActions';

const cell = 'px-6 py-3 text-sm';

function CategoryTable() {
    const money = useMoney();
    const { data: categories, error } = useGetCategories(['products']);
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const { setPage, setFilters, sort, setSort, sortDirection } = useContext(CategoryContext);

    const direction = (key: string) => (sort === key ? (sortDirection ? 1 : 2) : null);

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

    useEffect(() => {
        if (!error) {
            clearFlashes('admin:billing:products');
            return;
        }

        clearAndAddHttpError({ key: 'admin:billing:products', error });
    }, [error]);

    return (
        <>
            <SectionHeader
                title={'Products'}
                description={'Products are grouped into categories, each tied to a game and egg.'}
                actions={
                    <Link to={'/admin/billing/categories/new'}>
                        <Button icon={PlusIcon}>New category</Button>
                    </Link>
                }
            />
            <AdminTable>
                <ContentWrapper onSearch={onSearch}>
                    <Pagination data={categories} onPageSelect={setPage}>
                        <div className={'overflow-x-auto'}>
                            <table className={'w-full table-auto'}>
                                <TableHead>
                                    <TableHeader
                                        name={'Category'}
                                        direction={direction('name')}
                                        onClick={() => setSort('name')}
                                    />
                                    <TableHeader name={'Products'} />
                                    <TableHeader name={'Pricing'} />
                                    <TableHeader name={'Visibility'} />
                                    <TableHeader
                                        name={'Created'}
                                        direction={direction('id')}
                                        onClick={() => setSort('id')}
                                    />
                                    <TableHeader />
                                </TableHead>
                                <TableBody>
                                    {categories?.items.map(category => {
                                        const products = category.relationships.products ?? [];
                                        const prices = products.map(product => product.price);
                                        const yearly = products.some(product => (product.yearlyPrice ?? 0) > 0);
                                        const min = prices.length ? Math.min(...prices) : null;
                                        const max = prices.length ? Math.max(...prices) : null;

                                        return (
                                            <TableRow key={category.id}>
                                                <td className={cell}>
                                                    <Link
                                                        to={`/admin/billing/categories/${category.id}`}
                                                        className={'group flex items-center gap-3'}
                                                    >
                                                        {category.icon ? (
                                                            <img
                                                                src={category.icon}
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
                                                                <ShoppingCartIcon
                                                                    className={'h-5 w-5 text-neutral-400'}
                                                                />
                                                            </span>
                                                        )}
                                                        <span className={'min-w-0'}>
                                                            <span
                                                                className={
                                                                    'block font-medium text-neutral-100 group-hover:text-theme-primary'
                                                                }
                                                            >
                                                                {category.name}
                                                            </span>
                                                            <span
                                                                className={
                                                                    'block max-w-xs truncate text-xs text-neutral-500'
                                                                }
                                                            >
                                                                {category.description}
                                                            </span>
                                                        </span>
                                                    </Link>
                                                </td>
                                                <td className={`${cell} tabular-nums text-neutral-300`}>
                                                    {products.length === 0 ? (
                                                        <Link
                                                            to={`/admin/billing/categories/${category.id}/products/new`}
                                                            className={'text-neutral-500 hover:text-theme-primary'}
                                                        >
                                                            Add a product
                                                        </Link>
                                                    ) : (
                                                        `${products.length} ${
                                                            products.length === 1 ? 'product' : 'products'
                                                        }`
                                                    )}
                                                </td>
                                                <td className={`${cell} whitespace-nowrap`}>
                                                    {min === null || max === null ? (
                                                        <span className={'text-neutral-500'}>—</span>
                                                    ) : (
                                                        <span className={'text-neutral-200'}>
                                                            {min === max ? money(min) : `${money(min)} – ${money(max)}`}
                                                            <span className={'text-neutral-500'}> /mo</span>
                                                            {yearly && (
                                                                <span
                                                                    className={
                                                                        'ml-2 rounded bg-white/10 px-1.5 py-px text-xs text-neutral-300'
                                                                    }
                                                                >
                                                                    Yearly available
                                                                </span>
                                                            )}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className={cell}>
                                                    <span
                                                        className={'inline-flex items-center gap-1.5 text-neutral-300'}
                                                    >
                                                        <Dot color={category.visible ? '#0aac23' : '#71717a'} />
                                                        {category.visible ? 'Visible' : 'Hidden'}
                                                    </span>
                                                </td>
                                                <td className={`${cell} whitespace-nowrap text-neutral-400`}>
                                                    {format(category.createdAt, 'd MMM yyyy')}
                                                </td>
                                                <td className={'px-4 py-3 text-right'}>
                                                    <CategoryActions category={category} />
                                                </td>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </table>
                            {categories === undefined ? <Loading /> : categories.items.length < 1 ? <NoItems /> : null}
                        </div>
                    </Pagination>
                </ContentWrapper>
            </AdminTable>
        </>
    );
}

export default () => {
    const hooks = useTableHooks<CategoryFilters>();

    return (
        <CategoryContext.Provider value={hooks}>
            <CategoryTable />
        </CategoryContext.Provider>
    );
};
