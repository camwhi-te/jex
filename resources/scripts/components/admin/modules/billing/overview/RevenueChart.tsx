import { useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip, type ChartOptions } from 'chart.js';
import classNames from 'classnames';
import type { OrderType } from '@/api/routes/account/billing/orders/types';
import { ORDER_TYPES, type RevenueSeries } from './metrics';
import { Dot, EmptyState, TYPE_META } from '../shared';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

interface Props {
    series: RevenueSeries;
    totals: Record<OrderType, number>;
    money: (value: number) => string;
    compactMoney: (value: number) => string;
}

const INK_SECONDARY = '#a1a1aa';
const GRIDLINE = 'rgba(255, 255, 255, 0.06)';

/** Processed revenue over time, stacked by order type, with a table view for accessibility. */
export default ({ series, totals, money, compactMoney }: Props) => {
    const [view, setView] = useState<'chart' | 'table'>('chart');
    const hasRevenue = ORDER_TYPES.some(type => totals[type] > 0);

    const data = useMemo(
        () => ({
            labels: series.labels,
            datasets: ORDER_TYPES.map(type => ({
                label: TYPE_META[type].label,
                data: series.byType[type],
                backgroundColor: TYPE_META[type].color,
                // A transparent border insets the fill: the 2px gap between stacked segments.
                borderColor: 'rgba(0, 0, 0, 0)',
                borderWidth: { top: 2 },
                borderRadius: 4,
                borderSkipped: 'start' as const,
                maxBarThickness: 24,
                stack: 'revenue',
            })),
        }),
        [series],
    );

    const options = useMemo<ChartOptions<'bar'>>(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300 },
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(17, 17, 20, 0.95)',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 10,
                    cornerRadius: 8,
                    titleColor: '#fafafa',
                    bodyColor: '#d4d4d8',
                    footerColor: '#fafafa',
                    boxPadding: 4,
                    usePointStyle: true,
                    filter: item => (item.raw as number) > 0,
                    callbacks: {
                        label: item => ` ${item.dataset.label}: ${money(item.raw as number)}`,
                        footer: items =>
                            items.length > 1
                                ? `Total: ${money(items.reduce((sum, item) => sum + (item.raw as number), 0))}`
                                : '',
                    },
                },
            },
            scales: {
                x: {
                    stacked: true,
                    grid: { display: false, drawBorder: false },
                    ticks: { color: INK_SECONDARY, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 },
                },
                y: {
                    stacked: true,
                    beginAtZero: true,
                    grid: { color: GRIDLINE, drawBorder: false },
                    ticks: { color: INK_SECONDARY, maxTicksLimit: 5, callback: value => compactMoney(Number(value)) },
                },
            },
        }),
        [money, compactMoney],
    );

    return (
        <div>
            <div className={'mb-4 flex flex-wrap items-center justify-between gap-3'}>
                <ul className={'flex flex-wrap gap-x-5 gap-y-1 text-sm'} aria-label={'Revenue by order type'}>
                    {ORDER_TYPES.map(type => (
                        <li key={type} className={'inline-flex items-center gap-2'}>
                            <Dot color={TYPE_META[type].color} className={'h-2.5 w-2.5 rounded-sm'} />
                            <span className={'text-neutral-400'}>{TYPE_META[type].label}</span>
                            <span className={'font-medium text-neutral-100'}>{money(totals[type])}</span>
                        </li>
                    ))}
                </ul>
                <div className={'inline-flex rounded-lg bg-black/20 p-0.5 text-xs'} role={'group'} aria-label={'View'}>
                    {(['chart', 'table'] as const).map(option => (
                        <button
                            key={option}
                            type={'button'}
                            aria-pressed={view === option}
                            onClick={() => setView(option)}
                            className={classNames(
                                'rounded-md px-2.5 py-1 capitalize transition-colors duration-150',
                                view === option
                                    ? 'bg-white/10 text-neutral-50'
                                    : 'text-neutral-400 hover:text-neutral-200',
                            )}
                        >
                            {option}
                        </button>
                    ))}
                </div>
            </div>

            {!hasRevenue ? (
                <EmptyState>No paid orders in this period yet.</EmptyState>
            ) : view === 'chart' ? (
                <div className={'h-64'}>
                    <Bar data={data} options={options} aria-label={'Revenue over time by order type'} role={'img'} />
                </div>
            ) : (
                <div className={'max-h-64 overflow-auto rounded-lg glass-inset'}>
                    <table className={'w-full text-sm tabular-nums'}>
                        <thead className={'sticky top-0 bg-black/60 text-left text-xs text-neutral-400 backdrop-blur'}>
                            <tr>
                                <th className={'px-3 py-2 font-medium capitalize'}>{series.unit}</th>
                                {ORDER_TYPES.map(type => (
                                    <th key={type} className={'px-3 py-2 text-right font-medium'}>
                                        {TYPE_META[type].label}
                                    </th>
                                ))}
                                <th className={'px-3 py-2 text-right font-medium'}>Total</th>
                            </tr>
                        </thead>
                        <tbody className={'divide-y divide-white/5'}>
                            {series.labels.map((label, i) => {
                                const total = ORDER_TYPES.reduce((sum, type) => sum + (series.byType[type][i] ?? 0), 0);

                                return (
                                    <tr key={label} className={total ? 'text-neutral-200' : 'text-neutral-500'}>
                                        <td className={'px-3 py-1.5'}>{label}</td>
                                        {ORDER_TYPES.map(type => (
                                            <td key={type} className={'px-3 py-1.5 text-right'}>
                                                {money(series.byType[type][i] ?? 0)}
                                            </td>
                                        ))}
                                        <td className={'px-3 py-1.5 text-right font-medium'}>{money(total)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};
