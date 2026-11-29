<?php

namespace Everest\Http\Requests\Api\Application\Billing\Products;

use Everest\Models\AdminRole;
use Everest\Http\Requests\Api\Application\ApplicationApiRequest;

class TransferBillingProductRequest extends ApplicationApiRequest
{
    public function rules(): array
    {
        return [
            'category_id' => 'required|integer|exists:categories,id',
        ];
    }

    public function permission(): string
    {
        return AdminRole::BILLING_PRODUCTS_UPDATE;
    }
}
