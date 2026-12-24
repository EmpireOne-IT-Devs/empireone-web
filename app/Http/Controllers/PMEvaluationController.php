<?php

namespace App\Http\Controllers;

use App\Models\PM\PMEvaluation;
use App\Http\Controllers\Controller;
use App\Mail\ChangeFormEmail;
use App\Mail\EvaluationSubmittedMail;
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
            'id'       => 'required|integer',
            'role'     => 'required|in:supervisor,manager,hr',
            'decision' => 'nullable|in:Regularize,Extend-Probation,None-Regularize',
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
        ];

        $config = $roleColumns[$role];

        // Verify the signed-in user matches the assigned signer (by user_id, falling back to email)
        $assignedUserId = $evaluation->{$config['user_id']};
        $assignedEmail  = $evaluation->{$config['email']};

        $isAuthorized = false;
        if (!empty($assignedUserId)) {
            $isAuthorized = (int) $assignedUserId === (int) $user->id;
        } elseif (!empty($assignedEmail) && !empty($user->email)) {
            $isAuthorized = strtolower(trim($assignedEmail)) === strtolower(trim($user->email));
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

        // Enforce signing sequence: Supervisor -> Manager -> HR (5th month only)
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

        // Require a recommendation/decision when the Manager approves a 5th month evaluation
        $requiresDecision = $role === 'manager' && $isFifthMonth;
        if ($requiresDecision && !$request->filled('decision')) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Please select a recommendation / decision before approving.',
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

        if ($requiresDecision) {
            $evaluation->decision = $request->input('decision');
        }

        $evaluation->save();

        $freshEvaluation = $evaluation->fresh();
        $mailSent = true;

        if ($requiresDecision) {
            $hrEmail = trim((string) $freshEvaluation->hr_email);

            try {
                $mail = Mail::to('webdev@empireonegroup.com');

                if ($hrEmail !== '' && filter_var($hrEmail, FILTER_VALIDATE_EMAIL)) {
                    $mail->cc($hrEmail);
                }

                $mail->send(new EvaluationSubmittedMail($freshEvaluation));
            } catch (\Throwable $e) {
                $mailSent = false;
                Log::error('Failed to send EvaluationSubmittedMail.', [
                    'evaluation_id' => $freshEvaluation->id,
                    'hr_email'      => $hrEmail ?: null,
                    'error'         => $e->getMessage(),
                ]);
            }
        } elseif ($role === 'hr') {
            if ($freshEvaluation->decision === 'Regularize') {
                $employee = AccountEmployee::with(['user', 'personal_information'])
                    ->when(
                        !empty($freshEvaluation->employee_id),
                        fn($q) => $q->where('employee_id', $freshEvaluation->employee_id)
                    )
                    ->with(['department'])
                    ->first();

                $effectiveDate = Carbon::parse($freshEvaluation->started_at)->addDays(180)->toDateString();
                $erL = ERLeader::where('user_id', $freshEvaluation->supervisor_user_id)->first();
                $ecf = EREmployeeChangeForm::create([
                    'employee_id'                 => $employee?->employee_id,
                    'p_m_evaluation_id' => $freshEvaluation->id,
                    'prepaired_by_id'             => 58,
                    'hire_date'                   => $freshEvaluation->started_at?->toDateString(),
                    'effective_date'              => $effectiveDate,
                    'position_level'              => $employee?->position_level,
                    'position'                    =>  $employee->position,
                    'department'                  => $employee?->department?->name,
                    'account'                     => $employee?->account?->name,
                    'reporting_to'                => $freshEvaluation->supervisor_name,
                    'reason_for_change'           => 'Regularization',
                    'notes'                       => 'Congratulations!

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
                    'info_position_level_from'    => $employee?->position_level,
                    'info_department_from'        => $employee?->department?->name,
                    'info_department_id_from'     => $employee?->department?->id,
                    'info_account_from'           => $employee?->account?->name,
                    'info_account_id_from'        => $employee?->account?->id,
                    'info_status_from'            => 'Probationary',
                    'info_position_from'          => $employee?->position,
                    'info_reporting_from'         => $freshEvaluation->supervisor_name,
                    'info_reporting_id_from'      => $erL->id,
                    'info_basic_pay_from'         => $employee?->basic_pay,
                    'info_allowances_from'        => $employee?->allowance,
                    'allowances'                  => $employee?->allowance,

                    // "To" Information (Regularization keeps current role/scope unless overridden in $request)
                    'info_position_level_to'      => $request->input('info_position_level_to', $employee?->position_level),
                    'info_department_id_to'       => $request->input('info_department_id_to', $employee?->department?->id),
                    'info_account_id_to'          => $request->input('info_account_id_to', $employee?->account?->id),
                    'info_reporting_id_to'        => $request->input('info_reporting_id_to', $erL->id),
                    'info_reporting_to'           => $request->input('info_reporting_to', $freshEvaluation->supervisor_name),
                    'info_status_to'              => 'Regular',
                    'info_position_to'            => $request->input('info_position_to', $employee?->position),
                    'info_basic_pay_to'           => $request->input('info_basic_pay_to', $employee?->basic_pay),
                    'info_allowances_to'          => $request->input('info_allowances_to', $employee?->allowance),

                    // Checkboxes
                    'regular'                     => true,
                    'is_account_transfer'         => (bool) $request->boolean('is_account_transfer', false),
                    'is_department_transfer'      => (bool) $request->boolean('is_department_transfer', false),
                    'is_position_and_title'       => (bool) $request->boolean('is_position_and_title', false),
                    'is_tiering'                  => (bool) $request->boolean('is_tiering', false),
                    'status'                      => 'Pending',
                ]);

                $targetUser = $employee?->user;
                $recipientEmail = $employee?->eogs_email ?: $targetUser?->email;
                $url = url("/accounts/my_documents/{$ecf->id}/employee_change_form");

                if ($targetUser && $recipientEmail && filter_var($recipientEmail, FILTER_VALIDATE_EMAIL)) {
                    try {
                        Mail::to($recipientEmail)->send(new ChangeFormEmail($targetUser, $url));
                    } catch (\Throwable $e) {
                        $mailSent = false;
                        Log::error('Failed to send ChangeFormEmail.', [
                            'evaluation_id' => $freshEvaluation->id,
                            'ecf_id'        => $ecf->id,
                            'recipient'     => $recipientEmail,
                            'error'         => $e->getMessage(),
                        ]);
                    }
                } else {
                    $mailSent = false;
                    Log::warning('Skipped ChangeFormEmail due to missing recipient or user.', [
                        'evaluation_id' => $freshEvaluation->id,
                        'ecf_id'        => $ecf->id,
                    ]);
                }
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
        } else {
            $message = "{$config['label']} signature recorded successfully.";
        }

        return response()->json([
            'status'  => 'success',
            'message' => $message,
            'data'    => $freshEvaluation,
        ], 200);
    }
    public function show($id)
    {
        $evaluation = PMEvaluation::find($id);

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
        $threeMonthStart = Carbon::now()->subMonths(3)->toDateString();
        $threeMonthEnd   = Carbon::now()->addDays(7)->subMonths(3)->toDateString();
        $fiveMonthStart  = Carbon::now()->subMonths(5)->toDateString();
        $fiveMonthEnd    = Carbon::now()->addDays(7)->subMonths(5)->toDateString();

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
        })->with([
            'personal_information',
            'department_manager.user.account_employee',
            'department_manager.user.personal_information',
            'er_leader.user.account_employee',
            'er_leader.user.personal_information',
        ])->get();

        $employees->each(function ($employee) use ($threeMonthStart, $threeMonthEnd) {
            $startDate = Carbon::parse($employee->started_at)->toDateString();
            $employee->evaluation_period = ($startDate >= $threeMonthStart && $startDate <= $threeMonthEnd)
                ? '3rd Month'
                : '5th Month';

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

            PMEvaluation::updateOrCreate(
                [
                    'employee_id'     => $employee->employee_id,
                    'evaluation_type' => $employee->evaluation_period,
                ],
                [
                    'name'               => $fullName ?? null,
                    'position' => $employee?->position ?? null,
                    'started_at'         => $startDate,
                    'supervisor_id'      => data_get($leaderUser, 'account_employee.employee_id'),
                    'supervisor_user_id' => data_get($leaderUser, 'id'),
                    'supervisor_name'    => $supName ?? null,
                    'supervisor_email'   => data_get($leaderUser, 'account_employee.eogs_email'),
                    'manager_id'         => data_get($managerUser, 'account_employee.employee_id'),
                    'manager_user_id'    => data_get($managerUser, 'id'),
                    'manager_name'       => $mgrName ?? null,
                    'manager_email'      => data_get($managerUser, 'account_employee.eogs_email'),
                    'hr_id'              => '26011207',
                    'hr_user_id'         => '58',
                    'hr_first_name'      => 'Anthony',
                    'hr_last_name'       => 'Aragon',
                    'hr_email'           => 'anthony@empireonegroup.com',
                ]
            );
        });

        return response()->json([
            'users'  => $employees,
            'status' => 'success',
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
            'evaluator_id'           => Auth::id(),
            'position'               => $validated['position'] ?? null,
            'scores'                 => $validated['scores'],
            'average_score'          => $validated['average_score'],
            'is_supervisor_approved' => true,
            'status'                 => $status,
            'supervisor_signature'   => Auth::user()?->account_employee?->signature,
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
