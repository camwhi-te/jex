import { useMemo } from 'react';
import { useStoreState } from '@/state/hooks';
import { moneyFormatter } from '@/lib/billing';

/**
 * Formats amounts in the panel's billing currency. Pass a module-level constant for
 * `options` (it is not a dependency of the memo).
 */
export default function useMoney(options?: Intl.NumberFormatOptions) {
    const { code, symbol } = useStoreState(s => s.everest.data!.billing.currency);

    // eslint-disable-next-line react-hooks/exhaustive-deps
    return useMemo(() => moneyFormatter(code, symbol, options), [code, symbol]);
}

export const COMPACT_MONEY: Intl.NumberFormatOptions = { notation: 'compact', maximumFractionDigits: 1 };
