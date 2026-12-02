<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Databases set up from a manual import already have some of these columns, so add only the missing ones.
        $missing = fn (string $column) => ! Schema::hasColumn('leave_requests', $column);

        Schema::table('leave_requests', function (Blueprint $table) use ($missing) {
            if ($missing('endorsed_by')) {
                $table->foreignId('endorsed_by')->nullable()->after('status')->constrained('users')->nullOnDelete();
            }
            if ($missing('endorsed_at')) {
                $table->timestamp('endorsed_at')->nullable()->after('endorsed_by');
            }
            if ($missing('accounting_note')) {
                $table->text('accounting_note')->nullable()->after('supervisor_note');
            }
        });
    }

    public function down(): void
    {
        Schema::table('leave_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('endorsed_by');
            $table->dropColumn(['endorsed_at', 'accounting_note']);
        });
    }
};
