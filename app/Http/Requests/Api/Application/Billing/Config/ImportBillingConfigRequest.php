<?php

namespace Everest\Http\Requests\Api\Application\Billing\Config;

use Everest\Models\AdminRole;
use Everest\Http\Requests\Api\Application\ApplicationApiRequest;

class ImportBillingConfigRequest extends ApplicationApiRequest
{
    public function rules(): array
    {
        return [
            'override' => 'nullable|boolean',
            'ignore_duplicates' => 'nullable|boolean',
        ] + self::dataRules();
    }

    /**
     * Rules for a billing configuration file under the "data" key. Product templates
     * downloaded from a remote repository are validated against these too.
     *
     * Egg and nest IDs aren't checked for existence here: the import service resolves
     * them (or the named egg_reference, which takes priority) and explains what is missing.
     */
    public static function dataRules(): array
    {
        return [
            'data' => 'required|array',

            'data.categories' => 'present|array',
            'data.categories.*' => 'array',
            'data.categories.*.uuid' => 'required|string|distinct',
            'data.categories.*.name' => 'required|string|min:3|max:191',
            'data.categories.*.icon' => 'nullable|string|max:300',
            'data.categories.*.description' => 'nullable|string|max:300',
            'data.categories.*.visible' => 'nullable|boolean',
            'data.categories.*.egg_id' => 'nullable|integer',
            'data.categories.*.nest_id' => 'nullable|required_without_all:data.categories.*.egg_id,data.categories.*.egg_reference|integer',
            'data.categories.*.egg_reference' => 'nullable|array',
            'data.categories.*.egg_reference.nest' => 'required_with:data.categories.*.egg_reference|string|max:191',
            'data.categories.*.egg_reference.egg' => 'nullable|string|max:191',
            'data.categories.*.egg_reference.author' => 'nullable|string|max:191',

            'data.products' => 'present|array',
            'data.products.*' => 'array',
            'data.products.*.category_uuid' => 'required|string',
            'data.products.*.name' => 'required|string|min:3|max:191',
            'data.products.*.icon' => 'nullable|string|min:3|max:300',
            'data.products.*.price' => 'required|numeric|min:0',
            'data.products.*.yearly_price' => 'nullable|numeric|gt:0',
            'data.products.*.description' => 'nullable|string|max:300',
            'data.products.*.cpu_limit' => 'required|integer|min:0',
            'data.products.*.memory_limit' => 'required|integer',
            'data.products.*.disk_limit' => 'required|integer',
            'data.products.*.backup_limit' => 'required|integer|min:0',
            'data.products.*.database_limit' => 'required|integer|min:0',
            'data.products.*.allocation_limit' => 'required|integer|min:0',
        ];
    }

    public function permission(): string
    {
        return AdminRole::BILLING_IMPORT;
    }
}
