<?php

namespace App\Models\AssetInventory;

use App\Models\AssetInventory\Concerns\HasAssetSite;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class AssetOtherAsset extends Model
{
    use HasAssetSite, SoftDeletes;

    protected $table = 'asset_other_assets';

    protected $fillable = [
        'asset_tag', 'serial_number', 'name', 'category', 'details',
        'status', 'condition', 'nature', 'price', 'purchase_date', 'account',
        'assigned_to', 'location', 'site', 'notes', 'imported_at',
        'site_id', 'location_id',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'purchase_date' => 'date',
        'imported_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (AssetOtherAsset $model) {
            $model->uuid = (string) Str::uuid();
        });

        static::updating(function (AssetOtherAsset $model) {
            $model->uuid = $model->getOriginal('uuid');
        });
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
