<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('asset_liability_form_assets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('liability_form_id')->constrained('asset_liability_forms')->restrictOnDelete();
            $table->string('asset_category', 20);
            $table->unsignedBigInteger('asset_id');
            $table->string('asset_tag')->nullable();
            $table->foreignId('issued_to_user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('issued_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->unique(['liability_form_id', 'asset_category', 'asset_id'], 'asset_liability_form_asset_unique');
            $table->index(['asset_category', 'asset_id'], 'asset_liability_form_asset_lookup');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('asset_liability_form_assets');
    }
};
