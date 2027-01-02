<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Models\Account\AccountDocument;
use App\Models\Account\AccountEmployee;
use App\Models\Department;
use App\Models\ER\ERLeader;
use App\Models\ER\ERPerformanceEvaluationForm;
use App\Models\Jobs\JobApplication;
use App\Models\Jobs\JobOffer;
use App\Models\Jobs\JobPosition;
use App\Models\Jobs\JobPosting;
use App\Models\Location;
use App\Models\PM\PMCorrectiveAction;
use App\Models\PM\PMEvaluation;
use App\Models\PM\PMPip;
use App\Models\PM\PMReach;
use App\Models\Site;
use App\Models\User;
use Illuminate\Http\Request;
use Carbon\Carbon;
use Illuminate\Support\Facades\Auth;

class AppController extends Controller
{

    public function employee_assessment_notifications()
    {
        $threeMonthStart = Carbon::now()->subMonths(3)->toDateString();
        $threeMonthEnd   = Carbon::now()->addDays(7)->subMonths(3)->toDateString();
        $fiveMonthStart  = Carbon::now()->subMonths(5)->toDateString();
        $fiveMonthEnd    = Carbon::now()->addDays(7)->subMonths(5)->toDateString();
        $employees = AccountEmployee::whereRaw(
            "STR_TO_DATE(started_at, '%M %d, %Y') BETWEEN ? AND ?",
            [$threeMonthStart, $threeMonthEnd]
        )->orWhereRaw(
            "STR_TO_DATE(started_at, '%M %d, %Y') BETWEEN ? AND ?",
            [$fiveMonthStart, $fiveMonthEnd]
        )->get();

        // Loop through the results and append the evaluation status
        $employees->map(function ($employee) use ($threeMonthStart, $threeMonthEnd) {
            $startDate = Carbon::parse($employee->started_at)->toDateString();
            if ($startDate >= $threeMonthStart && $startDate <= $threeMonthEnd) {
                $employee->evaluation_period = '3rd Month';
            } else {
                $employee->evaluation_period = '5th Month';
            }

            return $employee;
        });

        foreach ($employees as $key => $value) {
            ERPerformanceEvaluationForm::updateOrCreate(
                [
                    'user_id' => $value['user_id'],
                    'evaluation_period' => $value['evaluation_period'],
                ],
                []
            );
        }


        return response()->json([
            'users'  => $employees,
            'status' => 'success'
        ], 200);
    }

    public function index(Request $request)
    {

        $auth = User::where('id', Auth::id())->with(['department', 'personal_information', 'documents', 'skills', 'working_experience', 'account_employee'])->first();
        $requiredFields = collect([
            'first_name',
            'last_name',
            'date_of_birth',
            'year_graduated',
            'contact',
            'region',
            'province',
            'city',
            'barangay',
            'street',
            'zip_code',
            'degree',
            'school_name',
            'course',
        ]);
        $percent = '0%';
        $info = $auth->personal_information;
        $emp = $auth->account_employee;

        // 2. Only calculate if personal_information actually exists
        if ($info) {
            // Use the collection's filter method to count how many fields are NOT empty
            $filledCount = $requiredFields->filter(function ($field) use ($info) {
                return !empty($info->{$field});
            })->count();
            // Calculate percentage
            $percent = round(($filledCount / $requiredFields->count()) * 100);
        }
        $departments = Department::with([
            'categories',
            'department_leaders' // Automatically includes 'employee' as defined in Department model
        ])->get();
        $locations = Location::with(['sites'])->get();
        $position = JobPosition::with(['job_requisition','job_requisitions'])->get();
        $sites = Site::get();
        $accounts = Account::get();
        $user = Auth::user()->load(['account_employee', 'is_passed','is_has_documents', 'personal_information', 'documents', 'working_experience', 'skills', 'leader']);

        $profilePic = $user->personal_information?->profile_picture;
        $userArray = $user->toArray();
        $userArray['profile_picture'] = $profilePic ? asset('storage/' . $profilePic) : null;
        $userArray['is_er_leader'] = ERLeader::query()
            ->where('user_id', $user->id)
            ->exists();

        $total_job_opening = JobPosting::whereIn('target_audience', ['Internal', 'Both'])->count();
        $total_application_submitted = JobApplication::where('user_id', $user->id)->count();
        $total_job_offer = JobOffer::where('user_id', $user->id)->count();

        // 1. Extract the ID first to avoid calling Auth deeply inside closures
        // $location_id = Auth::user()->account_employee?->location_id;

        // 2. Build and execute the query using dot notation
        $location = $request->location_id ?? $emp->location_id;

        $leaders = ERLeader::when($location && $location !== 'all', function ($query) use ($location) {
            $query->where('location_id', $location);
        })
            ->with([
                'user:id,name,email',
                'location:id,name',
            ])
            ->get();

        $correctiveActionCount = PMCorrectiveAction::where(function ($q) {
            $q->where(function ($sub) {
                $sub->where('status', 'PENDING')
                    ->where('is_hr_acknowledge', 0);
            })->orWhere(function ($sub) {
                $sub->where('is_supervisor_sanction_acknowledge', 1)
                    ->where('is_hr_sanction_acknowledge', 0);
            });
        })->count();

        $pipCount = PMPip::where('is_supervisor_final_approved', 1)->where('is_hr_final_approved', 0)->count();
        $coachingCount = PMReach::where('status', 'PENDING')->count();
        $accountDocumentCount = AccountDocument::where('status', 'Pending')->count();
        $accountEvaluationCount = PMEvaluation::where('evaluation_type', '5th Month')
            ->where(function ($q) {
                $q->where('status', '<>', 'Pending');
                $q->where('is_hr_approved', false)
                    ->orWhereNull('is_hr_approved');
            })
            ->count();


        return response()->json([
            'user' => $userArray,
            'profile_percent' => $percent, // Renamed slightly for clarity
            'departments' => $departments,
            'locations' => $locations,
            'sites' => $sites,
            'leaders' => $leaders,
            'position' => $position,
            'accounts' => $accounts,
            'dashboard' => [
                'total_job_opening' => $total_job_opening,
                'total_application_submitted' => $total_application_submitted,
                'total_job_offer' => $total_job_offer
            ],
            'hr_count' => [
                'corrective_action_count' => $correctiveActionCount,
                'pip_count' => $pipCount,
                'coaching_count' => $coachingCount,
                'account_document_count' => $accountDocumentCount,
                'evaluation_count' => $accountEvaluationCount,
            ]
        ], 200);
    }
}
