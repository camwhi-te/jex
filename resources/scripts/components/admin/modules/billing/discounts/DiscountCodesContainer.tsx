import AdminContentBlock from '@/elements/AdminContentBlock';
import FlashMessageRender from '@/elements/FlashMessageRender';
import { SectionHeader } from '@admin/modules/billing/shared';
import DiscountCodesTable from './DiscountCodesTable';
import DiscountCodeDialog from './DiscountCodeDialog';

export default () => (
    <AdminContentBlock title={'Discount Codes'}>
        <SectionHeader
            title={'Discount codes'}
            description={'Codes customers can apply at checkout.'}
            actions={<DiscountCodeDialog />}
        />
        <FlashMessageRender byKey={'admin:billing:discount-codes'} className={'mb-2'} />
        <DiscountCodesTable />
    </AdminContentBlock>
);
