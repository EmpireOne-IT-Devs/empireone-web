<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('asset_liability_form_assets', function (Blueprint $table) {
            $table->boolean('backfilled')->default(false);
        });

        foreach (['devices', 'monitors', 'peripherals', 'parts', 'other_assets'] as $category) {
            $issuances = DB::table('asset_item_requests as requests')
                ->join('asset_liability_forms as forms', 'forms.item_request_id', '=', 'requests.id')
                ->where('requests.asset_type', $category)
                ->where('requests.status', 'Issued')
                ->where('forms.status', 'Acknowledged')
                ->where('forms.source', 'digital')
                ->whereNotExists(function ($query) use ($category) {
                    $query->selectRaw('1')->from('asset_liability_form_assets as existing')
                        ->whereColumn('existing.liability_form_id', 'forms.id')
                        ->where('existing.asset_category', $category)
                        ->whereColumn('existing.asset_id', 'requests.asset_id');
                })
                ->select('forms.id')
                ->selectRaw('? as asset_category', [$category])
                ->addSelect('requests.asset_id', 'requests.asset_tag', 'forms.assignee_id')
                ->selectRaw('COALESCE(forms.acknowledged_by, forms.assignee_id)')
                ->selectRaw('CURRENT_TIMESTAMP as created_at')
                ->selectRaw('CURRENT_TIMESTAMP as updated_at')
                ->selectRaw('1 as backfilled');

            DB::table('asset_liability_form_assets')->insertUsing([
                'liability_form_id', 'asset_category', 'asset_id', 'asset_tag', 'issued_to_user_id',
                'issued_by', 'created_at', 'updated_at', 'backfilled',
            ], $issuances);
        }
    }

    public function down(): void
    {
        DB::table('asset_liability_form_assets')->where('backfilled', true)->delete();
        Schema::table('asset_liability_form_assets', function (Blueprint $table) {
            $table->dropColumn('backfilled');
        });
    }
};
