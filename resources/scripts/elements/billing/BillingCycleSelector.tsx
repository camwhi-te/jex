import { CalendarIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { BillingCycle, priceFor, yearlySavings } from '@/lib/billing';
import OptionTile from '@/elements/billing/OptionTile';
import Money from '@/elements/billing/Money';

interface Props {
    product: { price: number; yearlyPrice: number | null };
    selected: BillingCycle;
    setSelected: (cycle: BillingCycle) => void;
}

/**
 * Lets a customer choose whether to pay monthly or yearly. Only render this for products that
 * offer yearly billing.
 */
export default ({ product, selected, setSelected }: Props) => {
    const savings = yearlySavings(product);
    const yearly = priceFor(product, 'yearly');

    return (
        <div className={'grid gap-3 lg:grid-cols-2'} role={'radiogroup'} aria-label={'Billing cycle'}>
            <OptionTile
                selected={selected === 'monthly'}
                onSelect={() => setSelected('monthly')}
                icon={ArrowPathIcon}
                title={'Monthly'}
                description={'Pay as you go, cancel any time.'}
                aside={
                    <span className={'font-medium text-neutral-100'}>
                        <Money value={priceFor(product, 'monthly')} />
                        <span className={'block text-xs font-normal text-neutral-500'}>per month</span>
                    </span>
                }
            />
            <OptionTile
                selected={selected === 'yearly'}
                onSelect={() => setSelected('yearly')}
                icon={CalendarIcon}
                title={'Yearly'}
                badge={savings > 0 ? `Save ${savings}%` : undefined}
                description={
                    <>
                        One payment for 12 months (≈ <Money value={yearly / 12} /> per month).
                    </>
                }
                aside={
                    <span className={'font-medium text-neutral-100'}>
                        <Money value={yearly} />
                        <span className={'block text-xs font-normal text-neutral-500'}>per year</span>
                    </span>
                }
            />
        </div>
    );
};
