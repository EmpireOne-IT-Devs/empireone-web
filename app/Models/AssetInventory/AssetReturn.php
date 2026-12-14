<?php

namespace App\Models\AssetInventory;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssetReturn extends Model
{
    public const PENDING_INSPECTION = 'Pending Inspection';

    public const RESTOCKED = 'Restocked';

    public const FOR_DISPOSAL = 'For Disposal';

    public const STATUSES = [self::PENDING_INSPECTION, self::RESTOCKED, self::FOR_DISPOSAL];

    public const REASONS = ['Resignation', 'Termination', 'Replacement', 'Upgrade', 'End of Loan'];

    public const CONDITIONS = ['Excellent', 'Good', 'Fair', 'Damaged'];

    public const DISPOSITIONS = ['restock', 'dispose'];

    protected $fillable = [
        'uuid', 'asset_liability_form_asset_id', 'reason', 'condition', 'notes', 'status',
        'recorded_by', 'inspected_by', 'inspection_notes', 'inspected_at',
    ];

    protected $casts = ['inspected_at' => 'datetime'];

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function issuance(): BelongsTo
    {
        return $this->belongsTo(AssetLiabilityFormAsset::class, 'asset_liability_form_asset_id');
    }

    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function inspectedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'inspected_by');
    }
}
