<?php

namespace Everest\Services\Billing;

use Everest\Models\Server;
use Everest\Models\Billing\Product;
use Everest\Services\Servers\SuspensionService;

class ServerRenewalService
{
    public function __construct(private SuspensionService $suspensionService)
    {
    }

    /**
     * Process the renewal of an existing billable server. When a billing cycle is
     * given the server is moved onto it, otherwise it renews on its current cycle.
     */
    public function handle(Server $server, ?string $cycle = null): Server
    {
        if ($server->isSuspended()) {
            $this->suspensionService->toggle($server, SuspensionService::ACTION_UNSUSPEND);
        }

        $cycle ??= $server->billing_cycle ?? Product::CYCLE_MONTHLY;

        $date = $server->renewal_date
            ->addDays(Product::cycleDays($cycle))
            ->toDateTimeString();

        $server->update(['renewal_date' => $date, 'billing_cycle' => $cycle]);

        return $server;
    }
}
