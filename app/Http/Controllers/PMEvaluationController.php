<?php

namespace App\Http\Controllers;

use App\Models\PM\PMEvaluation;
use App\Http\Controllers\Controller;
use App\Mail\ChangeFormEmail;
use App\Mail\EvaluationSubmittedMail;
use App\Mail\NonRegularizationNotice;
use App\Mail\ProbationExtensionMail;
use App\Models\Account\AccountEmployee;
use App\Models\ER\EREmployeeChangeForm;
use App\Models\ER\ERLeader;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;

class PMEvaluationController extends Controller
{

    public function sign_the_evaluation(Request $request)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Unauthenticated.',
            ], 401);
        }

        $validator = Validator::make($request->all(), [
            'id'             => 'required|integer',
            'role'           => 'required|in:supervisor,manager,hr,employee',
            'decision'       => 'nullable|in:Regularize,Extend,None-Regularize',
            'effective_date' => 'nullable|date',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status'  => 'error',
                'message' => $validator->errors()->first(),
            ], 422);
        }

        $evaluation = PMEvaluation::find((int) $request->input('id'));

        if (!$evaluation) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Evaluation not found.',
            ], 404);
        }

        $role = $request->input('role');
        $isFifthMonth = strtolower(trim((string) $evaluation->evaluation_type)) === '5th month';

        if ($role === 'hr' && !$isFifthMonth) {
            return response()->json([
                'status'  => 'error',
                'message' => 'HR approval is only required for 5th month evaluations.',
            ], 422);
        }

        $roleColumns = [
            'supervisor' => [
                'user_id'   => 'supervisor_user_id',
                'email'     => 'supervisor_email',
                'approved'  => 'is_supervisor_approved',
                'signature' => 'supervisor_signature',
                'label'     => 'Immediate Supervisor',
            ],
            'manager' => [
                'user_id'   => 'manager_user_id',
                'email'     => 'manager_email',
                'approved'  => 'is_manager_approved',
                'signature' => 'manager_signature',
                'label'     => 'Next Level Manager',
            ],
            'hr' => [
                'user_id'   => 'hr_user_id',
                'email'     => 'hr_email',
                'approved'  => 'is_hr_approved',
                'signature' => 'hr_signature',
                'label'     => 'HR Representative',
            ],
            'employee' => [
                'user_id'   => null,
                'email'     => null,
                'approved'  => 'is_employee_acknowledged',
                'signature' => 'employee_signature',
                'label'     => 'Employee',
            ],
        ];

        $config = $roleColumns[$role];

        // Verify the signed-in user matches the assigned signer
        $isAuthorized = false;

        if ($role === 'employee') {
            $assignedEmployee = !empty($evaluation->employee_id)
                ? AccountEmployee::with('user')
                ->where('employee_id', $evaluation->employee_id)
                ->first()
                : null;

            $assignedUserId = $assignedEmployee?->user_id ?? $assignedEmployee?->user?->id;
            $userEmail = strtolower(trim((string) $user->email));
            $allowedEmails = array_filter([
                strtolower(trim((string) $assignedEmployee?->user?->email)),
                strtolower(trim((string) $assignedEmployee?->eogs_email)),
            ]);

            if (!empty($assignedUserId)) {
                $isAuthorized = (int) $assignedUserId === (int) $user->id;
            } elseif (!empty($user->account_employee?->employee_id) && !empty($evaluation->employee_id)) {
                $isAuthorized = (string) $user->account_employee->employee_id === (string) $evaluation->employee_id;
            } elseif ($userEmail !== '' && in_array($userEmail, $allowedEmails, true)) {
                $isAuthorized = true;
            }
        } else {
            $assignedUserId = $evaluation->{$config['user_id']};
            $assignedEmail  = $evaluation->{$config['email']};

            if (!empty($assignedUserId)) {
                $isAuthorized = (int) $assignedUserId === (int) $user->id;
            } elseif (!empty($assignedEmail) && !empty($user->email)) {
                $isAuthorized = strtolower(trim($assignedEmail)) === strtolower(trim($user->email));
            }
        }

        if (!$isAuthorized) {
            return response()->json([
                'status'  => 'error',
                'message' => "You are not authorized to sign as {$config['label']}.",
            ], 403);
        }

        // Prevent double signing
        if ($evaluation->{$config['approved']} && !empty($evaluation->{$config['signature']})) {
            return response()->json([
                'status'  => 'error',
                'message' => "{$config['label']} has already signed this evaluation.",
            ], 409);
        }

        // Enforce signing sequence: Supervisor -> Manager -> HR (5th month) -> Employee
        if ($role === 'manager' && !$evaluation->is_supervisor_approved) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Immediate Supervisor must sign before the Manager.',
            ], 422);
        }

        if ($role === 'hr' && !$evaluation->is_manager_approved) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Next Level Manager must sign before HR.',
            ], 422);
        }

        if ($role === 'employee') {
            if ($isFifthMonth && !$evaluation->is_hr_approved) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'HR Representative must sign before employee acknowledgment.',
                ], 422);
            }

            if (!$isFifthMonth && !$evaluation->is_manager_approved) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Next Level Manager must sign before employee acknowledgment.',
                ], 422);
            }
        }

        // Require a recommendation/decision when the Manager approves a 5th month evaluation
        $requiresDecision = $role === 'manager' && $isFifthMonth;
        $selectedDecision = $request->input('decision');

        if ($requiresDecision && !$request->filled('decision')) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Please select a recommendation / decision before approving.',
            ], 422);
        }

        // Require an effective date when Manager selects None-Regularize or Extend
        $requiresEffectiveDate = $role === 'manager'
            && in_array($selectedDecision, ['None-Regularize', 'Extend'], true);

        if ($requiresEffectiveDate && !$request->filled('effective_date') && empty($evaluation->effective_date)) {
            return response()->json([
                'status'  => 'error',
                'message' => $selectedDecision === 'Extend'
                    ? 'Please select an effective date for the probation extension before approving.'
                    : 'Please select the last day of effective date for non-regularization before approving.',
            ], 422);
        }

        $signature = $user->account_employee?->signature;

        if (empty($signature)) {
            return response()->json([
                'status'  => 'error',
                'message' => 'No saved signature found for your account.',
            ], 422);
        }

        $evaluation->{$config['approved']}  = true;
        $evaluation->{$config['signature']} = $signature;

        if ($role === 'manager' && $request->filled('decision')) {
            $evaluation->decision = $selectedDecision;

            if (in_array($selectedDecision, ['None-Regularize', 'Extend'], true)) {
                $evaluation->effective_date = $request->input('effective_date') ?: $evaluation->effective_date;
            } else {
                $evaluation->effective_date = null;
            }
        }

        $evaluation->save();

        $freshEvaluation = $evaluation->fresh();
        $mailSent  = true;
        $mailError = null;
        $mailTo    = null;

        if ($requiresDecision) {
            $hrEmail = trim((string) $freshEvaluation->hr_email);
            $mailTo  = 'webdev@empireonegroup.com';

            try {
                $mail = Mail::to($mailTo);

                if ($hrEmail !== '' && filter_var($hrEmail, FILTER_VALIDATE_EMAIL)) {
                    $mail->cc($hrEmail);
                }

                $mail->send(new EvaluationSubmittedMail($freshEvaluation));
            } catch (\Throwable $e) {
                $mailSent  = false;
                $mailError = $e->getMessage();
                Log::error('Failed to send EvaluationSubmittedMail.', [
                    'evaluation_id' => $freshEvaluation->id,
                    'hr_email'      => $hrEmail ?: null,
                    'error'         => $e->getMessage(),
                ]);
            }
        } elseif ($role === 'hr' && $freshEvaluation->is_hr_approved) {
            $employee = !empty($freshEvaluation->employee_id)
                ? AccountEmployee::with(['user', 'personal_information', 'department', 'account'])
                ->where('employee_id', $freshEvaluation->employee_id)
                ->first()
                : null;

            $startedAt = !empty($freshEvaluation->started_at)
                ? Carbon::parse($freshEvaluation->started_at)
                : null;

            $normalizedDecision = strtolower(trim((string) $freshEvaluation->decision));

            if ($normalizedDecision === 'regularize') {
                if (!$employee) {
                    $mailSent  = false;
                    $mailError = "AccountEmployee not found for employee_id: '{$freshEvaluation->employee_id}'";
                    Log::warning('Skipped EREmployeeChangeForm creation: employee not found.', [
                        'evaluation_id' => $freshEvaluation->id,
                        'employee_id'   => $freshEvaluation->employee_id,
                    ]);
                } else {
                    $effectiveDate = $startedAt?->copy()->addDays(180)->toDateString();
                    $erL = ERLeader::where('user_id', $freshEvaluation->supervisor_user_id)->first();

                    $ecf = EREmployeeChangeForm::create([
                        'employee_id'            => $employee->employee_id,
                        'p_m_evaluation_id'      => $freshEvaluation->id,
                        'prepaired_by_id'        => 58,
                        'hire_date'              => $startedAt?->toDateString(),
                        'effective_date'         => $effectiveDate,
                        'position_level'         => $employee->position_level,
                        'position'               => $employee->position,
                        'department'             => $employee->department?->name,
                        'account'                => $employee->account?->name,
                        'reporting_to'           => $freshEvaluation->supervisor_name,
                        'reason_for_change'      => 'Regularization',
                        'notes'                  => 'Congratulations!

After a review of your service record and work performance, you are hereby conferred the regular employment status. We are confident that you will perform your duties and responsibilities creditably, and wish you a successful career in EmpireOneCX.

As a regular employee, you are entitled to the following benefits and privileges:
1.	SIL credits up to a combined total of 5 days subject to the existing company rules on conversion and accrual. 
2.	HMO coverage for work related emergency care, dental services, In-patient and outpatient 
3.	Avail government loan programs, subject to the eligibility requirements and approval guidelines of the respective government agencies (e.g., SSS and Pag-IBIG).

Please continue to familiarize yourself and observe with diligence our policies and procedures, the terms and conditions of your employment, as well as the future changes in the rules and regulations that the Company may enforce. 

We would like to take special note of the policies on confidentiality of information and protection of property. 

We encourage you to refer to matters of concern to you especially in the aforementioned areas to your service team manager or operations manager. Likewise, feel free to visit our Human Resource Department if you have any inquiries. 

Again, we are pleased to welcome you to the EmpireOneCX FAMILY, and we trust that our relationship will be mutually beneficial. 

HUMAN RESOURCES DEPARTMENT',

                        // "From" Information
                        'info_position_level_from' => $employee->position_level,
                        'info_department_from'     => $employee->department?->name,
                        'info_department_id_from'  => $employee->department?->id,
                        'info_account_from'        => $employee->account?->name,
                        'info_account_id_from'     => $employee->account?->id,
                        'info_status_from'         => 'Probationary',
                        'info_position_from'       => $employee->position,
                        'info_reporting_from'      => $freshEvaluation->supervisor_name,
                        'info_reporting_id_from'   => $erL?->id,
                        'info_basic_pay_from'      => $employee->basic_pay,
                        'info_allowances_from'     => $employee->allowance,
                        'allowances'               => $employee->allowance,

                        // "To" Information (Regularization keeps current role/scope unless overridden in $request)
                        'info_position_level_to'   => $request->input('info_position_level_to', $employee->position_level),
                        'info_department_id_to'    => $request->input('info_department_id_to', $employee->department?->id),
                        'info_account_id_to'       => $request->input('info_account_id_to', $employee->account?->id),
                        'info_reporting_id_to'     => $request->input('info_reporting_id_to', $erL?->id),
                        'info_reporting_to'        => $request->input('info_reporting_to', $freshEvaluation->supervisor_name),
                        'info_status_to'           => 'Regular',
                        'info_position_to'         => $request->input('info_position_to', $employee->position),
                        'info_basic_pay_to'        => $request->input('info_basic_pay_to', $employee->basic_pay),
                        'info_allowances_to'       => $request->input('info_allowances_to', $employee->allowance),

                        // Checkboxes
                        'regular'                  => true,
                        'is_account_transfer'      => (bool) $request->boolean('is_account_transfer', false),
                        'is_department_transfer'   => (bool) $request->boolean('is_department_transfer', false),
                        'is_position_and_title'    => (bool) $request->boolean('is_position_and_title', false),
                        'is_tiering'               => (bool) $request->boolean('is_tiering', false),
                        'status'                   => 'Pending',
                    ]);

                    $targetUser = $employee->user;
                    $recipientEmail = trim((string) ($employee->eogs_email ?: $targetUser?->email));
                    $mailTo = $recipientEmail ?: null;
                    $url = url("/accounts/my_documents/{$ecf->id}/employee_change_form");

                    if ($targetUser && $recipientEmail !== '' && filter_var($recipientEmail, FILTER_VALIDATE_EMAIL)) {
                        try {
                            Mail::to($recipientEmail)->send(new ChangeFormEmail($targetUser, $url));
                        } catch (\Throwable $e) {
                            $mailSent  = false;
                            $mailError = $e->getMessage();
                            Log::error('Failed to send ChangeFormEmail.', [
                                'evaluation_id' => $freshEvaluation->id,
                                'ecf_id'        => $ecf->id,
                                'recipient'     => $recipientEmail,
                                'error'         => $e->getMessage(),
                            ]);
                        }
                    } else {
                        $mailSent  = false;
                        $mailError = "Skipped ChangeFormEmail: missing user or valid email ('{$recipientEmail}').";
                        Log::warning('Skipped ChangeFormEmail due to missing recipient or user.', [
                            'evaluation_id' => $freshEvaluation->id,
                            'ecf_id'        => $ecf->id,
                        ]);
                    }
                }
            } elseif ($normalizedDecision === 'none-regularize') {
                $targetUser = $employee?->user;
                // Prioritize personal email for separation/non-regularization notices
                $employeeEmail = trim((string) ($targetUser?->email ?: $employee?->eogs_email));
                $mailTo = $employeeEmail ?: null;

                $cc = array_values(array_unique(array_filter([
                    trim((string) $freshEvaluation->supervisor_email),
                    trim((string) $freshEvaluation->hr_email),
                    trim((string) $freshEvaluation->manager_email),
                ], fn($email) => $email !== ''
                    && strtolower($email) !== strtolower($employeeEmail)
                    && filter_var($email, FILTER_VALIDATE_EMAIL))));

                if ($employeeEmail !== '' && filter_var($employeeEmail, FILTER_VALIDATE_EMAIL)) {
                    $personalInfo = $employee?->personal_information;
                    $employeeName = trim(implode(' ', array_filter([
                        $personalInfo?->first_name,
                        $personalInfo?->last_name,
                    ]))) ?: trim((string) $freshEvaluation->name);

                    $rawScores = $freshEvaluation->scores;
                    if (is_string($rawScores)) {
                        $parsedScores = json_decode($rawScores, true);
                    } elseif (is_array($rawScores)) {
                        $parsedScores = $rawScores;
                    } elseif (is_object($rawScores)) {
                        $parsedScores = json_decode(json_encode($rawScores), true);
                    } else {
                        $parsedScores = [];
                    }

                    $categories = [];
                    $allScores = [];

                    if (is_array($parsedScores)) {
                        foreach ($parsedScores as $categoryKey => $values) {
                            if (!is_array($values)) {
                                if (is_numeric($values)) {
                                    $categories[] = [
                                        'name'    => ucwords(str_replace(['_', '-'], ' ', (string) $categoryKey)),
                                        'average' => number_format((float) $values, 2),
                                    ];
                                    $allScores[] = (float) $values;
                                }
                                continue;
                            }

                            $numericValues = [];
                            foreach ($values as $k => $v) {
                                if (in_array(strtolower((string) $k), ['id', 'weight', 'weights', 'max_score'], true)) {
                                    continue;
                                }
                                if (is_numeric($v)) {
                                    $numericValues[] = (float) $v;
                                }
                            }

                            if (empty($numericValues)) {
                                continue;
                            }

                            $categoryAvg = array_sum($numericValues) / count($numericValues);
                            $categories[] = [
                                'name'    => ucwords(str_replace(['_', '-'], ' ', (string) $categoryKey)),
                                'average' => number_format($categoryAvg, 2),
                            ];

                            $allScores = array_merge($allScores, $numericValues);
                        }
                    }

                    $overallAvg = is_numeric($freshEvaluation->average_score)
                        ? (float) $freshEvaluation->average_score
                        : (!empty($allScores) ? array_sum($allScores) / count($allScores) : null);

                    $averageScore = $overallAvg !== null ? number_format($overallAvg, 2) . ' / 4.00' : '';
                    $scorePercent = $overallAvg !== null ? round(($overallAvg / 4) * 100) . '%' : '';

                    $noticeData = [
                        'id'              => $freshEvaluation->id,
                        'evaluation_id'   => $freshEvaluation->id,
                        'logo_path'       => public_path('images/empireone-cx-logo.png'),
                        'date'            => Carbon::now()->format('F d, Y'),
                        'employee_name'   => $employeeName,
                        'family_name'     => $personalInfo?->last_name ?? '',
                        'account'         => $employee?->account?->name ?? '',
                        'hiring_date'     => $startedAt?->format('F d, Y') ?? '',
                        'effective_date'  => !empty($freshEvaluation->effective_date)
                            ? Carbon::parse($freshEvaluation->effective_date)->format('F d, Y')
                            : Carbon::now()->format('F d, Y'),
                        'supervisor_name' => $freshEvaluation->supervisor_name ?? '',
                        'categories'      => $categories,
                        'average_score'   => $averageScore,
                        'score_percent'   => $scorePercent,
                    ];

                    try {
                        $mail = Mail::to($employeeEmail);
                        // Production:
                        // if (!empty($cc)) {
                        //     $mail->cc($cc);
                        // }
                        $mail->send(new NonRegularizationNotice($noticeData));
                    } catch (\Throwable $e) {
                        $mailSent  = false;
                        $mailError = $e->getMessage();
                        Log::error('Failed to send NonRegularizationNotice.', [
                            'evaluation_id' => $freshEvaluation->id,
                            'recipient'     => $employeeEmail,
                            'cc'            => $cc,
                            'error'         => $e->getMessage(),
                        ]);
                    }
                } else {
                    $mailSent  = false;
                    $mailError = $employee
                        ? "Missing or invalid employee email: '{$employeeEmail}'"
                        : "AccountEmployee not found for employee_id: '{$freshEvaluation->employee_id}'";
                    Log::warning('Skipped NonRegularizationNotice due to missing or invalid employee email.', [
                        'evaluation_id' => $freshEvaluation->id,
                        'employee_id'   => $freshEvaluation->employee_id,
                    ]);
                }
            } elseif (in_array($normalizedDecision, ['extend', 'extend-probation'], true)) {
                $targetUser = $employee?->user;
                // Active employee — prioritize work email, fall back to personal email
                $employeeEmail = trim((string) ($employee?->eogs_email ?: $targetUser?->email));
                $mailTo = $employeeEmail ?: null;

                $cc = array_values(array_unique(array_filter([
                    trim((string) $freshEvaluation->supervisor_email),
                    trim((string) $freshEvaluation->hr_email),
                    trim((string) $freshEvaluation->manager_email),
                ], fn($email) => $email !== ''
                    && strtolower($email) !== strtolower($employeeEmail)
                    && filter_var($email, FILTER_VALIDATE_EMAIL))));

                if ($employeeEmail !== '' && filter_var($employeeEmail, FILTER_VALIDATE_EMAIL)) {
                    $personalInfo = $employee?->personal_information;
                    $employeeName = trim(implode(' ', array_filter([
                        $personalInfo?->first_name,
                        $personalInfo?->last_name,
                    ]))) ?: trim((string) $freshEvaluation->name);

                    $originalEndAt = $startedAt?->copy()->startOfDay()->addDays(120);
                    $newEndAt = !empty($freshEvaluation->effective_date)
                        ? Carbon::parse($freshEvaluation->effective_date)->startOfDay()
                        : null;

                    $extensionDuration = '';
                    if ($originalEndAt && $newEndAt && $newEndAt->greaterThan($originalEndAt)) {
                        $months = (int) floor($originalEndAt->diffInMonths($newEndAt));
                        $afterMonths = $originalEndAt->copy()->addMonthsNoOverflow($months);
                        $days = (int) max(0, floor($afterMonths->diffInDays($newEndAt)));

                        $parts = [];
                        if ($months > 0) {
                            $parts[] = $months . ' ' . ($months === 1 ? 'month' : 'months');
                        }
                        if ($days > 0) {
                            $parts[] = $days . ' ' . ($days === 1 ? 'day' : 'days');
                        }
                        $extensionDuration = implode(' and ', $parts);
                    }

                    $noticeData = [
                        'id'                 => $freshEvaluation->id,
                        'evaluation_id'      => $freshEvaluation->id,
                        'logo_path'          => public_path('images/empireone-cx-logo.png'),
                        'date'               => Carbon::now()->format('F d, Y'),
                        'employee_name'      => $employeeName,
                        'family_name'        => $personalInfo?->last_name ?? '',
                        'account'            => $employee?->account?->name ?? '',
                        'hiring_date'        => $startedAt?->format('F d, Y') ?? '',
                        'original_end_date'  => $originalEndAt?->format('F d, Y') ?? '',
                        'extension_duration' => $extensionDuration,
                        'effective_date'     => $newEndAt?->format('F d, Y') ?? '',
                        'extension_reason'   => $freshEvaluation->remarks ?? '',
                        'supervisor_name'    => $freshEvaluation->supervisor_name ?? '',
                    ];
                    $employee->update(['status' => 'Extended Probationary']);
                    $mail = Mail::to($employeeEmail);
                    // Production:
                    // if (!empty($cc)) {
                    //     $mail->cc($cc);
                    // }
                    $mail->send(new ProbationExtensionMail($noticeData));
                } else {
                    $mailSent  = false;
                    $mailError = $employee
                        ? "Missing or invalid employee email: '{$employeeEmail}'"
                        : "AccountEmployee not found for employee_id: '{$freshEvaluation->employee_id}'";
                    Log::warning('Skipped ProbationExtensionMail due to missing or invalid employee email.', [
                        'evaluation_id' => $freshEvaluation->id,
                        'employee_id'   => $freshEvaluation->employee_id,
                    ]);
                }
            } else {
                $mailSent  = false;
                $mailError = "Unrecognized decision value: '{$freshEvaluation->decision}'";
                Log::warning('Skipped final notice email: unrecognized decision.', [
                    'evaluation_id' => $freshEvaluation->id,
                    'decision'      => $freshEvaluation->decision,
                ]);
            }
        }

        if ($requiresDecision) {
            $message = $mailSent
                ? "Evaluation approved by {$config['label']} ({$freshEvaluation->decision}) and routed to HR."
                : "Evaluation approved by {$config['label']} ({$freshEvaluation->decision}), but the email notification could not be sent.";
        } elseif ($role === 'hr') {
            $message = $mailSent
                ? "Evaluation approved by {$config['label']} and final notification sent."
                : "Evaluation approved by {$config['label']}, but the final email notification could not be sent.";
        } elseif ($role === 'employee') {
            $message = 'Notice acknowledged and employee signature recorded successfully.';
        } else {
            $message = "{$config['label']} signature recorded successfully.";
        }

        // Remove mail_error / mail_to before deploying to production
        return response()->json([
            'status'     => 'success',
            'message'    => $message,
            'mail_sent'  => $mailSent,
            'mail_error' => $mailError,
            'mail_to'    => $mailTo,
            'decision'   => $freshEvaluation->decision,
            'data'       => $freshEvaluation,
        ], 200);
    }
    public function show($id)
    {
        $evaluation = PMEvaluation::with(['account', 'employee'])->find($id);

        if (!$evaluation) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Evaluation not found.',
            ], 404);
        }

        return response()->json($evaluation, 200);
    }
    public function index(Request $request)
    {
        $query = PMEvaluation::query()->where('status', '<>', 'Pending');

        // if ($request->boolean('is_hr')) {
        //     if ($request->location_id && is_numeric($request->location_id)) {
        //         $query->whereHas('employee', function ($q) use ($request) {
        //             $q->where('location_id', $request->input('location_id'));
        //         });
        //     } else if ($request->location_id != 'null') {
        //         $query->orderByRaw("
        //             CASE
        //                 WHEN LOWER(TRIM(evaluation_type)) = '5th month'
        //                     AND (is_hr_approved IS NULL OR is_hr_approved = 0)
        //                     AND is_supervisor_approved = 1
        //                     AND is_manager_approved = 1 THEN 0
        //                 WHEN LOWER(TRIM(evaluation_type)) = '5th month'
        //                     AND (is_hr_approved IS NULL OR is_hr_approved = 0) THEN 1
        //                 ELSE 2
        //             END ASC
        //         ")->latest();
        //     }
        // } else {

        //     $userId = Auth::id();
        //     $onlyAssigned = $request->boolean('all');
        //     if (!$onlyAssigned) {
        //         $query->where(function ($q) use ($userId) {
        //             $q->where('supervisor_user_id', $userId)
        //                 ->orWhere('manager_user_id', $userId)
        //                 ->orWhere('hr_user_id', $userId);
        //         });
        //     }
        // }


        if ($request->filled('supervisor_id')) {
            $query->where('supervisor_user_id', $request->input('supervisor_id'));
        } elseif ($request->boolean('is_hr')) {
            if ($request->filled('location_id')) {
                $query->where('location_id', $request->input('location_id'));
                $query->orWhereHas('employee', function ($q) use ($request) {
                    $q->where('location_id', $request->input('location_id'));
                });
            }
        } else {
            $userId = Auth::id();
            $query->where(function ($q) use ($userId) {
                $q->where('supervisor_user_id', $userId)
                    ->orWhere('manager_user_id', $userId)
                    ->orWhere('hr_user_id', $userId);
            });
        }

        if ($request->filled('decision')) {
            $query->where('decision', $request->input('decision'));
        }

        $evaluations = $query->paginate(10);

        return response()->json($evaluations, 200);
    }

    public function get_probationary_evaluation()
    {
        $today           = Carbon::now()->toDateString();
        $upcomingEnd     = Carbon::now()->addDays(7)->toDateString();
        $threeMonthStart = Carbon::now()->subMonths(3)->toDateString();
        $threeMonthEnd   = Carbon::now()->addDays(7)->subMonths(3)->toDateString();
        $fiveMonthStart  = Carbon::now()->subMonths(5)->toDateString();
        $fiveMonthEnd    = Carbon::now()->addDays(7)->subMonths(5)->toDateString();

        $relations = [
            'personal_information',
            'department_manager.user.account_employee',
            'department_manager.user.personal_information',
            'er_leader.user.account_employee',
            'er_leader.user.personal_information',
        ];

        $upsertEvaluation = function (
            $employee,
            string $evaluationType,
            ?string $fallbackStartDate = null,
            $extensionEndDate = null
        ) {
            $startDate = !empty($employee->started_at)
                ? Carbon::parse($employee->started_at)->toDateString()
                : $fallbackStartDate;

            // Employee full name
            $firstName = data_get($employee, 'personal_information.first_name', '');
            $lastName  = data_get($employee, 'personal_information.last_name', '');
            $fullName  = trim("{$firstName} {$lastName}");

            // Supervisor details
            $leaderUser = data_get($employee, 'er_leader.user');
            $supFirst   = data_get($leaderUser, 'personal_information.first_name', '');
            $supLast    = data_get($leaderUser, 'personal_information.last_name', '');
            $supName    = trim("{$supFirst} {$supLast}");

            // Manager details
            $managerUser = data_get($employee, 'department_manager.user');
            $mgrFirst    = data_get($managerUser, 'personal_information.first_name', '');
            $mgrLast     = data_get($managerUser, 'personal_information.last_name', '');
            $mgrName     = trim("{$mgrFirst} {$mgrLast}");

            if ($evaluationType === 'Extended') {
                $extensionPeriod = !empty($extensionEndDate)
                    ? 'Extended until ' . Carbon::parse($extensionEndDate)->format('F d, Y')
                    : 'Extended';

                PMEvaluation::updateOrCreate(
                    [
                        'employee_id'       => $employee->employee_id,
                        'evaluation_type'   => 'Extended',
                        'evaluation_period' => $extensionPeriod,
                    ],
                    [
                        'name'               => $fullName ?: null,
                        'position'           => $employee?->position ?? null,
                        'started_at'         => $startDate,
                        'supervisor_id'      => data_get($leaderUser, 'account_employee.employee_id'),
                        'supervisor_user_id' => data_get($leaderUser, 'id'),
                        'supervisor_name'    => $supName ?: null,
                        'supervisor_email'   => data_get($leaderUser, 'account_employee.eogs_email'),
                        'manager_id'         => data_get($managerUser, 'account_employee.employee_id'),
                        'manager_user_id'    => data_get($managerUser, 'id'),
                        'manager_name'       => $mgrName ?: null,
                        'manager_email'      => data_get($managerUser, 'account_employee.eogs_email'),
                        'hr_id'              => '26011207',
                        'hr_user_id'         => '58',
                        'hr_first_name'      => 'Anthony',
                        'hr_last_name'       => 'Aragon',
                        'hr_email'           => 'anthony@empireonegroup.com',
                    ]
                );

                return;
            }

            PMEvaluation::updateOrCreate(
                [
                    'employee_id'     => $employee->employee_id,
                    'evaluation_type' => $evaluationType,
                ],
                [
                    'name'               => $fullName ?: null,
                    'position'           => $employee?->position ?? null,
                    'started_at'         => $startDate,
                    'supervisor_id'      => data_get($leaderUser, 'account_employee.employee_id'),
                    'supervisor_user_id' => data_get($leaderUser, 'id'),
                    'supervisor_name'    => $supName ?: null,
                    'supervisor_email'   => data_get($leaderUser, 'account_employee.eogs_email'),
                    'manager_id'         => data_get($managerUser, 'account_employee.employee_id'),
                    'manager_user_id'    => data_get($managerUser, 'id'),
                    'manager_name'       => $mgrName ?: null,
                    'manager_email'      => data_get($managerUser, 'account_employee.eogs_email'),
                    'hr_id'              => '26011207',
                    'hr_user_id'         => '58',
                    'hr_first_name'      => 'Anthony',
                    'hr_last_name'       => 'Aragon',
                    'hr_email'           => 'anthony@empireonegroup.com',
                ]
            );
        };

        // 1. 3rd Month & 5th Month evaluations
        $employees = AccountEmployee::where(function ($query) use (
            $threeMonthStart,
            $threeMonthEnd,
            $fiveMonthStart,
            $fiveMonthEnd
        ) {
            $query->whereRaw(
                "STR_TO_DATE(started_at, '%M %d, %Y') BETWEEN ? AND ?",
                [$threeMonthStart, $threeMonthEnd]
            )->orWhereRaw(
                "STR_TO_DATE(started_at, '%M %d, %Y') BETWEEN ? AND ?",
                [$fiveMonthStart, $fiveMonthEnd]
            );
        })->with($relations)->get();

        $employees->each(function ($employee) use ($threeMonthStart, $threeMonthEnd, $upsertEvaluation) {
            $startDate = Carbon::parse($employee->started_at)->toDateString();
            $employee->evaluation_period = ($startDate >= $threeMonthStart && $startDate <= $threeMonthEnd)
                ? '3rd Month'
                : '5th Month';

            $upsertEvaluation($employee, $employee->evaluation_period, $startDate);
        });

        // 2. Extended evaluations (within 7 days of the extension effective_date)
        $extendedEvaluations = PMEvaluation::whereIn('decision', ['Extend', 'Extend-Probation'])
            ->where('is_hr_approved', true)
            ->whereNotNull('employee_id')
            ->whereDate('effective_date', '>=', $today)
            ->whereDate('effective_date', '<=', $upcomingEnd)
            ->orderBy('effective_date')
            ->get()
            ->keyBy('employee_id');

        $extendedEmployees = collect();

        if ($extendedEvaluations->isNotEmpty()) {
            $extendedEmployees = AccountEmployee::whereIn(
                'employee_id',
                $extendedEvaluations->keys()->all()
            )->with($relations)->get();

            $extendedEmployees->each(function ($employee) use ($extendedEvaluations, $upsertEvaluation) {
                $previousEval = $extendedEvaluations->get($employee->employee_id);
                $fallbackStart = !empty($previousEval?->started_at)
                    ? Carbon::parse($previousEval->started_at)->toDateString()
                    : null;

                $employee->evaluation_period = 'Extended';

                $upsertEvaluation(
                    $employee,
                    'Extended',
                    $fallbackStart,
                    $previousEval?->effective_date
                );
            });
        }

        return response()->json([
            'users'          => $employees->concat($extendedEmployees)->values(),
            'extended_users' => $extendedEmployees,
            'status'         => 'success',
        ], 200);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }



    /**
     * Display the specified resource.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'id'              => 'nullable|integer|exists:p_m_evaluations,id',
            'employee_id'     => 'required|string',
            'position'        => 'nullable|string',
            'evaluation_type' => 'required|string',
            'scores'          => 'required|array',
            'average_score'   => 'required|numeric',
        ]);

        $status = $validated['average_score'] >= 2.5 ? 'Passed' : 'Failed';
        $user = Auth::user()?->load(['account_employee']);

        $location_id = $user?->account_employee?->location_id ?? null;
        $data = [
            'location_id' => $location_id,
            'effective_date' => $request->effective_date ?? null,
            'decision' => $request->decision ?? null,
            'evaluator_id'           => Auth::id(),
            'position'               => $validated['position'] ?? null,
            'scores'                 => $validated['scores'],
            'average_score'          => $validated['average_score'],
            'is_supervisor_approved' => true,
            'status'                 => $status,
            'supervisor_signature'   => Auth::user()?->account_employee?->signature,
            'account_id'   => $user?->account_employee?->account_id ?? null,
        ];

        if (!empty($validated['id'])) {
            $evaluation = PMEvaluation::findOrFail($validated['id']);

            if (!empty($evaluation->started_at)) {
                $hireDate = Carbon::parse($evaluation->started_at);
                $type = strtolower(trim($evaluation->evaluation_type ?: $validated['evaluation_type']));

                $daysToAdd = match (true) {
                    str_contains($type, '3rd') => 90,
                    str_contains($type, '5th') => 120,
                    default                    => null,
                };

                if ($daysToAdd !== null) {
                    $endDate = $hireDate->copy()->addDays($daysToAdd);
                    $data['evaluation_period'] = $hireDate->format('M d, Y') . ' - ' . $endDate->format('M d, Y');
                }
            }

            $evaluation->update($data);
        }

        $ccList = [
            $evaluation->supervisor_email,
            $evaluation->manager_email,
        ];

        if (strcasecmp(trim($evaluation->evaluation_type ?? ''), '5th Month') === 0) {
            $ccList[] = $evaluation->hr_email;
        }

        $ccRecipients = array_values(array_unique(array_filter(
            $ccList,
            fn($email) => filter_var($email, FILTER_VALIDATE_EMAIL)
        )));

        $mail = Mail::to('webdev@empireonegroup.com');
        if (!empty($ccRecipients)) {
            $mail->cc($ccRecipients);
        }
        $mail->send(new EvaluationSubmittedMail($evaluation));

        return response()->json([
            'status' => 'success',
            'data'   => $evaluation,
        ], 200);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(PMEvaluation $pMEvaluation)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, PMEvaluation $pMEvaluation)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(PMEvaluation $pMEvaluation)
    {
        //
    }
}
