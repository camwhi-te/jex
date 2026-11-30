import { useState } from 'react';
import useFlash from '@/plugins/useFlash';
import { Button } from '@/elements/button';
import { Dialog } from '@/elements/dialog';
import Preview from '@admin/modules/theme/Preview';
import FlashMessageRender from '@/elements/FlashMessageRender';
import ColorSelect from '@admin/modules/theme/ColorSelect';
import { resetTheme } from '@/api/routes/admin/theme';

export default () => {
    const [reload, setReload] = useState<boolean>(false);
    const [visible, setVisible] = useState<boolean>(false);
    const { clearFlashes, clearAndAddHttpError } = useFlash();

    const submit = () => {
        clearFlashes('theme:colors');

        resetTheme()
            .then(() => {
                // @ts-expect-error this is fine
                window.location = '/admin/appearance';
            })
            .catch(error => {
                clearAndAddHttpError({ key: 'theme:colors', error });
            });
    };

    return (
        <>
            <FlashMessageRender byKey={'theme:colors'} className={'mb-4'} />
            <Dialog.Confirm
                title={'Are you sure?'}
                open={visible}
                onClose={() => setVisible(false)}
                onConfirmed={submit}
            >
                Performing this action will immediately wipe all of your custom theming settings. Only do this if you
                wish to return to the stock appearance of Jexactyl. This action cannot be reversed.
            </Dialog.Confirm>
            <div className={'w-full flex flex-row items-center mb-4'}>
                <p className={'text-neutral-400'}>View and update the theme of this interface.</p>
                <div className={'flex ml-auto pl-4'}>
                    <Button type={'button'} onClick={() => setVisible(true)} className={'whitespace-nowrap'}>
                        Reset to Defaults
                    </Button>
                </div>
            </div>
            <div className={'grid md:grid-cols-2 xl:grid-cols-3 gap-4'}>
                <ColorSelect setReload={setReload} />
                <Preview reload={reload} />
            </div>
        </>
    );
};
