<?php

namespace Everest\Services\Billing;

use Carbon\Carbon;
use Everest\Models\User;
use Everest\Models\Server;
use Everest\Models\Billing\Order;
use Everest\Models\Billing\Product;
use Everest\Exceptions\DisplayException;

class UpgradeService
{
    /**
     * Generate an OTC for server upgrade mid-term, accurate to the nearest minute. The
     * difference is worked out on the billing cycle the server is currently paid on.
     */
    public function charge(Server $server, Product $existing, Product $new): float
    {
        $cycle = $server->billing_cycle ?? Product::CYCLE_MONTHLY;
        $existing_price = $existing->priceFor($cycle);
        $new_price = $new->priceFor($cycle);

        if (is_null($existing_price) || is_null($new_price)) {
            throw new DisplayException('This plan cannot be billed on your server\'s current billing cycle.');
        }

        $minutes_left = now()->diffInMinutes(Carbon::parse($server->renewal_date), false);
        $renewal_minutes = Product::cycleDays($cycle) * 24 * 60;
        $price_diff = $new_price - $existing_price;

        if ($minutes_left <= 0 || $price_diff <= 0) {
            return 0.0;
        }

        $prorated = $price_diff * ($minutes_left / $renewal_minutes);

        return round($prorated, 2);
    }

    /**
     * Validate that an upgrade can be processed according to limits.
     */
    public function validate(User $user): bool
    {
        $renewal_days = config('modules.billing.renewal.days');
        // Only completed upgrades start the cooldown; an abandoned or failed checkout should not.
        $order = $user->orders()
            ->where(['type' => Order::TYPE_UPGRADE, 'status' => Order::STATUS_PROCESSED])
            ->latest()
            ->first();

        if (!$order) {
            return true;
        }

        if ($order->created_at->diffInDays(now()) < $renewal_days) {
            throw new DisplayException("You must wait {$renewal_days} days between server upgrades.");
        }

        return true;
    }

    /**
     * Assign the new product to this server and add the additional resources.
     */
    public function handle(Server $server, Product $product): Server
    {
        $resources = [
            'billing_product_id' => $product->id,

            'cpu' => $product->cpu_limit,
            'memory' => $product->memory_limit,
            'disk' => $product->disk_limit,
            'allocation_limit' => $product->allocation_limit,
            'backup_limit' => $product->backup_limit,
            'database_limit' => $product->database_limit,
        ];

        $server->fill($resources)->save();

        return $server;
    }
}
