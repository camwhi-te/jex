import { describe, expect, it } from 'vitest';
import type { BillingAnalyticsOrder } from '@definitions/admin';
import { change, ordersBetween, periodWindows, revenueSeries, summarise, topProducts } from './metrics';

const now = new Date('2026-11-29T12:00:00Z');

let nextId = 1;
const order = (overrides: Partial<BillingAnalyticsOrder>): BillingAnalyticsOrder => ({
    id: nextId++,
    name: 'Order',
    user_id: 1,
    description: '',
    total: 10,
    status: 'processed',
    product_id: 1,
    type: 'new',
    threat_index: 0,
    created_at: '2026-11-28T12:00:00Z',
    ...overrides,
});

describe('summarise', () => {
    it('only counts processed orders towards revenue', () => {
        const summary = summarise([
            order({ total: 20 }),
            order({ total: 5, type: 'renewal' }),
            order({ total: 99, status: 'failed' }),
            order({ total: 99, status: 'pending', threat_index: 80 }),
        ]);

        expect(summary.revenue).toBe(25);
        expect(summary.paidOrders).toBe(2);
        expect(summary.allOrders).toBe(4);
        expect(summary.conversion).toBe(0.5);
        expect(summary.averageOrder).toBe(12.5);
        expect(summary.revenueByType).toEqual({ new: 20, renewal: 5, upgrade: 0 });
        expect(summary.statusCounts.failed).toBe(1);
        expect(summary.highRisk).toBe(1);
    });

    it('reports null ratios rather than NaN when there is nothing to divide by', () => {
        const summary = summarise([]);

        expect(summary.conversion).toBeNull();
        expect(summary.averageOrder).toBeNull();
    });
});

describe('change', () => {
    it('returns the relative change', () => {
        expect(change(150, 100)).toBe(0.5);
        expect(change(50, 100)).toBe(-0.5);
    });

    it('has no baseline when the previous period was zero or unknown', () => {
        expect(change(10, 0)).toBeNull();
        expect(change(null, 10)).toBeNull();
    });
});

describe('periods', () => {
    it('splits orders into the current and previous windows without overlap', () => {
        const { current, previous } = periodWindows(7, now);
        const orders = [
            order({ created_at: '2026-11-29T11:00:00Z' }), // current
            order({ created_at: '2026-11-22T12:00:00Z' }), // exactly on the boundary -> previous
            order({ created_at: '2026-11-20T12:00:00Z' }), // previous
            order({ created_at: '2026-11-01T12:00:00Z' }), // neither
        ];

        expect(ordersBetween(orders, current.start, current.end)).toHaveLength(1);
        expect(ordersBetween(orders, previous.start, previous.end)).toHaveLength(2);
    });
});

describe('revenueSeries', () => {
    it('buckets daily for short periods and stacks by order type', () => {
        const series = revenueSeries(
            [
                // 30 minutes before "now": the same local day in every timezone.
                order({ total: 10, created_at: '2026-11-29T11:30:00Z' }),
                order({ total: 4, type: 'upgrade', created_at: '2026-11-29T11:30:00Z' }),
                order({ total: 7, status: 'failed', created_at: '2026-11-29T11:30:00Z' }),
            ],
            7,
            now,
        );

        expect(series.unit).toBe('day');
        expect(series.labels).toHaveLength(7);
        expect(series.byType.new.at(-1)).toBe(10);
        expect(series.byType.upgrade.at(-1)).toBe(4);
    });

    it('switches to weekly and monthly buckets for longer periods', () => {
        expect(revenueSeries([], 90, now).unit).toBe('week');
        expect(revenueSeries([], 365, now).unit).toBe('month');
        expect(revenueSeries([], 365, now).labels.length).toBeLessThanOrEqual(13);
    });
});

describe('topProducts', () => {
    it('ranks by revenue and survives deleted products', () => {
        const ranked = topProducts(
            [
                order({ product_id: 1, total: 5 }),
                order({ product_id: 2, total: 30 }),
                order({ product_id: 9, total: 15 }),
            ],
            [
                { id: 1, name: 'Starter', price: 5, yearly_price: null, category_uuid: 'a' },
                { id: 2, name: 'Pro', price: 30, yearly_price: 300, category_uuid: 'a' },
            ],
            [{ id: 1, uuid: 'a', name: 'Minecraft' }],
        );

        expect(ranked.map(p => p.name)).toEqual(['Pro', 'Deleted product #9', 'Starter']);
        expect(ranked[0]?.category).toBe('Minecraft');
        expect(ranked[0]?.share).toBe(0.6);
    });
});
