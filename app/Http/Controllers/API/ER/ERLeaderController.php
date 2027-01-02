<?php

namespace App\Http\Controllers\API\ER;

use App\Models\ER\ERLeader;
use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Account\AccountEmployee;
use App\Models\ER\ERSubordinate;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ERLeaderController extends Controller
{
    /**
     * Display a listing of the resource.
     */

    public function get_all_leader()
    {
        $leaders = ERLeader::with([
            'user:id,name,email',
            'employee.personal_information:id,user_id,first_name,last_name',
            'location:id,name',
        ])->get();

        return response()->json($leaders, 200);
    }

    public function get_my_team(Request $request)
    {
        $userId = Auth::id();
        $ids = ERLeader::where('user_id', $userId)->pluck('id')->toArray();

        if (empty($ids)) {
            return response()->json(['message' => 'Leader not found'], 404);
        }

        $month = $request->filled('month') ? (int) $request->input('month') : now()->month;
        $year  = $request->filled('year') ? (int) $request->input('year') : now()->year;

        AccountEmployee::$defaultMonth = $month;
        AccountEmployee::$defaultYear  = $year;

        $query = AccountEmployee::query();
        // 1. Secure Base Authorization: Must belong to the leader/manager
        $query->where(function ($q) use ($ids) {
            $q->whereIn('e_r_leader_id', $ids)
                ->orWhereIn('department_manager_id', $ids);
        });

        // 2. Optional Immediate Supervisor Filter (matches ERLeader id)
        if ($request->filled('supervisor_id')) {
            $query->where('e_r_leader_id', $request->input('supervisor_id'));
        }

        // 3. Optional Account Filter
        if ($request->filled('account_id')) {
            $query->where('account_id', $request->input('account_id'));
        }

        // 4. Status / Probationary Evaluation Filter
        if ($request->status === '5th Month') {
            $query->whereHas('evaluation5th');
        } elseif ($request->status === '3rd Month') {
            $query->whereHas('evaluation3th');
        } elseif ($request->status === 'Extended') {
            $query->whereHas('evaluation_extended');
        } elseif ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        // 5. Search Filter (Employee ID, Email, Employee Name, & Immediate Supervisor Name)
        if ($request->filled('search')) {
            $search = trim($request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('employee_id', 'like', "%{$search}%")
                    ->orWhere('eogs_email', 'like', "%{$search}%")
                    ->orWhereHas('personal_information', function ($sub) use ($search) {
                        $sub->where('first_name', 'like', "%{$search}%")
                            ->orWhere('last_name', 'like', "%{$search}%")
                            ->orWhereRaw("CONCAT(COALESCE(first_name, ''), ' ', COALESCE(last_name, '')) LIKE ?", ["%{$search}%"]);
                    })
                    ->orWhereHas('er_leader.employee.personal_information', function ($sub) use ($search) {
                        $sub->where('first_name', 'like', "%{$search}%")
                            ->orWhere('last_name', 'like', "%{$search}%")
                            ->orWhereRaw("CONCAT(COALESCE(first_name, ''), ' ', COALESCE(last_name, '')) LIKE ?", ["%{$search}%"]);
                    });
            });
        }

        $teams = $query->with([
            'personal_information',
            'account',
            'user',
            'evaluation3th',
            'evaluation5th',
            'evaluation_extended',
            'er_leader.employee.personal_information',
            'department_manager.personal_information',
            'reaches' => function ($q) use ($month, $year) {
                $q->whereMonth('created_at', $month)
                    ->whereYear('created_at', $year);
            },
        ])
            ->withExists(['evaluation3th', 'evaluation5th', 'evaluation_extended'])
            ->orderByDesc('evaluation3th_exists')
            ->orderByDesc('evaluation5th_exists')
            ->orderByDesc('evaluation_extended_exists')
            ->paginate(10);

        return response()->json($teams, 200);
    }
    public function index(Request $request)
    {
        $locationId = $request->query('location_id');
        $isAll = $locationId === 'all';
        $filterByLocation = $locationId && !$isAll;

        $search = trim((string) $request->query('search', ''));
        $departmentId = $request->query('department_id');
        $accountId = $request->query('account_id');
        $supervisorId = $request->query('supervisor_id');
        $secondLevelId = $request->query('second_level_id');

        // 1. Fetch leaders matching location & frontend filter params
        $leadersQuery = ERLeader::with([
            'user.personal_information',
            'employee.department',
            'employee.account',
            'employee.location',
            'employee.reporting_to',
            'employee.department_manager.second_level_manager',
            'subordinates_completion',
            'location',
        ]);

        if ($filterByLocation) {
            $leadersQuery->where('location_id', $locationId);
        }

        if ($departmentId) {
            $leadersQuery->whereHas('employee', fn($q) => $q->where('department_id', $departmentId));
        }

        if ($accountId) {
            $leadersQuery->whereHas('employee', fn($q) => $q->where('account_id', $accountId));
        }

        if ($supervisorId) {
            $leadersQuery->whereHas('employee', function ($q) use ($supervisorId) {
                $q->where('e_r_leader_id', $supervisorId);
            });
        }

        if ($secondLevelId) {
            $leadersQuery->whereHas('employee', function ($q) use ($secondLevelId) {
                $q->where('department_manager_id', $secondLevelId);
            });
        }

        if ($search !== '') {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $leadersQuery->where(function ($query) use ($like) {
                $query->whereHas('user', function ($q) use ($like) {
                    $q->where('name', 'like', $like)
                        ->orWhereHas('personal_information', function ($p) use ($like) {
                            $p->where('first_name', 'like', $like)
                                ->orWhere('middle_name', 'like', $like)
                                ->orWhere('last_name', 'like', $like);
                        });
                });
            });
            $leadersQuery->orWhereHas('employee', function ($q) use ($like) {
                $q->where('employee_id', 'like', $like);
            });
        }

        $leaders = $leadersQuery->orderBy('id', 'desc')->get();

        if ($isAll) {
            $leaders = $leaders->unique('user_id')->values();
        }

        // 2. Get ALL ERLeader IDs across ALL locations for these users (ignores location_id)
        $userIds = $leaders->pluck('user_id')->filter()->unique()->all();

        $allLeaderRecords = empty($userIds)
            ? collect()
            : ERLeader::select('id', 'user_id')
            ->whereIn('user_id', $userIds)
            ->get();

        $leaderIdsByUser = $allLeaderRecords->groupBy('user_id')->map->pluck('id');
        $allLeaderIds = $allLeaderRecords->pluck('id')->all();

        // 3. Fetch all subordinates across ALL locations matching any of those ERLeader IDs
        $subordinateLinks = empty($allLeaderIds)
            ? collect()
            : AccountEmployee::select('id', 'e_r_leader_id', 'department_manager_id')
            ->where(function ($q) use ($allLeaderIds) {
                $q->whereIn('e_r_leader_id', $allLeaderIds)
                    ->orWhereIn('department_manager_id', $allLeaderIds);
            })
            ->get();

        // 4. Count total unique handled members per leader regardless of location
        $leaders->each(function ($leader) use ($leaderIdsByUser, $subordinateLinks) {
            $ids = ($leaderIdsByUser[$leader->user_id] ?? collect([$leader->id]))->all();

            $leader->subordinates_count = $subordinateLinks
                ->filter(fn($emp) => in_array($emp->e_r_leader_id, $ids, true) || in_array($emp->department_manager_id, $ids, true))
                ->unique('id')
                ->count();
        });

        $users = User::whereIn('role', [1, 2])
            ->with(['personal_information'])
            ->get();

        return response()->json([
            'data' => $leaders,
            'users' => $users,
            'status' => 'success',
        ], 200);
    }
    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {

        ERLeader::updateOrCreate(
            // 1. Search criteria: Look for an existing record with this user_id
            [
                'user_id' => $request->user_id,
                'location_id' => $request->location_id,
            ],

            // 2. Values to update: Leave empty because there are no other fields to update
            []
        );
        $employee = AccountEmployee::where('user_id', $request->user_id)->first();
        $er_leader = ERLeader::where('user_id', $request->department_manager_id)->first();
        $e_r_leader = ERLeader::where('user_id', $request->e_r_leader_id)->first();
        if ($employee) {
            $employee->update([
                'department_manager_id' => $er_leader->id ?? null,
                'e_r_leader_id' => $e_r_leader->id ?? null
            ]);
        }
        $user = User::where('id', $request->user_id)->first();
        if ($user) {
            $user->update([
                'role' => 1
            ]);
        }
        return response()->json([
            'status' => 'success',
        ], 200);
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {

        $leader = ERLeader::where('id', $id)->with(['user'])->first();
        $leaderIds = ERLeader::where('user_id', $leader->user_id)->pluck('id');
        $employees = AccountEmployee::whereIn('e_r_leader_id', $leaderIds)
            ->orWhereIn('department_manager_id', $leaderIds)
            ->with(['personal_information', 'department', 'er_leader', 'department_manager', 'account'])
            ->get();
        return response()->json([
            'data' => [
                'subordinates' => $employees
            ],
            'employees' => $employees,
            'status' => 'success',
        ], 200);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(ERLeader $eRLeader)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, $user_id)
    {
        $leader =  ERLeader::where('id', $request->e_r_leader_id)->with(['subordinates'])->first();


        $immediate_supervisor =  ERLeader::where('user_id', $request->immediate_supervisor)->first();

        // return response()->json([
        //     'data' => $leader->subordinates,
        //     'status' => 'success',
        // ], 500);

        if ($leader) {
            $leader->update([
                'user_id' => $request->user_id
            ]);
            $account = AccountEmployee::where('user_id', $leader->user_id)->first();
            if ($account) {
                $account->update([
                    'department_manager_id' => $request->department_manager_id,
                    'e_r_leader_id' => $immediate_supervisor->id ?? null
                ]);
            }
            foreach ($leader->subordinates as $key => $value) {
                if ($value) {
                    $employee =  AccountEmployee::where('user_id', $value['user_id'])->first();
                    if ($employee) {
                        $employee->update([
                            'department_manager_id' => $request->department_manager_id
                        ]);
                    }
                }
            }
        }
        return response()->json([
            'data' => $leader,
            'status' => 'success',
        ], 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        $eRLeader = ERLeader::findOrFail($id);
        if ($eRLeader) {
            $eRLeader->delete();
        }
        return response()->json([
            'status' => 'success',
            'message' => 'Leader deleted successfully.',
        ], 200);
    }
}
