<?php

namespace Everest\Tests\Unit\Services\Billing;

use Everest\Tests\TestCase;
use Everest\Services\Billing\CatalogueService;

class CatalogueServiceTest extends TestCase
{
    private function service(): CatalogueService
    {
        return $this->app->make(CatalogueService::class);
    }

    public function testCopiesAreNamedAfterTheOriginal(): void
    {
        $this->assertSame('Starter (copy)', $this->service()->copyName('Starter', ['Starter']));
    }

    public function testCopyNamesAreNumberedWhenTaken(): void
    {
        $taken = ['Starter', 'Starter (copy)', 'Starter (copy 2)'];

        $this->assertSame('Starter (copy 3)', $this->service()->copyName('Starter', $taken));
    }

    public function testCopyingACopyDoesNotStackSuffixes(): void
    {
        $this->assertSame('Starter (copy 2)', $this->service()->copyName('Starter (copy)', ['Starter', 'Starter (copy)']));
    }

    public function testCopyNamesFitTheNameLimit(): void
    {
        $name = $this->service()->copyName(str_repeat('a', 191), []);

        $this->assertSame(191, mb_strlen($name));
        $this->assertStringEndsWith(' (copy)', $name);
    }
}
