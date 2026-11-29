<?php

namespace Everest\Tests\Unit\Services\Billing;

use Everest\Models\Server;
use Everest\Tests\TestCase;
use Everest\Models\Billing\Product;
use Everest\Exceptions\DisplayException;
use Everest\Services\Billing\UpgradeService;

class YearlyBillingTest extends TestCase
{
    public function setUp(): void
    {
        parent::setUp();

        config(['modules.billing.renewal.days' => 30]);
    }

    public function testMonthlyPriceIsAlwaysAvailable(): void
    {
        $product = new Product(['price' => 10, 'yearly_price' => null]);

        $this->assertSame(10.0, $product->priceFor(Product::CYCLE_MONTHLY));
        $this->assertFalse($product->offersYearly());
        $this->assertNull($product->priceFor(Product::CYCLE_YEARLY));
    }

    public function testYearlyPriceIsUsedWhenSet(): void
    {
        $product = new Product(['price' => 10, 'yearly_price' => 100]);

        $this->assertTrue($product->offersYearly());
        $this->assertSame(100.0, $product->priceFor(Product::CYCLE_YEARLY));
    }

    public function testFreeProductsNeverOfferYearlyBilling(): void
    {
        $product = new Product(['price' => 0, 'yearly_price' => 100]);

        $this->assertFalse($product->offersYearly());
        $this->assertNull($product->priceFor(Product::CYCLE_YEARLY));
    }

    public function testCycleLengths(): void
    {
        $this->assertSame(30, Product::cycleDays(Product::CYCLE_MONTHLY));
        $this->assertSame(365, Product::cycleDays(Product::CYCLE_YEARLY));
    }

    public function testUpgradeChargeIsProratedOverTheYearForYearlyServers(): void
    {
        $this->freezeTime();

        $server = (new Server())->forceFill(['billing_cycle' => Product::CYCLE_YEARLY]);
        $server->renewal_date = now()->addDays(73);

        $existing = new Product(['price' => 10, 'yearly_price' => 100]);
        $new = new Product(['price' => 20, 'yearly_price' => 200]);

        // 73 of 365 days left is a fifth of the yearly price difference.
        $this->assertSame(20.0, (new UpgradeService())->charge($server, $existing, $new));
    }

    public function testUpgradeChargeUsesMonthlyPricesForMonthlyServers(): void
    {
        $this->freezeTime();

        $server = (new Server())->forceFill(['billing_cycle' => Product::CYCLE_MONTHLY]);
        $server->renewal_date = now()->addDays(15);

        $existing = new Product(['price' => 10, 'yearly_price' => 100]);
        $new = new Product(['price' => 20, 'yearly_price' => 200]);

        $this->assertSame(5.0, (new UpgradeService())->charge($server, $existing, $new));
    }

    public function testYearlyServerCannotUpgradeToAPlanWithoutAYearlyPrice(): void
    {
        $server = (new Server())->forceFill(['billing_cycle' => Product::CYCLE_YEARLY]);
        $server->renewal_date = now()->addDays(100);

        $existing = new Product(['price' => 10, 'yearly_price' => 100]);
        $new = new Product(['price' => 20, 'yearly_price' => null]);

        $this->expectException(DisplayException::class);

        (new UpgradeService())->charge($server, $existing, $new);
    }
}
