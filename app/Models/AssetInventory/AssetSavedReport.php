<?php

namespace App\Models\AssetInventory;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssetSavedReport extends Model
{
    public const FORMATS = ['csv', 'xlsx', 'pdf'];

    protected $fillable = [
        'uuid', 'name', 'report_type', 'filters', 'format', 'user_id', 'last_generated_at',
    ];

    protected $casts = ['filters' => 'array', 'last_generated_at' => 'datetime'];

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
