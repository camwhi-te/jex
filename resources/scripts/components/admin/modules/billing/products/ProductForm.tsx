import { useEffect, useRef, useState } from 'react';
import type { FormikHelpers } from 'formik';
import { Form, Formik } from 'formik';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { object, string, number } from 'yup';
import { faBell, faMicrochip, faPuzzlePiece } from '@fortawesome/free-solid-svg-icons';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import Field, { FieldRow } from '@/elements/Field';
import AdminContentBlock from '@/elements/AdminContentBlock';
import AdminBox from '@/elements/AdminBox';
import { Button } from '@/elements/button';
import { Alert } from '@/elements/alert';
import FlashMessageRender from '@/elements/FlashMessageRender';
import useFlash from '@/plugins/useFlash';
import { useStoreState } from '@/state/hooks';
import { createProduct, getCategory, updateProduct, type ProductValues } from '@/api/routes/admin/billing';
import type { Category, Product } from '@definitions/admin';
import { SectionHeader, useMoney } from '@admin/modules/billing/shared';
import ProductDeleteButton from './ProductDeleteButton';

const FLASH_KEY = 'admin:billing:product:create';

/** One-click starting points for the resource limits (memory/disk in MB). */
const PRESETS = [
    { label: 'Small', cpu: 100, memory: 2048, disk: 10240 },
    { label: 'Medium', cpu: 200, memory: 4096, disk: 20480 },
    { label: 'Large', cpu: 300, memory: 8192, disk: 40960 },
    { label: 'Extra large', cpu: 400, memory: 16384, disk: 81920 },
];

const blankToNull = (value: unknown, original: unknown) => (original === '' ? null : value);

export default ({ product }: { product?: Product }) => {
    const navigate = useNavigate();
    const params = useParams<'id'>();
    const categoryId = Number(params.id);
    const money = useMoney();
    const currency = useStoreState(s => s.everest.data!.billing.currency.code);
    const [category, setCategory] = useState<Category>();
    const addAnother = useRef(false);
    const { clearFlashes, clearAndAddHttpError, addFlash } = useFlash();

    useEffect(() => {
        getCategory(categoryId).then(setCategory);
    }, [categoryId]);

    const categoryPath = `/admin/billing/categories/${categoryId}`;

    const submit = (values: ProductValues, { setSubmitting, resetForm }: FormikHelpers<ProductValues>) => {
        clearFlashes(FLASH_KEY);

        const request = product ? updateProduct(categoryId, product.id, values) : createProduct(categoryId, values);

        request
            .then(() => {
                setSubmitting(false);

                if (!product && addAnother.current) {
                    addFlash({
                        key: FLASH_KEY,
                        type: 'success',
                        message: `Created "${values.name}". Add the next one below.`,
                    });
                    // Keep the resource limits: the next product is usually the next tier up.
                    resetForm({
                        values: {
                            ...values,
                            name: '',
                            description: '',
                            icon: undefined,
                            price: '' as unknown as number,
                            yearlyPrice: '',
                        },
                    });
                    window.scrollTo({ top: 0, behavior: 'smooth' });

                    return;
                }

                addFlash({
                    key: 'admin:billing',
                    type: 'success',
                    message: product ? `Saved "${values.name}".` : `Created "${values.name}".`,
                });
                navigate(categoryPath);
            })
            .catch(error => {
                setSubmitting(false);
                clearAndAddHttpError({ key: FLASH_KEY, error });
            })
            .finally(() => (addAnother.current = false));
    };

    return (
        <AdminContentBlock title={product ? 'Edit Product' : 'New Product'}>
            <div className={'mb-4'}>
                <Link
                    to={categoryPath}
                    className={'inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-theme-primary'}
                >
                    <ArrowLeftIcon className={'h-4 w-4'} />
                    {category?.name ?? 'Back to category'}
                </Link>
            </div>
            <SectionHeader
                title={product ? product.name : 'New product'}
                description={
                    product
                        ? `Changes apply to new orders and renewals. ${product.uuid}`
                        : `Set the price and resources customers get${category ? ` in ${category.name}` : ''}.`
                }
            />
            <FlashMessageRender byKey={FLASH_KEY} className={'mb-4'} />
            <Formik
                onSubmit={submit}
                initialValues={{
                    categoryUuid: category?.uuid ?? '',
                    name: product?.name ?? '',
                    icon: product?.icon ?? undefined,
                    // @ts-expect-error the form edits the price as text
                    price: product?.price?.toString() ?? '',
                    yearlyPrice: product?.yearlyPrice?.toString() ?? '',
                    description: product?.description ?? '',
                    limits: {
                        cpu: product?.limits.cpu ?? 100,
                        memory: product?.limits.memory ?? 2048,
                        disk: product?.limits.disk ?? 10240,
                        backup: product?.limits.backup ?? 1,
                        database: product?.limits.database ?? 0,
                        allocation: product?.limits.allocation ?? 1,
                    },
                }}
                validationSchema={object().shape({
                    name: string().required('Give the product a name').max(191).min(3),
                    icon: string().transform(blankToNull).nullable().max(191).min(3),
                    price: number()
                        .typeError('Price must be a number')
                        .required('Set a monthly price')
                        .min(0, 'Price cannot be negative'),
                    yearlyPrice: number()
                        .transform(blankToNull)
                        .nullable()
                        .typeError('Yearly price must be a number')
                        .moreThan(0, 'Yearly price must be greater than zero'),
                    description: string().transform(blankToNull).nullable().max(191).min(3),
                    limits: object().shape({
                        cpu: number().required().min(10),
                        memory: number().required().min(128),
                        disk: number().required().min(128),
                        backup: number().required().min(0),
                        database: number().required().min(0),
                        allocation: number().required().min(1),
                    }),
                })}
            >
                {({ values, isSubmitting, isValid, handleChange, setFieldValue, submitForm }) => {
                    const price = Number(values.price);
                    const suggestedYearly = price > 0 ? Math.round(price * 10 * 100) / 100 : null;

                    return (
                        <Form>
                            <div className={'grid grid-cols-1 gap-4 lg:grid-cols-2'}>
                                <div className={'flex flex-col gap-4'}>
                                    <AdminBox title={'Details'} icon={faPuzzlePiece}>
                                        <FieldRow>
                                            <Field
                                                id={'name'}
                                                name={'name'}
                                                label={'Name'}
                                                placeholder={'e.g. Starter'}
                                                description={'Shown to customers on the store.'}
                                            />
                                            <Field
                                                id={'description'}
                                                name={'description'}
                                                label={'Tagline (optional)'}
                                                placeholder={'e.g. Perfect for small groups'}
                                                description={'A short line under the name.'}
                                            />
                                            <Field
                                                id={'icon'}
                                                name={'icon'}
                                                label={'Icon URL (optional)'}
                                                placeholder={'https://…'}
                                                description={'An image shown next to the product.'}
                                            />
                                        </FieldRow>
                                    </AdminBox>
                                    <AdminBox title={'Pricing'} icon={faBell}>
                                        <FieldRow>
                                            <Field
                                                id={'price'}
                                                name={'price'}
                                                onChange={handleChange}
                                                label={`Monthly price (${currency})`}
                                                placeholder={'9.99'}
                                                inputMode={'decimal'}
                                                description={'Use 0 for a free product.'}
                                            />
                                            <Field
                                                id={'yearlyPrice'}
                                                name={'yearlyPrice'}
                                                onChange={handleChange}
                                                label={`Yearly price (${currency}, optional)`}
                                                placeholder={
                                                    suggestedYearly ? suggestedYearly.toFixed(2) : 'Monthly only'
                                                }
                                                inputMode={'decimal'}
                                                description={'Leave empty to only offer monthly billing.'}
                                            />
                                        </FieldRow>
                                        {suggestedYearly !== null && values.yearlyPrice === '' && (
                                            <button
                                                type={'button'}
                                                onClick={() => setFieldValue('yearlyPrice', suggestedYearly.toFixed(2))}
                                                className={
                                                    'rounded-lg bg-white/5 px-3 py-1.5 text-xs text-neutral-300 ring-1 ring-white/10 transition-colors duration-150 hover:bg-theme-primary/20 hover:text-neutral-50'
                                                }
                                            >
                                                Offer yearly with 2 months free ({money(suggestedYearly)})
                                            </button>
                                        )}
                                        {price === 0 && String(values.price) !== '' && (
                                            <Alert type={'warning'} className={'mt-4'}>
                                                This product is free. Each user can only claim it once, and free
                                                products always renew monthly
                                                {values.yearlyPrice !== ''
                                                    ? ', so the yearly price will be ignored'
                                                    : ''}
                                                .
                                            </Alert>
                                        )}
                                        {price > 0 && Number(values.yearlyPrice) >= price * 12 && (
                                            <Alert type={'info'} className={'mt-4'}>
                                                The yearly price isn&apos;t cheaper than 12 monthly payments, so
                                                customers have no reason to choose it.
                                            </Alert>
                                        )}
                                    </AdminBox>
                                </div>
                                <div className={'flex flex-col gap-4'}>
                                    <AdminBox title={'Resources'} icon={faMicrochip}>
                                        <div
                                            className={'mb-5 flex flex-wrap gap-2'}
                                            role={'group'}
                                            aria-label={'Presets'}
                                        >
                                            {PRESETS.map(preset => {
                                                const active =
                                                    Number(values.limits.cpu) === preset.cpu &&
                                                    Number(values.limits.memory) === preset.memory &&
                                                    Number(values.limits.disk) === preset.disk;

                                                return (
                                                    <button
                                                        key={preset.label}
                                                        type={'button'}
                                                        aria-pressed={active}
                                                        onClick={() => {
                                                            setFieldValue('limits.cpu', preset.cpu);
                                                            setFieldValue('limits.memory', preset.memory);
                                                            setFieldValue('limits.disk', preset.disk);
                                                        }}
                                                        className={
                                                            active
                                                                ? 'rounded-lg bg-theme-primary/20 px-3 py-1.5 text-xs text-neutral-50 ring-1 ring-theme-primary/40'
                                                                : 'rounded-lg bg-white/5 px-3 py-1.5 text-xs text-neutral-300 ring-1 ring-white/10 hover:bg-white/10'
                                                        }
                                                    >
                                                        {preset.label}
                                                        <span className={'ml-1.5 text-neutral-500'}>
                                                            {preset.memory / 1024} GB · {preset.disk / 1024} GB
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <FieldRow>
                                            <Field
                                                id={'limits.cpu'}
                                                name={'limits.cpu'}
                                                label={'CPU (%)'}
                                                description={'100% is one full CPU thread.'}
                                            />
                                            <Field
                                                id={'limits.memory'}
                                                name={'limits.memory'}
                                                label={'Memory (MB)'}
                                                description={`${(Number(values.limits.memory) / 1024 || 0).toFixed(
                                                    1,
                                                )} GB`}
                                            />
                                            <Field
                                                id={'limits.disk'}
                                                name={'limits.disk'}
                                                label={'Disk (MB)'}
                                                description={`${(Number(values.limits.disk) / 1024 || 0).toFixed(
                                                    1,
                                                )} GB`}
                                            />
                                            <Field
                                                id={'limits.allocation'}
                                                name={'limits.allocation'}
                                                label={'Ports'}
                                                description={'Network allocations, including the primary one.'}
                                            />
                                            <Field id={'limits.backup'} name={'limits.backup'} label={'Backups'} />
                                            <Field
                                                id={'limits.database'}
                                                name={'limits.database'}
                                                label={'Databases'}
                                            />
                                        </FieldRow>
                                    </AdminBox>
                                    <div
                                        className={'glass flex flex-wrap items-center justify-end gap-2 rounded-xl p-3'}
                                    >
                                        {product && (
                                            <div className={'mr-auto'}>
                                                <ProductDeleteButton product={product} />
                                            </div>
                                        )}
                                        {!product && (
                                            <Button.Text
                                                type={'button'}
                                                disabled={isSubmitting || !isValid}
                                                onClick={() => {
                                                    addAnother.current = true;
                                                    submitForm();
                                                }}
                                            >
                                                Create &amp; add another
                                            </Button.Text>
                                        )}
                                        <Button type={'submit'} disabled={isSubmitting || !isValid}>
                                            {product ? 'Save changes' : 'Create product'}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </Form>
                    );
                }}
            </Formik>
        </AdminContentBlock>
    );
};
