import type { ComponentType, ReactNode } from 'react';
import classNames from 'classnames';
import { CheckIcon } from '@heroicons/react/20/solid';

interface Props {
    selected: boolean;
    onSelect: () => void;
    icon: ComponentType<{ className?: string }>;
    title: ReactNode;
    description?: ReactNode;
    /** Shown on the right, e.g. a price. */
    aside?: ReactNode;
    /** A small highlight pill next to the title, e.g. "Save 17%". */
    badge?: ReactNode;
    disabled?: boolean;
    disabledReason?: string;
}

/**
 * A selectable card used for single-choice options in checkout (location, billing cycle,
 * game). Behaves as a radio button: wrap a group in an element with role="radiogroup".
 */
export default ({
    selected,
    onSelect,
    icon: Icon,
    title,
    description,
    aside,
    badge,
    disabled,
    disabledReason,
}: Props) => (
    <button
        type={'button'}
        role={'radio'}
        aria-checked={selected}
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        onClick={onSelect}
        className={classNames(
            'glass-row relative flex w-full items-center gap-3 rounded-xl p-4 text-left transition-all duration-150',
            selected ? 'bg-theme-primary/10 ring-2 ring-theme-primary' : 'hover:bg-white/5',
            disabled && 'cursor-not-allowed opacity-50 hover:bg-transparent',
        )}
    >
        <span
            className={classNames(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                selected ? 'bg-theme-primary/20 text-theme-primary' : 'bg-white/5 text-neutral-400',
            )}
        >
            <Icon className={'h-5 w-5'} />
        </span>
        <span className={'min-w-0 flex-1'}>
            <span className={'flex flex-wrap items-center gap-2 font-medium text-neutral-100'}>
                {title}
                {badge && (
                    <span className={'rounded-full bg-[#0aac23]/20 px-2 py-0.5 text-xs font-medium text-[#53c556]'}>
                        {badge}
                    </span>
                )}
            </span>
            {description && <span className={'mt-0.5 block text-sm text-neutral-400'}>{description}</span>}
            {disabled && disabledReason && (
                <span className={'mt-0.5 block text-xs text-neutral-500'}>{disabledReason}</span>
            )}
        </span>
        {aside && <span className={'shrink-0 text-right text-sm'}>{aside}</span>}
        <span
            aria-hidden
            className={classNames(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150',
                selected ? 'border-theme-primary bg-theme-primary text-white' : 'border-white/25',
            )}
        >
            {selected && <CheckIcon className={'h-3.5 w-3.5'} />}
        </span>
    </button>
);
