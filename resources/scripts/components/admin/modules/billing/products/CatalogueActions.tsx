import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DocumentDuplicateIcon, PencilIcon, PlusIcon, ArrowsRightLeftIcon } from '@heroicons/react/24/outline';
import { duplicateCategory, duplicateProduct, getCategories, transferProduct } from '@/api/routes/admin/billing';
import type { Category, Product } from '@definitions/admin';
import { Dialog } from '@/elements/dialog';
import { Button } from '@/elements/button';
import Checkbox from '@/elements/inputs/Checkbox';
import Select from '@/elements/Select';
import Label from '@/elements/Label';
import FlashMessageRender from '@/elements/FlashMessageRender';
import useFlash from '@/plugins/useFlash';
import { RowActions } from '@admin/modules/billing/shared';

const FLASH_KEY = 'admin:billing:catalogue';

const productPath = (categoryId: number, productId: number) =>
    `/admin/billing/categories/${categoryId}/products/${productId}`;

/** Loads every category for the destination pickers. */
function useCategories(enabled: boolean) {
    const [categories, setCategories] = useState<Category[]>();

    useEffect(() => {
        if (enabled && !categories)
            getCategories()
                .then(setCategories)
                .catch(() => setCategories([]));
    }, [enabled]);

    return categories;
}

/* ------------------------------------------------------------------ Categories */

export const CategoryActions = ({ category }: { category: Category }) => {
    const navigate = useNavigate();
    const { clearFlashes, clearAndAddHttpError, addFlash } = useFlash();
    const [open, setOpen] = useState(false);
    const [withProducts, setWithProducts] = useState(true);
    const [loading, setLoading] = useState(false);
    const productCount = category.relationships.products?.length ?? 0;

    const submit = () => {
        clearFlashes(FLASH_KEY);
        setLoading(true);

        duplicateCategory(category.id, withProducts)
            .then(copy => {
                addFlash({
                    key: 'admin:billing',
                    type: 'success',
                    message: `Created "${copy.name}". It is hidden from customers until you make it visible.`,
                });
                navigate(`/admin/billing/categories/${copy.id}`);
            })
            .catch(error => {
                clearAndAddHttpError({ key: FLASH_KEY, error });
                setLoading(false);
            });
    };

    return (
        <>
            <Dialog
                open={open}
                onClose={() => setOpen(false)}
                title={`Duplicate ${category.name}`}
                description={'The copy starts hidden so you can review it before customers see it.'}
            >
                <FlashMessageRender byKey={FLASH_KEY} className={'mb-4'} />
                <label className={'flex cursor-pointer items-start gap-3 rounded-lg glass-inset p-3'}>
                    <Checkbox
                        checked={withProducts}
                        onChange={e => setWithProducts(e.currentTarget.checked)}
                        className={'mt-0.5'}
                    />
                    <span>
                        <span className={'block text-sm text-neutral-100'}>Copy its products too</span>
                        <span className={'block text-xs text-neutral-400'}>
                            {productCount === 0
                                ? 'This category has no products yet.'
                                : `${productCount} ${
                                      productCount === 1 ? 'product' : 'products'
                                  } will be copied with the same pricing and limits.`}
                        </span>
                    </span>
                </label>
                <Dialog.Footer>
                    <Button.Text onClick={() => setOpen(false)}>Cancel</Button.Text>
                    <Button onClick={submit} loading={loading}>
                        Duplicate
                    </Button>
                </Dialog.Footer>
            </Dialog>
            <RowActions
                label={`Actions for ${category.name}`}
                actions={[
                    {
                        label: 'Add product',
                        icon: PlusIcon,
                        onClick: () => navigate(`/admin/billing/categories/${category.id}/products/new`),
                    },
                    {
                        label: 'Edit category',
                        icon: PencilIcon,
                        onClick: () => navigate(`/admin/billing/categories/${category.id}`),
                    },
                    { label: 'Duplicate…', icon: DocumentDuplicateIcon, onClick: () => setOpen(true) },
                ]}
            />
        </>
    );
};

/* ------------------------------------------------------------------ Products */

type ProductDialog = 'duplicate' | 'transfer' | null;

export const ProductActions = ({
    categoryId,
    product,
    onChanged,
}: {
    categoryId: number;
    product: Product;
    /** Called after the product leaves this category, so the list can refresh. */
    onChanged: () => void;
}) => {
    const navigate = useNavigate();
    const { clearFlashes, clearAndAddHttpError, addFlash } = useFlash();
    const [dialog, setDialog] = useState<ProductDialog>(null);
    const [target, setTarget] = useState<number>(categoryId);
    const [loading, setLoading] = useState(false);
    const categories = useCategories(dialog !== null);

    const open = (which: ProductDialog) => {
        clearFlashes(FLASH_KEY);
        // Moving needs a different category; duplicating defaults to this one.
        setTarget(which === 'transfer' ? (categories?.find(c => c.id !== categoryId)?.id ?? 0) : categoryId);
        setDialog(which);
    };

    // Once categories load, pick a sensible default destination for a move.
    useEffect(() => {
        if (dialog === 'transfer' && !target && categories) {
            setTarget(categories.find(c => c.id !== categoryId)?.id ?? 0);
        }
    }, [categories, dialog]);

    const destinations =
        dialog === 'transfer' ? categories?.filter(category => category.id !== categoryId) : categories;

    const fail = (error: unknown) => {
        clearAndAddHttpError({ key: FLASH_KEY, error });
        setLoading(false);
    };

    const submit = () => {
        if (!target || !destinations?.length) return;

        clearFlashes(FLASH_KEY);
        setLoading(true);

        if (dialog === 'duplicate') {
            duplicateProduct(categoryId, product.id, target)
                .then(copy => {
                    addFlash({ key: 'admin:billing', type: 'success', message: `Created "${copy.name}".` });
                    navigate(productPath(target, copy.id));
                })
                .catch(fail);

            return;
        }

        transferProduct(categoryId, product.id, target)
            .then(() => {
                const name = categories?.find(c => c.id === target)?.name ?? 'the selected category';
                addFlash({ key: 'admin:billing', type: 'success', message: `Moved "${product.name}" to ${name}.` });
                setLoading(false);
                setDialog(null);
                onChanged();
            })
            .catch(fail);
    };

    return (
        <>
            <Dialog
                open={dialog !== null}
                onClose={() => setDialog(null)}
                title={dialog === 'transfer' ? `Move ${product.name}` : `Duplicate ${product.name}`}
                description={
                    dialog === 'transfer'
                        ? 'Servers already on this product keep renewing as normal. New purchases will deploy using the destination category’s game.'
                        : 'The copy keeps the same pricing and limits. You can edit it straight after.'
                }
            >
                <FlashMessageRender byKey={FLASH_KEY} className={'mb-4'} />
                <Label htmlFor={'catalogue-target'}>{dialog === 'transfer' ? 'Move to' : 'Copy into'}</Label>
                {!destinations ? (
                    <p className={'text-sm text-neutral-400'}>Loading categories…</p>
                ) : destinations.length === 0 ? (
                    <p className={'text-sm text-neutral-400'}>
                        Create another category first to move products into it.
                    </p>
                ) : (
                    <Select
                        id={'catalogue-target'}
                        value={target}
                        onChange={e => setTarget(Number(e.currentTarget.value))}
                    >
                        {destinations.map(category => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                                {category.id === categoryId ? ' (current)' : ''}
                                {category.visible ? '' : ' (hidden)'}
                            </option>
                        ))}
                    </Select>
                )}
                <Dialog.Footer>
                    <Button.Text onClick={() => setDialog(null)}>Cancel</Button.Text>
                    <Button onClick={submit} loading={loading} disabled={!target || !destinations?.length}>
                        {dialog === 'transfer' ? 'Move product' : 'Duplicate'}
                    </Button>
                </Dialog.Footer>
            </Dialog>
            <RowActions
                label={`Actions for ${product.name}`}
                actions={[
                    {
                        label: 'Edit product',
                        icon: PencilIcon,
                        onClick: () => navigate(productPath(categoryId, product.id)),
                    },
                    { label: 'Duplicate…', icon: DocumentDuplicateIcon, onClick: () => open('duplicate') },
                    { label: 'Move to category…', icon: ArrowsRightLeftIcon, onClick: () => open('transfer') },
                ]}
            />
        </>
    );
};
