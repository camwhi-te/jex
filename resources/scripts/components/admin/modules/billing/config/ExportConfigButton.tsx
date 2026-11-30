import { Button } from '@/elements/button';
import useFlash from '@/plugins/useFlash';
import { exportBillingConfiguration } from '@/api/routes/admin/billing';
import { ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

export default () => {
    const { clearAndAddHttpError, clearFlashes, addFlash } = useFlash();

    const submit = () => {
        clearFlashes();

        exportBillingConfiguration()
            .then(() => {
                addFlash({
                    key: 'billing:config',
                    type: 'success',
                    message: 'Billing configuration exported successfully.',
                });
            })
            .catch(error => clearAndAddHttpError({ key: 'billing:config', error }));
    };

    return (
        <>
            <Button onClick={submit}>
                <Icon icon={ArrowDownTrayIcon} className={'mr-1'} /> Export
            </Button>
        </>
    );
};
