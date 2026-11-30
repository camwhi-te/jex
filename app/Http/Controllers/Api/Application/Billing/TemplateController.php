<?php

namespace Everest\Http\Controllers\Api\Application\Billing;

use Everest\Models\Egg;
use Everest\Facades\Activity;
use Illuminate\Support\Facades\DB;
use Everest\Models\Billing\Category;
use Everest\Exceptions\DisplayException;
use Illuminate\Support\Facades\Validator;
use Everest\Services\Billing\EggReferenceResolver;
use Everest\Services\Billing\ProductTemplateRepository;
use Everest\Services\Billing\BillingConfigImportService;
use Everest\Http\Controllers\Api\Application\ApplicationApiController;
use Everest\Http\Requests\Api\Application\Billing\Config\ImportBillingConfigRequest;
use Everest\Http\Requests\Api\Application\Billing\Templates\GetBillingTemplatesRequest;
use Everest\Http\Requests\Api\Application\Billing\Templates\InstallBillingTemplateRequest;

/**
 * Browse and install ready-made billing catalogues from the product template repository.
 */
class TemplateController extends ApplicationApiController
{
    public function __construct(
        private ProductTemplateRepository $repository,
        private EggReferenceResolver $resolver,
        private BillingConfigImportService $importService,
    ) {
        parent::__construct();
    }

    /**
     * List every template in the repository, with how each category maps onto this Panel.
     *
     * @throws DisplayException
     */
    public function index(GetBillingTemplatesRequest $request): array
    {
        $index = $this->repository->index($request->boolean('refresh'));
        $existing = $this->existingCategoryNames();

        return [
            'source' => [
                'url' => $this->repository->source(),
                'name' => $index['name'],
                'repository' => $index['repository'],
            ],
            'templates' => array_map(function (array $template) use ($existing) {
                $template['categories'] = array_map(
                    fn (array $category) => $this->describeCategory($category, $existing),
                    $template['categories'],
                );

                return $template;
            }, $index['templates']),
        ];
    }

    /**
     * Download one template so the admin can preview its products before installing.
     *
     * @throws DisplayException
     */
    public function view(GetBillingTemplatesRequest $request, string $id): array
    {
        $template = $this->validated($this->repository->find($id));
        $existing = $this->existingCategoryNames();

        return [
            'template' => $template['template'] ?? ['id' => $id],
            'categories' => array_map(fn (array $category) => $this->describeCategory($category, $existing) + [
                'uuid' => $category['uuid'],
                'description' => $category['description'] ?? null,
            ], $template['categories']),
            'products' => array_map(fn (array $product) => [
                'category_uuid' => $product['category_uuid'],
                'name' => $product['name'],
                'icon' => $this->safeUrl($product['icon'] ?? null),
                'description' => $product['description'] ?? null,
                'price' => (float) $product['price'],
                'yearly_price' => isset($product['yearly_price']) ? (float) $product['yearly_price'] : null,
                'limits' => [
                    'cpu' => (int) $product['cpu_limit'],
                    'memory' => (int) $product['memory_limit'],
                    'disk' => (int) $product['disk_limit'],
                    'backup' => (int) $product['backup_limit'],
                    'database' => (int) $product['database_limit'],
                    'allocation' => (int) $product['allocation_limit'],
                ],
            ], $template['products']),
        ];
    }

    /**
     * Install a template into this Panel's billing catalogue.
     *
     * @throws \Throwable
     */
    public function install(InstallBillingTemplateRequest $request, string $id): array
    {
        $template = $this->validated($this->repository->find($id));
        $choices = (array) $request->input('categories', []);
        $visible = $request->boolean('visible');
        $ignoreDuplicates = $request->boolean('ignore_duplicates', true);

        foreach ($template['categories'] as &$category) {
            $category['visible'] = $visible;
            $category['icon'] = $this->safeUrl($category['icon'] ?? null);

            // The admin picked where this category deploys to, which replaces the template's
            // named egg. The nest is taken from the egg so the two can't disagree.
            if ($choice = $choices[$category['uuid']] ?? null) {
                $eggId = isset($choice['egg_id']) ? (int) $choice['egg_id'] : null;

                $category['egg_reference'] = null;
                $category['egg_id'] = $eggId;
                $category['nest_id'] = $eggId ? Egg::findOrFail($eggId)->nest_id : (int) $choice['nest_id'];
            }
        }
        unset($category);

        foreach ($template['products'] as &$product) {
            $product['icon'] = $this->safeUrl($product['icon'] ?? null);
        }
        unset($product);

        $created = DB::transaction(fn () => $this->importService->handle($template, $ignoreDuplicates));

        Activity::event('admin:billing:templates:install')
            ->property('template', $id)
            ->property('categories', $created['categories'])
            ->property('products', $created['products'])
            ->description('A billing product template was installed')
            ->log();

        return [
            'template' => $id,
            'created' => $created,
        ];
    }

    /**
     * Templates come from outside the Panel, so check them against the same rules as an
     * uploaded billing configuration before using them.
     *
     * @throws DisplayException
     */
    private function validated(array $template): array
    {
        $validator = Validator::make(['data' => $template], ImportBillingConfigRequest::dataRules());

        if ($validator->fails()) {
            throw new DisplayException('This template is not valid and cannot be installed: ' . $validator->errors()->first());
        }

        return $template;
    }

    /**
     * Describe a template category together with the nest and egg it maps to on this Panel.
     */
    private function describeCategory(array $category, array $existing): array
    {
        $reference = $category['egg_reference'] ?? null;
        $match = is_array($reference) ? $this->resolver->resolve($reference) : null;

        return [
            'name' => $category['name'],
            'icon' => $this->safeUrl($category['icon'] ?? null),
            'egg_reference' => $reference,
            'products' => $category['products'] ?? null,
            'exists' => isset($existing[mb_strtolower($category['name'])]),
            'match' => $match ? [
                'nest_id' => $match['nest']->id,
                'nest_name' => $match['nest']->name,
                'egg_id' => $match['egg']?->id,
                'egg_name' => $match['egg']?->name,
            ] : null,
        ];
    }

    /**
     * Names of the categories already on this Panel, which an install with duplicates
     * skipped will add products to instead of creating again.
     */
    private function existingCategoryNames(): array
    {
        return Category::query()->pluck('name')->mapWithKeys(fn ($name) => [mb_strtolower($name) => true])->all();
    }

    private function safeUrl(mixed $url): ?string
    {
        return is_string($url) && preg_match('#^https?://#i', $url) ? $url : null;
    }
}
