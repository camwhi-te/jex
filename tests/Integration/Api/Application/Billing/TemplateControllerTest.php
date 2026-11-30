<?php

namespace Everest\Tests\Integration\Api\Application\Billing;

use Everest\Models\Egg;
use Everest\Models\Nest;
use Everest\Models\User;
use Everest\Models\AdminRole;
use Illuminate\Http\Response;
use Everest\Models\Billing\Product;
use Everest\Models\Billing\Category;
use Illuminate\Support\Facades\Http;
use Illuminate\Http\Client\ConnectionException;
use Everest\Tests\Integration\Api\Application\ApplicationApiIntegrationTestCase;

/**
 * Note: a request that throws rolls the test's database transaction back (see
 * Everest\Exceptions\Handler::render), so failing requests are made last in a test.
 */
class TemplateControllerTest extends ApplicationApiIntegrationTestCase
{
    private const SOURCE = 'https://templates.test/repo';

    private const CATEGORY_UUID = '11111111-1111-5111-8111-111111111111';

    public function setUp(): void
    {
        parent::setUp();

        config(['modules.billing.templates.url' => self::SOURCE]);
        cache()->forget('billing:templates:index:' . sha1(self::SOURCE));
    }

    /**
     * Templates are listed with the nest and egg each category maps to on this Panel,
     * and malformed entries (such as paths outside templates/) are dropped.
     */
    public function testTemplatesAreListedWithLocalEggMatches(): void
    {
        $this->fakeRepository(index: $this->index([
            ['id' => '../../etc', 'path' => '../../etc/passwd', 'name' => 'Bad', 'categories' => []],
        ]));
        $paper = $this->paperEgg();

        $response = $this->getJson('/api/application/billing/templates');

        $response->assertOk();
        $response->assertJsonPath('source.url', self::SOURCE);
        $response->assertJsonCount(1, 'templates');
        $response->assertJsonPath('templates.0.id', 'minecraft/test-paper');
        $response->assertJsonPath('templates.0.categories.0.match.egg_id', $paper->id);
        $response->assertJsonPath('templates.0.categories.0.match.nest_id', $paper->nest_id);
        $response->assertJsonPath('templates.0.categories.0.exists', false);
    }

    public function testTemplateCanBePreviewed(): void
    {
        $this->fakeRepository();

        $response = $this->getJson('/api/application/billing/templates/minecraft/test-paper');

        $response->assertOk();
        $response->assertJsonPath('template.name', 'Test Paper');
        $response->assertJsonPath('categories.0.uuid', self::CATEGORY_UUID);
        $response->assertJsonPath('categories.0.match.egg_id', $this->paperEgg()->id);
        $response->assertJsonCount(2, 'products');
        $response->assertJsonPath('products.0.limits.memory', 1024);
    }

    /**
     * Installing creates hidden categories linked to the matching local egg, and
     * installing again with duplicates skipped adds nothing.
     */
    public function testTemplateIsInstalledAndReinstallSkipsDuplicates(): void
    {
        $this->fakeRepository();
        $paper = $this->paperEgg();

        $this->postJson('/api/application/billing/templates/minecraft/test-paper/install')
            ->assertOk()
            ->assertJsonPath('created', ['categories' => 1, 'products' => 2]);

        $category = Category::where('name', 'Test: Paper')->firstOrFail();
        $this->assertSame($paper->id, (int) $category->egg_id);
        $this->assertSame($paper->nest_id, (int) $category->nest_id);
        $this->assertFalse((bool) $category->visible);
        $this->assertSame(['Test Paper 1 GB', 'Test Paper 2 GB'], $category->products()->orderBy('id')->pluck('name')->all());

        $this->postJson('/api/application/billing/templates/minecraft/test-paper/install', ['ignore_duplicates' => true])
            ->assertOk()
            ->assertJsonPath('created', ['categories' => 0, 'products' => 0]);

        $this->assertSame(1, Category::where('name', 'Test: Paper')->count());
    }

    public function testInstallUsesTheEggChosenByTheAdmin(): void
    {
        $this->fakeRepository();
        $vanilla = Egg::where('name', 'Vanilla Minecraft')->firstOrFail();

        $this->postJson('/api/application/billing/templates/minecraft/test-paper/install', [
            'visible' => true,
            // The nest is taken from the egg, so a mismatched nest_id is corrected.
            'categories' => [self::CATEGORY_UUID => ['nest_id' => Nest::where('id', '!=', $vanilla->nest_id)->value('id'), 'egg_id' => $vanilla->id]],
        ])->assertOk();

        $category = Category::where('name', 'Test: Paper')->firstOrFail();
        $this->assertSame($vanilla->id, (int) $category->egg_id);
        $this->assertSame($vanilla->nest_id, (int) $category->nest_id);
        $this->assertTrue((bool) $category->visible);
    }

    public function testInstallFailsWhenTheNamedEggIsMissing(): void
    {
        $template = $this->template();
        $template['categories'][0]['egg_reference']['egg'] = 'An Egg That Does Not Exist';
        $this->fakeRepository(template: $template);

        $this->postJson('/api/application/billing/templates/minecraft/test-paper/install')
            ->assertStatus(Response::HTTP_BAD_REQUEST)
            ->assertJsonPath('errors.0.detail', 'The "Test: Paper" category needs the "An Egg That Does Not Exist" egg in the "Minecraft" nest, which could not be found on this Panel. Install or rename the egg and try again.');

        $this->assertFalse(Category::where('name', 'Test: Paper')->exists());
    }

    public function testInvalidTemplateIsRejected(): void
    {
        $template = $this->template();
        $template['products'][0]['price'] = -5;
        $this->fakeRepository(template: $template);

        $this->postJson('/api/application/billing/templates/minecraft/test-paper/install')
            ->assertStatus(Response::HTTP_BAD_REQUEST);

        $this->assertFalse(Product::where('name', 'Test Paper 1 GB')->exists());
    }

    public function testUnknownTemplateReturnsNotFound(): void
    {
        $this->fakeRepository();

        $this->postJson('/api/application/billing/templates/minecraft/does-not-exist/install')
            ->assertNotFound();
    }

    public function testUnreachableRepositoryReturnsAnError(): void
    {
        Http::fake(fn () => throw new ConnectionException('Connection refused'));

        $this->getJson('/api/application/billing/templates')
            ->assertStatus(Response::HTTP_BAD_REQUEST)
            ->assertJsonPath('errors.0.detail', 'Could not connect to the template repository at ' . self::SOURCE . '.');
    }

    public function testTemplatesRequireTheImportPermission(): void
    {
        $this->fakeRepository();

        $role = AdminRole::factory()->create(['permissions' => [AdminRole::BILLING_READ]]);
        $user = User::factory()->create(['root_admin' => false, 'admin_role_id' => $role->id]);
        $this->createNewDefaultApiKey($user);

        $this->getJson('/api/application/billing/templates')->assertForbidden();
    }

    /**
     * A normal billing import understands egg references too, so template files can be
     * uploaded by hand.
     */
    public function testConfigImportResolvesEggReferences(): void
    {
        $this->postJson('/api/application/billing/config/import', [
            'data' => $this->template(),
            'ignore_duplicates' => true,
        ])->assertNoContent();

        $category = Category::where('name', 'Test: Paper')->firstOrFail();
        $this->assertSame($this->paperEgg()->id, (int) $category->egg_id);
        $this->assertSame(2, $category->products()->count());
    }

    public function testConfigImportStillAcceptsNumericIds(): void
    {
        $paper = $this->paperEgg();

        $this->postJson('/api/application/billing/config/import', [
            'data' => [
                'categories' => [['uuid' => 'legacy', 'name' => 'Legacy Category', 'egg_id' => $paper->id, 'nest_id' => $paper->nest_id]],
                'products' => [],
            ],
        ])->assertNoContent();

        $this->assertSame($paper->id, (int) Category::where('name', 'Legacy Category')->value('egg_id'));
    }

    public function testExportIncludesEggReferences(): void
    {
        $paper = $this->paperEgg();
        Category::create([
            'uuid' => self::CATEGORY_UUID,
            'name' => 'Exported Paper',
            'nest_id' => $paper->nest_id,
            'egg_id' => $paper->id,
            'visible' => true,
        ]);

        $response = $this->postJson('/api/application/billing/config/export');
        $response->assertOk();

        $export = json_decode($response->streamedContent(), true);
        $category = collect($export['categories'])->firstWhere('name', 'Exported Paper');

        $this->assertSame(['nest' => 'Minecraft', 'egg' => 'Paper', 'author' => $paper->author], $category['egg_reference']);
    }

    private function paperEgg(): Egg
    {
        return Egg::where('name', 'Paper')->whereHas('nest', fn ($q) => $q->where('name', 'Minecraft'))->firstOrFail();
    }

    private function fakeRepository(?array $index = null, ?array $template = null): void
    {
        Http::fake([
            self::SOURCE . '/index.json' => Http::response($index ?? $this->index()),
            self::SOURCE . '/templates/minecraft/test-paper/template.json' => Http::response($template ?? $this->template()),
            '*' => Http::response('Not found', 404),
        ]);
    }

    private function index(array $extra = []): array
    {
        return [
            'schema' => 1,
            'name' => 'Test templates',
            'repository' => 'https://github.com/example/templates',
            'templates' => array_merge([[
                'id' => 'minecraft/test-paper',
                'name' => 'Test Paper',
                'description' => 'Paper plans for testing.',
                'group' => 'Minecraft',
                'tags' => ['simple'],
                'icon' => 'https://cdn.example.com/paper.svg',
                'path' => 'templates/minecraft/test-paper/template.json',
                'categories' => [[
                    'name' => 'Test: Paper',
                    'icon' => 'https://cdn.example.com/paper.svg',
                    'egg_reference' => ['nest' => 'Minecraft', 'egg' => 'Paper', 'author' => 'parker@pterodactyl.io'],
                    'products' => 2,
                ]],
                'product_count' => 2,
                'price' => ['min' => 1.49, 'max' => 2.99],
                'memory' => ['min' => 1024, 'max' => 2048],
            ]], $extra),
        ];
    }

    private function template(): array
    {
        $product = fn (int $gb, float $price) => [
            'uuid' => "product-{$gb}",
            'category_uuid' => self::CATEGORY_UUID,
            'name' => "Test Paper {$gb} GB",
            'icon' => 'https://cdn.example.com/paper.svg',
            'price' => $price,
            'yearly_price' => round($price * 10, 2),
            'description' => 'A test plan.',
            'cpu_limit' => 100 * $gb,
            'memory_limit' => 1024 * $gb,
            'disk_limit' => 10240 * $gb,
            'backup_limit' => 1,
            'database_limit' => 1,
            'allocation_limit' => 1,
        ];

        return [
            'template' => ['schema' => 1, 'id' => 'minecraft/test-paper', 'name' => 'Test Paper'],
            'categories' => [[
                'uuid' => self::CATEGORY_UUID,
                'name' => 'Test: Paper',
                'icon' => 'https://cdn.example.com/paper.svg',
                'description' => 'Paper for testing.',
                'visible' => false,
                'egg_reference' => ['nest' => 'Minecraft', 'egg' => 'Paper', 'author' => 'parker@pterodactyl.io'],
            ]],
            'products' => [$product(1, 1.49), $product(2, 2.99)],
        ];
    }
}
