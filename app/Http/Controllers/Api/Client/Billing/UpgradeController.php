<?php

namespace Everest\Http\Controllers\Api\Client\Billing;

use Stripe\StripeClient;
use Everest\Models\Server;
use Everest\Models\Billing\Order;
use Everest\Models\Billing\Product;
use Everest\Exceptions\DisplayException;
use Everest\Services\Billing\PaymentService;
use Everest\Services\Billing\UpgradeService;
use Everest\Services\Billing\CreateOrderService;
use Everest\Transformers\Api\Client\ProductTransformer;
use Everest\Http\Controllers\Api\Client\ClientApiController;
use Everest\Http\Requests\Api\Client\Billing\ProcessUpgradeRequest;
use Everest\Http\Requests\Api\Client\Billing\GetUpgradeChargeRequest;
use Everest\Http\Requests\Api\Client\Billing\GetUpgradeOptionsRequest;

class UpgradeController extends ClientApiController
{
    private StripeClient $stripe;

    public function __construct(
        private UpgradeService $upgradeService,
        private PaymentService $paymentService,
        private CreateOrderService $orderService,
    ) {
        parent::__construct();

        $this->stripe = new StripeClient(config('modules.billing.keys.secret'));
    }

    /**
     * Returns all available products to upgrade to.
     */
    public function index(GetUpgradeOptionsRequest $request, Server $server): array
    {
        $existing_product = Product::findOrFail($server->billing_product_id);

        // Only offer plans that can be billed on the server's current cycle and cost more on it.
        $cycle = $server->billing_cycle ?? Product::CYCLE_MONTHLY;
        $current = $existing_product->priceFor($cycle);

        $products = Product::where('category_uuid', $existing_product->category->uuid)
            ->get()
            ->filter(fn (Product $product) => !is_null($current) && $product->priceFor($cycle) > $current)
            ->sortBy(fn (Product $product) => $product->priceFor($cycle))
            ->values();

        return $this->transform($products, ProductTransformer::class);
    }

    /**
     * Generate an OTC for the pro-rated server upgrade.
     */
    public function charge(GetUpgradeChargeRequest $request, Server $server): array
    {
        $existing_product = Product::findOrFail($server->billing_product_id);
        $new_product = Product::findOrFail($request->input('product_id'));

        $this->assertUpgradable($server, $existing_product, $new_product);

        $charge = $this->upgradeService->charge($server, $existing_product, $new_product);

        return ['charge' => $charge];
    }

    /**
     * Ensure the new product is a valid upgrade target for the existing one: it must be in
     * the same category (the same set offered by index()) and cost more on the billing
     * cycle the server is currently paid on.
     *
     * @throws DisplayException
     */
    private function assertUpgradable(Server $server, Product $existing, Product $new): void
    {
        if ($new->category_uuid !== $existing->category_uuid) {
            throw new DisplayException('You can only upgrade to a plan in the same category.');
        }

        $cycle = $server->billing_cycle ?? Product::CYCLE_MONTHLY;
        $existing_price = $existing->priceFor($cycle);
        $new_price = $new->priceFor($cycle);

        if (is_null($existing_price) || is_null($new_price)) {
            throw new DisplayException('This plan cannot be billed on your server\'s current billing cycle.');
        }

        if ($existing_price >= $new_price) {
            throw new DisplayException('You cannot upgrade to a cheaper plan.');
        }
    }

    /**
     * Process a one-time upgrade fee through payment gateway and
     * update the server with new resources according to new package.
     */
    public function create(ProcessUpgradeRequest $request, Server $server): string
    {
        // Throws if the user is still within the cooldown period.
        $this->upgradeService->validate($request->user());

        $existing_product = Product::findOrFail($server->billing_product_id);
        $new_product = Product::findOrFail($request->input('product_id'));

        $this->assertUpgradable($server, $existing_product, $new_product);

        $price = $this->upgradeService->charge($server, $existing_product, $new_product);

        // A zero charge means the server is past its renewal date; it must be renewed first.
        if ($price <= 0) {
            throw new DisplayException('This server must be renewed before it can be upgraded.');
        }

        $metadata = [
            'user_id' => (string) $request->user()->id,
            'customer_email' => $request->user()->email,
            'product_id' => (string) $new_product->id,
            'server_id' => (string) $server->id,
            'order_type' => Order::TYPE_UPGRADE,
        ];

        $transaction = $this->paymentService->create($this->stripe, $request->user(), $new_product, $metadata, $price);

        $order = $this->orderService->create(
            $transaction->id,
            $request->user(),
            $new_product,
            Order::STATUS_PENDING,
            Order::TYPE_UPGRADE,
            $price,
        );

        $order->assignServer($server);

        return $transaction->url;
    }
}
