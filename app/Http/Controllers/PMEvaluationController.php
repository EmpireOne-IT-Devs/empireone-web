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
use Illuminate\Support\Facades\Mail;

class PMEvaluationController extends Controller
{
    /**
     * Display a listing of the resource.
     */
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
        $locationId = $request->query('location_id');

        // 1. Initialize the base query with your conditions and eager loaded relationships
        $query = PMEvaluation::whereIn('recommendation', [
            'Mid-Probationary',
            'Regular',
            'Probationary',
            'Extended Probationary',
            'End of Contract'
        ])->with(['supervisor', 'user', 'employee', 'applicant', 'evaluation_form']);

        // 2. Apply the location filter dynamically if location_id is present
        if ($locationId) {
            // Assuming the location_id belongs to the related 'employee' record. 
            // If it belongs to 'user' instead, change 'employee' to 'user' below.
            $query->whereHas('employee', function ($q) use ($locationId) {
                $q->where('location_id', $locationId);
            });
        }

        // 3. Execute with pagination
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
