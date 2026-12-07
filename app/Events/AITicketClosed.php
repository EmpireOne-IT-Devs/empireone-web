<?php

namespace App\Events;

use App\Models\AI\AITicketing;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class AITicketClosed implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public AITicketing $ticket) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel("ticket.{$this->ticket->id}"),
        ];
    }

    public function broadcastAs(): string
    {
        return 'ai-ticket.closed';
    }

    public function broadcastWith(): array
    {
        return [
            'ticket' => [
                'id'           => $this->ticket->id,
                'requester_id' => $this->ticket->requester_id,
                'status'       => $this->ticket->status,
                'rating'       => $this->ticket->rating,
                'feedback'     => $this->ticket->feedback,
                'closed_at'    => $this->ticket->closed_at?->toIso8601String(),
            ],
        ];
    }
}
