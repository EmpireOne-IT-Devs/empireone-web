<?php

namespace App\Models\AssetInventory;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssetLiabilityFormAsset extends Model
{
    protected $fillable = [
        'liability_form_id', 'asset_category', 'asset_id', 'asset_tag', 'issued_to_user_id', 'issued_by',
    ];

    public static function tableExists(): bool
    {
        $model = new static;

        return $model->getConnection()->getSchemaBuilder()->hasTable($model->getTable());
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(AssetLiabilityForm::class, 'liability_form_id');
    }
}
