import AdminContentBlock from '@/elements/AdminContentBlock';
import { resolveAllBillingExceptions } from '@/api/routes/admin/billing';
import BillingExceptionsTable from './BillingExceptionsTable';
import { Button } from '@/elements/button';
import { CheckCircleIcon } from '@heroicons/react/24/outline';
import { SectionHeader } from '@admin/modules/billing/shared';

export default () => {
    const onResolveAll = () => {
        resolveAllBillingExceptions().then(() => window.location.reload());
    };

    return (
        <AdminContentBlock title={'Billing Exceptions'}>
            <SectionHeader
                title={'Exceptions'}
                description={'Errors raised while taking payments, deploying servers or generating invoices.'}
                actions={
                    <Button onClick={onResolveAll}>
                        <CheckCircleIcon className={'h-5 w-5'} /> Resolve all
                    </Button>
                }
            />
            <BillingExceptionsTable />
        </AdminContentBlock>
    );
};
