<?php

namespace Everest\Services\Billing;

use Everest\Models\Egg;
use Everest\Models\Nest;
use Illuminate\Support\Str;
use Everest\Models\Billing\Product;
use Everest\Models\Billing\Category;
use Everest\Exceptions\DisplayException;

class BillingConfigImportService
{
    public function __construct(private EggReferenceResolver $resolver)
    {
    }

    /**
     * Process a formatted JSON configuration file. The data is expected to have been
     * validated against ImportBillingConfigRequest::dataRules() before being passed in here.
     *
     * @return array{categories: int, products: int} the number of categories and products created
     *
     * @throws DisplayException
     */
    public function handle(array $import_data, bool $ignore_duplicates): array
    {
        $old_data = [];
        $created = ['categories' => 0, 'products' => 0];

        // Create new categories and map old category UUIDs to new ones
        foreach ($import_data['categories'] as $category) {
            // When ignoring duplicates, reuse an existing category with the same name instead of
            // creating a new one, so that the products from the file are still linked to it.
            if ($ignore_duplicates && ($existing = Category::where('name', $category['name'])->first())) {
                $old_data[$category['uuid']] = $existing->uuid;

                continue;
            }

            ['nest_id' => $nest_id, 'egg_id' => $egg_id] = $this->resolveNestAndEgg($category);

            // Create the new category
            $new_category = Category::create([
                'uuid' => Str::uuid()->toString(), // don't overlap UUIDs
                'name' => $category['name'],
                'icon' => $category['icon'] ?? null,
                'description' => $category['description'] ?? null,
                'visible' => (bool) ($category['visible'] ?? false),
                'egg_id' => $egg_id,
                'nest_id' => $nest_id,
            ]);

            // Map the old category UUID to the new category UUID
            $old_data[$category['uuid']] = $new_category->uuid;
            ++$created['categories'];
        }

        // Create products and assign them to the correct new category
        foreach ($import_data['products'] as $product) {
            // Products whose category is not part of the import cannot be linked to anything.
            $category_uuid = $old_data[$product['category_uuid']] ?? null;
            if (!$category_uuid) {
                continue;
            }

            // Skip existing products if ignore_duplicates is true and a product with the same name exists in the same category
            if ($ignore_duplicates && Product::where('name', $product['name'])
                                            ->where('category_uuid', $category_uuid)
                                            ->exists()) {
                continue;
            }

            Product::create([
                'uuid' => Str::uuid()->toString(), // don't overlap UUIDs
                'name' => $product['name'],
                'icon' => $product['icon'] ?? null,
                'price' => (float) $product['price'],
                'yearly_price' => isset($product['yearly_price']) ? (float) $product['yearly_price'] : null,
                'description' => $product['description'] ?? null,
                'cpu_limit' => (int) $product['cpu_limit'],
                'memory_limit' => (int) $product['memory_limit'],
                'disk_limit' => (int) $product['disk_limit'],
                'backup_limit' => (int) $product['backup_limit'],
                'database_limit' => (int) $product['database_limit'],
                'allocation_limit' => (int) $product['allocation_limit'],
                'category_uuid' => $category_uuid,
            ]);

            ++$created['products'];
        }

        return $created;
    }

    /**
     * Work out which nest and egg an imported category deploys to on this Panel.
     *
     * A named egg reference wins over numeric IDs, because IDs from another Panel can
     * point at a completely different egg here. An egg_id is only trusted once we've
     * found that egg, and nest_id is derived from the egg rather than the file's pairing,
     * mirroring how CategoryController resolves this for admin input.
     *
     * @return array{nest_id: int, egg_id: int|null}
     *
     * @throws DisplayException
     */
    private function resolveNestAndEgg(array $category): array
    {
        if (!empty($category['egg_reference'])) {
            $match = $this->resolver->resolve($category['egg_reference']);

            if (!$match) {
                throw new DisplayException(sprintf('The "%s" category needs %s, which could not be found on this Panel. Install or rename the egg and try again.', $category['name'], EggReferenceResolver::describe($category['egg_reference'])));
            }

            return ['nest_id' => $match['nest']->id, 'egg_id' => $match['egg']?->id];
        }

        if (!empty($category['egg_id'])) {
            $egg = Egg::find((int) $category['egg_id']);

            if (!$egg) {
                throw new DisplayException(sprintf('The "%s" category uses egg #%d, which does not exist on this Panel.', $category['name'], $category['egg_id']));
            }

            return ['nest_id' => $egg->nest_id, 'egg_id' => $egg->id];
        }

        $nest = Nest::find((int) ($category['nest_id'] ?? 0));

        if (!$nest) {
            throw new DisplayException(sprintf('The "%s" category uses nest #%d, which does not exist on this Panel.', $category['name'], $category['nest_id'] ?? 0));
        }

        return ['nest_id' => $nest->id, 'egg_id' => null];
    }
}
