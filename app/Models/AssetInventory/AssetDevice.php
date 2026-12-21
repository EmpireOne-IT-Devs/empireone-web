<?php

namespace App\Models\AssetInventory;

use App\Models\AssetInventory\Concerns\HasAssetSite;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class AssetDevice extends Model
{
    use HasAssetSite, SoftDeletes;

    protected $table = 'asset_devices';

    protected $fillable = [
        'asset_tag',
        'serial_number',
        'device_type',
        'brand',
        'model',
        'status',
        'availability',
        'condition',
        'nature',
        'price',
        'purchase_date',
        'account',
        'issued_to',
        'received_by',
        'location',
        'site',
        'site_id',
        'location_id',
        'notes',
        'imported_at',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'purchase_date' => 'date',
        'imported_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (AssetDevice $device) {
            $device->uuid = (string) Str::uuid();
        });

        static::updating(function (AssetDevice $device) {
            $device->uuid = $device->getOriginal('uuid');
        });
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
