<?php

namespace App\Http\Controllers;

use App\Events\AITicketClosed;
use App\Events\AITicketCommented;
use App\Events\AITicketCreated;
use App\Models\AI\AITicketing;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AITicketingController extends Controller
{

    public function ai_ticket_close(Request $request)
    {
        $ticket = AITicketing::findOrFail($request->input('ticket_id'));
        $user = Auth::user();
        $isCreator = (int) $ticket->requester_id === (int) $user->id;

        if (!$isCreator) {
            $employee = $user->account_employee()->first();
            $isDepartmentStaff = $employee
                && (int) $employee->department_id === (int) $ticket->department_id;

            if (!$isDepartmentStaff) {
                return response()->json([
                    'message' => 'You are not authorized to close this ticket.',
                ], 403);
            }
        }

        $validated = $request->validate([
            'ticket_id' => ['required', 'integer'],
            'rating'    => [$isCreator ? 'required' : 'nullable', 'integer', 'min:1', 'max:5'],
            'feedback'  => [$isCreator ? 'required' : 'nullable', 'string', 'max:2000'],
        ]);

        $table = $ticket->getTable();
        $wasAlreadyClosed = $ticket->status === 'closed';

        $ticket->status = 'closed';

      

        $logs = is_array($ticket->activity_logs)
            ? $ticket->activity_logs
            : (json_decode($ticket->activity_logs ?? '[]', true) ?: []);

        $logs[] = [
            'id'         => (string) Str::uuid(),
            'actor_id'   => $user->id,
            'actor_name' => $user->name,
            'action'     => $wasAlreadyClosed && $isCreator ? 'rated' : 'closed',
            'changes'    => [
                'status'   => 'closed',
                'rating'   => $isCreator ? (int) $validated['rating'] : $ticket->rating,
                'feedback' => $isCreator ? trim($validated['feedback']) : $ticket->feedback,
            ],
            'created_at' => now()->toIso8601String(),
        ];

        $ticket->activity_logs = $logs;
        $ticket->save();

        broadcast(new AITicketClosed($ticket))->toOthers();

        return response()->json([
            'message' => $isCreator
                ? 'Feedback submitted and ticket closed.'
                : 'Ticket closed. Waiting for creator rating.',
            'data'    => $ticket,
        ]);
    }
    public function show($id)
    {
        $ticket = AITicketing::with([
            'requester:id,name',
            'department:id,name',
        ])->findOrFail($id);

        $comments = is_array($ticket->comments)
            ? $ticket->comments
            : (json_decode($ticket->comments ?? '[]', true) ?: []);

        $attachments = is_array($ticket->attachments)
            ? $ticket->attachments
            : (json_decode($ticket->attachments ?? '[]', true) ?: []);

        $ticket->setAttribute('comments', array_values($comments));
        $ticket->setAttribute('attachments', array_values($attachments));

        return response()->json([
            'data' => $ticket,
        ]);
    }
    public function ai_ticket_message(Request $request)
    {
        $validated = $request->validate([
            'ticket_id' => ['required', 'integer'],
            'comment'   => ['required', 'string', 'max:5000'],
        ]);

        $ticket = AITicketing::with([
            'requester:id,name',
            'requester.account_employee',
            'department:id,name',
        ])->findOrFail($validated['ticket_id']);

        $user = Auth::user();

        $newComment = [
            'id'          => (string) Str::uuid(),
            'user_id'     => $user->id,
            'user_name'   => $user->name,
            'sender_name' => $user->name,
            'comment'     => trim($validated['comment']),
            'message'     => trim($validated['comment']),
            'created_at'  => now()->toIso8601String(),
        ];

        $comments = is_array($ticket->comments)
            ? $ticket->comments
            : (json_decode($ticket->comments ?? '[]', true) ?: []);

        $comments[] = $newComment;
        $ticket->comments = $comments;
        $ticket->save();

        broadcast(new AITicketCommented($ticket, $newComment))->toOthers();

        return response()->json([
            'message' => 'Message sent.',
            'data'    => $newComment,
        ], 201);
    }
    public function index(Request $request)
    {
        $query = AITicketing::with(['requester:id,name,email', 'assignee:id,name,email', 'department:id,name'])
            ->latest();

        if ($request->filled('department_id')) {
            $query->where('department_id', $request->department_id);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('priority')) {
            $query->where('priority', $request->priority);
        }

        if ($request->filled('requester_id')) {
            $query->where('requester_id', $request->requester_id);
        }

        return response()->json([
            'data' => $query->paginate($request->integer('per_page', 15)),
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'department_id'    => ['required', 'exists:departments,id'],
            'category'         => ['required', 'string', 'max:100'],
            'priority'         => ['required', 'in:low,medium,high,urgent'],
            'site_location'    => ['required', 'string', 'max:100'],
            'workstation_no'   => ['required', 'string', 'max:50'],
            'campaign_account' => ['nullable', 'string', 'max:100'],
            'subject'          => ['required', 'string', 'max:200'],
            'description'      => ['required', 'string'],
            // 'attachments'      => ['nullable', 'array', 'max:5'], // optional: limit to 5 files
            // 'attachments.*'    => ['file'],
        ]);
        $user = Auth::user()?->load(['account_employee']);

        $account_id = $user?->account_employee?->account_id ?? null;
        $attachments = [];
        if ($request->hasFile('attachments')) {
            foreach ($request->file('attachments') as $file) {
                $path = $file->store('tickets/attachments', 's3');
                if ($path) {
                    $attachments[] = [
                        'id'          => (string) Str::uuid(),
                        'uploaded_by' => $user?->id,
                        'file_name'   => $file->getClientOriginalName(),
                        'file_path'   => $path,
                        'file_url'    => Storage::disk('s3')->url($path),
                        'file_type'   => $file->getMimeType(),
                        'file_size'   => $file->getSize(),
                        'created_at'  => now()->toIso8601String(),
                    ];
                }
            }
        }

        // Calculate SLA deadline based on priority
        $slaHours = match ($validated['priority']) {
            'urgent' => 4,
            'high'   => 8,
            'medium' => 24,
            'low'    => 48,
        };

        // Generate unique ticket number (e.g., TKT-2026-000001)
        $nextId = (AITicketing::max('id') ?? 0) + 1;
        $ticketNumber = sprintf('TKT-%s-%06d', now()->format('Y'), $nextId);

        $ticket = AITicketing::create([
            'ticket_number'    => $ticketNumber,
            'requester_id'     => $user?->id,
            'department_id'    => $validated['department_id'],
            'category'         => $validated['category'],
            'priority'         => $validated['priority'],
            'status'           => 'open',
            'site_location'    => $validated['site_location'],
            'workstation_no'   => $validated['workstation_no'],
            'account_id' => $account_id,
            'subject'          => $validated['subject'],
            'description'      => $validated['description'],
            'comments'         => [],
            'attachments'      => $attachments,
            'activity_logs'    => [
                [
                    'id'         => (string) Str::uuid(),
                    'actor_id'   => $user?->id,
                    'actor_name' => $user?->name,
                    'action'     => 'created',
                    'changes'    => [
                        'status'   => 'open',
                        'priority' => $validated['priority'],
                    ],
                    'created_at' => now()->toIso8601String(),
                ],
            ],
            'sla_due_at'       => now()->addHours($slaHours),
        ]);

        if ($ticket) {
            broadcast(new AITicketCreated($ticket))->toOthers();
        }

        return response()->json([
            'message' => 'Ticket created successfully.',
            'data'    => $ticket,
        ], 200);
    }



    /**
     * Show the form for editing the specified resource.
     */
    public function edit(AITicketing $aITicketing)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, AITicketing $aITicketing)
    {
        $validated = $request->validate([
            'assigned_to' => ['nullable', 'exists:users,id'],
            'priority'    => ['sometimes', 'in:low,medium,high,urgent'],
            'status'      => ['sometimes', 'in:open,in_progress,pending_user,escalated,resolved,closed,cancelled'],
            'comment'     => ['nullable', 'string'],
            'is_internal' => ['nullable', 'boolean'],
        ]);

        $user = $request->user();
        $changes = [];

        foreach (['assigned_to', 'priority', 'status'] as $field) {
            if (array_key_exists($field, $validated) && $aITicketing->{$field} != $validated[$field]) {
                $changes[$field] = [
                    'from' => $aITicketing->{$field},
                    'to'   => $validated[$field],
                ];
                $aITicketing->{$field} = $validated[$field];
            }
        }

        // Track resolution / closure timestamps
        if (($validated['status'] ?? null) === 'resolved' && !$aITicketing->resolved_at) {
            $aITicketing->resolved_at = now();
        }
        if (($validated['status'] ?? null) === 'closed' && !$aITicketing->closed_at) {
            $aITicketing->closed_at = now();
        }

        // Append optional comment
        if (!empty($validated['comment'])) {
            $comments = $aITicketing->comments ?? [];
            $comments[] = [
                'id'          => (string) Str::uuid(),
                'user_id'     => $user->id,
                'user_name'   => $user->name,
                'message'     => $validated['comment'],
                'is_internal' => $validated['is_internal'] ?? false,
                'created_at'  => now()->toIso8601String(),
            ];
            $aITicketing->comments = $comments;

            if (!$aITicketing->first_response_at && $user->id !== $aITicketing->requester_id) {
                $aITicketing->first_response_at = now();
            }
        }

        // Append activity log if fields changed
        if (!empty($changes)) {
            $logs = $aITicketing->activity_logs ?? [];
            $logs[] = [
                'id'         => (string) Str::uuid(),
                'actor_id'   => $user->id,
                'actor_name' => $user->name,
                'action'     => 'updated',
                'changes'    => $changes,
                'created_at' => now()->toIso8601String(),
            ];
            $aITicketing->activity_logs = $logs;
        }

        $aITicketing->save();

        return response()->json([
            'message' => 'Ticket updated successfully.',
            'data'    => $aITicketing->fresh(['requester:id,name,email', 'assignee:id,name,email', 'department:id,name']),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(AITicketing $aITicketing)
    {
        // Delete stored attachment files
        foreach ($aITicketing->attachments ?? [] as $attachment) {
            if (!empty($attachment['file_path'])) {
                Storage::disk('public')->delete($attachment['file_path']);
            }
        }

        $aITicketing->delete();

        return response()->json([
            'message' => 'Ticket deleted successfully.',
        ]);
    }
}
