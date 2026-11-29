<?php

namespace Everest\Http\Controllers\Api\Application\Billing;

use Everest\Models\User;
use Everest\Models\Server;
use Carbon\CarbonImmutable;
use Everest\Models\Billing\Order;
use Everest\Models\Billing\Invoice;
use Everest\Models\Billing\Product;
use Everest\Models\Billing\BillingException;
use Everest\Services\Billing\BillingAnalyticsService;
use Everest\Transformers\Api\Application\BillingSummaries;
use Everest\Http\Controllers\Api\Application\ApplicationApiController;
use Everest\Http\Requests\Api\Application\Billing\Orders\GetBillingOrdersRequest;

class CustomerController extends ApplicationApiController
{
    private const TIMELINE_LIMIT = 40;

    /**
     * CustomerController constructor.
     */
    public function __construct()
    {
        parent::__construct();
    }

    /**
     * A customer's complete billing picture: lifetime figures, active subscriptions
     * and a timeline of orders, invoices and exceptions.
     */
    public function view(GetBillingOrdersRequest $request, User $user): array
    {
        $now = CarbonImmutable::now();

        $orders = Order::query()
            ->with(BillingSummaries::ORDER_RELATIONS)
            ->where('user_id', $user->id)
            ->latest()
            ->get();
        $paid = $orders->where('status', Order::STATUS_PROCESSED);

        $invoices = Invoice::query()
            ->whereIn('order_id', $orders->modelKeys())
            ->latest()
            ->limit(self::TIMELINE_LIMIT)
            ->get(['id', 'order_id', 'number', 'generated_at', 'created_at']);

        $exceptions = BillingException::query()
            ->whereIn('order_id', $orders->modelKeys())
            ->latest()
            ->get();

        return [
            'user' => [
                ...BillingSummaries::user($user),
                'suspended' => $user->state === 'suspended',
                'created_at' => $user->created_at?->toIso8601String(),
            ],
            'stats' => [
                'lifetime_spend' => round((float) $paid->sum('total'), 2),
                'orders' => $orders->count(),
                'paid_orders' => $paid->count(),
                'failed_orders' => $orders->where('status', Order::STATUS_FAILED)->count(),
                'abandoned_orders' => $orders->where('status', Order::STATUS_EXPIRED)->count(),
                'pending_orders' => $orders->whereIn('status', [Order::STATUS_PENDING, Order::STATUS_PROCESSING])->count(),
                'average_order' => $paid->count() ? round((float) $paid->avg('total'), 2) : null,
                'first_order_at' => $orders->last()?->created_at->toIso8601String(),
                'last_paid_at' => $paid->first()?->created_at->toIso8601String(),
                'highest_threat_index' => $orders->max('threat_index'),
                'discount_codes' => $orders
                    ->map(fn (Order $order) => $order->metadata['discount_code'] ?? null)
                    ->filter()
                    ->countBy()
                    ->map(fn (int $uses, string $code) => ['code' => $code, 'uses' => $uses])
                    ->values()
                    ->all(),
            ],
            'spend_by_month' => $this->spendByMonth($paid->all(), $now),
            'subscriptions' => $this->subscriptions($user),
            'exceptions_count' => $exceptions->count(),
            'timeline' => $this->timeline($orders->all(), $invoices->all(), $exceptions->all()),
        ];
    }

    /**
     * Paid totals for each of the last 12 calendar months, oldest first.
     *
     * @param Order[] $paid
     */
    private function spendByMonth(array $paid, CarbonImmutable $now): array
    {
        $months = [];
        for ($i = 11; $i >= 0; --$i) {
            $months[$now->startOfMonth()->subMonths($i)->format('Y-m')] = 0.0;
        }

        foreach ($paid as $order) {
            $key = $order->created_at->format('Y-m');
            if (array_key_exists($key, $months)) {
                $months[$key] += (float) $order->total;
            }
        }

        return array_map(fn (string $month, float $total) => ['month' => $month, 'total' => round($total, 2)], array_keys($months), $months);
    }

    /**
     * The customer's servers that are billed against a product.
     */
    private function subscriptions(User $user): array
    {
        $rows = [];
        $mrr = 0.0;

        $servers = Server::query()
            ->where('owner_id', $user->id)
            ->whereNotNull('billing_product_id')
            ->with('product.category:id,uuid,name')
            ->orderBy('renewal_date')
            ->get();

        foreach ($servers as $server) {
            $product = $server->product;
            if (!$product instanceof Product) {
                continue;
            }

            $cycle = $server->billing_cycle ?: Product::CYCLE_MONTHLY;
            $monthly = $server->isSuspended() ? 0.0 : BillingAnalyticsService::monthlyValue($product, $cycle);
            $mrr += $monthly;

            $rows[] = [
                ...BillingSummaries::server($server),
                'suspended' => $server->isSuspended(),
                'product' => BillingSummaries::product($product),
                'cycle' => $cycle,
                'amount' => BillingAnalyticsService::cycleAmount($product, $cycle),
                'monthly_value' => round($monthly, 2),
                'renewal_date' => $server->renewal_date?->toIso8601String(),
            ];
        }

        return ['mrr' => round($mrr, 2), 'servers' => $rows];
    }

    /**
     * Orders, invoices and exceptions merged into one newest-first feed.
     *
     * @param Order[] $orders
     * @param Invoice[] $invoices
     * @param BillingException[] $exceptions
     */
    private function timeline(array $orders, array $invoices, array $exceptions): array
    {
        $events = [];

        foreach (array_slice($orders, 0, self::TIMELINE_LIMIT) as $order) {
            $events[] = [
                'kind' => 'order',
                'at' => $order->created_at->toIso8601String(),
                'order' => BillingSummaries::order($order),
                'description' => $order->description,
                'server' => BillingSummaries::server($order->server),
                'product' => BillingSummaries::product($order->product),
            ];
        }

        foreach ($invoices as $invoice) {
            $events[] = [
                'kind' => 'invoice',
                'at' => ($invoice->generated_at ?? $invoice->created_at)->toIso8601String(),
                'invoice' => BillingSummaries::invoice($invoice),
                'order_id' => $invoice->order_id,
            ];
        }

        foreach ($exceptions as $exception) {
            $events[] = [
                'kind' => 'exception',
                'at' => $exception->created_at->toIso8601String(),
                'title' => $exception->title,
                'exception_type' => $exception->exception_type,
                'order_id' => $exception->order_id,
            ];
        }

        usort($events, fn (array $a, array $b) => strcmp($b['at'], $a['at']));

        return array_slice($events, 0, self::TIMELINE_LIMIT);
    }
}
