import classNames from 'classnames';
import { CalendarIcon, CheckCircleIcon } from '@heroicons/react/20/solid';
import GreyRowBox from '@/elements/GreyRowBox';
import Money from '@/elements/billing/Money';
import { useStoreState } from '@/state/hooks';
import { BillingCycle, cycleSuffix, priceFor, yearlySavings } from '@/lib/billing';

interface Props {
    product: { price: number; yearlyPrice: number | null };
    selected: BillingCycle;
    setSelected: (cycle: BillingCycle) => void;
}

const CYCLES: { cycle: BillingCycle; label: string }[] = [
    { cycle: 'monthly', label: 'Monthly' },
    { cycle: 'yearly', label: 'Yearly' },
];

/**
 * Lets a customer choose whether to pay monthly or yearly. Only render this for products that
 * offer yearly billing.
 */
export default ({ product, selected, setSelected }: Props) => {
    const { colors } = useStoreState(s => s.theme.data!);
    const savings = yearlySavings(product);

    return (
        <div className={'grid lg:grid-cols-2 gap-4'}>
            {CYCLES.map(({ cycle, label }) => (
                <div
                    key={cycle}
                    role={'radio'}
                    aria-checked={selected === cycle}
                    tabIndex={0}
                    onClick={() => setSelected(cycle)}
                    onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && setSelected(cycle)}
                    className={'relative cursor-pointer'}
                >
                    <GreyRowBox>
                        <CheckCircleIcon
                            className={classNames(
                                'transition-colors duration-500 absolute w-5 h-5 top-2 right-2',
                                selected === cycle ? 'text-green-500' : 'text-gray-500',
                            )}
                        />
                        <CalendarIcon className={'mr-2 w-8 h-8'} style={{ color: colors.primary }} />
                        <p className={'text-gray-200 font-semibold'}>
                            {label}
                            <span className={'font-medium ml-2 text-gray-400 text-sm'}>
                                <Money value={priceFor(product, cycle)} suffix={` ${cycleSuffix(cycle)}`} />
                            </span>
                            {cycle === 'yearly' && savings > 0 && (
                                <span className={'block text-xs text-green-400 mt-0.5'}>
                                    Save {savings}% compared to paying monthly
                                </span>
                            )}
                        </p>
                    </GreyRowBox>
                </div>
            ))}
        </div>
    );
};
