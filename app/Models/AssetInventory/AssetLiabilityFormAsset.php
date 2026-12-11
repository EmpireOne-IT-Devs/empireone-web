<?php

namespace App\Models\AssetInventory;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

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

    public static function returnLedgerReady(): bool
    {
        $model = new static;
        $schema = $model->getConnection()->getSchemaBuilder();

        return $schema->hasTable($model->getTable())
            && $schema->hasColumns($model->getTable(), ['liability_form_id', 'asset_category', 'asset_id', 'backfilled'])
            && $schema->hasTable('asset_returns');
    }

    public function scopeHeld(Builder $query): Builder
    {
        $query->whereHas('form', fn (Builder $form) => $form->where('status', AssetLiabilityForm::ACKNOWLEDGED));
        if ((new AssetReturn)->getConnection()->getSchemaBuilder()->hasTable('asset_returns')) {
            $query->whereDoesntHave('assetReturn');
        }

        return $query;
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(AssetLiabilityForm::class, 'liability_form_id');
    }

    public function assetReturn(): HasOne
    {
        return $this->hasOne(AssetReturn::class, 'asset_liability_form_asset_id');
    }
}
