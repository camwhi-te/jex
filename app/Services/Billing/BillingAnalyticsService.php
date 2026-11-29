<?php

namespace Everest\Services\Billing;

use Everest\Models\User;
use Everest\Models\Server;
use Carbon\CarbonImmutable;
use Everest\Models\Billing\Order;
use Everest\Models\Billing\Product;
use Everest\Models\Billing\Category;
use Everest\Models\Billing\BillingException;

class BillingAnalyticsService
{
    /**
     * Order columns exposed to the admin dashboard. Payment internals such as the
     * transaction ID and gateway metadata are deliberately left out.
     */
    private const ORDER_COLUMNS = [
        'id', 'name', 'user_id', 'description', 'total', 'status',
        'product_id', 'type', 'threat_index', 'created_at', 'updated_at',
    ];

    /**
     * How many upcoming renewals and recent orders to list on the dashboard.
     */
    private const LIST_LIMIT = 8;

    /**
     * Build the analytics payload for the admin billing dashboard.
     */
    public function handle(): array
    {
        $now = CarbonImmutable::now();

        return [
            'orders' => Order::query()->select(self::ORDER_COLUMNS)->orderBy('created_at')->get(),
            'products' => Product::all(),
            'categories' => Category::all(),
            'recent_orders' => $this->recentOrders(),
            'subscriptions' => $this->subscriptions($now),
            'exceptions' => $this->exceptions(),
        ];
    }

    /**
     * The latest orders, with just enough customer detail to identify them.
     */
    protected function recentOrders(): array
    {
        return Order::query()
            ->select(self::ORDER_COLUMNS)
            ->with('user:id,username,email')
            ->latest()
            ->limit(self::LIST_LIMIT)
            ->get()
            ->map(function (Order $order) {
                // Orders have no foreign key on user_id, so the customer may have been deleted.
                $user = $order->getRelation('user');

                return [
                    'id' => $order->id,
                    'name' => $order->name,
                    'total' => (float) $order->total,
                    'status' => $order->status,
                    'type' => $order->type,
                    'product_id' => $order->product_id,
                    'threat_index' => $order->threat_index,
                    'created_at' => $order->created_at->toAtomString(),
                    'user' => $user instanceof User ? $user->only(['id', 'username', 'email']) : null,
                ];
            })
            ->all();
    }

    /**
     * Recurring revenue and renewal outlook across every server tied to a product.
     */
    protected function subscriptions(CarbonImmutable $now): array
    {
        $servers = Server::query()
            ->select(['id', 'uuid', 'name', 'owner_id', 'status', 'billing_product_id', 'renewal_date', 'billing_cycle'])
            ->whereNotNull('billing_product_id')
            ->with(['product', 'user:id,username,email'])
            ->get();

        // Pair each server with its product, skipping servers whose product was deleted.
        $billed = [];
        $suspended = 0;
        foreach ($servers as $server) {
            $product = $server->product;
            if (is_null($product)) {
                continue;
            }

            if ($server->isSuspended()) {
                ++$suspended;
                continue;
            }

            $billed[] = [$server, $product, $server->billing_cycle ?: Product::CYCLE_MONTHLY];
        }

        $renewals = ['overdue' => [0, 0.0], 'week' => [0, 0.0], 'month' => [0, 0.0]];
        $upcoming = [];
        $mrr = 0.0;
        $paying = 0;
        $yearly = 0;

        foreach ($billed as [$server, $product, $cycle]) {
            $mrr += self::monthlyValue($product, $cycle);
            $paying += $product->isPaid() ? 1 : 0;
            $yearly += $cycle === Product::CYCLE_YEARLY ? 1 : 0;

            if (is_null($server->renewal_date)) {
                continue;
            }

            $date = CarbonImmutable::parse($server->renewal_date);
            $amount = self::cycleAmount($product, $cycle);

            $bucket = match (true) {
                $date->lessThan($now) => 'overdue',
                $date->lessThanOrEqualTo($now->addDays(7)) => 'week',
                $date->lessThanOrEqualTo($now->addDays(30)) => 'month',
                default => null,
            };

            if (is_null($bucket)) {
                continue;
            }

            ++$renewals[$bucket][0];
            $renewals[$bucket][1] += $amount;

            if ($bucket !== 'overdue') {
                $upcoming[] = [
                    'server' => ['id' => $server->id, 'uuid' => $server->uuid, 'name' => $server->name],
                    'user' => $server->user->only(['id', 'username', 'email']),
                    'product' => $product->name,
                    'cycle' => $cycle,
                    'amount' => $amount,
                    'renewal_date' => $date->toAtomString(),
                ];
            }
        }

        usort($upcoming, fn (array $a, array $b) => strcmp($a['renewal_date'], $b['renewal_date']));

        return [
            'active' => count($billed),
            'suspended' => $suspended,
            'paying' => $paying,
            'yearly' => $yearly,
            'mrr' => round($mrr, 2),
            'renewals' => [
                'overdue' => ['count' => $renewals['overdue'][0], 'amount' => round($renewals['overdue'][1], 2)],
                'next_7_days' => ['count' => $renewals['week'][0], 'amount' => round($renewals['week'][1], 2)],
                // Cumulative: everything due within the next 30 days, including the next 7.
                'next_30_days' => [
                    'count' => $renewals['week'][0] + $renewals['month'][0],
                    'amount' => round($renewals['week'][1] + $renewals['month'][1], 2),
                ],
            ],
            'upcoming' => array_slice($upcoming, 0, self::LIST_LIMIT),
        ];
    }

    /**
     * Unresolved billing exceptions, grouped by type.
     */
    protected function exceptions(): array
    {
        $counts = BillingException::query()
            ->selectRaw('exception_type, COUNT(*) as aggregate')
            ->groupBy('exception_type')
            ->pluck('aggregate', 'exception_type')
            ->map(fn ($count) => (int) $count);

        return ['total' => $counts->sum(), 'by_type' => $counts->all()];
    }

    /**
     * The amount charged when a server on the given cycle renews. Falls back to the
     * monthly price if the product no longer offers the server's cycle.
     */
    public static function cycleAmount(Product $product, string $cycle): float
    {
        return $product->priceFor($cycle) ?? (float) $product->price;
    }

    /**
     * A server's contribution to monthly recurring revenue.
     */
    public static function monthlyValue(Product $product, string $cycle): float
    {
        $amount = self::cycleAmount($product, $cycle);

        return $cycle === Product::CYCLE_YEARLY && $product->offersYearly() ? $amount / 12 : $amount;
    }
}
