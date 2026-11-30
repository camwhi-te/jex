import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Egg, Nest } from '@definitions/admin';
import {
    getProductTemplate,
    installProductTemplate,
    type ProductTemplate,
    type ProductTemplateDetail,
} from '@/api/routes/admin/billing';
import { searchNests } from '@/api/routes/admin/nests';
import { searchEggs } from '@/api/routes/admin/eggs';
import { Dialog } from '@/elements/dialog';
import { Button } from '@/elements/button';
import Checkbox from '@/elements/inputs/Checkbox';
import Select from '@/elements/Select';
import Label from '@/elements/Label';
import Spinner from '@/elements/Spinner';
import FlashMessageRender from '@/elements/FlashMessageRender';
import useFlash from '@/plugins/useFlash';
import { useMoney } from '@admin/modules/billing/shared';
import { formatSize, plural } from './format';

const FLASH_KEY = 'admin:billing:templates:install';

type Target = { nestId: number; eggId: number | null };

/** Encodes a nest/egg pair as a single <select> value. */
const encode = (target: Target | null | undefined) => (target ? `${target.nestId}:${target.eggId ?? ''}` : '');
const decode = (value: string): Target | null => {
    if (!value) return null;
    const [nest, egg] = value.split(':');

    return { nestId: Number(nest), eggId: egg ? Number(egg) : null };
};

/** Loads every nest with its eggs, for the "Deploys to" pickers. */
function useNestsWithEggs() {
    const [nests, setNests] = useState<(Nest & { eggs: Egg[] })[]>();

    useEffect(() => {
        searchNests({})
            .then(nests => Promise.all(nests.map(nest => searchEggs(nest.id, {}).then(eggs => ({ ...nest, eggs })))))
            .then(setNests)
            .catch(() => setNests([]));
    }, []);

    return nests;
}

interface Props {
    template: ProductTemplate;
    onClose: () => void;
    onInstalled: () => void;
}

export default ({ template, onClose, onInstalled }: Props) => {
    const navigate = useNavigate();
    const money = useMoney();
    const { clearFlashes, clearAndAddHttpError, addFlash } = useFlash();
    const nests = useNestsWithEggs();

    const [detail, setDetail] = useState<ProductTemplateDetail>();
    const [targets, setTargets] = useState<Record<string, Target | null>>({});
    const [visible, setVisible] = useState(false);
    const [skipDuplicates, setSkipDuplicates] = useState(true);
    const [installing, setInstalling] = useState(false);

    useEffect(() => {
        clearFlashes(FLASH_KEY);

        getProductTemplate(template.id)
            .then(data => {
                setDetail(data);
                setTargets(
                    Object.fromEntries(
                        data.categories.map(c => [
                            c.uuid,
                            c.match ? { nestId: c.match.nest_id, eggId: c.match.egg_id } : null,
                        ]),
                    ),
                );
            })
            .catch(error => clearAndAddHttpError({ key: FLASH_KEY, error }));
    }, [template.id]);

    // An existing category keeps its own egg when duplicates are skipped, so it needs no target.
    const needsTarget = (uuid: string) => {
        const category = detail?.categories.find(c => c.uuid === uuid);

        return !(skipDuplicates && category?.exists);
    };

    const missing = detail?.categories.filter(c => needsTarget(c.uuid) && !targets[c.uuid]) ?? [];

    const productsByCategory = useMemo(() => {
        const map: Record<string, ProductTemplateDetail['products']> = {};
        detail?.products.forEach(p => (map[p.category_uuid] ??= []).push(p));

        return map;
    }, [detail]);

    const submit = () => {
        clearFlashes(FLASH_KEY);
        setInstalling(true);

        const categories = Object.fromEntries(
            Object.entries(targets).filter((entry): entry is [string, Target] => !!entry[1] && needsTarget(entry[0])),
        );

        installProductTemplate(template.id, { visible, ignoreDuplicates: skipDuplicates, categories })
            .then(created => {
                addFlash({
                    key: 'admin:billing',
                    type: created.products || created.categories ? 'success' : 'info',
                    message:
                        created.products || created.categories
                            ? `Installed "${template.name}": ${plural(created.categories, 'new category')} and ${plural(
                                  created.products,
                                  'product',
                              )}.${visible ? '' : ' New categories are hidden until you make them visible.'}`
                            : `Nothing new to install from "${template.name}". Everything in it already exists.`,
                });
                onInstalled();
                navigate('/admin/billing/categories');
            })
            .catch(error => {
                clearAndAddHttpError({ key: FLASH_KEY, error });
                setInstalling(false);
            });
    };

    return (
        <Dialog
            open
            onClose={onClose}
            title={template.name}
            description={template.description ?? undefined}
            size={'lg'}
        >
            <FlashMessageRender byKey={FLASH_KEY} className={'mb-4'} />

            {!detail ? (
                <div className={'py-10'}>
                    <Spinner centered />
                </div>
            ) : (
                <div className={'space-y-5'}>
                    {detail.categories.map(category => {
                        const products = productsByCategory[category.uuid] ?? [];
                        const locked = !needsTarget(category.uuid);

                        return (
                            <section key={category.uuid} className={'rounded-xl glass-inset p-4'}>
                                <div className={'flex flex-wrap items-start justify-between gap-4'}>
                                    <div className={'flex min-w-0 items-center gap-3'}>
                                        {category.icon && (
                                            <img src={category.icon} alt={''} className={'h-9 w-9 rounded-lg'} />
                                        )}
                                        <div className={'min-w-0'}>
                                            <h4 className={'font-semibold text-neutral-50'}>{category.name}</h4>
                                            <p className={'text-xs text-neutral-400'}>
                                                {plural(products.length, 'plan')}
                                                {category.exists &&
                                                    (skipDuplicates
                                                        ? ' · already exists, missing plans will be added to it'
                                                        : ' · a category with this name already exists')}
                                            </p>
                                        </div>
                                    </div>
                                    <div className={'w-full sm:w-72'}>
                                        <Label htmlFor={`target-${category.uuid}`}>Deploys to</Label>
                                        <Select
                                            id={`target-${category.uuid}`}
                                            value={encode(targets[category.uuid])}
                                            disabled={locked || !nests}
                                            onChange={e =>
                                                setTargets(t => ({
                                                    ...t,
                                                    [category.uuid]: decode(e.currentTarget.value),
                                                }))
                                            }
                                        >
                                            <option value={''} disabled>
                                                {nests ? 'Choose a nest or egg…' : 'Loading…'}
                                            </option>
                                            {nests?.map(nest => (
                                                <optgroup key={nest.id} label={nest.name}>
                                                    <option value={encode({ nestId: nest.id, eggId: null })}>
                                                        Any {nest.name} egg (customer chooses)
                                                    </option>
                                                    {nest.eggs.map(egg => (
                                                        <option
                                                            key={egg.id}
                                                            value={encode({ nestId: nest.id, eggId: egg.id })}
                                                        >
                                                            {egg.name}
                                                        </option>
                                                    ))}
                                                </optgroup>
                                            ))}
                                        </Select>
                                        {!category.match && category.egg_reference && !locked && (
                                            <p className={'mt-1 text-xs text-yellow-200'}>
                                                This template was made for{' '}
                                                {category.egg_reference.egg
                                                    ? `the ${category.egg_reference.egg} egg`
                                                    : `the ${category.egg_reference.nest} nest`}
                                                , which isn&apos;t on this Panel. Pick where it should deploy.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className={'mt-4 overflow-x-auto'}>
                                    <table className={'w-full min-w-[36rem] text-left text-sm'}>
                                        <thead className={'text-xs text-neutral-500'}>
                                            <tr>
                                                <th className={'py-1.5 pr-3 font-medium'}>Plan</th>
                                                <th className={'py-1.5 pr-3 font-medium'}>Memory</th>
                                                <th className={'py-1.5 pr-3 font-medium'}>CPU</th>
                                                <th className={'py-1.5 pr-3 font-medium'}>Disk</th>
                                                <th
                                                    className={'py-1.5 pr-3 font-medium'}
                                                    title={'Backups / databases / ports'}
                                                >
                                                    Extras
                                                </th>
                                                <th className={'py-1.5 pr-3 text-right font-medium'}>Monthly</th>
                                                <th className={'py-1.5 text-right font-medium'}>Yearly</th>
                                            </tr>
                                        </thead>
                                        <tbody className={'divide-y divide-white/5 text-neutral-300'}>
                                            {products.map(product => (
                                                <tr key={product.name} title={product.description ?? undefined}>
                                                    <td className={'py-1.5 pr-3'}>
                                                        <span className={'flex items-center gap-2'}>
                                                            {product.icon && (
                                                                <img
                                                                    src={product.icon}
                                                                    alt={''}
                                                                    className={'h-6 w-6 rounded'}
                                                                    loading={'lazy'}
                                                                />
                                                            )}
                                                            <span className={'text-neutral-100'}>{product.name}</span>
                                                        </span>
                                                    </td>
                                                    <td className={'py-1.5 pr-3'}>
                                                        {formatSize(product.limits.memory)}
                                                    </td>
                                                    <td className={'py-1.5 pr-3'}>{product.limits.cpu}%</td>
                                                    <td className={'py-1.5 pr-3'}>{formatSize(product.limits.disk)}</td>
                                                    <td className={'py-1.5 pr-3 text-neutral-400'}>
                                                        {product.limits.backup} / {product.limits.database} /{' '}
                                                        {product.limits.allocation}
                                                    </td>
                                                    <td className={'py-1.5 pr-3 text-right text-neutral-100'}>
                                                        {money(product.price)}
                                                    </td>
                                                    <td className={'py-1.5 text-right'}>
                                                        {product.yearly_price !== null
                                                            ? money(product.yearly_price)
                                                            : '—'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        );
                    })}

                    <div className={'space-y-3'}>
                        <label className={'flex cursor-pointer items-start gap-3'}>
                            <Checkbox
                                checked={skipDuplicates}
                                onChange={e => setSkipDuplicates(e.currentTarget.checked)}
                                className={'mt-0.5'}
                            />
                            <span>
                                <span className={'block text-sm text-neutral-100'}>
                                    Skip anything that already exists
                                </span>
                                <span className={'block text-xs text-neutral-400'}>
                                    Categories and plans with the same name are left alone, so installing twice is safe.
                                </span>
                            </span>
                        </label>
                        <label className={'flex cursor-pointer items-start gap-3'}>
                            <Checkbox
                                checked={visible}
                                onChange={e => setVisible(e.currentTarget.checked)}
                                className={'mt-0.5'}
                            />
                            <span>
                                <span className={'block text-sm text-neutral-100'}>
                                    Show to customers straight away
                                </span>
                                <span className={'block text-xs text-neutral-400'}>
                                    Leave this off to review prices first. Prices are charged in your Panel&apos;s
                                    currency.
                                </span>
                            </span>
                        </label>
                    </div>
                </div>
            )}

            <Dialog.Footer>
                <Button.Text onClick={onClose}>Cancel</Button.Text>
                <Button onClick={submit} loading={installing} disabled={!detail || missing.length > 0}>
                    {missing.length > 0
                        ? `Choose where ${plural(missing.length, 'category')} deploy${missing.length === 1 ? 's' : ''}`
                        : `Install ${plural(detail?.products.length ?? 0, 'plan')}`}
                </Button>
            </Dialog.Footer>
        </Dialog>
    );
};
