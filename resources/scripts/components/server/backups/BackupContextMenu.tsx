import { Dispatch, SetStateAction, useState } from 'react';
import { getBackupUrl } from '@/api/routes/server/backups';
import useFlash from '@/plugins/useFlash';
import { deleteBackup, restoreBackup, getBackups } from '@/api/routes/server/backups';
import Can from '@/elements/Can';
import tw from 'twin.macro';
import { type Backup } from '@definitions/server';
import { ServerContext } from '@/state/server';
import Input from '@/elements/Input';
import http, { httpErrorToHuman } from '@/api/http';
import { Dialog } from '@/elements/dialog';
import { Button } from '@/elements/button';
import SpinnerOverlay from '@/elements/SpinnerOverlay';
import {
    ArchiveBoxIcon,
    CloudArrowDownIcon,
    EllipsisHorizontalIcon,
    LockClosedIcon,
    TrashIcon,
    LockOpenIcon,
} from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

interface Props {
    backup: Backup;
    visible: boolean;
    setVisible: Dispatch<SetStateAction<boolean>>;
}

export default ({ backup, visible, setVisible }: Props) => {
    const uuid = ServerContext.useStoreState(state => state.server.data!.uuid);
    const setServerFromState = ServerContext.useStoreActions(actions => actions.server.setServerFromState);
    const [modal, setModal] = useState('');
    const [loading, setLoading] = useState(false);
    const [truncate, setTruncate] = useState(false);
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const { mutate } = getBackups();

    const doDownload = () => {
        setLoading(true);
        clearFlashes('backups');
        getBackupUrl(uuid, backup.uuid)
            .then(url => {
                // @ts-expect-error this is valid
                window.location = url;
            })
            .catch(error => {
                console.error(error);
                clearAndAddHttpError({ key: 'backups', error });
            })
            .then(() => setLoading(false));
    };

    const doDeletion = () => {
        setLoading(true);
        clearFlashes('backups');
        deleteBackup(uuid, backup.uuid)
            .then(
                async () =>
                    await mutate(
                        data => ({
                            ...data!,
                            items: data!.items.filter(b => b.uuid !== backup.uuid),
                            backupCount: data!.backupCount - 1,
                        }),
                        false,
                    ),
            )
            .catch(error => {
                console.error(error);
                clearAndAddHttpError({ key: 'backups', error });
                setLoading(false);
                setModal('');
            });
    };

    const doRestorationAction = () => {
        setLoading(true);
        clearFlashes('backups');
        restoreBackup(uuid, backup.uuid, truncate)
            .then(() =>
                setServerFromState(s => ({
                    ...s,
                    status: 'restoring_backup',
                })),
            )
            .catch(error => {
                console.error(error);
                clearAndAddHttpError({ key: 'backups', error });
            })
            .then(() => setLoading(false))
            .then(() => setModal(''));
    };

    const onLockToggle = () => {
        if (backup.isLocked && modal !== 'unlock') {
            return setModal('unlock');
        }

        http.post(`/api/client/servers/${uuid}/backups/${backup.uuid}/lock`)
            .then(
                async () =>
                    await mutate(
                        data => ({
                            ...data!,
                            items: data!.items.map(b =>
                                b.uuid !== backup.uuid
                                    ? b
                                    : {
                                          ...b,
                                          isLocked: !b.isLocked,
                                      },
                            ),
                        }),
                        false,
                    ),
            )
            .catch(error => alert(httpErrorToHuman(error)))
            .then(() => setModal(''));
    };

    return (
        <>
            <Dialog.Confirm
                open={modal === 'unlock'}
                onClose={() => setModal('')}
                title={`Unlock "${backup.name}"`}
                onConfirmed={onLockToggle}
            >
                This backup will no longer be protected from automated or accidental deletions.
            </Dialog.Confirm>
            <Dialog.Confirm
                open={modal === 'restore'}
                onClose={() => setModal('')}
                confirm={'Restore'}
                title={`Restore "${backup.name}"`}
                onConfirmed={() => doRestorationAction()}
            >
                <p>
                    Your server will be stopped. You will not be able to control the power state, access the file
                    manager, or create additional backups until completed.
                </p>
                <p css={tw`mt-4 -mb-2 bg-white/5 p-3 rounded`}>
                    <label htmlFor={'restore_truncate'} css={tw`text-base flex items-center cursor-pointer`}>
                        <Input
                            type={'checkbox'}
                            css={tw`text-red-500! w-5! h-5! mr-2`}
                            id={'restore_truncate'}
                            value={'true'}
                            checked={truncate}
                            onChange={() => setTruncate(s => !s)}
                        />
                        Delete all files before restoring backup.
                    </label>
                </p>
            </Dialog.Confirm>
            <Dialog.Confirm
                title={`Delete "${backup.name}"`}
                confirm={'Continue'}
                open={modal === 'delete'}
                onClose={() => setModal('')}
                onConfirmed={doDeletion}
            >
                This is a permanent operation. The backup cannot be recovered once deleted.
            </Dialog.Confirm>
            {!backup.completedAt ? (
                <Icon size={'lg'} icon={TrashIcon} className={'text-red-400'} onClick={() => setModal('delete')} />
            ) : (
                <Icon icon={EllipsisHorizontalIcon} onClick={() => setVisible(visible => !visible)} size={'lg'} />
            )}
            <Dialog open={visible} onClose={() => setVisible(false)} title={'Edit Backup'}>
                <SpinnerOverlay visible={loading} />
                <div css={tw`text-sm grid grid-cols-2 lg:grid-cols-3 gap-4`}>
                    <Can action={'backup.download'}>
                        <Button onClick={doDownload}>
                            <Icon fixedWidth icon={CloudArrowDownIcon} css={tw`text-xs`} />
                            <span css={tw`ml-2`}>Download</span>
                        </Button>
                    </Can>
                    <Can action={'backup.restore'}>
                        <Button onClick={() => setModal('restore')}>
                            <Icon fixedWidth icon={ArchiveBoxIcon} css={tw`text-xs`} />
                            <span css={tw`ml-2`}>Restore</span>
                        </Button>
                    </Can>
                    <Can action={'backup.delete'}>
                        <>
                            <Button onClick={onLockToggle}>
                                <Icon
                                    fixedWidth
                                    icon={backup.isLocked ? LockOpenIcon : LockClosedIcon}
                                    css={tw`text-xs mr-2`}
                                />
                                {backup.isLocked ? 'Unlock' : 'Lock'}
                            </Button>
                            {!backup.isLocked && (
                                <Button.Danger onClick={() => setModal('delete')}>
                                    <Icon fixedWidth icon={TrashIcon} css={tw`text-xs`} />
                                    <span css={tw`ml-2`}>Delete</span>
                                </Button.Danger>
                            )}
                        </>
                    </Can>
                </div>
            </Dialog>
        </>
    );
};
