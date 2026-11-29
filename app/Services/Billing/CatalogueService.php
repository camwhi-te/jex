<?php

namespace Everest\Services\Billing;

use Ramsey\Uuid\Uuid;
use Illuminate\Support\Str;
use Everest\Models\Billing\Product;
use Everest\Models\Billing\Category;
use Illuminate\Database\ConnectionInterface;

/**
 * Duplicating and moving products and categories in the billing catalogue.
 */
class CatalogueService
{
    /**
     * Matches the max length validation rule on product and category names.
     */
    private const NAME_LIMIT = 191;

    public function __construct(private ConnectionInterface $connection)
    {
    }

    /**
     * Copy a product (with a new UUID), optionally into another category.
     */
    public function duplicateProduct(Product $product, ?Category $target = null): Product
    {
        $target ??= $product->category;

        $copy = $product->replicate(['uuid']);
        $copy->forceFill([
            'uuid' => Uuid::uuid4()->toString(),
            'category_uuid' => $target->uuid,
            'name' => $this->copyName($product->name, Product::query()->where('category_uuid', $target->uuid)->pluck('name')->all()),
        ])->save();

        return $copy;
    }

    /**
     * Move a product into another category. The product keeps its ID, so servers billed
     * against it keep renewing; new purchases deploy using the target category's egg.
     */
    public function transferProduct(Product $product, Category $target): Product
    {
        $product->forceFill(['category_uuid' => $target->uuid])->save();

        return $product;
    }

    /**
     * Copy a category, and optionally every product in it. The copy starts hidden so it
     * can be reviewed before customers see it.
     */
    public function duplicateCategory(Category $category, bool $withProducts = true): Category
    {
        return $this->connection->transaction(function () use ($category, $withProducts) {
            $copy = $category->replicate(['uuid']);
            $copy->forceFill([
                'uuid' => Uuid::uuid4()->toString(),
                'name' => $this->copyName($category->name, Category::query()->pluck('name')->all()),
                'visible' => false,
            ])->save();

            if ($withProducts) {
                foreach ($category->products()->get() as $product) {
                    $productCopy = $product->replicate(['uuid']);
                    $productCopy->forceFill([
                        'uuid' => Uuid::uuid4()->toString(),
                        'category_uuid' => $copy->uuid,
                    ])->save();
                }
            }

            return $copy;
        });
    }

    /**
     * "Name (copy)", or "Name (copy 2)", "Name (copy 3)"... when that is taken, trimmed
     * so the result still fits the name length limit.
     *
     * @param string[] $taken
     */
    public function copyName(string $name, array $taken): string
    {
        // Duplicating a copy should yield "Name (copy 2)", not "Name (copy) (copy)".
        $base = preg_replace('/ \(copy(?: \d+)?\)$/', '', $name) ?? $name;
        $taken = array_flip($taken);

        for ($i = 1;; ++$i) {
            $suffix = $i === 1 ? ' (copy)' : " (copy $i)";
            $candidate = Str::limit($base, self::NAME_LIMIT - mb_strlen($suffix), '') . $suffix;

            if (!isset($taken[$candidate])) {
                return $candidate;
            }
        }
    }
}
