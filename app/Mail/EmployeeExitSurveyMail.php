<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EmployeeExitSurveyMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $employeeName,
        public string $surveyUrl,
        public string $deadline,
        public ?string $logoPath = null
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Employee Exit Survey - Empire One',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.human_resources.employee-exit-survey',
        );
    }
}