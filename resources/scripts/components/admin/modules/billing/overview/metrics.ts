import {
    addDays,
    eachDayOfInterval,
    eachMonthOfInterval,
    eachWeekOfInterval,
    endOfDay,
    format,
    startOfDay,
    startOfMonth,
    startOfWeek,
    subDays,
} from 'date-fns';
import type { BillingAnalyticsCategory, BillingAnalyticsOrder, BillingAnalyticsProduct } from '@definitions/admin';
import type { OrderStatus, OrderType } from '@/api/routes/account/billing/orders/types';

export const PERIODS = [
    { days: 7, label: '7D', name: 'last 7 days' },
    { days: 30, label: '30D', name: 'last 30 days' },
    { days: 90, label: '90D', name: 'last 90 days' },
    { days: 365, label: '12M', name: 'last 12 months' },
] as const;

export type PeriodDays = (typeof PERIODS)[number]['days'];

export const ORDER_TYPES: readonly OrderType[] = ['new', 'renewal', 'upgrade'];
export const ORDER_STATUSES: readonly OrderStatus[] = ['processed', 'pending', 'processing', 'failed', 'expired'];

/** Threat index thresholds, matching the orders table. */
export const RISK_HIGH = 50;
export const RISK_ELEVATED = 25;

export interface PeriodSummary {
    /** Revenue from processed orders. */
    revenue: number;
    paidOrders: number;
    allOrders: number;
    /** Share of orders that were processed (0-1), or null when there were no orders. */
    conversion: number | null;
    /** Average processed order value, or null when nothing was paid. */
    averageOrder: number | null;
    revenueByType: Record<OrderType, number>;
    statusCounts: Record<OrderStatus, number>;
    highRisk: number;
}

const zeroed = <K extends string>(keys: readonly K[]) =>
    Object.fromEntries(keys.map(key => [key, 0])) as Record<K, number>;

const timestamp = (order: BillingAnalyticsOrder) => new Date(order.created_at).getTime();

/** Orders created in the half-open window (start, end]. */
export function ordersBetween(orders: BillingAnalyticsOrder[], start: Date, end: Date): BillingAnalyticsOrder[] {
    const from = start.getTime();
    const to = end.getTime();

    return orders.filter(order => {
        const at = timestamp(order);

        return at > from && at <= to;
    });
}

/** The current period and the equally long period immediately before it. */
export function periodWindows(days: number, now: Date = new Date()) {
    const start = subDays(now, days);

    return { current: { start, end: now }, previous: { start: subDays(start, days), end: start } };
}

export function summarise(orders: BillingAnalyticsOrder[]): PeriodSummary {
    const revenueByType = zeroed(ORDER_TYPES);
    const statusCounts = zeroed(ORDER_STATUSES);
    let revenue = 0;
    let highRisk = 0;

    for (const order of orders) {
        statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1;

        if (order.threat_index >= RISK_HIGH) highRisk++;

        if (order.status === 'processed') {
            revenue += order.total;
            revenueByType[order.type] = (revenueByType[order.type] ?? 0) + order.total;
        }
    }

    const paidOrders = statusCounts.processed;

    return {
        revenue,
        paidOrders,
        allOrders: orders.length,
        conversion: orders.length ? paidOrders / orders.length : null,
        averageOrder: paidOrders ? revenue / paidOrders : null,
        revenueByType,
        statusCounts,
        highRisk,
    };
}

/** Relative change from previous to current, or null when there is no baseline. */
export function change(current: number | null, previous: number | null): number | null {
    if (current === null || previous === null || previous === 0) return null;

    return (current - previous) / previous;
}

export type BucketUnit = 'day' | 'week' | 'month';

export interface RevenueSeries {
    unit: BucketUnit;
    labels: string[];
    /** Processed revenue per bucket, one array per order type. */
    byType: Record<OrderType, number[]>;
}

/**
 * Processed revenue bucketed over the period: daily up to a month, weekly up to a
 * quarter, monthly beyond that, so the chart never has more than ~31 bars.
 */
export function revenueSeries(orders: BillingAnalyticsOrder[], days: number, now: Date = new Date()): RevenueSeries {
    const interval = { start: startOfDay(subDays(now, days - 1)), end: endOfDay(now) };
    const unit: BucketUnit = days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';

    const starts =
        unit === 'day'
            ? eachDayOfInterval(interval)
            : unit === 'week'
              ? eachWeekOfInterval(interval, { weekStartsOn: 1 })
              : eachMonthOfInterval(interval);

    const bucketOf = (date: Date) =>
        (unit === 'day'
            ? startOfDay(date)
            : unit === 'week'
              ? startOfWeek(date, { weekStartsOn: 1 })
              : startOfMonth(date)
        ).getTime();

    const index = new Map(starts.map((start, i) => [start.getTime(), i]));
    const byType = Object.fromEntries(ORDER_TYPES.map(type => [type, starts.map(() => 0)])) as Record<
        OrderType,
        number[]
    >;

    for (const order of orders) {
        if (order.status !== 'processed') continue;

        const at = new Date(order.created_at);
        if (at < interval.start || at > interval.end) continue;

        const i = index.get(bucketOf(at));
        const series = byType[order.type];
        if (i !== undefined && series) series[i] = (series[i] ?? 0) + order.total;
    }

    const labelFormat = unit === 'month' ? 'MMM yyyy' : 'd MMM';
    const labels = starts.map(start =>
        unit === 'week'
            ? `${format(start, 'd MMM')} – ${format(addDays(start, 6), 'd MMM')}`
            : format(start, labelFormat),
    );

    return { unit, labels, byType };
}

export interface ProductPerformance {
    id: number;
    name: string;
    category: string | null;
    categoryId: number | null;
    orders: number;
    revenue: number;
    /** Share of total processed revenue in the period (0-1). */
    share: number;
}

/** Products ranked by processed revenue in the given orders. */
export function topProducts(
    orders: BillingAnalyticsOrder[],
    products: BillingAnalyticsProduct[],
    categories: BillingAnalyticsCategory[],
    limit = 5,
): ProductPerformance[] {
    const totals = new Map<number, { orders: number; revenue: number }>();
    let overall = 0;

    for (const order of orders) {
        if (order.status !== 'processed') continue;

        const entry = totals.get(order.product_id) ?? { orders: 0, revenue: 0 };
        entry.orders++;
        entry.revenue += order.total;
        totals.set(order.product_id, entry);
        overall += order.total;
    }

    const categoryByUuid = new Map(categories.map(category => [category.uuid, category]));

    return [...totals.entries()]
        .map(([id, entry]) => {
            const product = products.find(p => p.id === id);

            return {
                id,
                name: product?.name ?? `Deleted product #${id}`,
                category: product ? (categoryByUuid.get(product.category_uuid)?.name ?? null) : null,
                categoryId: product ? (categoryByUuid.get(product.category_uuid)?.id ?? null) : null,
                orders: entry.orders,
                revenue: entry.revenue,
                share: overall ? entry.revenue / overall : 0,
            };
        })
        .sort((a, b) => b.revenue - a.revenue || b.orders - a.orders)
        .slice(0, limit);
}

export { moneyFormatter } from '@/lib/billing';
