<?php

namespace App\Http\Controllers\API\ER;

use App\Http\Controllers\Controller;
use App\Mail\EmployeeExitSurveyMail;
use App\Mail\OffboardingRequestMail;
use App\Models\Account\AccountDocument;
use App\Models\Account\AccountEmployee;
use App\Models\ER\EREmployeeAttrition;
use App\Models\ER\ERLeader;
use App\Models\ER\ERSubordinate;
use App\Models\User;
use GuzzleHttp\Client;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EREmployeeAttritionController extends Controller
{
    public function export_separation(Request $request)
    {
        $startDate = $request->input('start_date');
        $endDate   = $request->input('end_date');
        $status    = $request->input('status');

        $query = EREmployeeAttrition::with([
            'personal_information',
            'employee.personal_information',
            'employee.department',
            'employee.site',
            'employee.er_leader',
        ]);

        if (!empty($status)) {
            $query->whereRaw('LOWER(status) = ?', [strtolower(trim($status))]);
        }

        if (!empty($startDate) && !empty($endDate)) {
            $query->whereBetween('separation_date', [
                $startDate . ' 00:00:00',
                $endDate . ' 23:59:59'
            ]);
        } elseif (!empty($startDate)) {
            $query->where('separation_date', '>=', $startDate . ' 00:00:00');
        } elseif (!empty($endDate)) {
            $query->where('separation_date', '<=', $endDate . ' 23:59:59');
        }

        $records = $query->orderBy('separation_date', 'desc')->get();

        $filename = 'separation_report_' . now()->format('Y_m_d_His') . '.csv';
        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Pragma' => 'no-cache',
            'Cache-Control' => 'must-revalidate, post-check=0, pre-check=0',
            'Expires' => '0',
        ];

        $toString = function ($value) {
            if (is_null($value)) return 'N/A';
            if (is_bool($value)) return $value ? 'Yes' : 'No';
            if (is_array($value) || is_object($value)) {
                return json_encode($value, JSON_UNESCAPED_UNICODE);
            }
            return (string) $value;
        };

        return new StreamedResponse(function () use ($records, $toString) {
            $file = fopen('php://output', 'w');
            fputs($file, "\xEF\xBB\xBF");

            fputcsv($file, [
                'ID',
                'Employee ID',
                'Employee Name',
                'Site / Location',
                'EOGS Email',
                'Department',
                'Account',
                'Position',
                'Immediate Supervisor',
                'Department Manager',
                'Employment Status',
                'Started At',
                'Last Working Date',
                'Separation Date',
                'Status',
                'Reason for Separation',
                'Attrition Status',
                'Eligible for Rehire',
                'Is Liquidated',
                'Days of Liquidated',
                'Created At',
            ]);

            foreach ($records as $item) {
                $personalInfo = $item->personal_information ?? $item->employee->personal_information ?? null;
                $firstName = $personalInfo->first_name ?? '';
                $lastName = $personalInfo->last_name ?? '';
                $fullName = trim("{$firstName} {$lastName}");

                $site = $item->employee->site->name ?? $item->employee->site->location_name ?? 'N/A';

                fputcsv($file, [
                    $item->id,
                    $toString($item->employee_id),
                    $fullName ?: 'N/A',
                    $toString($site),
                    $toString($item->eogs_email),
                    $toString($item->department ?? $item->employee->department->name ?? 'N/A'),
                    $toString($item->account),
                    $toString($item->position),
                    $toString($item->immediate_supervisor),
                    $toString($item->department_manager),
                    $toString($item->employment_status),
                    $toString($item->started_at),
                    $toString($item->last_working_date),
                    $toString($item->separation_date),
                    $toString($item->status),
                    $toString($item->reason_for_separation),
                    $toString($item->attrition_status),
                    $item->is_rehire ? 'Yes' : 'No',
                    $item->is_liquidated ? 'Yes' : 'No',
                    $toString($item->days_of_liquidated ?? '0'),
                    $item->created_at ? $item->created_at->format('Y-m-d H:i:s') : 'N/A',
                ]);
            }

            fclose($file);
        }, 200, $headers);
    }
    public function index(Request $request)
    {
        $locationId = $request->query('location_id');

        // 1. Initialize query with nested relationship
        $query = EREmployeeAttrition::with([
            'personal_information.employee',
            'exit_clearance',
            'exit_interview'
        ]);

        // 2. Filter by location_id through personal_information -> employee
        if ($locationId) {
            $query->whereHas('personal_information.employee', function ($q) use ($locationId) {
                $q->where('location_id', $locationId);
            });
        }

        // 3. Paginate filtered or unfiltered results
        $attritions = $query->orderBy('id', 'desc')->paginate(12);

        return response()->json($attritions, 200);
    }
    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }



    public function store(Request $request)
    {
        $attrition = DB::transaction(function () use ($request) {
            $e_r_leader = ERLeader::where('id', $request->supervisor_id)
                ->with(['employee.personal_information'])
                ->first();

            $department_manager = ERLeader::where('id', $request->department_manager_id)
                ->with(['employee.personal_information'])
                ->first();

            $emails = collect($request->clearance_departments)
                ->pluck('assigned_email')
                ->filter()
                ->values()
                ->toArray();

            $leaderInfo = $e_r_leader?->employee?->personal_information;
            $immediateSupervisor = trim(($leaderInfo['first_name'] ?? '') . ' ' . ($leaderInfo['last_name'] ?? ''));

            $managerInfo = $department_manager?->employee?->personal_information;
            $departmentManager = trim(($managerInfo['first_name'] ?? '') . ' ' . ($managerInfo['last_name'] ?? ''));

            $account_employee = AccountEmployee::where('user_id', $request->user_id)
                ->with(['user', 'personal_information'])
                ->first();

            $account_document = AccountDocument::where('user_id', $request->user_id)->first();

            $firstName = $account_employee->personal_information->first_name ?? '';
            $lastName  = $account_employee->personal_information->last_name ?? '';
            $fullName  = trim("{$firstName} {$lastName}") ?: ($request->name ?? 'N/A');

            $attrition = EREmployeeAttrition::updateOrCreate(
                ['employee_id' => $request->employee_id],
                [
                    'user_id'               => $request->user_id ?? null,
                    'position'              => $request->position,
                    'department'            => $request->department['name'] ?? null,
                    'account'               => $request->account['name'] ?? '',
                    'started_at'            => $request->started_at ?? null,
                    'separation_date'       => $request->separation_date ?? null,
                    'employment_status'     => $request->employment_status ?? null,
                    'status'                => $request->status ?? null,
                    'reason_for_separation' => $request->reason_for_separation ?? null,
                    'is_rehire'             => $request->is_rehire ?? null,
                    'attrition_status'      => 'Pending',
                    'immediate_supervisor'  => $immediateSupervisor ?: null,
                    'department_manager'    => $departmentManager ?: null,
                    'last_working_date'     => $request->last_working_date,
                    'is_liquidated'         => $request->is_liquidated,
                    'days_of_liquidated'    => $request->days_of_liquidated,
                    'clearance_departments' => $request->clearance_departments,
                    'eogs_email'            => $request->eogs_email,
                ]
            );

            if ($account_employee) {
                if ($account_document) {
                    $account_document->update([
                        'status' => 'Archived',
                    ]);
                }

                $account_employee->update([
                    'employment_status'     => $request->employment_status,
                    'reason_for_separation' => $request->reason_for_separation,
                    'is_rehire'             => $request->is_rehire,
                    'eogs_email'            => null,
                    'position_level'        => null,
                    'position'              => null,
                    'location_id'           => null,
                    'site_id'               => null,
                    'department_id'         => null,
                    'department_manager_id' => null,
                    'account_id'            => null,
                    'started_at'            => null,
                    'e_r_leader_id'         => null,
                    'is_has_contract'       => null,
                    'employee_id'           => null,
                    'onboarding_agree_on'   => null,
                    'status'                => null,
                    'basic_pay'             => null,
                    'allowance'             => null,
                ]);

                User::where('id', $request->user_id)->update([
                    'role' => '3',
                ]);

                if ($request->is_send_email) {
                    $bccEmails = array_values(array_unique(array_filter([
                        'webdev@empireonegroup.com',
                        'scchr@empireonegroup.com',
                        $e_r_leader?->employee?->eogs_email ?? '',
                        $department_manager?->employee?->eogs_email ?? '',
                        'anthony@empireonecx.com',
                        ...($emails ?? []),
                    ], fn($email) => filter_var($email, FILTER_VALIDATE_EMAIL))));

                    $bccEmails2 = array_values(array_unique(array_filter([
                        'webdev@empireonegroup.com',
                        'scchr@empireonegroup.com',
                        'carcarhr@empireonegroup.com',
                        'john@empireonegroup.com',
                        'compben@empireonegroup.com',
                        'jane.rabago@empireonegroup.com',
                        'anthony@empireonecx.com',
                        'empireone.hrd@empireonegroup.com',
                    ], fn($email) => filter_var($email, FILTER_VALIDATE_EMAIL))));

                    DB::afterCommit(function () use ($attrition, $fullName, $request, $bccEmails, $bccEmails2) {
                        $logoPath = public_path('images/empireone-logo.png');

                        // 1. Offboarding Request
                        $offboardingMail = Mail::to('webdev@empireonegroup.com');
                        if (!empty($bccEmails)) {
                            $offboardingMail->bcc($bccEmails);
                        }

                        $offboardingMail->send(new OffboardingRequestMail(
                            employee: [
                                'eid'                         => $attrition->employee_id ?? 'N/A',
                                'name'                        => $fullName,
                                'designation'                 => $attrition->position ?? 'N/A',
                                'account'                     => $attrition->account ?? 'N/A',
                                'date_of_joining'             => !empty($attrition->started_at) ? date('d-M-y', strtotime($attrition->started_at)) : 'N/A',
                                'last_working_date'           => !empty($attrition->last_working_date) ? date('d-M-y', strtotime($attrition->last_working_date)) : 'N/A',
                                'separation_date'             => !empty($attrition->separation_date) ? date('d-M-y', strtotime($attrition->separation_date)) : 'N/A',
                                'type_of_separation'          => $attrition->reason_for_separation ?? 'N/A',
                                'eligibility_for_rehire'      => $attrition->is_rehire ?? '',
                                'notice_period'               => isset($attrition->days_of_liquidated) ? ($attrition->days_of_liquidated > 0 ? $attrition->days_of_liquidated . ' Days' : 'No') : 'N/A',
                                'clawback_liquidated_damages' => $attrition->is_liquidated ?? '',
                            ],
                            clearanceUrl: url('/accounts/off_boarding_documents/' . $attrition->id . '/exit-clearance'),
                            logoPath: $logoPath
                        ));

                        // 2. Employee Exit Survey
                        if (filter_var($request->eogs_email, FILTER_VALIDATE_EMAIL)) {
                            $surveyMail = Mail::to($request->eogs_email);
                            if (!empty($bccEmails2)) {
                                $surveyMail->bcc($bccEmails2);
                            }

                            $surveyMail->send(new EmployeeExitSurveyMail(
                                employeeName: $fullName,
                                surveyUrl: url('/accounts/off_boarding_documents/' . $attrition->id . '/exit-survey'),
                                deadline: !empty($attrition->last_working_date)
                                    ? date('F d, Y', strtotime($attrition->last_working_date))
                                    : 'the specified date',
                                logoPath: $logoPath
                            ));
                        }
                    });
                }
            }

            return $attrition;
        });

        return response()->json([
            'status' => 'success',
            'data'   => $attrition,
        ], 200);
    }
    /**
     * Display the specified resource.
     */
    public function show($id)
    {
        $attrition = EREmployeeAttrition::with(['employee.personal_information', 'exit_clearance', 'exit_interview'])
            ->findOrFail($id);

        return response()->json([
            ...$attrition->toArray(),
            'user' => Auth::user()?->load('account_employee'),
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(EREmployeeAttrition $eREmployeeAttrition)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, EREmployeeAttrition $eREmployeeAttrition)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(EREmployeeAttrition $eREmployeeAttrition)
    {
        //
    }
}
