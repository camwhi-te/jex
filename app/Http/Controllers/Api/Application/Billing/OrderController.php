<?php

namespace Everest\Http\Controllers\Api\Application\Billing;

use Everest\Models\Server;
use Everest\Models\Billing\Order;
use Everest\Models\Billing\Product;
use Spatie\QueryBuilder\QueryBuilder;
use Spatie\QueryBuilder\AllowedFilter;
use Everest\Models\Billing\BillingException;
use Everest\Transformers\Api\Application\BillingSummaries;
use Everest\Transformers\Api\Application\OrderTransformer;
use Everest\Exceptions\Http\QueryValueOutOfRangeHttpException;
use Everest\Http\Controllers\Api\Application\ApplicationApiController;
use Everest\Http\Requests\Api\Application\Billing\Orders\GetBillingOrdersRequest;

class OrderController extends ApplicationApiController
{
    /**
     * Order metadata keys that are safe and useful to show to administrators.
     */
    private const METADATA_KEYS = ['billing_cycle', 'discount_code', 'subtotal', 'deployment_fee', 'node_id', 'egg_id'];

    /**
     * OrderController constructor.
     */
    public function __construct()
    {
        parent::__construct();
    }

    /**
     * Get all orders, newest first, with the customer, server, product and invoice
     * each order relates to.
     */
    public function index(GetBillingOrdersRequest $request): array
    {
        $perPage = (int) $request->query('per_page', '20');
        if ($perPage < 1 || $perPage > 100) {
            throw new QueryValueOutOfRangeHttpException('per_page', 1, 100);
        }

        $orders = QueryBuilder::for(Order::query()->with(BillingSummaries::ORDER_RELATIONS)->withCount('exceptions'))
            ->allowedFilters(...[
                'id', 'name', 'description',
                AllowedFilter::exact('user_id'),
                AllowedFilter::exact('server_id'),
                AllowedFilter::exact('product_id'),
                AllowedFilter::exact('status'),
                AllowedFilter::exact('type'),
            ])
            ->allowedSorts(...['id', 'name', 'total', 'type', 'created_at', 'threat_index'])
            ->defaultSort('-id')
            ->paginate($perPage);

        return $this->transform($orders, OrderTransformer::class);
    }

    /**
     * View a single order with everything it is connected to.
     */
    public function view(GetBillingOrdersRequest $request, Order $order): array
    {
        // Full records here (the list view's summaries only select a few columns).
        $order->load(['user:id,username,email', 'server', 'product.category:id,uuid,name', 'invoice', 'exceptions']);

        $server = $order->server;
        // orders.product_id has no foreign key, so the product may have been deleted.
        $product = $order->getRelationValue('product');
        $invoice = $order->invoice;
        $metadata = array_intersect_key($order->metadata ?? [], array_flip(self::METADATA_KEYS));

        $history = $server instanceof Server
            ? Order::query()
                ->where('server_id', $server->id)
                ->whereKeyNot($order->id)
                ->latest()
                ->limit(50)
                ->get()
                ->map(fn (Order $o) => BillingSummaries::order($o))
                ->all()
            : [];

        $customerOrders = Order::query()->where('user_id', $order->user_id);

        return [
            'order' => [
                'id' => $order->id,
                'name' => $order->name,
                'description' => $order->description,
                'total' => (float) $order->total,
                'status' => $order->status,
                'type' => $order->type,
                'threat_index' => $order->threat_index,
                'transaction_id' => $order->transaction_id,
                'metadata' => $metadata,
                'created_at' => $order->created_at->toIso8601String(),
                'updated_at' => $order->updated_at->toIso8601String(),
            ],
            'user' => BillingSummaries::user($order->user),
            'customer' => [
                'orders' => (clone $customerOrders)->count(),
                'spend' => round((float) (clone $customerOrders)->where('status', Order::STATUS_PROCESSED)->sum('total'), 2),
            ],
            'server' => $server instanceof Server ? [
                ...BillingSummaries::server($server),
                'suspended' => $server->isSuspended(),
                'renewal_date' => $server->renewal_date?->toIso8601String(),
                'billing_cycle' => $server->billing_cycle ?: Product::CYCLE_MONTHLY,
            ] : null,
            'product' => $product instanceof Product ? [
                ...BillingSummaries::product($product),
                'price' => (float) $product->price,
                'yearly_price' => $product->yearly_price,
            ] : null,
            'invoice' => $invoice ? [
                ...BillingSummaries::invoice($invoice),
                'generated_at' => $invoice->generated_at?->toIso8601String(),
            ] : null,
            'exceptions' => $order->exceptions->map(fn (BillingException $e) => [
                'id' => $e->id,
                'uuid' => $e->uuid,
                'title' => $e->title,
                'description' => $e->description,
                'exception_type' => $e->exception_type,
                'created_at' => $e->created_at->toIso8601String(),
            ])->all(),
            'history' => $history,
        ];
    }
}
