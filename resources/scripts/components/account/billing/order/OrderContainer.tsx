import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import classNames from 'classnames';
import { ArrowLeftIcon, LockClosedIcon, ShoppingBagIcon } from '@heroicons/react/24/outline';
import { CheckIcon } from '@heroicons/react/20/solid';
import Spinner from '@/elements/Spinner';
import PageContentBlock from '@/elements/PageContentBlock';
import { Alert } from '@/elements/alert';
import { Button } from '@/elements/button';
import Checkbox from '@/elements/inputs/Checkbox';
import FlashMessageRender from '@/elements/FlashMessageRender';
import { useStoreState } from '@/state/hooks';
import useFlash from '@/plugins/useFlash';
import { EggVariable } from '@definitions/server';
import { DiscountCode, Product, type Node, type Egg } from '@definitions/account/billing';
import { getProduct, getProductEggs, getProductVariables, getViableNodes } from '@/api/routes/account/billing/products';
import { processFreeCheckoutSession } from '@/api/routes/account/billing/orders/process';
import Money from '@/elements/billing/Money';
import BillingCycleSelector from '@/elements/billing/BillingCycleSelector';
import { BillingCycle, offersYearly, priceFor } from '@/lib/billing';
import NodeBox from './NodeBox';
import EggBox from './EggBox';
import VariableBox from './VariableBox';
import PaymentButton from './PaymentButton';
import DiscountCodeDialog from './DiscountCodeDialog';

const FLASH_KEY = 'account:billing:order';

const gib = (mb: number) => (mb <= 0 ? 'Unlimited' : `${+(mb / 1024).toFixed(1)} GB`);

/** A numbered checkout step. */
const Step = ({
    number,
    complete,
    title,
    description,
    children,
}: {
    number: number;
    complete: boolean;
    title: string;
    description: string;
    children: ReactNode;
}) => (
    <section className={'glass rounded-2xl p-5 sm:p-6'} aria-labelledby={`step-${number}`}>
        <header className={'mb-5 flex items-start gap-4'}>
            <span
                className={classNames(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-200',
                    complete ? 'bg-theme-primary text-white' : 'bg-theme-primary/20 text-theme-primary',
                )}
            >
                {complete ? <CheckIcon className={'h-4 w-4'} /> : number}
            </span>
            <div>
                <h2 id={`step-${number}`} className={'text-lg font-semibold text-neutral-50'}>
                    {title}
                </h2>
                <p className={'text-sm text-neutral-400'}>{description}</p>
            </div>
        </header>
        {children}
    </section>
);

const Line = ({ label, children, muted }: { label: ReactNode; children: ReactNode; muted?: boolean }) => (
    <div
        className={classNames(
            'flex items-start justify-between gap-4 text-sm',
            muted ? 'text-neutral-400' : 'text-neutral-200',
        )}
    >
        <span>{label}</span>
        <span className={'text-right tabular-nums'}>{children}</span>
    </div>
);

export default () => {
    const params = useParams<'id'>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const vars = useRef(new Map<string, string>()).current;
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const billing = useStoreState(state => state.everest.data!.billing);

    const [nodes, setNodes] = useState<Node[] | undefined>();
    const [selectedNode, setSelectedNode] = useState<number>(0);
    const [product, setProduct] = useState<Product | undefined>();
    const [loadError, setLoadError] = useState(false);
    const [availableEggs, setAvailableEggs] = useState<Egg[] | undefined>();
    const [selectedEgg, setSelectedEgg] = useState<number | undefined>();
    const [variables, setVariables] = useState<EggVariable[] | undefined>();
    const [discountCode, setDiscountCode] = useState<DiscountCode | undefined>();
    const [billingCycle, setBillingCycle] = useState<BillingCycle>(
        searchParams.get('cycle') === 'yearly' ? 'yearly' : 'monthly',
    );
    const [agreed, setAgreed] = useState(false);
    const [creatingFree, setCreatingFree] = useState(false);

    const needsEggSelection = product?.eggId === null;
    const resolvedEggId = product?.eggId ?? selectedEgg;

    useEffect(() => {
        const fetchData = async () => {
            try {
                const productData = await getProduct(Number(params.id));
                setProduct(productData);

                const nodesData = await getViableNodes(productData.id);
                setNodes(nodesData);
                const firstEligible = nodesData.find(node => (productData.price === 0 ? node.deployableFree : true));
                setSelectedNode(Number(firstEligible?.id ?? 0));

                if (productData.eggId === null) {
                    setAvailableEggs(await getProductEggs(productData.id));
                }
            } catch (error) {
                console.error('Error fetching data:', error);
                setLoadError(true);
            }
        };

        fetchData();
    }, [params.id]);

    useEffect(() => {
        clearFlashes(FLASH_KEY);

        if (!resolvedEggId || variables) return;

        getProductVariables(resolvedEggId)
            .then(data => setVariables(data))
            .catch(error => console.error(error));
    }, [resolvedEggId]);

    if (loadError) {
        return (
            <PageContentBlock title={'Checkout'}>
                <div className={'glass mx-auto mt-16 max-w-lg rounded-2xl p-8 text-center'}>
                    <p className={'text-lg font-semibold text-neutral-100'}>This plan isn&apos;t available</p>
                    <p className={'mt-2 text-sm text-neutral-400'}>It may have been removed or hidden.</p>
                    <Link to={'/account/billing/order'} className={'mt-6 inline-block'}>
                        <Button>Back to the store</Button>
                    </Link>
                </div>
            </PageContentBlock>
        );
    }

    if (!product) return <Spinner centered />;

    const yearlyAvailable = offersYearly(product);
    const cycle: BillingCycle = yearlyAvailable ? billingCycle : 'monthly';
    const basePrice = priceFor(product, cycle);
    const isFree = basePrice === 0;

    const discountAmount = !discountCode
        ? 0
        : Math.min(
              basePrice,
              discountCode.type === 'percentage' ? (basePrice * discountCode.value) / 100 : discountCode.value,
          );
    const recurring = Math.max(0, basePrice - discountAmount);

    const selectedNodeData = nodes?.find(node => Number(node.id) === selectedNode);
    const deploymentFee = selectedNodeData?.deploymentFee ?? 0;
    const dueToday = recurring + deploymentFee;

    const editableVariables = (variables ?? []).filter(variable => variable.isEditable);
    const showVariablesStep = editableVariables.length > 0;

    const steps = {
        location: 1,
        cycle: yearlyAvailable ? 2 : 0,
        egg: needsEggSelection ? (yearlyAvailable ? 3 : 2) : 0,
        variables: showVariablesStep ? 1 + Number(yearlyAvailable) + Number(needsEggSelection) : 0,
    };

    const nodeChosen = !!selectedNode && (nodes?.length ?? 0) > 0;
    const eggChosen = !needsEggSelection || !!selectedEgg;

    const createFree = () => {
        setCreatingFree(true);
        clearFlashes(FLASH_KEY);
        const orderVariables = Array.from(vars, ([key, value]) => ({ key, value }));

        processFreeCheckoutSession(product.id, selectedNode, orderVariables, undefined, resolvedEggId)
            .then(() => navigate('/'))
            .catch(error => {
                clearAndAddHttpError({ key: FLASH_KEY, error });
                setCreatingFree(false);
            });
    };

    return (
        <PageContentBlock title={`Checkout · ${product.name}`}>
            <Link
                to={'/account/billing/order'}
                className={
                    'mb-4 mt-2 inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-theme-primary'
                }
            >
                <ArrowLeftIcon className={'h-4 w-4'} /> Back to the store
            </Link>
            <h1 className={'mb-8 text-3xl font-bold text-neutral-50'}>Configure your server</h1>

            <div className={'grid items-start gap-6 lg:grid-cols-3'}>
                <div className={'space-y-6 lg:col-span-2'}>
                    <Step
                        number={steps.location}
                        complete={nodeChosen}
                        title={'Location'}
                        description={'Where your server will run. Choose the one closest to your players.'}
                    >
                        {!nodes ? (
                            <Spinner size={'small'} />
                        ) : nodes.length === 0 ? (
                            <Alert type={'danger'}>
                                No locations are available for this plan right now. Please contact support.
                            </Alert>
                        ) : (
                            <div className={'grid gap-3 md:grid-cols-2'} role={'radiogroup'} aria-label={'Location'}>
                                {nodes.map(node => (
                                    <NodeBox
                                        key={node.id}
                                        node={node}
                                        selected={selectedNode}
                                        setSelected={setSelectedNode}
                                        disabled={product.price === 0 && !node.deployableFree}
                                    />
                                ))}
                            </div>
                        )}
                    </Step>

                    {yearlyAvailable && (
                        <Step
                            number={steps.cycle}
                            complete
                            title={'Billing cycle'}
                            description={'Pay monthly, or for a full year up front and save.'}
                        >
                            <BillingCycleSelector product={product} selected={cycle} setSelected={setBillingCycle} />
                        </Step>
                    )}

                    {needsEggSelection && (
                        <Step
                            number={steps.egg}
                            complete={!!selectedEgg}
                            title={'Server type'}
                            description={'Choose which flavour of server to install.'}
                        >
                            {!availableEggs || availableEggs.length === 0 ? (
                                <Alert type={'danger'}>
                                    No server types are available for this plan. Please contact support.
                                </Alert>
                            ) : (
                                <div
                                    className={'grid gap-3 md:grid-cols-2'}
                                    role={'radiogroup'}
                                    aria-label={'Server type'}
                                >
                                    {availableEggs.map(egg => (
                                        <EggBox
                                            key={egg.id}
                                            egg={egg}
                                            selected={selectedEgg}
                                            setSelected={setSelectedEgg}
                                        />
                                    ))}
                                </div>
                            )}
                        </Step>
                    )}

                    {showVariablesStep && (
                        <Step
                            number={steps.variables}
                            complete
                            title={'Server settings'}
                            description={'Optional. You can change these at any time after your server is created.'}
                        >
                            <div className={'grid gap-4 md:grid-cols-2'}>
                                {editableVariables.map(variable => (
                                    <VariableBox key={variable.envVariable} variable={variable} vars={vars} />
                                ))}
                            </div>
                        </Step>
                    )}
                </div>

                {/* Order summary */}
                <aside className={'glass rounded-2xl p-5 sm:p-6 lg:sticky lg:top-24'} aria-label={'Order summary'}>
                    <div className={'flex items-center gap-3'}>
                        <span
                            className={
                                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-theme-primary/20'
                            }
                        >
                            {product.icon ? (
                                <img src={product.icon} alt={''} className={'h-7 w-7 object-contain'} />
                            ) : (
                                <ShoppingBagIcon className={'h-6 w-6 text-theme-primary'} />
                            )}
                        </span>
                        <div className={'min-w-0'}>
                            <p className={'truncate font-semibold text-neutral-50'}>{product.name}</p>
                            <p className={'text-sm capitalize text-neutral-400'}>
                                {isFree ? 'Free plan' : `${cycle} billing`}
                            </p>
                        </div>
                    </div>

                    <ul className={'mt-4 grid grid-cols-2 gap-2 text-xs text-neutral-300'}>
                        <li className={'rounded-lg glass-inset px-2.5 py-1.5'}>{gib(product.limits.memory)} RAM</li>
                        <li className={'rounded-lg glass-inset px-2.5 py-1.5'}>{gib(product.limits.disk)} storage</li>
                        <li className={'rounded-lg glass-inset px-2.5 py-1.5'}>{product.limits.cpu}% CPU</li>
                        <li className={'rounded-lg glass-inset px-2.5 py-1.5'}>
                            {product.limits.allocation} port{product.limits.allocation === 1 ? '' : 's'}
                        </li>
                    </ul>

                    <div className={'mt-5 space-y-2 border-t border-white/10 pt-5'}>
                        {!isFree && (
                            <Line label={`Plan (${cycle})`}>
                                <Money value={basePrice} />
                            </Line>
                        )}
                        {discountCode && discountAmount > 0 && (
                            <Line
                                label={
                                    <span className={'text-[#53c556]'}>
                                        Discount <span className={'font-mono text-xs'}>{discountCode.code}</span>
                                    </span>
                                }
                            >
                                <span className={'text-[#53c556]'}>
                                    −<Money value={discountAmount} />
                                </span>
                            </Line>
                        )}
                        {deploymentFee > 0 && (
                            <Line label={'One-time setup fee'}>
                                <Money value={deploymentFee} />
                            </Line>
                        )}
                        <div className={'flex items-baseline justify-between gap-4 border-t border-white/10 pt-3'}>
                            <span className={'font-medium text-neutral-100'}>Due today</span>
                            <span className={'text-2xl font-bold tracking-tight text-neutral-50'}>
                                {isFree ? 'Free' : <Money value={dueToday} />}
                            </span>
                        </div>
                        {!isFree && (
                            <p className={'text-xs text-neutral-500'}>
                                Then <Money value={recurring} /> every {cycle === 'yearly' ? 'year' : 'month'}. Cancel
                                any time.
                            </p>
                        )}
                    </div>

                    {!isFree && (
                        <div className={'mt-4'}>
                            <DiscountCodeDialog discountCode={discountCode} setDiscountCode={setDiscountCode} />
                        </div>
                    )}

                    <label className={'mt-5 flex cursor-pointer items-start gap-3 text-sm text-neutral-300'}>
                        <Checkbox
                            checked={agreed}
                            onChange={e => setAgreed(e.currentTarget.checked)}
                            className={'mt-0.5'}
                        />
                        <span>
                            I agree to the{' '}
                            <a
                                href={billing.links.terms}
                                target={'_blank'}
                                rel={'noreferrer'}
                                className={'text-theme-primary hover:underline'}
                            >
                                Terms of Service
                            </a>{' '}
                            and{' '}
                            <a
                                href={billing.links.privacy}
                                target={'_blank'}
                                rel={'noreferrer'}
                                className={'text-theme-primary hover:underline'}
                            >
                                Privacy Policy
                            </a>
                            .
                        </span>
                    </label>

                    <div className={'mt-5'}>
                        <FlashMessageRender byKey={FLASH_KEY} className={'mb-3'} />
                        {isFree ? (
                            <Button
                                size={Button.Sizes.Large}
                                className={'w-full'}
                                onClick={createFree}
                                loading={creatingFree}
                                disabled={!agreed || !nodeChosen || !eggChosen}
                            >
                                Create my server
                            </Button>
                        ) : (
                            <PaymentButton
                                node={selectedNode}
                                product={product}
                                vars={vars}
                                discount_code={discountCode?.code}
                                egg={resolvedEggId}
                                billingCycle={cycle}
                                disabled={!agreed || !nodeChosen}
                                label={
                                    <>
                                        <LockClosedIcon className={'h-4 w-4'} /> Pay <Money value={dueToday} />
                                    </>
                                }
                            />
                        )}
                        {!agreed && (
                            <p className={'mt-2 text-center text-xs text-neutral-500'}>
                                Accept the terms above to continue.
                            </p>
                        )}
                        {!isFree && (
                            <p className={'mt-3 text-center text-xs text-neutral-500'}>
                                You&apos;ll complete payment securely with Stripe. Your server is deployed as soon as
                                payment succeeds.
                            </p>
                        )}
                    </div>
                </aside>
            </div>
        </PageContentBlock>
    );
};
