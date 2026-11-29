<?php

namespace Everest\Transformers\Api\Application;

use Everest\Models\User;
use Everest\Models\Server;
use Everest\Models\Billing\Order;
use Everest\Models\Billing\Invoice;
use Everest\Models\Billing\Product;
use Everest\Models\Billing\Category;

/**
 * Compact representations of related billing records, embedded in API responses so
 * the admin UI can link orders, invoices, exceptions, users and servers together.
 * Each returns null when the related record doesn't exist (or has been deleted).
 *
 * Callers should eager load the relations they pass in to avoid N+1 queries.
 */
final class BillingSummaries
{
    public static function user(?User $user): ?array
    {
        return $user ? ['id' => $user->id, 'username' => $user->username, 'email' => $user->email] : null;
    }

    public static function server(?Server $server): ?array
    {
        return $server ? ['id' => $server->id, 'uuid' => $server->uuid, 'name' => $server->name] : null;
    }

    /**
     * Accepts anything so callers can pass an unchecked relation value: product rows
     * can be deleted while orders referencing them remain.
     */
    public static function product(mixed $product): ?array
    {
        if (!$product instanceof Product) {
            return null;
        }

        $category = $product->category;

        return [
            'id' => $product->id,
            'name' => $product->name,
            'category' => $category instanceof Category ? ['id' => $category->id, 'name' => $category->name] : null,
        ];
    }

    public static function invoice(?Invoice $invoice): ?array
    {
        return $invoice ? ['id' => $invoice->id, 'number' => $invoice->number] : null;
    }

    public static function order(?Order $order): ?array
    {
        return $order ? [
            'id' => $order->id,
            'type' => $order->type,
            'status' => $order->status,
            'total' => (float) $order->total,
            'created_at' => $order->created_at->toIso8601String(),
        ] : null;
    }

    /**
     * The relations needed to build the summaries for an order, for eager loading.
     */
    public const ORDER_RELATIONS = [
        'user:id,username,email',
        'server:id,uuid,name',
        'product:id,name,category_uuid',
        'product.category:id,uuid,name',
        'invoice:id,order_id,number',
    ];
}
