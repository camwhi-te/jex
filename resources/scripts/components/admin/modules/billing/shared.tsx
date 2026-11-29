import { Fragment, type ComponentType, type ReactNode } from 'react';
import { Menu, Transition } from '@headlessui/react';
import { autoUpdate, flip, offset, shift, useFloating } from '@floating-ui/react';
import { EllipsisHorizontalIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router-dom';
import classNames from 'classnames';
import { ArrowSmallDownIcon, ArrowSmallUpIcon, ChevronRightIcon } from '@heroicons/react/20/solid';
import { RISK_ELEVATED, RISK_HIGH } from './overview/metrics';

export { Dot, STATUS_META, StatusBadge, TYPE_META, TypeLabel } from '@/elements/billing/badges';

export const RiskBadge = ({ index }: { index: number }) => {
    if (index < RISK_ELEVATED) return null;

    const high = index >= RISK_HIGH;

    return (
        <span
            title={`Threat index ${index}/100`}
            className={classNames(
                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1',
                high
                    ? 'bg-red-500/10 text-red-300 ring-red-500/30'
                    : 'bg-yellow-500/10 text-yellow-200 ring-yellow-500/30',
            )}
        >
            {high ? 'High risk' : 'Elevated risk'}
        </span>
    );
};

export const Panel = ({
    title,
    description,
    action,
    className,
    children,
}: {
    title: string;
    description?: ReactNode;
    action?: { to: string; label: string };
    className?: string;
    children: ReactNode;
}) => (
    <section className={classNames('glass flex flex-col rounded-xl', className)}>
        <header className={'flex items-start justify-between gap-4 px-5 pt-4'}>
            <div className={'min-w-0'}>
                <h3 className={'text-base font-semibold text-neutral-50'}>{title}</h3>
                {description && <p className={'mt-0.5 text-sm text-neutral-400'}>{description}</p>}
            </div>
            {action && (
                <Link
                    to={action.to}
                    className={
                        'inline-flex shrink-0 items-center text-sm text-neutral-400 transition-colors duration-150 hover:text-theme-primary'
                    }
                >
                    {action.label}
                    <ChevronRightIcon className={'h-4 w-4'} />
                </Link>
            )}
        </header>
        <div className={'flex-1 px-5 pb-5 pt-4'}>{children}</div>
    </section>
);

export const EmptyState = ({ children }: { children: ReactNode }) => (
    <div
        className={
            'flex h-full min-h-[8rem] items-center justify-center rounded-lg glass-inset px-4 text-center text-sm text-neutral-400'
        }
    >
        {children}
    </div>
);

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });

/** Signed change badge. Direction is shown by arrow and sign, not colour alone. */
export const Delta = ({ value, period }: { value: number | null; period: string }) => {
    if (value === null) {
        return <span className={'text-neutral-500'}>No data for the previous {period}</span>;
    }

    const up = value > 0;
    const flat = Math.abs(value) < 0.0005;
    const Icon = up ? ArrowSmallUpIcon : ArrowSmallDownIcon;

    return (
        <span className={'inline-flex items-center gap-1'}>
            <span
                className={classNames(
                    'inline-flex items-center font-medium',
                    flat ? 'text-neutral-400' : up ? 'text-[#53c556]' : 'text-red-400',
                )}
            >
                {!flat && <Icon className={'h-4 w-4'} aria-hidden />}
                {flat ? '0%' : `${up ? '+' : ''}${percent.format(value)}`}
            </span>
            <span className={'text-neutral-500'}>vs previous {period}</span>
        </span>
    );
};

export const StatCard = ({
    label,
    value,
    icon: Icon,
    footer,
}: {
    label: string;
    value: ReactNode;
    icon: ComponentType<{ className?: string }>;
    footer: ReactNode;
}) => (
    <div className={'glass rounded-xl p-5'}>
        <div className={'flex items-center justify-between gap-3'}>
            <p className={'text-sm font-medium text-neutral-400'}>{label}</p>
            <span
                className={'flex h-8 w-8 items-center justify-center rounded-lg bg-theme-primary/20 text-theme-primary'}
            >
                <Icon className={'h-4 w-4'} />
            </span>
        </div>
        <p className={'mt-3 truncate text-3xl font-semibold tracking-tight text-neutral-50'}>{value}</p>
        <div className={'mt-2 text-xs'}>{footer}</div>
    </div>
);

export { default as useMoney, COMPACT_MONEY } from '@/plugins/useMoney';

/** Compact page heading for billing sub-pages (the router already renders the main header). */
export const SectionHeader = ({
    title,
    description,
    actions,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
}) => (
    <div className={'mb-4 flex flex-wrap items-end justify-between gap-3'}>
        <div className={'min-w-0'}>
            <h3 className={'text-lg font-semibold text-neutral-50'}>{title}</h3>
            {description && <p className={'mt-0.5 text-sm text-neutral-400'}>{description}</p>}
        </div>
        {actions && <div className={'flex shrink-0 items-center gap-2'}>{actions}</div>}
    </div>
);

export interface RowAction {
    label: string;
    icon: ComponentType<{ className?: string }>;
    onClick: () => void;
    danger?: boolean;
    hidden?: boolean;
}

/**
 * "More actions" menu for a table row. The menu is positioned with `position: fixed`
 * so the table's overflow container doesn't clip it.
 */
export const RowActions = ({ label, actions }: { label: string; actions: RowAction[] }) => {
    const { x, y, refs, strategy } = useFloating({
        placement: 'bottom-end',
        strategy: 'fixed',
        middleware: [offset(4), flip(), shift({ padding: 8 })],
        whileElementsMounted: autoUpdate,
    });

    const visible = actions.filter(action => !action.hidden);
    if (visible.length === 0) return null;

    return (
        <Menu as={'div'} className={'relative inline-block text-left'}>
            <Menu.Button
                ref={refs.setReference}
                aria-label={label}
                className={
                    'flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors duration-150 hover:bg-white/10 hover:text-neutral-100'
                }
            >
                <EllipsisHorizontalIcon className={'h-5 w-5'} />
            </Menu.Button>
            <Transition
                as={Fragment}
                enter={'transition duration-100 ease-out'}
                enterFrom={'opacity-0 scale-95'}
                enterTo={'opacity-100 scale-100'}
                leave={'transition duration-75 ease-in'}
                leaveFrom={'opacity-100 scale-100'}
                leaveTo={'opacity-0 scale-95'}
            >
                <Menu.Items
                    ref={refs.setFloating}
                    style={{ position: strategy, top: y ?? 0, left: x ?? 0 }}
                    className={'glass-popover z-50 w-56 rounded-xl p-1 focus:outline-none'}
                >
                    {visible.map(action => (
                        <Menu.Item key={action.label}>
                            {({ active }) => (
                                <button
                                    type={'button'}
                                    onClick={action.onClick}
                                    className={classNames(
                                        'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm',
                                        action.danger ? 'text-red-300' : 'text-neutral-200',
                                        active && (action.danger ? 'bg-red-500/20' : 'bg-white/10'),
                                    )}
                                >
                                    <action.icon className={'h-4 w-4 shrink-0 opacity-80'} />
                                    {action.label}
                                </button>
                            )}
                        </Menu.Item>
                    ))}
                </Menu.Items>
            </Transition>
        </Menu>
    );
};

/* ------------------------------------------------------------------ Links between billing records */

/** Where each kind of billing-related record lives in the admin area. */
export const billingPaths = {
    order: (id: number) => `/admin/billing/orders/${id}`,
    customer: (userId: number) => `/admin/users/${userId}/billing`,
    server: (id: number) => `/admin/servers/${id}`,
    serverBilling: (id: number) => `/admin/servers/${id}/billing`,
    category: (id: number) => `/admin/billing/categories/${id}`,
    product: (categoryId: number, productId: number) => `/admin/billing/categories/${categoryId}/products/${productId}`,
};

const linkClass = 'text-neutral-200 transition-colors duration-150 hover:text-theme-primary';
const missingClass = 'text-neutral-500';

export const OrderLink = ({ id, className }: { id: number; className?: string }) => (
    <Link to={billingPaths.order(id)} className={classNames('font-mono', linkClass, className)}>
        #{id}
    </Link>
);

/** Links to the customer's Billing tab. */
export const CustomerLink = ({
    user,
    fallback,
    className,
}: {
    user: { id: number | null; username: string | null; email?: string | null } | null;
    fallback?: string | null;
    className?: string;
}) =>
    user?.id ? (
        <Link
            to={billingPaths.customer(user.id)}
            className={classNames(linkClass, className)}
            title={user.email ?? undefined}
        >
            {user.username ?? user.email}
        </Link>
    ) : (
        <span className={classNames(missingClass, className)}>{fallback ?? user?.username ?? 'Deleted user'}</span>
    );

export const ServerLink = ({
    server,
    billing,
    className,
}: {
    server: { id: number; name: string } | null;
    /** Link to the server's billing tab rather than its settings. */
    billing?: boolean;
    className?: string;
}) =>
    server ? (
        <Link
            to={billing ? billingPaths.serverBilling(server.id) : billingPaths.server(server.id)}
            className={classNames(linkClass, className)}
        >
            {server.name}
        </Link>
    ) : (
        <span className={classNames(missingClass, className)}>No server</span>
    );

export const ProductLink = ({
    product,
    withCategory,
    className,
}: {
    product: { id: number; name: string; category: { id: number; name: string } | null } | null;
    withCategory?: boolean;
    className?: string;
}) => {
    if (!product) return <span className={classNames(missingClass, className)}>Deleted product</span>;

    const label = withCategory && product.category ? `${product.category.name} · ${product.name}` : product.name;

    return product.category ? (
        <Link to={billingPaths.product(product.category.id, product.id)} className={classNames(linkClass, className)}>
            {label}
        </Link>
    ) : (
        <span className={className}>{label}</span>
    );
};
