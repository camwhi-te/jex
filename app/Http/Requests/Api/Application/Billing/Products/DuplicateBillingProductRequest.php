<?php

namespace Everest\Http\Requests\Api\Application\Billing\Products;

use Everest\Models\AdminRole;
use Everest\Http\Requests\Api\Application\ApplicationApiRequest;

class DuplicateBillingProductRequest extends ApplicationApiRequest
{
    public function rules(): array
    {
        return [
            // Defaults to the product's current category when omitted.
            'category_id' => 'sometimes|integer|exists:categories,id',
        ];
    }

    public function permission(): string
    {
        return AdminRole::BILLING_PRODUCTS_CREATE;
    }
}
