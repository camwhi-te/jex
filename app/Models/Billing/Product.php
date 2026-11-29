<?php

namespace Everest\Models\Billing;

use Carbon\Carbon;
use Everest\Models\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property string $uuid
 * @property string $category_uuid
 * @property string $name
 * @property string $icon
 * @property float $price
 * @property float|null $yearly_price
 * @property string $description
 * @property int $cpu_limit
 * @property int $memory_limit
 * @property int $disk_limit
 * @property int $backup_limit
 * @property int $database_limit
 * @property int $allocation_limit
 * @property Carbon $created_at
 * @property Carbon $updated_at
 * @property mixed $category
 */
class Product extends Model
{
    /**
     * The resource name for this model when it is transformed into an
     * API representation using fractal.
     */
    public const RESOURCE_NAME = 'product';

    public const CYCLE_MONTHLY = 'monthly';
    public const CYCLE_YEARLY = 'yearly';

    public const CYCLES = [self::CYCLE_MONTHLY, self::CYCLE_YEARLY];

    /**
     * The number of days a yearly billing cycle lasts for.
     */
    public const YEARLY_DAYS = 365;

    /**
     * The table associated with the model.
     */
    protected $table = 'products';

    /**
     * Fields that are mass assignable.
     */
    protected $fillable = [
        'uuid', 'category_uuid',
        'name', 'icon', 'price', 'yearly_price', 'description',
        'cpu_limit', 'memory_limit', 'disk_limit',
        'backup_limit', 'database_limit', 'allocation_limit',
    ];

    /**
     * Cast values to correct type.
     */
    protected $casts = [
        'price' => 'float',
        'yearly_price' => 'float',
        'cpu_limit' => 'integer',
        'memory_limit' => 'integer',
        'disk_limit' => 'integer',
        'backup_limit' => 'integer',
        'database_limit' => 'integer',
        'allocation_limit' => 'integer',
    ];

    public static array $validationRules = [
        'uuid' => 'required|string|size:36',
        'category_uuid' => 'string|exists:categories,uuid',

        'name' => 'required|string|min:3|max:191',
        'icon' => 'nullable|string|min:3|max:300',
        'price' => 'required',
        'yearly_price' => 'nullable|numeric|gt:0',
        'description' => 'nullable|string|max:300',

        'cpu_limit' => 'required|integer',
        'memory_limit' => 'required|integer',
        'disk_limit' => 'required|integer',

        'backup_limit' => 'required|integer',
        'database_limit' => 'required|integer',
        'allocation_limit' => 'required|integer',
    ];

    /**
     * Gets information for the category associated with this product.
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_uuid', 'uuid');
    }

    /**
     * Identifies whether this is a free or paid product.
     */
    public function isPaid(): bool
    {
        if ($this->price <= 0) {
            return false;
        }

        return true;
    }

    /**
     * Identifies whether customers can choose to be billed yearly for this product.
     * Free products only ever renew on the standard cycle.
     */
    public function offersYearly(): bool
    {
        return $this->isPaid() && !is_null($this->yearly_price) && $this->yearly_price > 0;
    }

    /**
     * Returns the price charged for a single billing cycle, or null if the product
     * cannot be billed on that cycle.
     */
    public function priceFor(string $cycle): ?float
    {
        return match ($cycle) {
            self::CYCLE_MONTHLY => (float) $this->price,
            self::CYCLE_YEARLY => $this->offersYearly() ? (float) $this->yearly_price : null,
            default => null,
        };
    }

    /**
     * Returns the number of days a server stays active for after paying for a cycle.
     */
    public static function cycleDays(string $cycle): int
    {
        return $cycle === self::CYCLE_YEARLY
            ? self::YEARLY_DAYS
            : (int) config('modules.billing.renewal.days', 30);
    }
}
