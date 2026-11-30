<?php

namespace Everest\Http\Requests\Api\Application\Billing\Templates;

use Everest\Models\AdminRole;
use Everest\Http\Requests\Api\Application\ApplicationApiRequest;

class InstallBillingTemplateRequest extends ApplicationApiRequest
{
    public function rules(): array
    {
        return [
            'visible' => 'sometimes|boolean',
            'ignore_duplicates' => 'sometimes|boolean',

            // Keyed by the template's category UUID: where that category should deploy to.
            // Categories left out here use the egg the template names.
            'categories' => 'sometimes|array',
            'categories.*' => 'array',
            'categories.*.nest_id' => 'required|integer|exists:nests,id',
            'categories.*.egg_id' => 'nullable|integer|exists:eggs,id',
        ];
    }

    public function permission(): string
    {
        return AdminRole::BILLING_IMPORT;
    }
}
