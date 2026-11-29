import AdminContentBlock from '@/elements/AdminContentBlock';
import { SectionHeader } from '@admin/modules/billing/shared';
import InvoicesTable from './InvoicesTable';

export default () => (
    <AdminContentBlock title={'Billing Invoices'}>
        <SectionHeader title={'Invoices'} description={'PDF invoices generated for paid orders.'} />
        <InvoicesTable />
    </AdminContentBlock>
);
