<?php

namespace Everest\Http\Controllers\Api\Application\Billing;

use Ramsey\Uuid\Uuid;
use Everest\Facades\Activity;
use Illuminate\Http\Response;
use Everest\Models\Billing\Product;
use Everest\Models\Billing\Category;
use Spatie\QueryBuilder\QueryBuilder;
use Everest\Services\Billing\CatalogueService;
use Everest\Transformers\Api\Application\ProductTransformer;
use Everest\Exceptions\Http\QueryValueOutOfRangeHttpException;
use Everest\Http\Controllers\Api\Application\ApplicationApiController;
use Everest\Http\Requests\Api\Application\Billing\Products\GetBillingProductRequest;
use Everest\Http\Requests\Api\Application\Billing\Products\GetBillingProductsRequest;
use Everest\Http\Requests\Api\Application\Billing\Products\StoreBillingProductRequest;
use Everest\Http\Requests\Api\Application\Billing\Products\DeleteBillingProductRequest;
use Everest\Http\Requests\Api\Application\Billing\Products\UpdateBillingProductRequest;
use Everest\Http\Requests\Api\Application\Billing\Products\TransferBillingProductRequest;
use Everest\Http\Requests\Api\Application\Billing\Products\DuplicateBillingProductRequest;

class ProductController extends ApplicationApiController
{
    /**
     * ProductController constructor.
     */
    public function __construct(private CatalogueService $catalogueService)
    {
        parent::__construct();
    }

    /**
     * Get all categories associated with the panel.
     */
    public function index(GetBillingProductsRequest $request, int $id): array
    {
        $category = Category::findOrFail($id);

        $perPage = (int) $request->query('per_page', '20');
        if ($perPage < 1 || $perPage > 100) {
            throw new QueryValueOutOfRangeHttpException('per_page', 1, 100);
        }

        $products = QueryBuilder::for(Product::query())
            ->where('category_uuid', $category->uuid)
            ->allowedFilters(...['id', 'name'])
            ->allowedSorts(...['id', 'name', 'price'])
            ->paginate($perPage);

        return $this->transform($products, ProductTransformer::class);

    }

    /**
     * Store a new product category in the database.
     */
    public function store(StoreBillingProductRequest $request, Category $category): array
    {
        try {
            $product = Product::create([
                'uuid' => Uuid::uuid4()->toString(),
                'category_uuid' => $category->uuid,
                'name' => $request->input('name'),
                'icon' => $request->input('icon'),
                'price' => (float) $request->input('price'),
                'yearly_price' => $request->filled('yearly_price') ? (float) $request->input('yearly_price') : null,
                'description' => $request->input('description'),
                'cpu_limit' => $request['limits']['cpu'],
                'memory_limit' => $request['limits']['memory'],
                'disk_limit' => $request['limits']['disk'],
                'backup_limit' => $request['limits']['backup'],
                'database_limit' => $request['limits']['database'],
                'allocation_limit' => $request['limits']['allocation'],
            ]);
        } catch (\Exception $ex) {
            throw new \Exception('Failed to create a new product: ' . $ex->getMessage());
        }

        Activity::event('admin:billing:products:create')
            ->subject($product, $category)
            ->property('product', $product)
            ->description('A new billing product was created')
            ->log();

        return $this->transform($product, ProductTransformer::class);
    }

    /**
     * Update an existing product.
     */
    public function update(UpdateBillingProductRequest $request, Category $category, Product $product): array
    {
        try {
            $product->update([
                'name' => $request->input('name'),
                'icon' => $request->input('icon'),
                'price' => (float) $request->input('price'),
                'yearly_price' => $request->filled('yearly_price') ? (float) $request->input('yearly_price') : null,
                'description' => $request->input('description'),
                'cpu_limit' => $request['limits']['cpu'],
                'memory_limit' => $request['limits']['memory'],
                'disk_limit' => $request['limits']['disk'],
                'backup_limit' => $request['limits']['backup'],
                'database_limit' => $request['limits']['database'],
                'allocation_limit' => $request['limits']['allocation'],
            ]);
        } catch (\Exception $ex) {
            throw new \Exception('Failed to update a product: ' . $ex->getMessage());
        }

        Activity::event('admin:billing:products:update')
            ->subject($product, $category)
            ->property('product', $product)
            ->property('new_data', $request->all())
            ->description('A billing product has been updated')
            ->log();

        return $this->transform($product, ProductTransformer::class);
    }

    /**
     * View an existing product. This is shared by the standalone and the category-scoped
     * routes, so the IDs are read from the route by name rather than by position. When a
     * category is present in the route, the product must belong to it.
     */
    public function view(GetBillingProductRequest $request): array
    {
        $query = Product::query();

        if (!is_null($categoryId = $request->route('category'))) {
            $category = Category::query()->findOrFail($categoryId);

            $query->where('category_uuid', $category->uuid);
        }

        $product = $query->findOrFail($request->route('product'));

        return $this->transform($product, ProductTransformer::class);
    }

    /**
     * Copy a product, into its own category or the one given.
     */
    public function duplicate(DuplicateBillingProductRequest $request, Category $category, Product $product): array
    {
        $target = $request->filled('category_id') ? Category::query()->findOrFail($request->integer('category_id')) : $category;

        $copy = $this->catalogueService->duplicateProduct($product, $target);

        Activity::event('admin:billing:products:duplicate')
            ->subject($copy, $target)
            ->property('source_product_id', $product->id)
            ->description('A billing product was duplicated')
            ->log();

        return $this->transform($copy, ProductTransformer::class);
    }

    /**
     * Move a product into another category.
     */
    public function transfer(TransferBillingProductRequest $request, Category $category, Product $product): array
    {
        $target = Category::query()->findOrFail($request->integer('category_id'));

        $this->catalogueService->transferProduct($product, $target);

        Activity::event('admin:billing:products:transfer')
            ->subject($product, $target)
            ->property('from_category_id', $category->id)
            ->property('to_category_id', $target->id)
            ->description('A billing product was moved to another category')
            ->log();

        return $this->transform($product, ProductTransformer::class);
    }

    /**
     * Delete a product.
     */
    public function delete(DeleteBillingProductRequest $request, Category $category, Product $product): Response
    {
        $product->delete();

        Activity::event('admin:billing:products:delete')
            ->subject($product, $category)
            ->property('product', $product)
            ->description('A billing product has been deleted')
            ->log();

        return $this->returnNoContent();
    }
}
