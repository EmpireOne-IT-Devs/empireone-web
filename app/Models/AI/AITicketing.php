<?php

namespace App\Models\AI;

use App\Models\Department;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class AITicketing extends Model
{
    protected $fillable = [
        'ticket_number',
        'requester_id',
        'department_id',
        'assigned_to',
        'category',
        'subject',
        'description',
        'priority',
        'status',
        'site_location',
        'workstation_no',
        'account_id',
        'comments',
        'attachments',
        'activity_logs',
        'sla_due_at',
        'first_response_at',
        'resolved_at',
        'closed_at',
        'rating',
        'feedback',
    ];
    protected $casts = [
        'comments' => 'array',
        'attachments' => 'array',
        'activity_logs' => 'array',
        'sla_due_at' => 'datetime',
        'first_response_at' => 'datetime',
        'resolved_at' => 'datetime',
        'closed_at' => 'datetime',
    ];

    // Relationships
    public function requester()
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }


    // JSON Helper Methods
    public function addComment(int $userId, string $userName, string $message, bool $isInternal = false): void
    {
        $comments = $this->comments ?? [];
        $comments[] = [
            'id' => (string) Str::uuid(),
            'user_id' => $userId,
            'user_name' => $userName,
            'message' => $message,
            'is_internal' => $isInternal,
            'created_at' => now()->toIso8601String(),
        ];

        $this->update(['comments' => $comments]);
    }

    public function addAttachment(int $uploadedBy, string $fileName, string $filePath, string $fileType, int $fileSize): void
    {
        $attachments = $this->attachments ?? [];
        $attachments[] = [
            'id' => (string) Str::uuid(),
            'uploaded_by' => $uploadedBy,
            'file_name' => $fileName,
            'file_path' => $filePath,
            'file_type' => $fileType,
            'file_size' => $fileSize,
            'created_at' => now()->toIso8601String(),
        ];

        $this->update(['attachments' => $attachments]);
    }

    public function logActivity(int $actorId, string $actorName, string $action, array $changes = []): void
    {
        $logs = $this->activity_logs ?? [];
        $logs[] = [
            'id' => (string) Str::uuid(),
            'actor_id' => $actorId,
            'actor_name' => $actorName,
            'action' => $action,       // e.g., 'status_changed', 'assigned', 'created'
            'changes' => $changes,     // e.g., ['from' => 'open', 'to' => 'in_progress']
            'created_at' => now()->toIso8601String(),
        ];

        $this->update(['activity_logs' => $logs]);
    }
}
