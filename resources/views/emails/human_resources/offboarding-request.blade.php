<!DOCTYPE html>
<html lang="en">

<head>
 <meta charset="UTF-8">
 <title>Offboarding Request</title>
</head>

<body style="margin:0; padding:24px; background-color:#f4f6f9; font-family:Arial, Helvetica, sans-serif; color:#1f2937;">
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
  <tr>
   <td align="center">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%; max-width:600px; background-color:#ffffff; border:1px solid #e5e7eb;">
     <!-- Logo -->
     <tr>
      <td align="center" style="padding:28px 24px 12px 24px;">
       @if(!empty($logoPath) && file_exists($logoPath))
       <img src="{{ $message->embed($logoPath) }}" alt="EmpireOne Logo" style="max-height:56px; height:auto; display:block;">
       @else
       <span style="font-size:18px; font-weight:700; color:#0b235a;">EmpireOne Logo</span>
       @endif
      </td>
     </tr>

     <!-- Title -->
     <tr>
      <td align="center" style="padding:6px 24px 24px 24px; font-size:20px; font-weight:700; color:#111827;">
       Offboarding Request - {{ $employee['name'] }} ({{ $employee['eid'] }})
      </td>
     </tr>

     <!-- Greeting & Intro -->
     <tr>
      <td style="padding:0 32px 14px 32px; font-size:14px; color:#374151;">
       Team,
      </td>
     </tr>
     <tr>
      <td style="padding:0 32px 20px 32px; font-size:14px; color:#374151;">
       Please process offboarding for the employee below:
      </td>
     </tr>

     <!-- Details Table -->
     <tr>
      <td style="padding:0 32px 28px 32px;">
       <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse; border:1px solid #d1d5db; font-size:14px;">
        <tr>
         <td colspan="2" align="center" style="background-color:#0b235a; color:#ffffff; font-weight:700; padding:12px; letter-spacing:0.5px; text-transform:uppercase;">
          Employee Details
         </td>
        </tr>
        @php
        $rows = [
        'EID' => $employee['eid'],
        'Employee Name' => $employee['name'],
        'Designation' => $employee['designation'],
        'Account' => $employee['account'],
        'Date of Joining' => $employee['date_of_joining'],
        'Last Working Date' => $employee['last_working_date'],
        'Separation Date' => $employee['separation_date'],
        'Type of Separation' => $employee['type_of_separation'],
        'Eligibility for Rehire' => $employee['eligibility_for_rehire'],
        'Notice Period' => $employee['notice_period'],
        'Clawback/Liquidated Damages' => $employee['clawback_liquidated_damages'],
        ];
        @endphp
        @foreach($rows as $label => $value)
        <tr>
         <td width="48%" style="padding:11px 14px; border:1px solid #e5e7eb; font-weight:700; color:#111827;">
          {{ $label }}
         </td>
         <td width="52%" style="padding:11px 14px; border:1px solid #e5e7eb; font-weight:600; color:#1f2937;">
          {{ $value }}
         </td>
        </tr>
        @endforeach
       </table>
      </td>
     </tr>

     <!-- CTA Button -->
     <tr>
      <td align="center" style="padding:0 32px 34px 32px;">
       <a href="{{ $clearanceUrl }}"
        style="display:inline-block; background-color:#5b4df5; color:#ffffff; text-decoration:none; font-size:14px; font-weight:700; padding:13px 28px; border-radius:4px;">
        Complete Exit Clearance
       </a>
      </td>
     </tr>
    </table>
   </td>
  </tr>
 </table>

 <!-- Footer -->
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
  <tr>
   <td align="center" style="padding:16px 0 0 0; font-size:12px; color:#9ca3af; letter-spacing:0.4px; text-transform:uppercase;">
    Human Resources Department
   </td>
  </tr>
 </table>
</body>

</html>