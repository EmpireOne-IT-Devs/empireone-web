<?php

namespace App\Http\Controllers\API\Account;

use App\Http\Controllers\Controller;
use App\Http\Resources\Account\AccountPendingResource;
use App\Models\Account\AccountPending;
use App\Models\Account\AccountDocument;
use App\Models\Account\AccountEmployee;
use App\Models\Account\AccountPersonalInformation;
use App\Models\ER\ERAcknowledgement;
use App\Models\ER\ERLeader;
use App\Models\PM\PMCorrectiveAction;
use App\Models\PM\PMEvaluation;
use App\Models\PM\PMPip;
use App\Models\PM\PMReach;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AccountEmployeeController extends Controller
{
    public function performance_management_dashboard(Request $request)
    {
        $authId = Auth::id();
        $leaders = ERLeader::where('user_id', $authId)->pluck('id');

        // Base query for account employees under these leaders
        $baseQuery = AccountEmployee::where(function ($query) use ($leaders) {
            $query->whereIn('e_r_leader_id', $leaders)
                ->orWhereIn('department_manager_id', $leaders);
        });

        $totalTeam = (clone $baseQuery)->count();
        $regular = (clone $baseQuery)->where('status', 'Regular')->count();
        $probationary = (clone $baseQuery)->where('status', 'Probationary')->count();

        // Probationary Evaluations (Supervisor or Manager)
        $evaluationQuery = PMEvaluation::where(function ($query) use ($authId) {
            $query->where('supervisor_user_id', $authId)
                ->orWhere('manager_user_id', $authId);
        })->where('status', 'Pending');

        $probation3rd = (clone $evaluationQuery)->where('evaluation_type', '3rd Month')->count();
        $probation5th = (clone $evaluationQuery)->where('evaluation_type', '5th Month')->count();
        $extended = (clone $evaluationQuery)->where('evaluation_type', 'Extended')->count();

        // Coaching Sessions
        $coachingsQuery = PMReach::where(function ($query) use ($authId) {
            $query->where('created_by', $authId)
                ->orWhere('supervisor_user_id', $authId)
                ->orWhere('manager_user_id', $authId);
        });

        $totalCoachings = (clone $coachingsQuery)->count();
        $pendingCoachings = (clone $coachingsQuery)->where('status', 'PENDING')->count();
        $acknowledgedCoachings = (clone $coachingsQuery)->where('status', 'ACKNOWLEDGED')->count();

        // Corrective Actions
        $correctiveQuery = PMCorrectiveAction::where(function ($query) use ($authId) {
            $query->where('created_by', $authId)
                ->orWhere('supervisor_user_id', $authId)
                ->orWhere('manager_user_id', $authId);
        });

        $totalCorrective = (clone $correctiveQuery)->count();
        $pendingCorrective = (clone $correctiveQuery)->where('status', 'PENDING')->count();
        $pendingExplanation = (clone $correctiveQuery)->where('status', 'PENDING EMPLOYEE EXPLANATION')->count();
        $pendingSanction = (clone $correctiveQuery)->where('status', 'PENDING FINAL SANCTION')->count();
        $pendingCommitment = (clone $correctiveQuery)->where('status', 'PENDING EMPLOYEE COMMITMENT')->count();
        $completed = (clone $correctiveQuery)->where('status', 'COMPLETED')->count();

        // Performance Improvement Plans (PIP)
        $pipQuery = PMPip::where(function ($query) use ($authId) {
            $query->where('created_by', $authId)
                ->orWhere('supervisor_user_id', $authId)
                ->orWhere('manager_user_id', $authId);
        });

        $totalPip = (clone $pipQuery)->count();
        $pendingPip = (clone $pipQuery)->where('status', 'Pending')->count();
        $pendingManagerApproval = (clone $pipQuery)->where('status', 'Pending Manager Approval')->count();
        $pendingHrApproval = (clone $pipQuery)->where('status', 'Pending HR Approval')->count();
        $awaitingEmployeeAck = (clone $pipQuery)->where('status', 'Awaiting Employee Acknowledgment')->count();
        $activePip = (clone $pipQuery)->where('status', 'Active PIP')->count();
        $pendingFinalAck = (clone $pipQuery)->where('status', 'Pending Final Acknowledgment')->count();
        $closedPassed = (clone $pipQuery)->where('status', 'Closed - Passed')->count();
        $closedFailed = (clone $pipQuery)->where('status', 'Closed - Failed')->count();

        return response()->json([
            'regularization' => [
                'regular' => $regular,
                'probationary' => $probationary,
                'probation_3rd_review' => $probation3rd,
                'probation_5th_review' => $probation5th,
                'extended' => $extended,
                'total' => $totalTeam,
            ],
            'coachings' => [
                'pending' => $pendingCoachings,
                'acknowledged' => $acknowledgedCoachings,
                'total' => $totalCoachings,
            ],
            'corrective_actions' => [
                'pending' => $pendingCorrective,
                'pending_employee_explanation' => $pendingExplanation,
                'pending_final_sanction' => $pendingSanction,
                'pending_employee_commitment' => $pendingCommitment,
                'completed' => $completed,
                'total' => $totalCorrective,
            ],
            'pip' => [
                'pending' => $pendingPip,
                'pending_manager_approval' => $pendingManagerApproval,
                'pending_hr_approval' => $pendingHrApproval,
                'awaiting_employee_acknowledgment' => $awaitingEmployeeAck,
                'active_pip' => $activePip,
                'pending_final_acknowledgment' => $pendingFinalAck,
                'closed_passed' => $closedPassed,
                'closed_failed' => $closedFailed,
                'total' => $totalPip,
            ],
        ], 200);
    }

    public function get_inactive_employee()
    {
        $users = AccountEmployee::whereNull('e_r_leader_id')
            ->whereNull('department_manager_id')
            ->whereNotNull('employee_id')
            ->where('location_id', 1)
            ->with('personal_information')
            ->get();
        return response()->json(count($users), 200);
    }
    public function get_account_pendings(Request $request)
    {
        abort_unless($request->user()?->role === User::ROLE_ADMIN, 403);

        $pendingAccounts = AccountPending::query()
            ->where('status', 'pending')
            ->with('location')
            ->when($request->filled('location_id'), function ($query) use ($request) {
                $query->where('location_id', $request->input('location_id'));
            })
            ->orderByDesc('created_at')
            ->paginate(10);

        return AccountPendingResource::collection($pendingAccounts);
    }

    public function get_account_pending_history(Request $request)
    {
        abort_unless($request->user()?->role === User::ROLE_ADMIN, 403);

        $reviewedAccounts = AccountPending::query()
            ->whereIn('status', ['approved', 'declined'])
            ->with('location')
            ->when($request->filled('location_id'), function ($query) use ($request) {
                $query->where('location_id', $request->input('location_id'));
            })
            ->orderByRaw('COALESCE(approved_at, declined_at) DESC')
            ->orderByDesc('id')
            ->paginate(10);

        return AccountPendingResource::collection($reviewedAccounts);
    }

    /**
     * Display a listing of the resource.
     */
    public function get_201_files(Request $request)
    {
        $query = AccountDocument::query()
            ->with(['account'])
            ->where('type', '201 File');

        // Filter by status (defaults to 'Pending' when not specified)
        if ($request->filled('status') && strtolower($request->input('status')) !== 'all') {
            $query->where('status', trim($request->input('status')));
        } elseif (!$request->filled('status')) {
            $query->where('status', 'Pending');
        }


        // Skip location filter when location_id is empty or 'all'
        $locationId = $request->input('location_id');
        if ($request->filled('location_id') && strtolower((string) $locationId) !== 'all') {
            $query->whereHas('account', function ($q) use ($locationId) {
                $q->where('location_id', $locationId);
            });
        }

        if ($request->filled('search')) {
            $search = trim($request->input('search'));
            $query->whereHas('account', function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%");
            });
        }

        $users = $query->orderBy('id', 'desc')
            ->paginate($request->input('per_page', 10));

        return response()->json($users, 200);
    }
    public function search_employee(Request $request)
    {
        $search = $request->search;

        $employees = AccountEmployee::with(['personal_information', 'department', 'er_leader', 'department_manager', 'account'])
            ->where('employee_id', 'LIKE', "%{$search}%")
            ->orWhereHas('personal_information', function ($query) use ($search) {
                // Searches "First Last" OR "Last First" to catch all typing variations
                $query->whereRaw("CONCAT(first_name, ' ', last_name) LIKE ?", ["%{$search}%"])
                    ->orWhereRaw("CONCAT(last_name, ' ', first_name) LIKE ?", ["%{$search}%"]);
            })
            ->limit(20) // Keep response fast
            ->get()
            ->map(function ($employee) {
                // Dynamically append 'name' so your frontend mapping works seamlessly
                if ($employee->personal_information) {
                    $employee->name = $employee->personal_information->first_name . ' ' . $employee->personal_information->last_name;
                } else {
                    $employee->name = $employee->employee_id; // Fallback if no personal info exists
                }
                return $employee;
            });

        return response()->json([
            'data' => $employees
        ], 200);
    }
    public function add_employee(Request $request)
    {
        // 1. Create or Update the base User
        $authUser = Auth::user();
        $user = User::updateOrCreate(
            ['email' => $request->email],
            [
                'name' => $request->first_name . ' ' . $request->last_name,
                'password' => Hash::make('Business12'),
                'role' => '2',
            ]
        );
        AccountEmployee::updateOrCreate(
            ['user_id' => $user->id],
            [
                'email' => $request->eogs_email,
                'employee_id'   => $request->employee_id,
                'account_id'    => $request->account_id,
                'department_id' => $request->department_id,
                'position'      => $request->position,
                'status'        => $request->status,
                'started_at'    => $request->started_at,
                'work_type'     => $request->work_type,
                'location_id'   => $authUser->account_employee?->location_id
            ]
        );

        AccountPersonalInformation::updateOrCreate(
            ['user_id' => $user->id],
            [
                'first_name'    => $request->first_name,
                'middle_name'   => $request->middle_name,
                'last_name'     => $request->last_name,
                'date_of_birth' => $request->date_of_birth,
                'contact'       => $request->contact,
                'sss'           => $request->sss,
                'pagibig'       => $request->pagibig,
                'tin'           => $request->tin,
                'philhealth'    => $request->philhealth,
            ]
        );

        return response()->json([
            'status'  => 'success',
            'message' => 'Employee successfully saved.'
        ], 200);
    }
    public function get_regular()
    {
        $employees = AccountEmployee::whereIn('status', ['Regular', 'Probationary'])->with(['leader', 'user', 'personal_information', 'department', 'account', 'site', 'account'])->get();
        return response()->json([
            'status' => 'success',
            'data'   => $employees,
        ], 200);
    }
    public function get_probationary()
    {
        $employees = AccountEmployee::where('status', 'Probationary')->with(['user', 'personal_information', 'department', 'account', 'site'])->get();
        return response()->json([
            'status' => 'success',
            'data'   => $employees,
        ], 200);
    }
    public function get_hr_director()
    {
        $employee = AccountEmployee::where('user_id', '58')->with(['user', 'personal_information', 'department', 'account', 'site'])->first();
        return response()->json([
            'status' => 'success',
            'data'   => $employee,
        ], 200);
    }

    private function applyEmployeeFilters($query, Request $request)
    {
        $search          = $request->input('search');
        $location_id     = $request->input('location_id');
        $department_id   = $request->input('department_id');
        $account_id      = $request->input('account_id');
        $supervisor_id   = $request->input('supervisor_id');
        $second_level_id = $request->input('second_level_id');

        $filterByLocation    = filled($location_id) && $location_id !== 'all';
        $filterByDepartment  = filled($department_id) && $department_id !== 'all';
        $filterByAccount     = filled($account_id) && $account_id !== 'all';
        $filterBySupervisor  = filled($supervisor_id) && $supervisor_id !== 'all';
        $filterBySecondLevel = filled($second_level_id) && $second_level_id !== 'all';

        $supervisorLeader  = $filterBySupervisor ? ERLeader::find($supervisor_id) : null;
        $secondLevelLeader = $filterBySecondLevel ? ERLeader::find($second_level_id) : null;

        return $query
            ->whereNotNull('employee_id')
            ->whereHas('user', fn($q) => $q->whereIn('role', [1, 2]))
            ->when($filterByLocation, fn($q) => $q->where('location_id', $location_id))
            ->when($filterByDepartment, fn($q) => $q->where('department_id', $department_id))
            ->when($filterByAccount, fn($q) => $q->where('account_id', $account_id))
            ->when($filterBySupervisor, function ($q) use ($supervisorLeader, $supervisor_id) {
                if (!$supervisorLeader) {
                    $q->whereRaw('1 = 0');
                    return;
                }

                $q->where(function ($sub) use ($supervisorLeader, $supervisor_id) {
                    $sub->where('e_r_leader_id', $supervisorLeader->id)
                        ->orWhereHas('reporting_to', function ($rel) use ($supervisorLeader, $supervisor_id) {
                            $rel->where('er_leader_id', $supervisorLeader->id)
                                ->orWhere('er_leader_id', $supervisor_id)
                                ->orWhereHas('leader', function ($leaderQuery) use ($supervisorLeader) {
                                    $leaderQuery->where('id', $supervisorLeader->id);
                                    if (!empty($supervisorLeader->user_id)) {
                                        $leaderQuery->orWhere('user_id', $supervisorLeader->user_id);
                                    }
                                });
                        });
                });
            })
            ->when($filterBySecondLevel, function ($q) use ($secondLevelLeader, $second_level_id) {
                if (!$secondLevelLeader) {
                    $q->whereRaw('1 = 0');
                    return;
                }

                $q->whereHas('department_manager', function ($dmQuery) use ($secondLevelLeader, $second_level_id) {
                    $dmQuery->whereHas('second_level_manager', function ($slQuery) use ($secondLevelLeader, $second_level_id) {
                        $slQuery->where('id', $secondLevelLeader->id)
                            ->orWhere('id', $second_level_id);
                        if (!empty($secondLevelLeader->user_id)) {
                            $slQuery->orWhere('user_id', $secondLevelLeader->user_id);
                        }
                    });
                });
            })
            ->when(filled($search), function ($query) use ($search) {
                $like = "%{$search}%";

                $query->where(function ($q) use ($like) {
                    $q->where('employee_id', 'like', $like)
                        ->orWhereHas('personal_information', fn($pi) => $pi
                            ->where('first_name', 'like', $like)
                            ->orWhere('middle_name', 'like', $like)
                            ->orWhere('last_name', 'like', $like))
                        ->orWhereHas('user', fn($u) => $u
                            ->where('name', 'like', $like)
                            ->orWhere('email', 'like', $like))
                        ->orWhereHas('department', fn($d) => $d->where('name', 'like', $like))
                        ->orWhereHas('account', fn($a) => $a->where('name', 'like', $like))
                        ->orWhereHas('location', fn($l) => $l->where('name', 'like', $like))
                        ->orWhereHas('reporting_to.leader', fn($leaderQuery) => $leaderQuery
                            ->whereHas('user', fn($u) => $u->where('name', 'like', $like))
                            ->orWhereHas('personal_information', fn($pi) => $pi
                                ->where('first_name', 'like', $like)
                                ->orWhere('middle_name', 'like', $like)
                                ->orWhere('last_name', 'like', $like)))
                        ->orWhereHas('department_manager.second_level_manager', fn($slQuery) => $slQuery
                            ->whereHas('user', fn($u) => $u->where('name', 'like', $like))
                            ->orWhereHas('personal_information', fn($pi) => $pi
                                ->where('first_name', 'like', $like)
                                ->orWhere('middle_name', 'like', $like)
                                ->orWhere('last_name', 'like', $like)));
                });
            });
    }

    public function index(Request $request)
    {
        $isAll = $request->boolean('all');
        $isLite = $isAll && $request->boolean('lite');

        $allAcknowledgements = $isAll
            ? null
            : ERAcknowledgement::with([
                'employee',
                'items.employee',
            ])->get();

        $relations = $isLite
            ? [
                'user',
                'personal_information',
                'department' => fn($q) => $q->without('manager'),
                'account' => fn($q) => $q->without('ecfs'),
            ]
            : [
                'user',
                'personal_information',
                'department_manager',
                'department',
                'account',
                'location',
                'site',
                'reporting_to',
                'er_leader',
                'files',
            ];

        $query = $this->applyEmployeeFilters(AccountEmployee::query(), $request)
            ->with($relations)
            ->orderBy('id', 'desc');

        $employees = $isAll
            ? $query->get()
            : $query->paginate(8);

        if ($employees instanceof \Illuminate\Contracts\Pagination\LengthAwarePaginator) {
            $employees->appends($request->only([
                'search',
                'location_id',
                'department_id',
                'account_id',
                'supervisor_id',
                'second_level_id',
            ]));
        }

        $employeeCollection = $employees instanceof \Illuminate\Contracts\Pagination\LengthAwarePaginator
            ? $employees->getCollection()
            : $employees;

        if (!$isAll) {
            $employeeCollection->transform(function ($employee) use ($allAcknowledgements) {
                $employee->acknowledgements = $allAcknowledgements->map(function ($ack) use ($employee) {
                    $ackClone = clone $ack;

                    $verifiedItems = $ack->items->map(function ($item) use ($employee) {
                        $itemClone = clone $item;

                        $itemRecord = $item->employee->filter(function ($emp) use ($employee, $item) {
                            return $emp->user_id == $employee->user_id
                                && $emp->e_r_acknowledgement_item_id == $item->id;
                        })->values();

                        $itemClone->setRelation('employee', $itemRecord);
                        $itemClone->is_already_acknowledged = $itemRecord->isNotEmpty();

                        return $itemClone;
                    });

                    $ackClone->setRelation('items', $verifiedItems);

                    $parentRecord = $ack->employee->filter(function ($emp) use ($employee) {
                        return $emp->user_id == $employee->user_id
                            && ($emp->e_r_acknowledgement_item_id == 0 || is_null($emp->e_r_acknowledgement_item_id));
                    })->values();

                    $ackClone->setRelation('employee', $parentRecord);
                    $ackClone->is_already_acknowledged = $parentRecord->isNotEmpty();

                    return $ackClone;
                });

                return $employee;
            });
        }

        return response()->json([
            'employees' => $employees,
        ], 200);
    }

    public function export_employee(Request $request)
    {
        $search = $request->input('search') ?? $request->query('search');
        $location_id = $request->input('location_id') ?? $request->query('location_id');
        $department_id = $request->input('department_id') ?? $request->query('department_id');
        $account_id = $request->input('account_id') ?? $request->query('account_id');
        $supervisor_id = $request->input('supervisor_id') ?? $request->query('supervisor_id');
        $second_level_id = $request->input('second_level_id') ?? $request->query('second_level_id');

        $records = $this->applyEmployeeFilters(AccountEmployee::query(), $request)
            ->with([
                'user',
                'personal_information',
                'department',
                'account',
                'site',
                'location',
                'reporting_to.leader.user.personal_information',
                'department_manager.personal_information',
                'department_manager.second_level_manager.personal_information',
                'department_manager.second_level_manager.user',
            ])
            ->orderBy('id', 'desc')
            ->get();

        $suffixParts = [];
        if (filled($location_id) && $location_id !== 'all') $suffixParts[] = "loc_{$location_id}";
        if (filled($department_id) && $department_id !== 'all') $suffixParts[] = "dept_{$department_id}";
        if (filled($account_id) && $account_id !== 'all') $suffixParts[] = "acc_{$account_id}";
        if (filled($supervisor_id) && $supervisor_id !== 'all') $suffixParts[] = "sup_{$supervisor_id}";
        if (filled($second_level_id) && $second_level_id !== 'all') $suffixParts[] = "sl_{$second_level_id}";
        if (filled($search)) $suffixParts[] = 'search';
        $filterSuffix = $suffixParts ? implode('_', $suffixParts) . '_' : '';

        $filename = 'employees_' . $filterSuffix . now()->format('Y_m_d_His') . '.xls';
        $headers = [
            'Content-Type' => 'application/vnd.ms-excel; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Pragma' => 'no-cache',
            'Cache-Control' => 'must-revalidate, post-check=0, pre-check=0',
            'Expires' => '0',
        ];

        $escapeXml = function ($value) {
            if (is_null($value) || $value === '') return 'N/A';
            if (is_bool($value)) return $value ? 'Yes' : 'No';
            if (is_array($value) || is_object($value)) {
                $value = json_encode($value, JSON_UNESCAPED_UNICODE);
            }
            return htmlspecialchars((string) $value, ENT_XML1, 'UTF-8');
        };

        return response()->stream(function () use ($records, $escapeXml) {
            $file = fopen('php://output', 'w');

            fwrite($file, "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\r\n");
            fwrite($file, "<?mso-application progid=\"Excel.Sheet\"?>\r\n");
            fwrite($file, "<Workbook xmlns=\"urn:schemas-microsoft-com:office:spreadsheet\"\r\n");
            fwrite($file, " xmlns:ss=\"urn:schemas-microsoft-com:office:spreadsheet\">\r\n");

            fwrite($file, "<Styles>\r\n");
            fwrite($file, "  <Style ss:ID=\"HeaderStyle\">\r\n");
            fwrite($file, "    <Font ss:Bold=\"1\" ss:Color=\"#000000\"/>\r\n");
            fwrite($file, "    <Interior ss:Color=\"#F1F5F9\" ss:Pattern=\"Solid\"/>\r\n");
            fwrite($file, "  </Style>\r\n");
            fwrite($file, "</Styles>\r\n");

            fwrite($file, "<Worksheet ss:Name=\"Employees\">\r\n");
            fwrite($file, "<Table>\r\n");

            $colWidths = [
                110,
                190,
                190,
                220,
                110,
                90,
                130,
                90,
                190,
                130,
                100,
                120,
                170,
                170,
                170,
                110,
                100,
                100,
                80,
                80,
                100,
                130,
                100,
                100,
                110,
                150,
                120,
                120,
                120,
                120,
                80,
                100,
                100,
                100,
                100,
                100,
                120,
                120,
                170,
                140,
                160,
                190,
                100,
                120,
                150,
                130,
                110,
                190,
                120,
            ];

            foreach ($colWidths as $width) {
                fwrite($file, "  <Column ss:AutoFitWidth=\"1\" ss:Width=\"{$width}\"/>\r\n");
            }

            $sheetHeaders = [
                'Employee ID',
                'Full Name',
                'EOGS Email',
                'Position',
                'Position Level',
                'Work Type',
                'Employment Status',
                'Status',
                'Department',
                'Account',
                'Site',
                'Location',
                'Immediate Supervisor',
                'Department Manager',
                'Second Level Manager',
                'Started At',
                'Basic Pay',
                'Allowance',
                'With BPO',
                'Gender',
                'Date of Birth',
                'Birth Place',
                'Nationality',
                'Marital Status',
                'Contact',
                'Street',
                'Barangay',
                'City',
                'Province',
                'Region',
                'Zip Code',
                'Village',
                'SSS',
                'TIN',
                'PhilHealth',
                'Pag-IBIG',
                'Government ID Type',
                'ID Number',
                'Highest Level of Education',
                'Degree',
                'Course',
                'School Name',
                'Year Graduated',
                'Awards',
                'Contact Name',
                'Contact Relationship',
                'Contact Number',
                'Contact Address',
                'Created At',
            ];

            fwrite($file, "  <Row ss:StyleID=\"HeaderStyle\">\r\n");
            foreach ($sheetHeaders as $header) {
                $val = $escapeXml($header);
                fwrite($file, "    <Cell><Data ss:Type=\"String\">{$val}</Data></Cell>\r\n");
            }
            fwrite($file, "  </Row>\r\n");

            foreach ($records as $item) {
                $pi = $item->personal_information;

                $firstName  = $pi->first_name ?? '';
                $middleName = $pi->middle_name ?? '';
                $lastName   = $pi->last_name ?? '';
                $suffix     = $pi->suffix ?? '';
                $fullName   = trim(preg_replace('/\s+/', ' ', "{$firstName} {$middleName} {$lastName} {$suffix}"));

                $supervisorInfo = $item->reporting_to->leader->user->personal_information ?? null;
                $supervisorName = $supervisorInfo
                    ? trim("{$supervisorInfo->first_name} {$supervisorInfo->last_name}")
                    : ($item->reporting_to->leader->user->name ?? 'N/A');

                $managerInfo = $item->department_manager->personal_information ?? null;
                $managerName = $managerInfo
                    ? trim("{$managerInfo->first_name} {$managerInfo->last_name}")
                    : ($item->department_manager->user->name ?? 'N/A');

                $secondLevel = $item->department_manager->second_level_manager ?? null;
                $secondLevelInfo = $secondLevel->personal_information ?? null;
                $secondLevelName = $secondLevelInfo
                    ? trim("{$secondLevelInfo->first_name} {$secondLevelInfo->last_name}")
                    : ($secondLevel->user->name ?? 'N/A');

                $startedAt = $item->started_at ? date('Y-m-d', strtotime($item->started_at)) : 'N/A';

                $rowCells = [
                    $item->employee_id,
                    $fullName ?: 'N/A',
                    $item->eogs_email,
                    $item->position,
                    $item->position_level,
                    $item->work_type,
                    $item->employment_status,
                    $item->status,
                    $item->department->name ?? $item->department ?? 'N/A',
                    $item->account->name ?? $item->account ?? 'N/A',
                    $item->site->name ?? 'N/A',
                    $item->location->name ?? 'N/A',
                    $supervisorName,
                    $managerName,
                    $secondLevelName,
                    $startedAt,
                    $item->basic_pay ? '₱' . number_format((float) $item->basic_pay, 2) : '₱0.00',
                    $item->allowance ? '₱' . number_format((float) $item->allowance, 2) : '₱0.00',
                    $item->with_bpo ? 'Yes' : 'No',
                    $pi->gender ?? null,
                    $pi->date_of_birth ?? null,
                    $pi->birth_place ?? null,
                    $pi->nationality ?? null,
                    $pi->marital_status ?? null,
                    $pi->contact ?? null,
                    $pi->street ?? null,
                    $pi->barangay ?? null,
                    $pi->city ?? null,
                    $pi->province ?? null,
                    $pi->region ?? null,
                    $pi->zip_code ?? null,
                    $pi->village ?? null,
                    $pi->sss ?? null,
                    $pi->tin ?? null,
                    $pi->philhealth ?? null,
                    $pi->pagibig ?? null,
                    $pi->government_type ?? null,
                    $pi->id_number ?? null,
                    $pi->highest_level_of_education ?? null,
                    $pi->degree ?? null,
                    $pi->course ?? null,
                    $pi->school_name ?? null,
                    $pi->year_graduated ?? null,
                    $pi->awards ?? null,
                    $pi->contact_name ?? null,
                    $pi->contact_relationship ?? null,
                    $pi->contact_number ?? null,
                    $pi->contact_address ?? null,
                    $item->created_at ? $item->created_at->format('Y-m-d') : 'N/A',
                ];

                fwrite($file, "  <Row>\r\n");
                foreach ($rowCells as $val) {
                    $cleaned = $escapeXml($val);
                    fwrite($file, "    <Cell><Data ss:Type=\"String\">{$cleaned}</Data></Cell>\r\n");
                }
                fwrite($file, "  </Row>\r\n");
            }

            fwrite($file, "</Table>\r\n");
            fwrite($file, "</Worksheet>\r\n");
            fwrite($file, "</Workbook>\r\n");

            fclose($file);
        }, 200, $headers);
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
    public function show(AccountEmployee $accountEmployee)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(AccountEmployee $accountEmployee)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, AccountEmployee $accountEmployee)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(AccountEmployee $accountEmployee)
    {
        //
    }
}
