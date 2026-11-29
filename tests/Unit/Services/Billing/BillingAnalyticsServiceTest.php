<?php

namespace Everest\Tests\Unit\Services\Billing;

use Everest\Tests\TestCase;
use Everest\Models\Billing\Product;
use Everest\Services\Billing\BillingAnalyticsService;

class BillingAnalyticsServiceTest extends TestCase
{
    private function product(float $price, ?float $yearly = null): Product
    {
        return new Product(['price' => $price, 'yearly_price' => $yearly]);
    }

    public function testMonthlyServersContributeTheirMonthlyPrice(): void
    {
        $this->assertSame(10.0, BillingAnalyticsService::monthlyValue($this->product(10, 100), Product::CYCLE_MONTHLY));
    }

    public function testYearlyServersContributeAPerMonthShareOfTheYearlyPrice(): void
    {
        $this->assertEqualsWithDelta(8.3333, BillingAnalyticsService::monthlyValue($this->product(10, 100), Product::CYCLE_YEARLY), 0.0001);
        $this->assertSame(100.0, BillingAnalyticsService::cycleAmount($this->product(10, 100), Product::CYCLE_YEARLY));
    }

    public function testYearlyServersFallBackToMonthlyPriceWhenYearlyIsNoLongerOffered(): void
    {
        // The product dropped its yearly price: the server is charged the monthly price per cycle.
        $this->assertSame(10.0, BillingAnalyticsService::cycleAmount($this->product(10), Product::CYCLE_YEARLY));
        $this->assertSame(10.0, BillingAnalyticsService::monthlyValue($this->product(10), Product::CYCLE_YEARLY));
    }

    public function testFreeProductsContributeNothing(): void
    {
        $this->assertSame(0.0, BillingAnalyticsService::monthlyValue($this->product(0, 50), Product::CYCLE_YEARLY));
    }
}
