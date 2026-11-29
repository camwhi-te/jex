import { Link } from 'react-router-dom';
import { EyeSlashIcon, PlusIcon } from '@heroicons/react/24/outline';
import Spinner from '@/elements/Spinner';
import { Button } from '@/elements/button';
import AdminContentBlock from '@/elements/AdminContentBlock';
import { useCategoryFromRoute } from '@/api/routes/admin/billing';
import CategoryForm from '@admin/modules/billing/products/CategoryForm';
import ProductTable from '@admin/modules/billing/products/ProductTable';
import { SectionHeader } from '@admin/modules/billing/shared';

export default () => {
    const { data } = useCategoryFromRoute();

    if (!data) return <Spinner size={'large'} centered />;

    return (
        <AdminContentBlock title={data.name || 'View Category'}>
            <SectionHeader
                title={data.name}
                description={
                    <span className={'inline-flex items-center gap-2'}>
                        Products customers can order in this category.
                        {!data.visible && (
                            <span
                                className={
                                    'inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-px text-xs text-neutral-300'
                                }
                            >
                                <EyeSlashIcon className={'h-3.5 w-3.5'} /> Hidden from customers
                            </span>
                        )}
                    </span>
                }
                actions={
                    <Link to={`/admin/billing/categories/${data.id}/products/new`}>
                        <Button icon={PlusIcon}>Add product</Button>
                    </Link>
                }
            />
            <ProductTable />

            <SectionHeader
                title={'Category settings'}
                description={'Name, visibility and the game servers deploy with.'}
            />
            <CategoryForm category={data} />
        </AdminContentBlock>
    );
};
