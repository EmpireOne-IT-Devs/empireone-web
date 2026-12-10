<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('a_i_ticketings', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_number', 30)->unique(); // e.g., TKT-2026-000142

            // Relationships
            $table->foreignId('requester_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('department_id')->constrained()->restrictOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();

            // Ticket Details
            $table->string('category', 100)->nullable(); // e.g., 'Hardware', 'Payroll Dispute', 'VPN Access'
            $table->string('subject', 200);
            $table->text('description');
            $table->enum('priority', ['low', 'medium', 'high', 'urgent'])->default('medium');
            $table->enum('status', [
                'open',
                'in_progress',
                'pending_user',
                'escalated',
                'resolved',
                'closed',
                'cancelled',
            ])->default('open');

            // BPO-Specific Context
            $table->string('site_location', 100)->nullable();   
            $table->string('workstation_no', 50)->nullable();   
            $table->unsignedBigInteger('account_id')->nullable();

            // Consolidated JSON Columns
            $table->json('comments')->nullable();
            $table->json('attachments')->nullable();
            $table->json('activity_logs')->nullable();

            // SLA & Timestamps
            $table->timestamp('sla_due_at')->nullable();
            $table->timestamp('first_response_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();

            // Indexes
            $table->index(['department_id', 'status']);
            $table->index(['sla_due_at', 'status']);
            $table->index('category');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('a_i_ticketings');
    }
};
