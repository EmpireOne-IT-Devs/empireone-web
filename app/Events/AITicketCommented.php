<?php

namespace App\Events;

use App\Models\AI\AITicketing;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;

class AITicketCommented implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public ?int $locationId = null;
    public ?int $siteId = null;

    public function __construct(
        public AITicketing $ticket,
        public array $comment
    ) {
        $this->ticket->loadMissing([
            'requester:id,name',
            'requester.account_employee',
            'department:id,name',
        ]);

        [$this->locationId, $this->siteId] = $this->resolveLocationAndSiteIds();
    }

    private function resolveLocationAndSiteIds(): array
    {
        if (!empty($this->ticket->location_id) && !empty($this->ticket->site_id)) {
            return [(int) $this->ticket->location_id, (int)$this->ticket->site_id];
        }

        $rawSiteLocation = trim((string) ($this->ticket->site_location ?? ''));
        if ($rawSiteLocation !== '') {
            $parts = array_map('trim', explode('-', $rawSiteLocation));
            $siteName = end($parts);

            $site = DB::table('sites')
                ->where('name', $rawSiteLocation)
                ->orWhere('name', $siteName)
                ->first();

            if ($site) {
                return [
                    (int) ($this->ticket->location_id ?? $site->location_id),
                    (int) $site->id,
                ];
            }
        }

        $employee = $this->ticket->requester?->account_employee;

        return [
            $employee?->location_id ? (int) $employee->location_id : null,
            $employee?->site_id ? (int) $employee->site_id : null,
        ];
    }

    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel("ticket.{$this->ticket->id}"),
        ];

        if ($this->ticket->department_id && $this->locationId && $this->siteId) {
            $channels[] = new PrivateChannel(
                "department.{$this->ticket->department_id}.location.{$this->locationId}.site.{$this->siteId}"
            );
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'ai-ticket.commented';
    }

    public function broadcastWith(): array
    {
        return [
            'ticket_id' => (int) $this->ticket->id,
            'comment'   => $this->comment,
            'ticket'    => [
                'id'              => (int) $this->ticket->id,
                'ticket_number'   => $this->ticket->ticket_number,
                'requester_id'    => (int) $this->ticket->requester_id,
                'requester_name'  => $this->ticket->requester?->name,
                'subject'         => $this->ticket->subject,
                'description'     => $this->ticket->description,
                'category'        => $this->ticket->category,
                'priority'        => $this->ticket->priority,
                'status'          => $this->ticket->status,
                'department_id'   => (int) $this->ticket->department_id,
                'department_name' => $this->ticket->department?->name,
                'location_id'     => $this->locationId,
                'site_id'         => $this->siteId,
                'site_location'   => $this->ticket->site_location,
                'workstation_no'  => $this->ticket->workstation_no,
                'created_at'      => $this->ticket->created_at?->toIso8601String(),
            ],
        ];
    }
}
