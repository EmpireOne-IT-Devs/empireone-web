<?php

namespace App\Models\AssetInventory;

use App\Models\AssetInventory\Concerns\HasAssetSite;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class AssetSystemUnit extends Model
{
    use HasAssetSite, SoftDeletes;

    public const TYPES = ['Desktop', 'Workstation', 'Server'];

    public const STATUSES = ['Available', 'Assigned', 'Maintenance', 'Retired'];

    protected $table = 'asset_system_units';

    protected $fillable = [
        'asset_tag', 'serial_number', 'name', 'system_type', 'cpu', 'ram', 'storage', 'os', 'status',
        'condition', 'nature', 'price', 'purchase_date', 'account', 'location', 'station', 'imported_at',
        'site_id', 'location_id',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'purchase_date' => 'date',
        'imported_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (AssetSystemUnit $model) {
            $model->uuid = (string) Str::uuid();
        });

        static::updating(function (AssetSystemUnit $model) {
            $model->uuid = $model->getOriginal('uuid');
        });
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
