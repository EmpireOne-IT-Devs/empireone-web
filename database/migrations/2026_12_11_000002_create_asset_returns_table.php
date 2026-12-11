<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('asset_returns', function (Blueprint $table) {
            $table->id();
            $table->uuid()->unique();
            $table->foreignId('asset_liability_form_asset_id')
                ->unique('asset_returns_issuance_unique')
                ->constrained('asset_liability_form_assets')
                ->restrictOnDelete();
            $table->string('reason', 100);
            $table->string('condition', 50);
            $table->text('notes')->nullable();
            $table->string('status', 30)->index();
            $table->foreignId('recorded_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('inspected_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->text('inspection_notes')->nullable();
            $table->timestamp('inspected_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('asset_returns');
    }
};
