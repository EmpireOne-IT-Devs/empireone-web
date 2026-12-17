<!DOCTYPE html>
<html lang="en">

<head>
 <meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1.0">
 <title>Evaluation Submitted</title>
 <style>
  .btn-primary {
   background-color: #2563eb;
  }

  .btn-primary:hover {
   background-color: #1d4ed8 !important;
  }

  .info-card:hover {
   border-color: #93c5fd !important;
   background-color: #f8fafc !important;
  }

  .score-summary {
   cursor: pointer;
  }

  .score-summary:hover {
   background-color: #e2e8f0 !important;
  }

  @media only screen and (max-width: 600px) {
   .email-container {
    width: 100% !important;
    border-radius: 0 !important;
   }

   .content-pad {
    padding: 24px 20px !important;
   }

   .stack-col {
    display: block !important;
    width: 100% !important;
    padding-right: 0 !important;
    padding-left: 0 !important;
    padding-bottom: 10px !important;
   }

   .cta-btn {
    display: block !important;
    text-align: center !important;
   }
  }
 </style>
</head>

<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: Arial, Helvetica, sans-serif; color: #1e293b;">
 @php
 $isPassed = strcasecmp(trim($evaluation->status ?? ''), 'Passed') === 0;
 $avgScore = (float) ($evaluation->average_score ?? 0);
 $maxScore = 4.0; // Adjust if your rating scale differs
 $scorePct = (int) max(0, min(100, round(($avgScore / $maxScore) * 100)));

 $isFifthMonth = strcasecmp(trim($evaluation->evaluation_type ?? ''), '5th Month') === 0;
 $showHrStep = $isFifthMonth || !empty($evaluation->hr_email) || $evaluation->is_hr_approved;
 $stepWidth = $showHrStep ? '33%' : '50%';

 $supDone = (bool) $evaluation->is_supervisor_approved;
 $mgrDone = (bool) $evaluation->is_manager_approved;
 $hrDone = (bool) $evaluation->is_hr_approved;

 $name = trim($evaluation->name ?? '');
 $empId = trim($evaluation->employee_id ?? '');
 $nameParts = array_filter(preg_split('/\s+/', $name) ?: []);
 $initials = '';
 foreach (array_slice($nameParts, 0, 2) as $part) {
 $initials .= strtoupper(mb_substr($part, 0, 1));
 }
 $initials = $initials ?: 'EV';

 $hrName = trim(($evaluation->hr_first_name ?? '') . ' ' . ($evaluation->hr_last_name ?? ''));
 $scores = is_array($evaluation->scores) ? $evaluation->scores : [];

 // Update this URL to match your actual review page route
 $actionUrl = url('/human-resources/evaluation/' . $evaluation->id);
 @endphp

 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f1f5f9; padding: 32px 12px;">
  <tr>
   <td align="center">
    <table role="presentation" class="email-container" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px; max-width: 600px; background-color: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #e2e8f0;">

     <!-- Header banner -->
     <tr>
      <td class="content-pad" style="background-color: #0f172a; padding: 28px 32px; color: #ffffff;">
       <span style="display: inline-block; padding: 4px 10px; font-size: 11px; font-weight: bold; letter-spacing: 0.6px; text-transform: uppercase; background-color: #1e3a8a; color: #bfdbfe; border-radius: 20px; margin-bottom: 10px;">
        {{ $evaluation->evaluation_type }}@if($isFifthMonth) &bull; HR CC'd @endif
       </span>
       <h1 style="margin: 0; font-size: 22px; font-weight: bold; line-height: 1.3; color: #ffffff;">
        Performance Evaluation Submitted
       </h1>
       <p style="margin: 6px 0 0; font-size: 14px; color: #cbd5e1; line-height: 1.4;">
        Supervisor approved &mdash; ready for your review and action.
       </p>
      </td>
     </tr>

     <!-- Body content -->
     <tr>
      <td class="content-pad" style="padding: 28px 32px 24px;">

       <!-- Employee summary -->
       <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 20px;">
        <tr>
         <td style="padding: 16px 18px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
           <tr>
            <td width="54" valign="middle" style="padding-right: 12px;">
             <div style="width: 44px; height: 44px; line-height: 44px; text-align: center; border-radius: 22px; background-color: #dbeafe; color: #1e40af; font-size: 15px; font-weight: bold;">
              {{ $initials }}
             </div>
            </td>
            <td valign="middle">
             <div style="font-size: 16px; font-weight: bold; color: #0f172a; line-height: 1.3;">
              {{ $name ?: 'Employee' }}
             </div>
             <div style="font-size: 13px; color: #64748b; margin-top: 2px;">
              {{ $empId }}@if($evaluation->position) &bull; {{ $evaluation->position }}@endif
             </div>
            </td>
            <td align="right" valign="middle" style="white-space: nowrap;">
             @if($isPassed)
             <span style="display: inline-block; padding: 6px 12px; background-color: #dcfce7; color: #166534; border-radius: 20px; font-size: 12px; font-weight: bold;">
              &#9679; {{ $evaluation->status }}
             </span>
             @else
             <span style="display: inline-block; padding: 6px 12px; background-color: #fee2e2; color: #991b1b; border-radius: 20px; font-size: 12px; font-weight: bold;">
              &#9679; {{ $evaluation->status }}
             </span>
             @endif
            </td>
           </tr>
          </table>
         </td>
        </tr>
       </table>

       <!-- Score gauge -->
       <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 20px;">
        <tr>
         <td style="padding: 18px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 8px;">
           <tr>
            <td style="font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b;">
             Average Score
            </td>
            <td align="right" style="font-size: 12px; font-weight: bold; color: #64748b;">
             {{ $scorePct }}% of {{ number_format($maxScore, 2) }}
            </td>
           </tr>
          </table>
          <div style="font-size: 32px; font-weight: bold; color: #0f172a; line-height: 1.1; margin-bottom: 12px;">
           {{ number_format($avgScore, 2) }}
           <span style="font-size: 15px; font-weight: normal; color: #94a3b8;">/ {{ number_format($maxScore, 2) }}</span>
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #e2e8f0; border-radius: 6px; overflow: hidden;">
           <tr>
            @if($scorePct > 0)
            @if($isPassed)
            <td width="{{ $scorePct }}%" height="10" style="background-color: #16a34a; height: 10px; line-height: 10px; font-size: 1px;">&nbsp;</td>
            @else
            <td width="{{ $scorePct }}%" height="10" style="background-color: #dc2626; height: 10px; line-height: 10px; font-size: 1px;">&nbsp;</td>
            @endif
            @endif
            @if($scorePct < 100)
             <td width="{{ 100 - $scorePct }}%" height="10" style="background-color: #e2e8f0; height: 10px; line-height: 10px; font-size: 1px;">&nbsp;
         </td>
         @endif
        </tr>
       </table>
      </td>
     </tr>
    </table>

    <!-- Approval stepper -->
    <div style="font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-bottom: 8px;">
     Approval Progress
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 22px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;">
     <tr>
      <!-- Supervisor -->
      <td width="{{ $stepWidth }}" align="center" valign="top" style="padding: 16px 8px;">
       @if($supDone)
       <div style="width: 28px; height: 28px; line-height: 28px; border-radius: 14px; margin: 0 auto 6px; font-size: 13px; font-weight: bold; background-color: #16a34a; color: #ffffff;">&#10003;</div>
       <div style="font-size: 12px; font-weight: bold; color: #0f172a;">Supervisor</div>
       <div style="font-size: 11px; color: #16a34a; font-weight: bold; margin-top: 2px;">Approved</div>
       @else
       <div style="width: 28px; height: 28px; line-height: 28px; border-radius: 14px; margin: 0 auto 6px; font-size: 13px; font-weight: bold; background-color: #cbd5e1; color: #475569;">1</div>
       <div style="font-size: 12px; font-weight: bold; color: #0f172a;">Supervisor</div>
       <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Pending</div>
       @endif
      </td>

      <!-- Manager -->
      <td width="{{ $stepWidth }}" align="center" valign="top" style="padding: 16px 8px; border-left: 1px solid #e2e8f0;">
       @if($mgrDone)
       <div style="width: 28px; height: 28px; line-height: 28px; border-radius: 14px; margin: 0 auto 6px; font-size: 13px; font-weight: bold; background-color: #16a34a; color: #ffffff;">&#10003;</div>
       <div style="font-size: 12px; font-weight: bold; color: #0f172a;">Manager</div>
       <div style="font-size: 11px; color: #16a34a; font-weight: bold; margin-top: 2px;">Approved</div>
       @else
       <div style="width: 28px; height: 28px; line-height: 28px; border-radius: 14px; margin: 0 auto 6px; font-size: 13px; font-weight: bold; background-color: #2563eb; color: #ffffff;">2</div>
       <div style="font-size: 12px; font-weight: bold; color: #0f172a;">Manager</div>
       <div style="font-size: 11px; color: #2563eb; font-weight: bold; margin-top: 2px;">Action Needed</div>
       @endif
      </td>

      <!-- HR (shown for 5th Month or when HR is assigned) -->
      @if($showHrStep)
      <td width="{{ $stepWidth }}" align="center" valign="top" style="padding: 16px 8px; border-left: 1px solid #e2e8f0;">
       @if($hrDone)
       <div style="width: 28px; height: 28px; line-height: 28px; border-radius: 14px; margin: 0 auto 6px; font-size: 13px; font-weight: bold; background-color: #16a34a; color: #ffffff;">&#10003;</div>
       <div style="font-size: 12px; font-weight: bold; color: #0f172a;">HR Review</div>
       <div style="font-size: 11px; color: #16a34a; font-weight: bold; margin-top: 2px;">Approved</div>
       @else
       <div style="width: 28px; height: 28px; line-height: 28px; border-radius: 14px; margin: 0 auto 6px; font-size: 13px; font-weight: bold; background-color: #cbd5e1; color: #475569;">3</div>
       <div style="font-size: 12px; font-weight: bold; color: #0f172a;">HR Review</div>
       <div style="font-size: 11px; color: #64748b; margin-top: 2px;">{{ $isFifthMonth ? "CC'd / Pending" : 'Pending' }}</div>
       @endif
      </td>
      @endif
     </tr>
    </table>

    <!-- Details grid -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 10px;">
     <tr>
      <td class="stack-col" width="50%" valign="top" style="padding-right: 6px; padding-bottom: 12px;">
       <table role="presentation" class="info-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 10px;">
        <tr>
         <td style="padding: 12px 14px;">
          <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.4px; color: #64748b;">Evaluation Type</div>
          <div style="font-size: 14px; font-weight: bold; color: #0f172a; margin-top: 3px;">{{ $evaluation->evaluation_type }}</div>
         </td>
        </tr>
       </table>
      </td>
      <td class="stack-col" width="50%" valign="top" style="padding-left: 6px; padding-bottom: 12px;">
       <table role="presentation" class="info-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 10px;">
        <tr>
         <td style="padding: 12px 14px;">
          <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.4px; color: #64748b;">Evaluation Period</div>
          <div style="font-size: 14px; font-weight: bold; color: #0f172a; margin-top: 3px;">{{ $evaluation->evaluation_period ?: 'N/A' }}</div>
         </td>
        </tr>
       </table>
      </td>
     </tr>
     <tr>
      <td class="stack-col" width="50%" valign="top" style="padding-right: 6px; padding-bottom: 12px;">
       <table role="presentation" class="info-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 10px;">
        <tr>
         <td style="padding: 12px 14px;">
          <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.4px; color: #64748b;">Supervisor</div>
          <div style="font-size: 14px; font-weight: bold; color: #0f172a; margin-top: 3px;">{{ $evaluation->supervisor_name ?: 'N/A' }}</div>
         </td>
        </tr>
       </table>
      </td>
      <td class="stack-col" width="50%" valign="top" style="padding-left: 6px; padding-bottom: 12px;">
       <table role="presentation" class="info-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 10px;">
        <tr>
         <td style="padding: 12px 14px;">
          <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.4px; color: #64748b;">Manager</div>
          <div style="font-size: 14px; font-weight: bold; color: #0f172a; margin-top: 3px;">{{ $evaluation->manager_name ?: 'N/A' }}</div>
         </td>
        </tr>
       </table>
      </td>
     </tr>
     @if($isFifthMonth && $hrName)
     <tr>
      <td colspan="2" style="padding-bottom: 12px;">
       <table role="presentation" class="info-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 10px;">
        <tr>
         <td style="padding: 12px 14px;">
          <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.4px; color: #64748b;">HR Representative</div>
          <div style="font-size: 14px; font-weight: bold; color: #0f172a; margin-top: 3px;">{{ $hrName }}</div>
         </td>
        </tr>
       </table>
      </td>
     </tr>
     @endif
    </table>

    <!-- Collapsible score breakdown -->
    <!-- Score breakdown -->
    @if(!empty($scores))
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; margin-bottom: 24px; background-color: #ffffff;">
     <tr>
      <td colspan="2" style="padding: 12px 16px; background-color: #0f172a; color: #ffffff; font-size: 13px; font-weight: bold; letter-spacing: 0.3px;">
       Score Breakdown ({{ count($scores) }} {{ count($scores) === 1 ? 'category' : 'categories' }})
      </td>
     </tr>

     @foreach($scores as $category => $items)
     @php
     $categoryTitle = is_string($category)
     ? ucwords(str_replace(['_', '-'], ' ', $category))
     : 'Section ' . $loop->iteration;
     @endphp

     @if(is_array($items))
     @php
     $numericItems = array_filter($items, 'is_numeric');
     $categoryAvg = count($numericItems) > 0
     ? array_sum(array_map('floatval', $numericItems)) / count($numericItems)
     : null;
     @endphp

     <!-- Category header row -->
     <tr>
      <td style="padding: 10px 16px; background-color: #f1f5f9; border-top: 1px solid #e2e8f0; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.4px; color: #1e293b;">
       {{ $categoryTitle }}
      </td>
      <td align="right" style="padding: 10px 16px; background-color: #f1f5f9; border-top: 1px solid #e2e8f0; font-size: 12px; font-weight: bold; color: #2563eb; white-space: nowrap;">
       @if($categoryAvg !== null)
       Avg: {{ number_format($categoryAvg, 2) }}
       @endif
      </td>
     </tr>

     <!-- Sub-criteria rows -->
     @foreach($items as $criterion => $score)
     @php
     $criterionLabel = is_string($criterion)
     ? ucfirst(str_replace(['_', '-'], ' ', $criterion))
     : 'Item ' . $loop->iteration;
     @endphp
     <tr>
      <td style="padding: 9px 16px 9px 24px; font-size: 13px; color: #334155; border-top: 1px solid #f1f5f9; line-height: 1.4;">
       {{ $criterionLabel }}
      </td>
      <td align="right" valign="middle" style="padding: 9px 16px; font-size: 13px; font-weight: bold; color: #0f172a; border-top: 1px solid #f1f5f9; white-space: nowrap;">
       @if(is_numeric($score))
       <span style="display: inline-block; min-width: 34px; text-align: center; padding: 3px 8px; background-color: #eff6ff; color: #1e40af; border-radius: 12px; font-size: 12px; font-weight: bold;">
        {{ number_format((float) $score, 2) }}
       </span>
       @elseif(is_scalar($score))
       {{ $score }}
       @else
       -
       @endif
      </td>
     </tr>
     @endforeach
     @else
     <!-- Fallback if scores are ever stored flat -->
     <tr>
      <td style="padding: 10px 16px; font-size: 13px; color: #334155; border-top: 1px solid #f1f5f9;">
       {{ $categoryTitle }}
      </td>
      <td align="right" style="padding: 10px 16px; font-size: 13px; font-weight: bold; color: #0f172a; border-top: 1px solid #f1f5f9; white-space: nowrap;">
       @if(is_numeric($items))
       {{ number_format((float) $items, 2) }}
       @elseif(is_scalar($items))
       {{ $items }}
       @else
       -
       @endif
      </td>
     </tr>
     @endif
     @endforeach
    </table>
    @endif

    <!-- CTA button -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
     <tr>
      <td align="center" style="padding: 6px 0 8px;">
       <a href="{{ $actionUrl }}" target="_blank" class="btn-primary cta-btn" style="display: inline-block; padding: 14px 32px; background-color: #2563eb; color: #ffffff; font-size: 14px; font-weight: bold; text-decoration: none; border-radius: 10px;">
        Review &amp; Take Action &rarr;
       </a>
      </td>
     </tr>
     <tr>
      <td align="center" style="padding-top: 10px;">
       <p style="margin: 0; font-size: 12px; color: #94a3b8;">
        Or open directly:
        <a href="{{ $actionUrl }}" style="color: #2563eb; text-decoration: underline; word-break: break-all;">{{ $actionUrl }}</a>
       </p>
      </td>
     </tr>
    </table>

   </td>
  </tr>

  <!-- Footer -->
  <tr>
   <td style="padding: 18px 32px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center;">
    <p style="margin: 0; font-size: 12px; color: #64748b; line-height: 1.5;">
     Automated notification from the Performance Management System.<br>
     Please do not reply directly to this email.
    </p>
   </td>
  </tr>

 </table>
 </td>
 </tr>
 </table>
</body>

</html>