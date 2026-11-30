import { useEffect, useMemo, useState } from 'react';
import classNames from 'classnames';
import { ArrowPathIcon, ArrowTopRightOnSquareIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { getProductTemplates, type ProductTemplate, type ProductTemplateList } from '@/api/routes/admin/billing';
import AdminContentBlock from '@/elements/AdminContentBlock';
import FlashMessageRender from '@/elements/FlashMessageRender';
import { Button } from '@/elements/button';
import Spinner from '@/elements/Spinner';
import useFlash from '@/plugins/useFlash';
import { EmptyState, SectionHeader, useMoney } from '@admin/modules/billing/shared';
import TemplateInstallDialog from './TemplateInstallDialog';
import { formatRange, formatSize, plural } from './format';

export const FLASH_KEY = 'admin:billing:templates';

const ALL = 'All';

const Badge = ({ tone, children }: { tone: 'neutral' | 'warning' | 'success'; children: string }) => (
    <span
        className={classNames('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1', {
            'bg-white/5 text-neutral-300 ring-white/10': tone === 'neutral',
            'bg-yellow-500/10 text-yellow-200 ring-yellow-500/30': tone === 'warning',
            'bg-green-500/10 text-green-300 ring-green-500/30': tone === 'success',
        })}
    >
        {children}
    </span>
);

const TemplateCard = ({ template, onOpen }: { template: ProductTemplate; onOpen: () => void }) => {
    const money = useMoney();
    const unmatched = template.categories.filter(c => !c.match).length;
    const installed = template.categories.length > 0 && template.categories.every(c => c.exists);

    return (
        <button
            type={'button'}
            onClick={onOpen}
            className={
                'glass group flex h-full flex-col rounded-xl p-4 text-left transition-colors duration-150 hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary'
            }
        >
            <div className={'flex items-start gap-3'}>
                {template.icon ? (
                    <img src={template.icon} alt={''} className={'h-11 w-11 shrink-0 rounded-lg'} />
                ) : (
                    <div className={'h-11 w-11 shrink-0 rounded-lg bg-white/10'} />
                )}
                <div className={'min-w-0 flex-1'}>
                    <h4 className={'truncate font-semibold text-neutral-50 group-hover:text-theme-primary'}>
                        {template.name}
                    </h4>
                    <div className={'mt-1 flex flex-wrap gap-1'}>
                        {installed && <Badge tone={'success'}>Installed</Badge>}
                        {unmatched > 0 && <Badge tone={'warning'}>Needs an egg</Badge>}
                        {template.tags.map(tag => (
                            <Badge key={tag} tone={'neutral'}>
                                {tag}
                            </Badge>
                        ))}
                    </div>
                </div>
            </div>
            {template.description && (
                <p className={'mt-3 line-clamp-3 text-sm text-neutral-400'}>{template.description}</p>
            )}
            <dl className={'mt-auto grid grid-cols-3 gap-2 pt-4 text-xs'}>
                <div>
                    <dt className={'text-neutral-500'}>Plans</dt>
                    <dd className={'text-neutral-200'}>
                        {template.product_count}
                        {template.categories.length > 1 && (
                            <span className={'text-neutral-500'}> · {plural(template.categories.length, 'cat.')}</span>
                        )}
                    </dd>
                </div>
                <div>
                    <dt className={'text-neutral-500'}>Memory</dt>
                    <dd className={'text-neutral-200'}>
                        {formatRange(template.memory.min, template.memory.max, formatSize)}
                    </dd>
                </div>
                <div>
                    <dt className={'text-neutral-500'}>Monthly</dt>
                    <dd className={'text-neutral-200'}>{formatRange(template.price.min, template.price.max, money)}</dd>
                </div>
            </dl>
        </button>
    );
};

export default () => {
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const [list, setList] = useState<ProductTemplateList>();
    const [loading, setLoading] = useState(true);
    const [group, setGroup] = useState(ALL);
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState<ProductTemplate | null>(null);

    const load = (refresh = false) => {
        clearFlashes(FLASH_KEY);
        setLoading(true);

        getProductTemplates(refresh)
            .then(setList)
            .catch(error => clearAndAddHttpError({ key: FLASH_KEY, error }))
            .finally(() => setLoading(false));
    };

    useEffect(() => load(), []);

    const groups = useMemo(() => [ALL, ...new Set(list?.templates.map(t => t.group) ?? [])], [list]);

    const visible = useMemo(() => {
        const query = search.trim().toLowerCase();

        return (list?.templates ?? []).filter(
            t =>
                (group === ALL || t.group === group) &&
                (!query ||
                    [t.name, t.description ?? '', ...t.tags, ...t.categories.map(c => c.name)]
                        .join(' ')
                        .toLowerCase()
                        .includes(query)),
        );
    }, [list, group, search]);

    return (
        <AdminContentBlock title={'Product Templates'}>
            <SectionHeader
                title={'Product templates'}
                description={
                    'Ready-made categories and plans for the games that ship with the Panel. Installed categories start hidden so you can check prices first.'
                }
                actions={
                    <>
                        {list?.source.repository && (
                            <a
                                href={list.source.repository}
                                target={'_blank'}
                                rel={'noreferrer'}
                                className={
                                    'inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-theme-primary'
                                }
                            >
                                Repository <ArrowTopRightOnSquareIcon className={'h-4 w-4'} />
                            </a>
                        )}
                        <Button.Text onClick={() => load(true)} disabled={loading}>
                            <ArrowPathIcon className={classNames('mr-1 h-4 w-4', loading && 'animate-spin')} />
                            Refresh
                        </Button.Text>
                    </>
                }
            />
            <FlashMessageRender byKey={FLASH_KEY} className={'mb-4'} />

            {list && (
                <div className={'mb-4 flex flex-wrap items-center justify-between gap-3'}>
                    <div className={'flex flex-wrap gap-2'} role={'group'} aria-label={'Filter by game'}>
                        {groups.map(name => (
                            <button
                                key={name}
                                type={'button'}
                                aria-pressed={group === name}
                                onClick={() => setGroup(name)}
                                className={
                                    group === name
                                        ? 'rounded-lg bg-theme-primary/20 px-3 py-1.5 text-xs text-neutral-50 ring-1 ring-theme-primary/40'
                                        : 'rounded-lg bg-white/5 px-3 py-1.5 text-xs text-neutral-300 ring-1 ring-white/10 hover:bg-white/10'
                                }
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                    <label className={'relative w-full sm:w-64'}>
                        <span className={'sr-only'}>Search templates</span>
                        <MagnifyingGlassIcon
                            className={
                                'pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500'
                            }
                        />
                        <input
                            type={'search'}
                            value={search}
                            onChange={e => setSearch(e.currentTarget.value)}
                            placeholder={'Search templates'}
                            className={
                                'w-full rounded-lg border-2 border-white/10 bg-black/20 py-2 pl-9 pr-3 text-sm text-neutral-200 outline-none transition-colors hover:border-white/20 focus:border-theme-primary'
                            }
                        />
                    </label>
                </div>
            )}

            {!list ? (
                loading ? (
                    <Spinner centered />
                ) : (
                    <EmptyState>The template repository could not be loaded. Try refreshing.</EmptyState>
                )
            ) : visible.length === 0 ? (
                <EmptyState>No templates match your search.</EmptyState>
            ) : (
                <div className={'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'}>
                    {visible.map(template => (
                        <TemplateCard key={template.id} template={template} onOpen={() => setSelected(template)} />
                    ))}
                </div>
            )}

            {list && (
                <p className={'mt-6 text-xs text-neutral-500'}>
                    Templates are loaded from <code className={'text-neutral-400'}>{list.source.url}</code>. Set{' '}
                    <code className={'text-neutral-400'}>BILLING_TEMPLATES_URL</code> to use your own repository.
                </p>
            )}

            {selected && (
                <TemplateInstallDialog
                    template={selected}
                    onClose={() => setSelected(null)}
                    onInstalled={() => load()}
                />
            )}
        </AdminContentBlock>
    );
};
