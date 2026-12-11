<?php

namespace App\Http\Controllers;

use App\Models\PM\PMEvaluation;
use App\Http\Controllers\Controller;
use App\Models\Account\AccountEmployee;
use Carbon\Carbon;
use Illuminate\Http\Request;

class PMEvaluationController extends Controller
{
    /**
     * Display a listing of the resource.
     */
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
        })->with(['personal_information'])->get();

        $employees->each(function ($employee) use ($threeMonthStart, $threeMonthEnd) {
            $startDate = Carbon::parse($employee->started_at)->toDateString();
            $employee->evaluation_period = ($startDate >= $threeMonthStart && $startDate <= $threeMonthEnd)
                ? '3 Months'
                : '5 Months';

            $firstName = data_get($employee, 'personal_information.first_name', '');
            $lastName  = data_get($employee, 'personal_information.last_name', '');
            $fullName  = trim("{$firstName} {$lastName}");

            PMEvaluation::updateOrCreate(
                [
                    'employee_id'     => $employee->employee_id,
                    'evaluation_type' => $employee->evaluation_period,
                ],
                [
                    'name'       => $fullName ?: null,
                    // Use $startDate if p_m_evaluations.started_at is a DATE column,
                    // or $employee->started_at if it is a VARCHAR/string column.
                    'started_at' => $employee->started_at,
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
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        //
    }

    /**
     * Display the specified resource.
     */
    public function show(PMEvaluation $pMEvaluation)
    {
        //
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
