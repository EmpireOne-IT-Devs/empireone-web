<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('asset_liability_forms', function (Blueprint $table) {
            $table->boolean('acknowledged_on_behalf')->default(false);
            $table->string('acknowledgment_note', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('asset_liability_forms', function (Blueprint $table) {
            $table->dropColumn(['acknowledged_on_behalf', 'acknowledgment_note']);
        });
    }
};
