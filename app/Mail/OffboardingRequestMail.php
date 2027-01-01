<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OffboardingRequestMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public array $employee,
        public string $clearanceUrl,
        public ?string $logoPath = null
    ) {}

    public function envelope(): Envelope
    {
        $name = $this->employee['name'] ?? 'Employee';
        $eid  = $this->employee['eid'] ?? '';

        return new Envelope(
            subject: "Offboarding Request - {$name} ({$eid})",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.human_resources.offboarding-request',
        );
    }
}