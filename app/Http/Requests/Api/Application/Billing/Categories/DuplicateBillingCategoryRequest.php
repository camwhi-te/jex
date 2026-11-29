<?php

namespace Everest\Http\Requests\Api\Application\Billing\Categories;

use Everest\Models\AdminRole;
use Everest\Http\Requests\Api\Application\ApplicationApiRequest;

class DuplicateBillingCategoryRequest extends ApplicationApiRequest
{
    public function rules(): array
    {
        return [
            'with_products' => 'sometimes|boolean',
        ];
    }

    public function permission(): string
    {
        return AdminRole::BILLING_CATEGORIES_CREATE;
    }

    /**
     * Copying the products along with the category also creates products, so that
     * needs the product creation permission as well.
     */
    public function authorize(): bool
    {
        if (!parent::authorize()) {
            return false;
        }

        if ($this->user()->root_admin || !$this->boolean('with_products', true)) {
            return true;
        }

        $role = AdminRole::find($this->user()->admin_role_id);

        return in_array(AdminRole::BILLING_PRODUCTS_CREATE, $role->permissions ?? []);
    }
}
