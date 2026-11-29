import * as React from 'react';
import { Link } from 'react-router-dom';
import Tooltip from '@/elements/tooltip/Tooltip';
import Translate from '@/elements/Translate';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { ActivityLog } from '@definitions/account';
import ActivityLogMetaButton from '@/elements/activity/ActivityLogMetaButton';
import { ClockIcon, FolderOpenIcon, CommandLineIcon } from '@heroicons/react/20/solid';
import classNames from 'classnames';
import style from './style.module.css';
import Avatar from '@/elements/Avatar';
import useLocationHash from '@/plugins/useLocationHash';
import { getObjectKeys, isObject } from '@/lib/objects';

interface Props {
    activity: ActivityLog;
    children?: React.ReactNode;
}

export function wrapProperties(value: unknown): any {
    if (value === null || typeof value === 'string' || typeof value === 'number') {
        return `<strong>${String(value)}</strong>`;
    }

    if (isObject(value)) {
        return getObjectKeys(value).reduce(
            (obj, key) => {
                if (key === 'count' || (typeof key === 'string' && key.endsWith('_count'))) {
                    return { ...obj, [key]: value[key] };
                }
                return { ...obj, [key]: wrapProperties(value[key]) };
            },
            {} as Record<string, unknown>,
        );
    }

    if (Array.isArray(value)) {
        return value.map(wrapProperties);
    }

    return value;
}

/**
 * A single activity row. Rows are transparent: the containing list provides the glass
 * surface and the dividers (see `ActivityLogList`), so they work inside cards too.
 */
export default ({ activity, children }: Props) => {
    const { pathTo } = useLocationHash();
    const actor = activity.relationships.actor;
    const properties = wrapProperties(activity.properties);

    return (
        <div className={'group flex gap-4 px-4 py-3.5 transition-colors duration-200 hover:bg-white/[0.04] sm:px-5'}>
            <div className={'hidden shrink-0 select-none sm:block'}>
                <div
                    className={
                        'flex h-10 w-10 items-center overflow-hidden rounded-full bg-black/30 ring-1 ring-white/10'
                    }
                >
                    <Avatar name={actor?.uuid || 'system'} />
                </div>
            </div>
            <div className={'flex min-w-0 flex-1'}>
                <div className={'min-w-0 flex-1'}>
                    <div className={'flex flex-wrap items-center gap-x-2 gap-y-1 text-neutral-50'}>
                        <Tooltip placement={'top'} content={actor?.email || 'System User'}>
                            <span className={'font-semibold'}>{actor?.username || 'System'}</span>
                        </Tooltip>
                        <span className={'text-neutral-500'} aria-hidden>
                            &bull;
                        </span>
                        <Link
                            to={`#${pathTo({ event: activity.event })}`}
                            className={
                                'text-neutral-300 transition-colors duration-150 hover:text-theme-primary active:text-theme-primary'
                            }
                        >
                            {activity.description ?? activity.event}
                        </Link>
                        <div className={classNames(style.icons, 'group-hover:text-neutral-300')}>
                            {activity.isApi && (
                                <Tooltip placement={'top'} content={'Using API Key'}>
                                    <CommandLineIcon />
                                </Tooltip>
                            )}
                            {activity.event.startsWith('server:sftp.') && (
                                <Tooltip placement={'top'} content={'Using SFTP'}>
                                    <FolderOpenIcon />
                                </Tooltip>
                            )}
                            {children}
                        </div>
                    </div>
                    <p className={style.description}>
                        <Translate ns={'activity'} values={properties} i18nKey={activity.event.replace(':', '.')} />
                    </p>
                    <div className={'mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-400'}>
                        {activity.ip && (
                            <Link
                                to={`#${pathTo({ ip: activity.ip })}`}
                                className={
                                    'rounded-md bg-white/5 px-2 py-0.5 font-mono ring-1 ring-white/10 transition-colors duration-150 hover:bg-theme-primary/20 hover:text-neutral-100 hover:ring-theme-primary/40'
                                }
                            >
                                {activity.ip}
                            </Link>
                        )}
                        <Tooltip placement={'right'} content={format(activity.timestamp, 'MMM do, yyyy H:mm:ss')}>
                            <span className={'inline-flex items-center gap-1'}>
                                <ClockIcon className={'h-3.5 w-3.5'} aria-hidden />
                                {formatDistanceToNowStrict(activity.timestamp, { addSuffix: true })}
                            </span>
                        </Tooltip>
                    </div>
                </div>
                {activity.hasAdditionalMetadata && <ActivityLogMetaButton meta={activity.properties} />}
            </div>
        </div>
    );
};

/**
 * Glass list wrapper for activity rows. Pass `inset` when it sits inside another glass
 * card (e.g. ContentBox) to avoid stacking two blurred surfaces.
 */
export const ActivityLogList = ({ inset, children }: { inset?: boolean; children: React.ReactNode }) => (
    <div
        className={classNames(
            'divide-y divide-white/[0.06] overflow-hidden rounded-xl',
            inset ? 'glass-inset' : 'glass',
        )}
    >
        {children}
    </div>
);
