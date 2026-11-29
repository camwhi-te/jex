import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames';
import {
    ArchiveBoxIcon,
    CpuChipIcon,
    CircleStackIcon,
    GlobeAltIcon,
    ServerIcon,
    ShoppingBagIcon,
    SparklesIcon,
} from '@heroicons/react/24/outline';
import { CheckIcon } from '@heroicons/react/20/solid';
import PageContentBlock from '@/elements/PageContentBlock';
import { Button } from '@/elements/button';
import { useStoreState } from '@/state/hooks';
import { getProducts } from '@/api/routes/account/billing/products';
import { getCategories } from '@/api/routes/account/billing/categories';
import type { Category, Product } from '@definitions/account/billing';
import Money from '@/elements/billing/Money';
import { BillingCycle, offersYearly, priceFor, yearlySavings } from '@/lib/billing';

const gib = (mb: number) => (mb <= 0 ? 'Unlimited' : `${+(mb / 1024).toFixed(1)} GB`);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The paid product with the lowest price per GB of memory: an honest "best value" marker. */
function bestValue(products: Product[]): number | null {
    const paid = products.filter(p => p.price > 0 && p.limits.memory > 0);
    if (paid.length < 2) return null;

    return paid.reduce((best, p) => (p.price / p.limits.memory < best.price / best.limits.memory ? p : best)).id;
}

const Spec = ({ icon: Icon, children }: { icon: ComponentType<{ className?: string }>; children: ReactNode }) => (
    <li className={'flex items-center gap-2.5 text-sm text-neutral-300'}>
        <Icon className={'h-4 w-4 shrink-0 text-neutral-500'} aria-hidden />
        {children}
    </li>
);

const PlanCard = ({ product, cycle, highlight }: { product: Product; cycle: BillingCycle; highlight: boolean }) => {
    const yearly = cycle === 'yearly' && offersYearly(product);
    const price = priceFor(product, yearly ? 'yearly' : 'monthly');
    const savings = yearlySavings(product);
    const free = product.price <= 0;

    return (
        <article
            className={classNames(
                'glass glass-hover relative flex flex-col rounded-2xl p-6',
                highlight && 'ring-2 ring-theme-primary',
            )}
        >
            {highlight && (
                <span
                    className={
                        'absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-theme-primary px-3 py-1 text-xs font-semibold text-white shadow-lg'
                    }
                >
                    <SparklesIcon className={'h-3.5 w-3.5'} /> Best value
                </span>
            )}

            <div className={'flex items-center gap-3'}>
                <span className={'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-theme-primary/20'}>
                    {product.icon ? (
                        <img src={product.icon} alt={''} className={'h-7 w-7 object-contain'} />
                    ) : (
                        <ShoppingBagIcon className={'h-6 w-6 text-theme-primary'} />
                    )}
                </span>
                <div className={'min-w-0'}>
                    <h3 className={'truncate text-lg font-semibold text-neutral-50'}>{product.name}</h3>
                    {product.description && (
                        <p className={'truncate text-sm text-neutral-400'}>{product.description}</p>
                    )}
                </div>
            </div>

            <div className={'mt-6'}>
                {free ? (
                    <p className={'text-4xl font-bold tracking-tight text-neutral-50'}>Free</p>
                ) : (
                    <p className={'flex items-baseline gap-1'}>
                        <Money value={price} className={'text-4xl font-bold tracking-tight text-neutral-50'} />
                        <span className={'text-sm text-neutral-400'}>/{yearly ? 'year' : 'month'}</span>
                    </p>
                )}
                <p className={'mt-1 h-5 text-sm text-neutral-400'}>
                    {free ? (
                        'One per account'
                    ) : yearly ? (
                        <>
                            ≈ <Money value={price / 12} /> per month
                            {savings > 0 && <span className={'ml-1.5 text-[#53c556]'}>· save {savings}%</span>}
                        </>
                    ) : offersYearly(product) && savings > 0 ? (
                        <>Save {savings}% with yearly billing</>
                    ) : null}
                </p>
            </div>

            <ul className={'mt-6 space-y-2.5 border-t border-white/10 pt-6'}>
                <Spec icon={ServerIcon}>
                    <span>
                        <strong className={'font-semibold text-neutral-100'}>{gib(product.limits.memory)}</strong>{' '}
                        memory
                    </span>
                </Spec>
                <Spec icon={ArchiveBoxIcon}>
                    <span>
                        <strong className={'font-semibold text-neutral-100'}>{gib(product.limits.disk)}</strong> storage
                    </span>
                </Spec>
                <Spec icon={CpuChipIcon}>
                    {product.limits.cpu <= 0
                        ? 'Unlimited CPU'
                        : `${product.limits.cpu}% CPU (${+(product.limits.cpu / 100).toFixed(1)} cores)`}
                </Spec>
                <Spec icon={GlobeAltIcon}>{plural(product.limits.allocation, 'network port')}</Spec>
                {product.limits.backup > 0 && <Spec icon={CheckIcon}>{plural(product.limits.backup, 'backup')}</Spec>}
                {product.limits.database > 0 && (
                    <Spec icon={CircleStackIcon}>{plural(product.limits.database, 'database')}</Spec>
                )}
            </ul>

            <div className={'mt-auto pt-6'}>
                <Link to={`/account/billing/order/${product.id}${yearly ? '?cycle=yearly' : ''}`} className={'block'}>
                    {highlight ? (
                        <Button size={Button.Sizes.Large} className={'w-full'}>
                            Choose plan
                        </Button>
                    ) : (
                        <Button.Text size={Button.Sizes.Large} className={'w-full'}>
                            {free ? 'Claim free server' : 'Choose plan'}
                        </Button.Text>
                    )}
                </Link>
            </div>
        </article>
    );
};

const SkeletonCards = () => (
    <div className={'grid animate-pulse gap-6 md:grid-cols-2 xl:grid-cols-3'} aria-busy aria-label={'Loading plans'}>
        {[0, 1, 2].map(i => (
            <div key={i} className={'glass h-[26rem] rounded-2xl'} />
        ))}
    </div>
);

export default () => {
    const settings = useStoreState(s => s.everest.data!.billing);
    const [categories, setCategories] = useState<Category[]>();
    const [categoryId, setCategoryId] = useState<string>();
    const [products, setProducts] = useState<Record<string, Product[]>>({});
    const [cycle, setCycle] = useState<BillingCycle>('monthly');

    useEffect(() => {
        getCategories()
            .then(data => {
                setCategories(data);
                if (data[0]) setCategoryId(String(data[0].id));
            })
            .catch(() => setCategories([]));
    }, []);

    useEffect(() => {
        if (!categoryId || products[categoryId]) return;

        getProducts(Number(categoryId))
            .then(data => setProducts(current => ({ ...current, [categoryId]: data })))
            .catch(() => setProducts(current => ({ ...current, [categoryId]: [] })));
    }, [categoryId]);

    const current = categoryId ? products[categoryId] : undefined;
    const category = categories?.find(c => String(c.id) === categoryId);
    const best = useMemo(() => (current ? bestValue(current) : null), [current]);
    const maxSavings = current ? Math.max(0, ...current.map(yearlySavings)) : 0;
    const anyYearly = current?.some(offersYearly) ?? false;

    if (!settings.keys.secret) {
        return (
            <PageContentBlock title={'Store'}>
                <div className={'glass mx-auto mt-16 max-w-lg rounded-2xl p-8 text-center'}>
                    <p className={'text-lg font-semibold text-neutral-100'}>The store is temporarily unavailable</p>
                    <p className={'mt-2 text-sm text-neutral-400'}>
                        We&apos;re finishing some configuration. Please check back shortly.
                    </p>
                </div>
            </PageContentBlock>
        );
    }

    return (
        <PageContentBlock title={'Store'}>
            <header className={'mb-8 mt-4 flex flex-wrap items-end justify-between gap-6'}>
                <div>
                    <h1 className={'text-3xl font-bold text-neutral-50 lg:text-4xl'}>Choose your server</h1>
                    <p className={'mt-2 max-w-xl text-neutral-400'}>
                        Pick a game, choose a plan, and your server is deployed the moment payment completes.
                    </p>
                </div>
                {anyYearly && (
                    <div
                        className={'glass inline-flex rounded-xl p-1'}
                        role={'radiogroup'}
                        aria-label={'Billing cycle'}
                    >
                        {(['monthly', 'yearly'] as const).map(option => (
                            <button
                                key={option}
                                type={'button'}
                                role={'radio'}
                                aria-checked={cycle === option}
                                onClick={() => setCycle(option)}
                                className={classNames(
                                    'rounded-lg px-4 py-2 text-sm font-medium capitalize transition-colors duration-150',
                                    cycle === option
                                        ? 'bg-theme-primary text-white shadow'
                                        : 'text-neutral-400 hover:text-neutral-100',
                                )}
                            >
                                {option}
                                {option === 'yearly' && maxSavings > 0 && (
                                    <span
                                        className={classNames(
                                            'ml-2 rounded-full px-1.5 py-0.5 text-xs',
                                            cycle === 'yearly' ? 'bg-white/20' : 'bg-[#0aac23]/20 text-[#53c556]',
                                        )}
                                    >
                                        −{maxSavings}%
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                )}
            </header>

            {categories && categories.length === 0 ? (
                <div className={'glass rounded-2xl p-10 text-center text-neutral-400'}>
                    No products are available right now. Please check back soon.
                </div>
            ) : (
                <>
                    <nav className={'-mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1'} aria-label={'Games'}>
                        {(categories ?? []).map(cat => {
                            const active = String(cat.id) === categoryId;

                            return (
                                <button
                                    key={cat.id}
                                    type={'button'}
                                    aria-current={active ? 'page' : undefined}
                                    onClick={() => setCategoryId(String(cat.id))}
                                    className={classNames(
                                        'flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-150',
                                        active
                                            ? 'bg-theme-primary/20 text-neutral-50 ring-1 ring-theme-primary/50'
                                            : 'glass-row text-neutral-400 hover:text-neutral-100',
                                    )}
                                >
                                    {cat.icon ? (
                                        <img src={cat.icon} alt={''} className={'h-5 w-5 rounded object-cover'} />
                                    ) : (
                                        <ShoppingBagIcon className={'h-4 w-4'} />
                                    )}
                                    {cat.name}
                                </button>
                            );
                        })}
                    </nav>

                    {category?.description && <p className={'mb-6 text-sm text-neutral-400'}>{category.description}</p>}

                    {!current ? (
                        <SkeletonCards />
                    ) : current.length === 0 ? (
                        <div className={'glass rounded-2xl p-10 text-center text-neutral-400'}>
                            There are no plans in this category yet.
                        </div>
                    ) : (
                        <div className={'grid gap-6 pt-3 md:grid-cols-2 xl:grid-cols-3'}>
                            {current.map(product => (
                                <PlanCard
                                    key={product.id}
                                    product={product}
                                    cycle={cycle}
                                    highlight={product.id === best}
                                />
                            ))}
                        </div>
                    )}

                    <p className={'mt-8 text-center text-xs text-neutral-500'}>
                        Prices in {settings.currency.code.toUpperCase()}. By ordering you agree to our{' '}
                        <a href={settings.links.terms} className={'underline hover:text-neutral-300'}>
                            Terms of Service
                        </a>{' '}
                        and{' '}
                        <a href={settings.links.privacy} className={'underline hover:text-neutral-300'}>
                            Privacy Policy
                        </a>
                        .
                    </p>
                </>
            )}
        </PageContentBlock>
    );
};
