<?php

namespace App\Mail;

use App\Models\PM\PMEvaluation;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EvaluationSubmittedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public PMEvaluation $evaluation) {}

    public function envelope(): Envelope
    {
        $name = trim($this->evaluation->name ?? '');
        $employeeId = trim($this->evaluation->employee_id ?? '');

        $employee = ($name !== '' && $employeeId !== '')
            ? "{$name} - {$employeeId}"
            : ($name ?: $employeeId);

        return new Envelope(
            subject: "Action Required: {$employee} ({$this->evaluation->evaluation_type})",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.performance_management.evaluation-submitted',
        );
    }
}
