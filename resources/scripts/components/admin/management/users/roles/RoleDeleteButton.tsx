import { Actions, useStoreActions } from 'easy-peasy';
import { useState } from 'react';
import { deleteRole } from '@/api/routes/admin/roles';
import { Button } from '@/elements/button';
import { ApplicationStore } from '@/state';
import { Dialog } from '@/elements/dialog';
import SpinnerOverlay from '@/elements/SpinnerOverlay';
import { TrashIcon } from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

interface Props {
    roleId: number;
    onDeleted: () => void;
}

export default ({ roleId, onDeleted }: Props) => {
    const [visible, setVisible] = useState(false);
    const [loading, setLoading] = useState(false);

    const { clearFlashes, clearAndAddHttpError } = useStoreActions(
        (actions: Actions<ApplicationStore>) => actions.flashes,
    );

    const onDelete = () => {
        setLoading(true);
        clearFlashes('role');

        deleteRole(roleId)
            .then(() => {
                setLoading(false);
                onDeleted();
            })
            .catch(error => {
                console.error(error);
                clearAndAddHttpError({ key: 'role', error });

                setLoading(false);
                setVisible(false);
            });
    };

    return (
        <>
            <Dialog.Confirm
                open={visible}
                title={'Delete role?'}
                confirm={'Yes, delete role'}
                onConfirmed={onDelete}
                onClose={() => setVisible(false)}
                buttonType={'danger'}
            >
                <SpinnerOverlay visible={loading} />
                Are you sure you want to delete this role? All users with this role will have all their access revoked.
                You must create a new role and assign it to each user in order to give them access again.
            </Dialog.Confirm>

            <Button.Danger type={'button'} size={Button.Sizes.Small} onClick={() => setVisible(true)}>
                <Icon icon={TrashIcon} />
            </Button.Danger>
        </>
    );
};
