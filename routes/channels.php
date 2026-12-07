<?php
use App\Models\AI\AITicketing;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel(
    'department.{departmentId}.location.{locationId}.site.{siteId}',
    function ($user, $departmentId, $locationId, $siteId) {
        $employee = $user->account_employee()->first();
        if (!$employee) {
            return false;
        }

        return (int) $employee->department_id === (int) $departmentId
            && (int) $employee->location_id === (int) $locationId
            && (int) $employee->site_id === (int) $siteId;
    }
);


Broadcast::channel('ticket.{ticketId}', function ($user, $ticketId) {
    $ticket = AITicketing::find($ticketId);
    if (!$ticket) {
        return false;
    }

    if ((int) $ticket->requester_id === (int) $user->id) {
        return true;
    }

    $employee = $user->account_employee()->first();

    return $employee && (int) $employee->department_id === (int) $ticket->department_id;
});