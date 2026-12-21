<?php

namespace App\Models\AssetInventory;

use App\Models\AssetInventory\Concerns\HasAssetSite;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class AssetPeripheral extends Model
{
    use HasAssetSite, SoftDeletes;

    protected $table = 'asset_peripherals';

    protected $fillable = [
        'asset_tag', 'serial_number', 'peripheral_type', 'brand',
        'model', 'description', 'quantity', 'low_stock_threshold', 'status',
        'condition', 'price', 'purchase_date', 'account', 'location', 'site',
        'notes', 'imported_at',
        'site_id', 'location_id',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'purchase_date' => 'date',
        'imported_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (AssetPeripheral $model) {
            $model->uuid = (string) Str::uuid();
        });

        static::updating(function (AssetPeripheral $model) {
            $model->uuid = $model->getOriginal('uuid');
        });
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
