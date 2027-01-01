<?php

use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\PMCorrectiveActionController;
use App\Http\Controllers\PMPipController;
use App\Http\Controllers\PMReachController;
use App\Http\Controllers\ProfileController;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\User;
use App\Services\OnboardingAppsScriptMailer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;


if (! function_exists('route_page')) {
    function route_page()
    {
        $user = Auth::user();
        return match ($user?->role) {
            1 => redirect('/accounts/administrator/dashboard'),
            2 => redirect('/accounts/employee/dashboard'),
            3 => redirect('/accounts/applicant/dashboard'),
            default => Inertia::render('auth/login/page'),
        };
    }
}

// Careers Domain
Route::domain(config('app.careers_domain'))->group(function () {
    Route::get('/', function () {
        return Inertia::render('landing_page/page');
    });
});

// MyEmpire Domain
Route::domain(config('app.myempire_domain'))->group(function () {
    Route::get('/', function () {
        return route_page();
    });
});


// routes/web.php
Route::middleware('auth')->get('/user/token', function (Request $request) {
    $token = $request->user()->createToken('web-access-token')->plainTextToken;

    return response()->json([
        'bearer_token' => $token,
    ]);
});

Route::get('/', function () {
    return Inertia::render('landing_page/page');
});

Route::get('/auth/forgot_password', function () {
    return Inertia::render('auth/forgot_password/verify/page');
});


Route::get('/auth/login', function () {
    if (Auth::user()) {
        return route_page();
    }
    return Inertia::render('auth/login/page');
})->name('login');

// Route::get('/talent/application', function () {
//     return Inertia::render('talent/page');
// })->name('talent');


Route::prefix('/talent/application')->group(function () {
    Route::get('', function () {
        return Inertia::render('talent/location');
    })->name('talent');
    Route::get('/notification', function () {
        return Inertia::render('talent/notification');
    })->name('notification');
    Route::get('/{job_posting_id}', function () {
        return Inertia::render('talent/page');
    });
});


Route::get('/dashboard', function () {
    return route_page(); // ✅ remove $this
})->middleware(['auth'])->name('dashboard');

Route::get('/privacy-policy', function () {
    return Inertia::render('accounts/privacy_policy/page');
})->name('privacy-policy');

Route::get('/asset-accountability/{liabilityForm}/acknowledge', function (Request $request, AssetLiabilityForm $liabilityForm) {
    $user = $request->user();
    if ($user->can('acknowledge', $liabilityForm)
        || ($liabilityForm->source === AssetLiabilityForm::SOURCE_PAPER && $user->can('view', $liabilityForm))) {
        return Inertia::render('acknowledgment/liability_form/page', ['id' => $liabilityForm->uuid]);
    }
    $isAssignee = (string) $liabilityForm->assignee_id === (string) $user->getKey();
    // Paper records are never signed online. An assignee is only guided here when their email is unverified.
    abort_if($liabilityForm->source === AssetLiabilityForm::SOURCE_PAPER || ($isAssignee && $user->hasVerifiedEmail()), 403);
    $assignedEmail = $isAssignee ? null : User::whereKey($liabilityForm->assignee_id)->value('email');

    return Inertia::render('acknowledgment/liability_form/wrong_account/page', [
        'reason' => $isAssignee ? 'unverified' : 'wrong_account',
        'assignedEmailHint' => $assignedEmail ? mb_substr($assignedEmail, 0, 1).'***'.strstr($assignedEmail, '@') : null,
        'adminDetailUrl' => $user->can('viewAny', AssetLiabilityForm::class)
            ? '/accounts/'.$user->assetArea().'/asset_inventory/liability_form/'.$liabilityForm->uuid : null,
    ]);
})->whereUuid('liabilityForm')->middleware('auth')
    ->name(AssetLiabilityForm::SIGNING_ROUTE);

Route::get('/pm-pips/{pmPip}/acknowledge', [PMPipController::class, 'acknowledge'])
    ->name('pm-pips.acknowledge');

Route::get('/pm-reaches/{pmReach}/acknowledge', [PMReachController::class, 'acknowledge'])
    ->name('pm-reaches.acknowledge');


Route::prefix('human-resources')->name('human-resources.')->group(function () {
    Route::inertia('/reach', 'acknowledgment/reach/page')->name('reach');
    Route::inertia('/evaluation/{p_m_evaluation_id}', 'acknowledgment/evaluation/page')->name('evaluation');
    Route::inertia('/evaluation/none-regularize/{non_reg_id}', 'acknowledgment/evaluation/none-regularize-page')->name('none-regularize');
    Route::inertia('/evaluation/probation-extension/{non_reg_id}', 'acknowledgment/evaluation/probation-extension-page')->name('probation-extension');

    Route::get('/pip/{pip_id}/acknowledge', function ($pip_id) {
        return Inertia::render('acknowledgment/pip/page');
    })->middleware(['auth', 'info.complete'])->name('pip');

    Route::inertia('/corrective-actions/{correctiveAction}/acknowledge', 'acknowledgment/corrective_action/page')
        ->middleware(['auth:sanctum'])
        ->name('corrective-actions.acknowledge');
});


Route::prefix('accounts')->middleware(['auth', 'info.complete'])->group(function () {
    Route::get('/talent/{job_interview_id}/ai_interview', function () {
        return Inertia::render('accounts/ai_interview/page');
    });


    // 1. Map roles to their respective middleware IDs
    $roles = [
        'administrator' => 1,
        'employee'      => 2,
        'applicant'     => 3,
    ];

    // 2. Generate SHARED routes for all roles
    foreach ($roles as $role => $roleId) {
        Route::prefix($role)->middleware(["role.redirect:{$roleId}"])->group(function () use ($role) {
            Route::inertia('/dashboard', 'accounts/dashboard/page');
            Route::inertia('/job_openings', 'accounts/job_openings/page');
            Route::inertia('/my_applications', 'accounts/my_applications/page');
            Route::inertia('/job_offers', 'accounts/job_offers/page');;
            Route::prefix('/my_documents')->group(function () {
                Route::inertia('/', 'accounts/my_documents/page');
                Route::inertia('/acknowledgements', 'accounts/my_documents/acknowledgements/page');
            });
            if ($role == 'administrator') {
                Route::inertia('/my_requisition', 'accounts/my_requisition/page');
            }
            Route::inertia('/settings', 'accounts/settings/page');

            // Shared Dynamic Routes (Inertia automatically passes route parameters as props)
            Route::inertia("/performance_evaluation/{user_id}", 'accounts/performance_evaluation/page')
                ->name("{$role}.performance_evaluation");
            Route::inertia('/job_offers/{id}', 'accounts/job_offers/id/page');

            Route::prefix('')->group(function () {
                Route::get('/setup1', function () {
                    return Inertia::render('accounts/setup/setup1/page');
                });
                Route::get('/setup2', function () {
                    return Inertia::render('accounts/setup/setup2/page');
                });
            })->withoutMiddleware(['info.complete']);
            // My Profile Sub-group
            Route::prefix('my_profile')->group(function () {
                Route::inertia('/employee', 'accounts/my_profile/page');
                Route::inertia('/personal', 'accounts/my_profile/page');
                Route::inertia('/professional', 'accounts/my_profile/page');
                Route::inertia('/documents', 'accounts/my_profile/page');
                Route::inertia('/emergency', 'accounts/my_profile/page');
                Route::inertia('/customization', 'accounts/my_profile/page');
                Route::inertia('/signature', 'accounts/my_profile/signature/page')->withoutMiddleware(['info.complete']);
            });

            // Employee and Applicant shared routes
            if (in_array($role, ['employee', 'applicant'])) {
                Route::inertia('/messages', 'accounts/messages/page');
            }
        });
    }

    // --- Reusable Route Groups ---
    // Extracting duplicate routes for employee details used in 'my_team' and 'human_resources'
    $employeeDetailsRoutes = function () {
        Route::inertia('personal_information', 'accounts/_administrator/human_resources/employees/id/personal_information/page');
        Route::inertia('evaluations', 'accounts/_administrator/human_resources/employees/id/evaluations/page');
        Route::inertia('evaluations/{evaluation_id}', 'accounts/_administrator/human_resources/employees/id/evaluations/id/page');
        Route::inertia('201_files', 'accounts/_administrator/human_resources/employees/id/201_files/page');
        Route::inertia('employee_details', 'accounts/_administrator/human_resources/employees/id/employee_details/page');
        Route::inertia('contract', 'accounts/_administrator/human_resources/employees/id/contract/page');
        Route::inertia('onboarding', 'accounts/_administrator/human_resources/employees/id/onboarding/page');
    };

    Route::prefix('administrator/rnr/challenges_events')->group(function () {
        Route::redirect('/', '/accounts/administrator/rnr/challenges_events/join');

        Route::middleware('challenge.management:administrator')->group(function () {
            Route::inertia('/join', 'accounts/_administrator/rnr/challenges_events/join/page');
        });

        Route::middleware('challenge.management')->group(function () {
            Route::inertia('/dashboard', 'accounts/_administrator/rnr/challenges_events/dashboard/page');
            Route::inertia('/manage', 'accounts/_administrator/rnr/challenges_events/manage/page');
            Route::inertia('/manage/participants', 'accounts/_administrator/rnr/challenges_events/manage/participants/page');
            Route::inertia('/leaderboard', 'accounts/_administrator/rnr/challenges_events/leaderboard/page');
            Route::inertia('/submissions', 'accounts/_administrator/rnr/challenges_events/submissions/page');
            Route::inertia('/report', 'accounts/_administrator/rnr/challenges_events/report/page');
        });
    });

    // 3. ADMINISTRATOR Specific Routes
    Route::prefix('administrator')->middleware(['role.redirect:1'])->group(function () use ($employeeDetailsRoutes) {

        Route::inertia('/users', 'accounts/_administrator/users/page');

        Route::prefix('my_team')->group(function () use ($employeeDetailsRoutes) {
            Route::inertia('', 'accounts/my_team/dashboard/page');
            Route::inertia('/team', 'accounts/my_team/team/page');
            Route::inertia('/assessment_process', 'accounts/my_team/assessment_process/page');
            Route::inertia('/employee_status_changes', 'accounts/my_team/employee_status_changes/page');
            Route::prefix('{id}')->group($employeeDetailsRoutes); // Applied Reusable Group

            // Route::inertia('/regularization', 'accounts/my_team/regularization/page');
            // Route::inertia('/extended_regularization', 'accounts/my_team/extended_regularization/page');
            // Route::inertia('/none_regularization', 'accounts/my_team/none_regularization/page');
        });


        Route::prefix('performance_management')->group(function () use ($employeeDetailsRoutes) {
            Route::inertia('dashboard', 'accounts/performance_management/dashboard/page');
            Route::inertia('reach', 'accounts/performance_management/reach/page');
            Route::inertia('corrective_action', 'accounts/performance_management/corrective_action/page');
            Route::inertia('evaluation', 'accounts/performance_management/evaluation/page');
            Route::inertia('my_team', 'accounts/performance_management/my_team/page');
            Route::inertia('pip', 'accounts/performance_management/pip/page');
        });

        Route::prefix('activities')->group(function () {
            Route::redirect('/', '/accounts/administrator/activities/home');
            Route::inertia('/home', 'accounts/_administrator/activities/home/page');
            Route::inertia('/company_newsfeed', 'accounts/_administrator/activities/company_newsfeed/page');
            Route::inertia('/events_calendar', 'accounts/_administrator/activities/events_calendar/page');
            Route::inertia('/department_showcase', 'accounts/_administrator/activities/department_showcase/page');
            Route::inertia('/poll_analytics', 'accounts/_administrator/activities/poll_analytics/page');
            Route::inertia('/poll_analytics/{id}', 'accounts/_administrator/activities/poll_analytics/id/page');

            Route::inertia('/post_event_survey', 'accounts/_administrator/activities/post_event_survey/page');
            Route::inertia('/post_event_survey/{id}', 'accounts/_administrator/activities/post_event_survey/id/page');
            Route::inertia('/company_gallery', 'accounts/_administrator/activities/company_gallery/page');
        });
        Route::prefix('asset_inventory')->group(function () {
            // Detail pages stay reachable for assigned approvers outside the granted departments; the API policy decides.
            Route::inertia('/purchase_request/{id}', 'accounts/_administrator/asset_inventory/purchase_request/id/page')
                ->name('asset-purchase-requests.page.show');
            Route::inertia('/item_request/{id}', 'accounts/_administrator/asset_inventory/item_request/id/page')
                ->whereUuid('id')->name('asset-item-requests.page.show');

            Route::middleware('asset.access:liability')->group(function () {
                Route::inertia('/liability_form', 'accounts/_administrator/asset_inventory/liability_form/page');
                Route::get('/liability_form/{id}', function (string $id) {
                    return Inertia::render('accounts/_administrator/asset_inventory/liability_form/id/page', ['id' => $id]);
                })->whereUuid('id');
            });

            Route::middleware('asset.access:requests')->group(function () {
                Route::inertia('/purchase_request', 'accounts/_administrator/asset_inventory/purchase_request/page');
                Route::inertia('/item_request', 'accounts/_administrator/asset_inventory/item_request/page');
            });
            Route::middleware('asset.access')->group(function () {
                Route::redirect('/', '/accounts/administrator/asset_inventory/dashboard');
                Route::inertia('/dashboard', 'accounts/_administrator/asset_inventory/dashboard/page');
                Route::inertia('/devices', 'accounts/_administrator/asset_inventory/devices/page');
                Route::inertia('/system_unit', 'accounts/_administrator/asset_inventory/system_unit/page');
                Route::inertia('/monitors', 'accounts/_administrator/asset_inventory/monitors/page');
                Route::inertia('/peripherals', 'accounts/_administrator/asset_inventory/peripherals/page');
                Route::inertia('/parts_and_accessories', 'accounts/_administrator/asset_inventory/parts_and_accessories/page');
                Route::inertia('/other_assets', 'accounts/_administrator/asset_inventory/other_assets/page');
                Route::inertia('/device_return', 'accounts/_administrator/asset_inventory/device_return/page');
                Route::inertia('/report', 'accounts/_administrator/asset_inventory/report/page');
            });
        });
        Route::prefix('e_store')->group(function () {
            Route::redirect('/', '/accounts/administrator/e_store/rewards_items');
            Route::inertia('/rewards_items', 'accounts/_administrator/e_store/rewards_item/page');
            Route::inertia('/redemption_history', 'accounts/_administrator/e_store/redemption_history/page');
            Route::inertia('/stock', 'accounts/_administrator/e_store/stock/page');
            Route::inertia('/analytics', 'accounts/_administrator/e_store/analytics/page');
        });
        Route::prefix('rnr')->group(function () {
            Route::redirect('/', '/accounts/administrator/rnr/peer_recognition');
            Route::inertia('/peer_recognition', 'accounts/_administrator/rnr/peer_recognition/page');
            Route::inertia('/employee_profiles', 'accounts/_administrator/rnr/employee_profiles/page');
            Route::inertia('/my_profile', 'accounts/_administrator/rnr/my_profile/page');
        });
        Route::prefix('ticketing')->group(function () {
            Route::inertia('/', 'accounts/_administrator/ticketing/dashboard/page');
            Route::inertia('/my_tickets', 'accounts/_administrator/ticketing/my_tickets/page');
            Route::inertia('/categories', 'accounts/_administrator/ticketing/categories/page');
            Route::inertia('/tickets', 'accounts/_administrator/ticketing/tickets/page');
            Route::inertia('/reports', 'accounts/_administrator/ticketing/reports/page');
        });

        Route::prefix('talent_acquisition')->group(function () {
            Route::inertia('/dashboard', 'accounts/_administrator/talent_acquisition/dashboard/page');
            Route::inertia('/job_requisition', 'accounts/_administrator/talent_acquisition/job_requisition/page');
            Route::inertia('/job_posting', 'accounts/_administrator/talent_acquisition/job_posting/page');
            Route::inertia('/calendar', 'accounts/_administrator/talent_acquisition/calendar/page');
            Route::inertia('/job_offers', 'accounts/_administrator/talent_acquisition/job_offers/page');
            Route::inertia('/applicants', 'accounts/_administrator/talent_acquisition/applicants/page');
            Route::inertia('/interviews', 'accounts/_administrator/talent_acquisition/interviews/page');
            Route::inertia('/erp', 'accounts/_administrator/talent_acquisition/erp/page');
            Route::inertia('/ai_interviews', 'accounts/_administrator/talent_acquisition/ai_interviews/page');
            Route::inertia('/job_posting/{id}/applicants', 'accounts/_administrator/talent_acquisition/job_posting/id/page');
        });

        Route::prefix('human_resources')->group(function () use ($employeeDetailsRoutes) {
            Route::inertia('employees', 'accounts/_administrator/human_resources/employees/page');
            Route::inertia('account_pendings', 'accounts/_administrator/human_resources/account_pendings/page');
            Route::inertia('pooling', 'accounts/_administrator/human_resources/pooling/page');
            Route::inertia('disciplinary_records', 'accounts/_administrator/human_resources/disciplinary_records/page');
            Route::inertia('separation', 'accounts/_administrator/human_resources/separation/page');
            Route::inertia('acknowledgements', 'accounts/_administrator/human_resources/acknowledgements/page');
            Route::inertia('coe_requests', 'accounts/_administrator/human_resources/coe_requests/page');
            Route::inertia('201_files', 'accounts/_administrator/human_resources/201Files/page');

            Route::inertia('pip', 'accounts/_administrator/human_resources/pip/page');
            Route::inertia('coaching', 'accounts/_administrator/human_resources/coaching/page');
            Route::inertia('corrective_action', 'accounts/_administrator/human_resources/corrective_action/page');
            Route::inertia('evaluation', 'accounts/_administrator/human_resources/evaluation/page');

            Route::prefix('leaders')->group(function () {
                Route::inertia('', 'accounts/_administrator/human_resources/leads/page');
                Route::inertia('/{id}', 'accounts/_administrator/human_resources/leads/id/page');
            });

            Route::prefix('sourcing')->group(function () {
                Route::inertia('accounts', 'accounts/_administrator/human_resources/sourcing/accounts/page');
                Route::inertia('departments', 'accounts/_administrator/human_resources/sourcing/departments/page');
            });
            Route::prefix('employee_movements')->group(function () {
                // Route::prefix('assessment_process')->group(function () {
                //     $assessmentTypes = ['mid_regularization', 'regularization', 'extended_regularization', 'none_regularization'];
                //     foreach ($assessmentTypes as $type) {
                //         Route::prefix($type)->group(function () use ($type) {
                //             Route::inertia('', "accounts/_administrator/human_resources/employee_movements/assessment_process/{$type}/page");
                //             Route::inertia('/{id}', 'accounts/_administrator/human_resources/employee_movements/assessment_process/id/page');
                //         });
                //     }
                // });
                Route::inertia('/', "accounts/_administrator/human_resources/employee_movements/evaluation/page");
                Route::inertia('/promotions', "accounts/_administrator/human_resources/employee_movements/promotions/page");
                // Route::inertia('/assessment_process/transfers', "accounts/_administrator/human_resources/employee_movements/assessment_process/transfers/page");
                Route::inertia('/change_form', 'accounts/_administrator/human_resources/employee_movements/change_form/page');
                // Route::inertia('/position_and_title', "accounts/_administrator/human_resources/employee_movements/position_and_title/page");
                // Route::inertia('/tiering', "accounts/_administrator/human_resources/employee_movements/tiering/page");
            });

            Route::prefix('{id}')->group($employeeDetailsRoutes); // Applied Reusable Group
        });

        Route::prefix('time_keeping')->group(function () {
            Route::redirect('/', '/accounts/administrator/time_keeping/attendance');
            Route::inertia('/dashboard', 'accounts/_administrator/time_keeping/dashboard/page');
            Route::inertia('/attendance', 'accounts/_administrator/time_keeping/attendance/page');
            Route::inertia('/employee_calendar', 'accounts/_administrator/time_keeping/employee_calendar/page');
            Route::inertia('/time_sheets', 'accounts/_administrator/time_keeping/time_sheets/page');
            Route::inertia('/reports', 'accounts/_administrator/time_keeping/reports/page');
            Route::inertia('/attendance_settings', 'accounts/_administrator/time_keeping/attendance_settings/page')->middleware('final.approver');
            Route::inertia('/calendar_settings', 'accounts/_administrator/time_keeping/calendar_settings/page')->middleware('final.approver');
            Route::inertia('/agents', 'accounts/_administrator/time_keeping/agents/page');
            Route::inertia('/approvals', 'accounts/_administrator/time_keeping/approvals/page')->middleware('final.approver');
        });

        // Route::prefix('rnr')->group(function () { ... });
        // Route::prefix('e_store')->group(function () { ... });
        // Route::prefix('time_keeping')->group(function () { ... });
        // Route::prefix('finance')->group(function () { ... });
    });

    // 4. EMPLOYEE Specific Routes
    Route::prefix('employee')->middleware(['role.redirect:2'])->group(function () {
        Route::prefix('activities')->group(function () {
            Route::redirect('/', '/accounts/employee/activities/home');
            Route::inertia('/home', 'accounts/_administrator/activities/home/page');
            Route::inertia('/company_newsfeed', 'accounts/_administrator/activities/company_newsfeed/page');
            Route::inertia('/events_calendar', 'accounts/_administrator/activities/events_calendar/page');
            Route::inertia('/department_showcase', 'accounts/_administrator/activities/department_showcase/page');
            Route::inertia('/poll_analytics', 'accounts/_administrator/activities/poll_analytics/page');
            Route::inertia('/poll_analytics/{id}', 'accounts/_administrator/activities/poll_analytics/id/page');



            Route::inertia('/post_event_survey', 'accounts/_administrator/activities/post_event_survey/page');
            Route::inertia('/post_event_survey/{id}', 'accounts/_administrator/activities/post_event_survey/id/page');
            Route::inertia('/company_gallery', 'accounts/_administrator/activities/company_gallery/page');
        });
        Route::inertia('/hr_services', 'accounts/_employee/hr_services/page');
        Route::prefix('rnr')->group(function () {
            Route::redirect('/', '/accounts/employee/rnr/peer_recognition');
            Route::inertia('/peer_recognition', 'accounts/_employee/rnr/peer_recognition/page');
            Route::inertia('/challenge_event', 'accounts/_employee/rnr/challenge_event/page');
            Route::inertia('/employee_profiles', 'accounts/_employee/rnr/employee_profiles/page');
            Route::inertia('/my_profile', 'accounts/_employee/rnr/my_profile/page');
        });
        Route::prefix('rewards_store')->group(function () {
            Route::redirect('/', '/accounts/employee/rewards_store/rewards_items');
            Route::inertia('/rewards_items', 'accounts/_employee/rewards_store/rewards_items/page');
            Route::inertia('/redemption_history', 'accounts/_employee/rewards_store/redemption_history/page');
        });
        Route::inertia('/loan', 'accounts/_employee/loan/page');
        Route::inertia('/payroll', 'accounts/_employee/payroll/page');
        Route::redirect('/timekeeping', '/accounts/employee/time_keeping/dashboard');
        Route::prefix('time_keeping')->group(function () {
            Route::redirect('/', '/accounts/employee/time_keeping/attendance');
            Route::inertia('/dashboard', 'accounts/_employee/timekeeping/dashboard/page');
            Route::inertia('/attendance', 'accounts/_employee/timekeeping/page');
            Route::inertia('/employee_calendar', 'accounts/_employee/timekeeping/employee_calendar/page');
            Route::inertia('/time_sheets', 'accounts/_employee/timekeeping/time_sheets/page');
            Route::inertia('/agents', 'accounts/_employee/timekeeping/agents/page');
        });
        Route::prefix('asset_inventory')->group(function () {
            Route::middleware('asset.access:requests')->group(function () {
                Route::get('/', fn (Request $request) => redirect('/accounts/employee/asset_inventory/'
                    .($request->user()->hasAssetInventoryAccess() ? 'dashboard' : 'purchase_request')));
                Route::inertia('/purchase_request', 'accounts/_administrator/asset_inventory/purchase_request/page');
                Route::inertia('/purchase_request/{id}', 'accounts/_administrator/asset_inventory/purchase_request/id/page');
                Route::inertia('/item_request', 'accounts/_administrator/asset_inventory/item_request/page');
                Route::inertia('/item_request/{id}', 'accounts/_administrator/asset_inventory/item_request/id/page')->whereUuid('id');
            });
            Route::middleware('asset.access:liability')->group(function () {
                Route::inertia('/liability_form', 'accounts/_administrator/asset_inventory/liability_form/page');
                Route::get('/liability_form/{id}', function (string $id) {
                    return Inertia::render('accounts/_administrator/asset_inventory/liability_form/id/page', ['id' => $id]);
                })->whereUuid('id');
            });
            Route::middleware('asset.access')->group(function () {
                Route::inertia('/dashboard', 'accounts/_administrator/asset_inventory/dashboard/page');
                Route::inertia('/devices', 'accounts/_administrator/asset_inventory/devices/page');
                Route::inertia('/system_unit', 'accounts/_administrator/asset_inventory/system_unit/page');
                Route::inertia('/monitors', 'accounts/_administrator/asset_inventory/monitors/page');
                Route::inertia('/peripherals', 'accounts/_administrator/asset_inventory/peripherals/page');
                Route::inertia('/parts_and_accessories', 'accounts/_administrator/asset_inventory/parts_and_accessories/page');
                Route::inertia('/other_assets', 'accounts/_administrator/asset_inventory/other_assets/page');
                Route::inertia('/device_return', 'accounts/_administrator/asset_inventory/device_return/page');
                Route::inertia('/report', 'accounts/_administrator/asset_inventory/report/page');
            });
        });
    });

    // 5. GLOBAL "Accounts" level routes
    Route::prefix('my_documents/{id}')->group(function () {
        Route::inertia('/contract', 'accounts/_administrator/human_resources/employees/id/contract/page');
        Route::inertia('/onboarding', 'accounts/_administrator/human_resources/employees/id/onboarding/page');
        Route::inertia('/employee_change_form', 'accounts/my_documents/employee_change_form/page');
    });

    Route::prefix('off_boarding_documents/{id}')->group(function () {
        Route::inertia('/exit-survey', 'accounts/off_boarding_documents/exit-survey-page');
        Route::inertia('/exit-clearance', 'accounts/off_boarding_documents/exit-clearance-page');
    });
});

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__ . '/auth.php';
