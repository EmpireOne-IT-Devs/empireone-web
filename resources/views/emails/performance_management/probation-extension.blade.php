@php
$hasValue = fn ($v) => $v !== null && trim((string) $v) !== '';

$parseDate = function ($value) {
if ($value === null || trim((string) $value) === '') {
return null;
}
try {
return \Carbon\Carbon::parse($value);
} catch (\Throwable $e) {
return null;
}
};

$employeeName = $data['employee_name'] ?? $data['name'] ?? '';
$familyName = $data['family_name'] ?? '';
if (!$hasValue($familyName) && $hasValue($employeeName)) {
$nameParts = preg_split('/\s+/', trim((string) $employeeName));
$familyName = end($nameParts) ?: '';
}

$noticeDate = $parseDate($data['date'] ?? null)?->format('F j, Y')
?? ($data['date'] ?? now()->format('F j, Y'));

$rawStartDate = $data['hiring_date']
?? $data['start_date']
?? $data['started_at']
?? $data['probation_start_date']
?? null;
$startCarbon = $parseDate($rawStartDate);
$startDate = $startCarbon ? $startCarbon->format('F j, Y') : ($rawStartDate ?? '');

$rawOriginalEndDate = $data['original_end_date']
?? $data['probation_end_date']
?? $data['end_date']
?? null;
$originalEndCarbon = $parseDate($rawOriginalEndDate)
?? ($startCarbon ? $startCarbon->copy()->addDays(120) : null);
$originalEndDate = $originalEndCarbon
? $originalEndCarbon->format('F j, Y')
: ($rawOriginalEndDate ?? '');

$rawNewEndDate = $data['effective_date']
?? $data['new_end_date']
?? $data['extended_end_date']
?? $data['extension_end_date']
?? null;
$newEndCarbon = $parseDate($rawNewEndDate);
$newEndDate = $newEndCarbon
? $newEndCarbon->format('F j, Y')
: ($rawNewEndDate ?? '');

$extensionDuration = $data['extension_duration']
?? $data['extension_period']
?? $data['duration']
?? '';

if (!$hasValue($extensionDuration) && $originalEndCarbon && $newEndCarbon && $newEndCarbon->greaterThan($originalEndCarbon)) {
$months = (int) floor($originalEndCarbon->diffInMonths($newEndCarbon));
$afterMonths = $originalEndCarbon->copy()->addMonthsNoOverflow($months);
$days = (int) max(0, floor($afterMonths->diffInDays($newEndCarbon)));

$parts = [];
if ($months > 0) {
$parts[] = $months . ' ' . ($months === 1 ? 'month' : 'months');
}
if ($days > 0) {
$parts[] = $days . ' ' . ($days === 1 ? 'day' : 'days');
}
$extensionDuration = implode(' and ', $parts);
}

$extensionReason = $data['extension_reason']
?? $data['reason']
?? $data['remarks']
?? '';

$originalEndPhrase = $hasValue($originalEndDate)
? ', originally set to end on <strong>' . e($originalEndDate) . '</strong>,'
: '';

$durationPhrase = $hasValue($extensionDuration)
? ' for a period of <strong>' . e($extensionDuration) . '</strong>'
: '';

$reasonPhrase = $hasValue($extensionReason)
? ' due to <strong>' . e(rtrim(trim((string) $extensionReason), '.')) . '</strong>'
: '';

$recordId = $data['id'] ?? $data['evaluation_id'] ?? null;
$detailsUrl = $recordId !== null
? URL::signedRoute('human-resources.probation-extension', [
'non_reg_id' => $recordId,
])
: null;

$logoPath = $data['logo_path'] ?? public_path('images/empireone-cx-logo.png');
$mailMessage = $message ?? null;
$logoSrc = ($mailMessage && file_exists($logoPath))
? $mailMessage->embed($logoPath)
: ((!empty($data['logo_url']) && !preg_match('#^https?://(127\.0\.0\.1|localhost)(:\d+)?#i', $data['logo_url']))
? $data['logo_url']
: null);
@endphp
<!DOCTYPE html>
<html lang="en">

<head>
 <meta charset="UTF-8">
 <meta name="viewport" content="width=device-width, initial-scale=1.0">
 <title>Notice of Extension of Probationary Period</title>
</head>

<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: Arial, Helvetica, sans-serif; color: #1f2937;">
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f4f4f5; padding: 24px 12px;">
  <tr>
   <td align="center">
    <table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" style="max-width: 640px; width: 100%; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden;">
     <!-- Header / Logo -->
     <tr>
      <td style="padding: 28px 36px 16px 36px; border-bottom: 3px solid #8b7cf6;">
       @if ($logoSrc)
       <img src="{{ $logoSrc }}" alt="EmpireOne CX" style="max-height: 56px; width: auto; display: block;">
       @else
       <div style="font-size: 26px; font-weight: 800; color: #6366f1; line-height: 1;">E1</div>
       <div style="font-size: 16px; font-weight: 600; color: #4b5563; margin-top: 2px;">EmpireOne CX</div>
       @endif
      </td>
     </tr>

     <!-- Notice Title -->
     <tr>
      <td align="center" style="padding: 22px 36px 4px 36px;">
       <div style="font-size: 16px; font-weight: 700; letter-spacing: 0.5px; color: #111827; text-transform: uppercase;">
        Notice of Extension of Probationary Period
       </div>
      </td>
     </tr>

     <!-- Document Metadata -->
     <tr>
      <td style="padding: 16px 36px 8px 36px; font-size: 14px; line-height: 1.7;">
       <p style="margin: 0;"><strong>Date:</strong> {{ $noticeDate }}</p>
       <p style="margin: 0;"><strong>Name:</strong> {{ $employeeName }}</p>
       <p style="margin: 0;"><strong>Account:</strong> {{ $data['account'] ?? '' }}</p>
      </td>
     </tr>

     <!-- Main Body -->
     <tr>
      <td style="padding: 20px 36px 12px 36px; font-size: 14px; line-height: 1.65;">
       <p style="margin: 0 0 18px 0; font-weight: 700;">
        Dear Mr./Ms. {{ $familyName }}:
       </p>

       <p style="margin: 0 0 16px 0;">
        Please be informed that after a review of your service record and work performance for the duration of your Probationary Employment from
        <strong>{{ $startDate }}</strong> until now, based on records and recommendations of
        <strong>{{ $data['supervisor_name'] ?? '' }}</strong>, your immediate supervisor, management advises you that your probationary employment{!! $originalEndPhrase !!} has been <strong>extended</strong>{!! $durationPhrase !!} to allow further evaluation. Accordingly, your extended probationary period will end effective
        <strong>{{ $newEndDate }}</strong>.
       </p>

       <p style="margin: 0 0 16px 0;">
        Based on your overall performance during the probationary period, management requires additional time to evaluate your readiness for regularization{!! $reasonPhrase !!}.
       </p>

       <p style="margin: 0 0 14px 0;">
        This extension gives you additional time to meet the performance standards and behavioral expectations required for regular employment with <strong>EmpireOneCX</strong>.
       </p>

       <p style="margin: 0 0 24px 0;">
        We encourage you to work closely with your immediate supervisor and the Human Resources Department to address the areas for improvement discussed during your performance review.
       </p>

       @if ($detailsUrl)
       <div style="text-align: center; margin-top: 32px; margin-bottom: 16px;">
        <a
         href="{{ $detailsUrl }}"
         class="btn-action"
         target="_blank"
         rel="noopener noreferrer"
         style="display: inline-block; background-color: #6366f1; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 24px; border-radius: 6px;">
         REVIEW EVALUATION &rarr;
        </a>
       </div>
       @endif
      </td>
     </tr>

     <!-- Disclaimer -->
     <tr>
      <td style="padding: 18px 36px 28px 36px; border-top: 1px solid #e5e7eb; font-family: Georgia, 'Times New Roman', serif; font-size: 11px; line-height: 1.5; color: #4b5563;">
       <p style="margin: 0 0 8px 0; font-weight: 700;">Disclaimer:</p>
       <p style="margin: 0; font-style: italic;">
        This document and its contents are the property of EmpireOne BPO Solutions, Inc. and are intended for internal use only. Unauthorized reproduction, disclosure, or distribution of this material, in whole or in part, without prior written permission from the company is strictly prohibited.
       </p>
      </td>
     </tr>
    </table>
   </td>
  </tr>
 </table>
</body>

</html>