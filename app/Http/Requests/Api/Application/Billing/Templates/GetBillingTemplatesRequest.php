<?php

namespace Everest\Http\Requests\Api\Application\Billing\Templates;

use Everest\Models\AdminRole;
use Everest\Http\Requests\Api\Application\ApplicationApiRequest;

class GetBillingTemplatesRequest extends ApplicationApiRequest
{
    public function rules(): array
    {
        return [
            'refresh' => 'sometimes|boolean',
        ];
    }

    /**
     * Browsing templates is the first step of importing them, so it uses the same permission.
     */
    public function permission(): string
    {
        return AdminRole::BILLING_IMPORT;
    }
}
