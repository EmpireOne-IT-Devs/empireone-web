<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('asset_saved_reports', function (Blueprint $table) {
            $table->id();
            $table->uuid()->unique();
            $table->string('name', 150);
            $table->string('report_type', 40);
            $table->json('filters');
            $table->string('format', 10);
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->timestamp('last_generated_at')->nullable();
            $table->timestamps();
            $table->index(['report_type', 'last_generated_at'], 'asset_saved_reports_type_generated_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('asset_saved_reports');
    }
};
