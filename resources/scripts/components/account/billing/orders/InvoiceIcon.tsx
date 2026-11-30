import { useState } from 'react';
import Tooltip from '@/elements/tooltip/Tooltip';
import useFlash from '@/plugins/useFlash';
import { downloadInvoice } from '@/api/routes/account/billing/orders';
import { Order } from '@definitions/account/billing';
import { DocumentCurrencyDollarIcon } from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

export default ({ order }: { order: Order }) => {
    const [downloading, setDownloading] = useState(false);
    const { clearAndAddHttpError } = useFlash();

    const invoice = order.relationships.invoice;

    if (!invoice) {
        return (
            <Tooltip content={'Your invoice is still being generated — check back shortly.'}>
                <Icon icon={DocumentCurrencyDollarIcon} className={'text-gray-500 cursor-default'} />
            </Tooltip>
        );
    }

    const download = () => {
        setDownloading(true);

        downloadInvoice(order.id, `${invoice.number ?? order.id}.pdf`)
            .catch(error => clearAndAddHttpError({ key: 'billing:orders', error }))
            .then(() => setDownloading(false));
    };

    return (
        <Tooltip content={'Download invoice'}>
            <button
                type={'button'}
                aria-label={'Download invoice'}
                onClick={download}
                disabled={downloading}
                className={'text-gray-400 hover:text-neutral-100 transition-colors duration-150 disabled:opacity-50'}
            >
                <Icon icon={DocumentCurrencyDollarIcon} />
            </button>
        </Tooltip>
    );
};
