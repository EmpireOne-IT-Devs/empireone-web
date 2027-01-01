<!DOCTYPE html>
<html lang="en">

<head>
 <meta charset="UTF-8">
 <title>Employee Exit Survey</title>
</head>

<body style="margin:0; padding:24px; background-color:#f4f6f9; font-family:Arial, Helvetica, sans-serif; color:#1f2937;">
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
  <tr>
   <td align="center">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%; max-width:600px; background-color:#ffffff; border:1px solid #e5e7eb; border-top:4px solid #1d16b8;">
     <!-- Logo -->
     <tr>
      <td align="center" style="padding:28px 24px 10px 24px;">
       @if(!empty($logoPath) && file_exists($logoPath))
       <img src="{{ $message->embed($logoPath) }}" alt="EmpireOne Logo" style="max-height:56px; height:auto; display:block;">
       @else
       <span style="font-size:18px; font-weight:700; color:#0b235a;">EmpireOne Logo</span>
       @endif
      </td>
     </tr>

     <!-- Title -->
     <tr>
      <td align="center" style="padding:4px 24px 22px 24px; font-size:20px; font-weight:700; color:#111827;">
       Employee Exit Survey
      </td>
     </tr>

     <!-- Body -->
     <tr>
      <td style="padding:0 36px 14px 36px; font-size:14px; font-weight:700; color:#111827;">
       Dear {{ $employeeName }},
      </td>
     </tr>
     <tr>
      <td style="padding:0 36px 14px 36px; font-size:14px; line-height:1.6; color:#374151;">
       Greetings.
      </td>
     </tr>
     <tr>
      <td style="padding:0 36px 14px 36px; font-size:14px; line-height:1.6; color:#374151;">
       As part of Empire One's employee separation and exit process, you are required to accomplish the Employee Exit Survey as part of your clearance and offboarding requirements.
      </td>
     </tr>
     <tr>
      <td style="padding:0 36px 14px 36px; font-size:14px; line-height:1.6; color:#374151;">
       The Exit Survey is an important component of our employee experience and continuous improvement program. It provides you with an opportunity to share your feedback regarding your employment experience, including your role, leadership and management, work environment, compensation and benefits, policies and procedures, career opportunities, training and development, and other factors that may have influenced your decision to leave the organization.
      </td>
     </tr>
     <tr>
      <td style="padding:0 36px 10px 36px; font-size:14px; line-height:1.6; color:#374151;">
       Your honest and constructive feedback is highly encouraged. The information gathered through the survey will be reviewed by the appropriate HR stakeholders and may be used to:
      </td>
     </tr>
     <tr>
      <td style="padding:0 36px 18px 52px; font-size:14px; line-height:1.65; color:#374151;">
       <ul style="margin:0; padding-left:18px;">
        <li style="margin-bottom:6px;">Identify recurring employee concerns and workplace issues;</li>
        <li style="margin-bottom:6px;">Assess employee experience across teams, accounts, and sites;</li>
        <li style="margin-bottom:6px;">Identify opportunities to improve HR policies, programs, benefits, and workplace practices;</li>
        <li style="margin-bottom:6px;">Strengthen employee engagement, retention, and overall workplace experience; and</li>
        <li>Develop appropriate corrective or improvement initiatives based on employee feedback.</li>
       </ul>
      </td>
     </tr>
     <tr>
      <td style="padding:0 36px 20px 36px; font-size:14px; line-height:1.6; color:#374151;">
       Please accomplish the Exit Survey through the button below:
      </td>
     </tr>

     <!-- CTA Button -->
     <tr>
      <td align="center" style="padding:0 36px 26px 36px;">
       <a href="{{ $surveyUrl }}"
        style="display:inline-block; background-color:#4c3ff0; color:#ffffff; text-decoration:none; font-size:14px; font-weight:700; padding:12px 26px; border-radius:4px;">
        Complete Exit Survey
       </a>
      </td>
     </tr>

     <!-- Deadline Callout -->
     <tr>
      <td style="padding:0 36px 22px 36px;">
       <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f6fb; border-left:4px solid #1d16b8;">
        <tr>
         <td style="padding:14px 16px; font-size:13.5px; line-height:1.6; color:#374151;">
          <strong style="color:#111827;">Deadline:</strong> Kindly complete the survey on or before <strong style="color:#111827;">{{ $deadline }}</strong>. Please ensure all required fields are completed and your responses accurately reflect your experience during your employment with Empire One.
         </td>
        </tr>
       </table>
      </td>
     </tr>

     <!-- Closing -->
     <tr>
      <td style="padding:0 36px 14px 36px; font-size:14px; line-height:1.6; color:#374151;">
       We value the time and effort you have invested in the organization and appreciate your participation in this final step of the separation process. While your employment with the company has concluded, your feedback remains valuable in helping us improve our processes and employee experience for our current and future employees.
      </td>
     </tr>
     <tr>
      <td style="padding:0 36px 18px 36px; font-size:14px; line-height:1.6; color:#374151;">
       Thank you for your cooperation, and we wish you success in your future endeavors.
      </td>
     </tr>
     <tr>
      <td style="padding:0 36px 32px 36px; font-size:14px; line-height:1.6; color:#111827;">
       Regards,<br>
       <strong>Human Resources Department</strong>
      </td>
     </tr>

     <!-- Footer Strip -->
     <tr>
      <td align="center" style="background-color:#f9fafb; border-top:1px solid #e5e7eb; padding:16px 24px; font-size:11px; color:#6b7280; letter-spacing:0.6px; text-transform:uppercase;">
       Empire One &bull; Human Resources Department
      </td>
     </tr>
    </table>
   </td>
  </tr>
 </table>
</body>

</html>