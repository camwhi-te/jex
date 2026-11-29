import classNames from 'classnames';
import type { OrderStatus, OrderType } from '@/api/routes/account/billing/orders/types';

/*
 * Colours are fixed (not the admin theme colour) so they can be validated for
 * colour-blind separation: order types use categorical slots 1-3, statuses use the
 * reserved status palette. Both are always shown with a text label, never alone.
 */
export const TYPE_META: Record<OrderType, { label: string; color: string }> = {
    new: { label: 'New', color: '#338ced' },
    renewal: { label: 'Renewal', color: '#e76624' },
    upgrade: { label: 'Upgrade', color: '#00a888' },
};

export const STATUS_META: Record<OrderStatus, { label: string; color: string }> = {
    processed: { label: 'Paid', color: '#0aac23' },
    pending: { label: 'Pending', color: '#fbb315' },
    processing: { label: 'Processing', color: '#fbb315' },
    failed: { label: 'Failed', color: '#dc3c3d' },
    expired: { label: 'Expired', color: '#71717a' },
};

export const Dot = ({ color, className }: { color: string; className?: string }) => (
    <span
        aria-hidden
        className={classNames('inline-block h-2 w-2 shrink-0 rounded-full', className)}
        style={{ backgroundColor: color }}
    />
);

export const StatusBadge = ({ status }: { status: OrderStatus }) => {
    const meta = STATUS_META[status] ?? { label: status, color: '#71717a' };

    return (
        <span
            className={'inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2 py-0.5 text-xs text-neutral-200'}
        >
            <Dot color={meta.color} />
            {meta.label}
        </span>
    );
};

export const TypeLabel = ({ type }: { type: OrderType }) => {
    const meta = TYPE_META[type] ?? { label: type, color: '#71717a' };

    return (
        <span className={'inline-flex items-center gap-1.5 text-xs text-neutral-400'}>
            <Dot color={meta.color} />
            {meta.label}
        </span>
    );
};
