@php
$hasValue = fn ($v) => $v !== null && trim((string) $v) !== '';

$categories = collect($data['categories'] ?? [])
->filter(fn ($item) => $hasValue($item['name'] ?? null) || $hasValue($item['average'] ?? null))
->values();

$summaryRows = collect([
'Monthly Scorecard' => $data['scorecard'] ?? [],
'Competencies' => $data['competencies'] ?? [],
'Overall Performance Rating' => $data['overall'] ?? [],
])->map(fn ($row, $label) => [
'label' => $label,
'score' => $row['score'] ?? '',
'weights' => $row['weights'] ?? '',
'final_score' => $row['final_score'] ?? '',
'is_overall' => $label === 'Overall Performance Rating',
]);

$hasSummaryValues = $summaryRows->contains(fn ($row) =>
$hasValue($row['score']) || $hasValue($row['weights']) || $hasValue($row['final_score'])
);

$hasCategoryValues = $categories->isNotEmpty() || $hasValue($data['average_score'] ?? null);

$detailsUrl = URL::signedRoute('human-resources.none-regularize', [
'non_reg_id' => $data['id'],
]);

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
 <title>Notice of Non-Regularization</title>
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
        Notice of Non-Regularization
       </div>
      </td>
     </tr>

     <!-- Document Metadata -->
     <tr>
      <td style="padding: 16px 36px 8px 36px; font-size: 14px; line-height: 1.7;">
       <p style="margin: 0;"><strong>Date:</strong> {{ $data['date'] ?? '' }}</p>
       <p style="margin: 0;"><strong>Name:</strong> {{ $data['employee_name'] ?? '' }}</p>
       <p style="margin: 0;"><strong>Account:</strong> {{ $data['account'] ?? '' }}</p>
      </td>
     </tr>

     <!-- Main Body -->
     <tr>
      <td style="padding: 20px 36px 12px 36px; font-size: 14px; line-height: 1.65;">
       <p style="margin: 0 0 18px 0; font-weight: 700;">
        Dear Mr./Ms. {{ $data['family_name'] ?? '' }}:
       </p>

       <p style="margin: 0 0 16px 0;">
        Please be informed that after a review of your service record and work performance for the duration of your Probationary Employment from
        <strong>{{ $data['hiring_date'] ?? '' }}</strong> until now, based on records and recommendations of
        <strong>{{ $data['supervisor_name'] ?? '' }}</strong>, your immediate supervisor, management regrets to advise you that you have not qualified for regularization, as you have failed to meet the standards of performance required for regular employment. Accordingly, your probationary employment will end effective
        <strong>{{ $data['effective_date'] ?? '' }}</strong>.
       </p>

       @if ($hasSummaryValues)
       <p style="margin: 0 0 16px 0;">
        Based on your overall performance during the probationary period, you have failed to meet the expected qualifiers of the program. Please see your actual performance summary below:
       </p>

       <table width="100%" cellspacing="0" cellpadding="10" border="1" style="border-collapse: collapse; border: 1px solid #374151; font-size: 13px; margin: 12px 0 22px 0;">
        <thead>
         <tr style="background-color: #1f2937; color: #ffffff;">
          <th align="left" width="40%" style="border: 1px solid #374151; padding: 10px; font-weight: 700;">RATINGS</th>
          <th align="center" width="20%" style="border: 1px solid #374151; padding: 10px; font-weight: 700;">SCORE</th>
          <th align="center" width="20%" style="border: 1px solid #374151; padding: 10px; font-weight: 700;">WEIGHTS</th>
          <th align="center" width="20%" style="border: 1px solid #374151; padding: 10px; font-weight: 700;">FINAL SCORE</th>
         </tr>
        </thead>
        <tbody>
         @foreach ($summaryRows as $row)
         <tr style="{{ $row['is_overall'] ? 'background-color: #6b7280; color: #ffffff; font-weight: 700;' : '' }}">
          <td align="center" style="border: 1px solid #374151; padding: 10px;">{{ $row['label'] }}</td>
          <td align="center" style="border: 1px solid #374151; padding: 10px;">{{ $row['score'] }}</td>
          <td align="center" style="border: 1px solid #374151; padding: 10px;">{{ $row['weights'] }}</td>
          <td align="center" style="border: 1px solid #374151; padding: 10px;">{{ $row['final_score'] }}</td>
         </tr>
         @endforeach
        </tbody>
       </table>
       @elseif ($hasCategoryValues)
       <p style="margin: 0 0 16px 0;">
        Based on your overall performance during the probationary period, you have failed to meet the expected qualifiers of the program. Please see your actual performance summary below:
       </p>

       <table width="100%" cellspacing="0" cellpadding="10" border="1" style="border-collapse: collapse; border: 1px solid #374151; font-size: 13px; margin: 12px 0 22px 0;">
        <thead>
         <tr style="background-color: #1f2937; color: #ffffff;">
          <th align="left" width="65%" style="border: 1px solid #374151; padding: 10px; font-weight: 700;">CATEGORY</th>
          <th align="center" width="35%" style="border: 1px solid #374151; padding: 10px; font-weight: 700;">AVERAGE SCORE</th>
         </tr>
        </thead>
        <tbody>
         @foreach ($categories as $category)
         <tr>
          <td align="left" style="border: 1px solid #374151; padding: 10px;">{{ $category['name'] ?? '' }}</td>
          <td align="center" style="border: 1px solid #374151; padding: 10px;">{{ $category['average'] ?? '' }}</td>
         </tr>
         @endforeach
         @if ($hasValue($data['average_score'] ?? null))
         <tr style="background-color: #6b7280; color: #ffffff; font-weight: 700;">
          <td align="left" style="border: 1px solid #374151; padding: 10px;">Overall Performance Rating</td>
          <td align="center" style="border: 1px solid #374151; padding: 10px;">
           {{ $data['average_score'] }}@if ($hasValue($data['score_percent'] ?? null)) ({{ $data['score_percent'] }})@endif
          </td>
         </tr>
         @endif
        </tbody>
       </table>
       @else
       <p style="margin: 0 0 16px 0;">
        Based on your overall performance during the probationary period, you have failed to meet the expected qualifiers of the program.
       </p>
       @endif

       <p style="margin: 0 0 14px 0;">
        We thank you for the period you have served the company and wish you success in your future undertaking.
       </p>

       <p style="margin: 0 0 24px 0;">
        Please arrange for the return of any Company property in your possession and proceed to the Human Resources Department to process your clearance.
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