import AdminContentBlock from '@/elements/AdminContentBlock';
import { SectionHeader } from '@admin/modules/billing/shared';
import OrdersTable from './OrdersTable';

export default () => (
    <AdminContentBlock title={'Billing Orders'}>
        <SectionHeader
            title={'Orders'}
            description={
                'Every checkout started on this Panel. Pending orders expire and are removed automatically after 7 days.'
            }
        />
        <OrdersTable />
    </AdminContentBlock>
);
