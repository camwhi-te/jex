export type BillingCycle = 'monthly' | 'yearly';

interface PricedProduct {
    price: number;
    yearlyPrice: number | null;
}

/**
 * The number of days a yearly billing cycle lasts for. Keep in sync with Product::YEARLY_DAYS.
 */
export const YEARLY_DAYS = 365;

/**
 * Whether customers can choose to pay for this product yearly. Free products always renew monthly.
 */
export const offersYearly = (product: PricedProduct): boolean =>
    product.price > 0 && product.yearlyPrice !== null && product.yearlyPrice > 0;

/**
 * The price of a single billing cycle for a product. Falls back to the monthly price when the
 * product cannot be billed yearly, matching what the server will accept.
 */
export const priceFor = (product: PricedProduct, cycle: BillingCycle): number =>
    cycle === 'yearly' && offersYearly(product) ? product.yearlyPrice! : product.price;

/**
 * The number of days a server stays active for after paying for a cycle.
 */
export const cycleDays = (cycle: BillingCycle, renewalDays: number): number =>
    cycle === 'yearly' ? YEARLY_DAYS : renewalDays;

/**
 * A short suffix to display after a price, such as "/ mo" or "/ yr".
 */
export const cycleSuffix = (cycle: BillingCycle): string => (cycle === 'yearly' ? '/ yr' : '/ mo');

/**
 * The whole percentage saved by paying yearly instead of monthly for 12 months, or 0 if none.
 */
export const yearlySavings = (product: PricedProduct): number => {
    if (!offersYearly(product)) return 0;

    const saving = 1 - product.yearlyPrice! / (product.price * 12);

    return saving > 0 ? Math.floor(saving * 100) : 0;
};

/** Currency formatter that degrades to "symbol + amount" for unknown currency codes. */
export function moneyFormatter(code: string, symbol: string, options: Intl.NumberFormatOptions = {}) {
    try {
        const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency: code, ...options });

        return (value: number) => formatter.format(value);
    } catch {
        const digits = options.maximumFractionDigits ?? 2;

        return (value: number) => `${symbol}${value.toFixed(digits)}`;
    }
}
