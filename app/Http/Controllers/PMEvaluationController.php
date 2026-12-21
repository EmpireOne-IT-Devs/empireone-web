<?php

namespace App\Http\Controllers;

use App\Models\PM\PMEvaluation;
use App\Http\Controllers\Controller;
use App\Mail\EvaluationSubmittedMail;
use App\Models\Account\AccountEmployee;
use App\Models\ER\ERLeader;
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
            if ($freshEvaluation->decision) {
                # code...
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

        if ($request->filled('supervisor_id')) {
            $query->where('supervisor_user_id', $request->input('supervisor_id'));
        } elseif (!$request->boolean('all')) {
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

        if ($request->filled('location_id')) {
            $query->whereHas('employee', function ($q) use ($request) {
                $q->where('location_id', $request->input('location_id'));
            });
        }

        $query->orderByRaw("
        CASE
            WHEN LOWER(TRIM(evaluation_type)) = '5th month'
                AND (is_hr_approved IS NULL OR is_hr_approved = 0)
                AND is_supervisor_approved = 1
                AND is_manager_approved = 1 THEN 0
            WHEN LOWER(TRIM(evaluation_type)) = '5th month'
                AND (is_hr_approved IS NULL OR is_hr_approved = 0) THEN 1
            ELSE 2
        END ASC
    ")->latest();

        $evaluations = $query->paginate();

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

        $data = [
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
