import type { Actions } from 'easy-peasy';
import { useStoreActions } from 'easy-peasy';
import { useState } from 'react';
import { deleteNodeAllocationEntry as deleteAllocation } from '@/api/routes/admin/nodes';
import { Button } from '@/elements/button';
import type { ApplicationStore } from '@/state';
import { Dialog } from '@/elements/dialog';
import { TrashIcon } from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

interface Props {
    nodeId: number;
    allocationId: number;
    onDeleted?: () => void;
}

export default ({ nodeId, allocationId, onDeleted }: Props) => {
    const [visible, setVisible] = useState(false);

    const { clearFlashes, clearAndAddHttpError } = useStoreActions(
        (actions: Actions<ApplicationStore>) => actions.flashes,
    );

    const onDelete = () => {
        clearFlashes('allocation');

        deleteAllocation(nodeId, allocationId)
            .then(() => {
                setVisible(false);
                if (onDeleted !== undefined) {
                    onDeleted();
                }
            })
            .catch(error => {
                console.error(error);
                clearAndAddHttpError({ key: 'allocation', error });

                setVisible(false);
            });
    };

    return (
        <>
            <Dialog.Confirm
                open={visible}
                title={'Delete allocation?'}
                confirm={'Yes, delete allocation'}
                onConfirmed={onDelete}
                onClose={() => setVisible(false)}
            >
                Are you sure you want to delete this allocation?
            </Dialog.Confirm>

            <Button.Danger type={'button'} size={Button.Sizes.Small} onClick={() => setVisible(true)}>
                <Icon icon={TrashIcon} />
            </Button.Danger>
        </>
    );
};
