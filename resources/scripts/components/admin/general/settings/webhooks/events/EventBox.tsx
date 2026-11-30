import { toggleEventStatus } from '@/api/routes/admin/webhooks';
import { WebhookEvent } from '@definitions/admin';
import AdminBox from '@/elements/AdminBox';
import Pill from '@/elements/Pill';
import useStatus from '@/plugins/useStatus';
import classNames from 'classnames';
import { XCircleIcon, PlusCircleIcon } from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

export default ({ event }: { event: WebhookEvent }) => {
    if (!event) return <></>;

    const { status, setStatus } = useStatus();

    const doToggle = (event: WebhookEvent) => {
        setStatus('loading');

        toggleEventStatus(!event.enabled, event.id)
            .then(() => {
                setStatus('success');
            })
            .catch(() => setStatus('error'));
    };

    return (
        <AdminBox
            status={status}
            key={event.id}
            className={'capitalize relative'}
            title={event.key.replace(/[:-]/g, ' ')}
        >
            {status === 'none' && (
                <span className={'absolute top-2.5 right-2 space-x-1'}>
                    <Pill type={event.enabled ? 'success' : 'danger'}>{event.enabled ? 'Enabled' : 'Disabled'}</Pill>
                </span>
            )}
            <p className={'text-sm text-gray-400'}>
                {event.description}
                <div
                    className={classNames('absolute top-3.5', status === 'none' ? 'right-20' : 'right-10')}
                    onClick={() => doToggle(event)}
                >
                    {event.enabled ? (
                        <Icon
                            icon={XCircleIcon}
                            className={'text-red-400 hover:text-red-300 transition duration-250'}
                        />
                    ) : (
                        <Icon
                            icon={PlusCircleIcon}
                            className={'text-green-400 hover:text-green-300 transition duration-250'}
                        />
                    )}
                </div>
            </p>
        </AdminBox>
    );
};
