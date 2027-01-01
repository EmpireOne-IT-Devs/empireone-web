<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AIController;
use App\Http\Controllers\AITicketingController;
use App\Http\Controllers\API\COERequestController;
use App\Http\Controllers\API\Account\AccountAccessController;
use App\Http\Controllers\API\Account\AccountContractController;
use App\Http\Controllers\API\Account\AccountPendingController;
use App\Http\Controllers\API\Account\AccountPendingApprovalController;
use App\Http\Controllers\API\Account\AccountPendingDeclineController;
use App\Http\Controllers\API\Timekeeping\AttendanceController;
use App\Http\Controllers\API\Timekeeping\AttendanceCorrectionController;
use App\Http\Controllers\API\Account\AccountDocumentController;
use App\Http\Controllers\API\Account\AccountEmployeeController;
use App\Http\Controllers\API\Account\AccountPersonalInformationController;
use App\Http\Controllers\API\Account\AccountSkillsController;
use App\Http\Controllers\API\Account\AccountWorkingExperienceController;
use App\Http\Controllers\API\ER\EREmployeeChangeFormController;
use App\Http\Controllers\API\ER\ERLeaderController;
use App\Http\Controllers\API\ER\ERPerformanceEvaluationFormController;
use App\Http\Controllers\API\ER\ERSubordinateController;
use App\Http\Controllers\API\ER\EREmployeeAttritionController;
use App\Http\Controllers\API\ER\ERExitClearanceController;
use App\Http\Controllers\API\ER\ERExitInterviewController;
use App\Http\Controllers\API\Engagement\EngagementPostEventCommentController;
use App\Http\Controllers\API\Engagement\EngagementPostEventReactController;
use App\Http\Controllers\API\Engagement\EngagementPostEventSurveyController;
use App\Http\Controllers\API\Engagement\EngagementPollController;
use App\Http\Controllers\API\Engagement\EngagementBirthdayController;
use App\Http\Controllers\API\Engagement\EngagementChallengeSubmissionsController;
use App\Http\Controllers\API\Engagement\ChallengeSurveyController;
use App\Http\Controllers\API\Engagement\EngagementEStoreController;
use App\Http\Controllers\API\Engagement\EngagementEStoreRedemptionAdminController;
use App\Http\Controllers\API\Engagement\EngagementEStoreRedemptionController;
use App\Http\Controllers\API\Engagement\EngagementRewardChallengesController;
use App\Http\Controllers\API\Engagement\EngagementRewardRecognitionController;
use App\Http\Middleware\EnsurePostEventSurvey;
use App\Http\Controllers\API\Jobs\JobAIInterviewController;
use App\Http\Controllers\API\Jobs\JobApplicantScheduleController;
use App\Http\Controllers\API\Jobs\JobApplicationController;
use App\Http\Controllers\API\Jobs\JobOfferController;
use App\Http\Controllers\API\Jobs\JobPostingController;
use App\Http\Controllers\API\Jobs\JobRequisitionController;
use App\Http\Controllers\API\Jobs\JobRequisitionLogController;
use App\Http\Controllers\API\Jobs\JobInterviewerScheduleController;
use App\Http\Controllers\Auth\AuthorizationController;
use App\Http\Controllers\Auth\EmailOtpController;
use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\API\Activities\ActivityBirthdayController;
use App\Http\Controllers\API\Activities\ActivityPollController;
use App\Http\Controllers\API\Activities\ActivityPostController;
use App\Http\Controllers\API\Activities\ActivityPostInteractionController;
use App\Http\Controllers\API\Activities\PostEventSurveyController;
use App\Http\Controllers\API\AssetInventory\AssetDeviceController;
use App\Http\Controllers\API\AssetInventory\AssetInventorySearchController;
use App\Http\Controllers\API\AssetInventory\AssetItemRequestController;
use App\Http\Controllers\API\AssetInventory\AssetLiabilityFormController;
use App\Http\Controllers\API\AssetInventory\AssetPurchaseRequestController;
use App\Http\Controllers\API\AssetInventory\AssetReportController;
use App\Http\Controllers\API\AssetInventory\AssetSystemUnitController;
use App\Http\Controllers\API\AssetInventory\AssetImportController;
use App\Http\Controllers\API\AssetInventory\AssetMonitorController;
use App\Http\Controllers\API\AssetInventory\AssetOtherAssetController;
use App\Http\Controllers\API\AssetInventory\AssetPartController;
use App\Http\Controllers\API\AssetInventory\AssetPeripheralController;
use App\Http\Controllers\API\EmpireoneHealth\BookingController;
use App\Http\Controllers\API\Engagement\EngagementCompanyGalleryController;
use App\Http\Controllers\API\Engagement\EngagementPostEventController;
use App\Http\Controllers\API\Engagement\EngagementPostEventFileController;
use App\Http\Controllers\API\Ticketing\TicketingController;
use App\Http\Controllers\API\Timekeeping\AttendanceEmployeeSettingsController;
use App\Http\Controllers\API\Timekeeping\HolidayController;
use App\Http\Controllers\API\Timekeeping\OvertimeRequestController;
use App\Http\Controllers\API\Timekeeping\FinalApprovalController;
use App\Http\Controllers\API\Timekeeping\LeaveRequestController;
use App\Http\Controllers\API\Timekeeping\TeamRequestController;
use App\Http\Controllers\API\Timekeeping\TimeSheetController;
use App\Http\Controllers\AppController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\ERAcknowledgementController;
use App\Http\Controllers\ERAcknowledgementEmployeeController;
use App\Http\Controllers\ImportController;
use App\Http\Controllers\LocationController;
use App\Http\Controllers\PMCorrectiveActionController;
use App\Http\Controllers\PMEvaluationController;
use App\Http\Controllers\PMPipController;
use App\Http\Controllers\PMReachController;
use App\Http\Controllers\SiteController;
use App\Services\OnboardingAppsScriptMailer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/onboarding/bpi-preview', [OnboardingAppsScriptMailer::class, 'previewBpi']);

Route::post('/onboarding/send_all_welcome_kit', function (Request $request, OnboardingAppsScriptMailer $mailer) {
    $validated = $request->validate([
        'email'          => ['required', 'email'],
        'recipient_name' => ['nullable', 'string'],
        'employee_id'    => ['nullable', 'string'],
        'account_name'   => ['nullable', 'string'],
        'designation'    => ['nullable', 'string'],
        'hire_date'      => ['nullable', 'string'],
        'location_id'      => ['nullable'],
    ]);

    $result = $mailer->sendAll($validated['email'], [
        'location_id'      => $validated['location_id'],
        'recipientName' => $validated['recipient_name'] ?? '',
        'employeeId'    => $validated['employee_id'] ?? '',
        'accountName'   => $validated['account_name'] ?? '',
        'designation'   => $validated['designation'] ?? '',
        'hireDate'      => $validated['hire_date'] ?? now('Asia/Manila')->format('F j, Y'),
    ]);

    return response()->json($result);
});



Route::get('import_reach_data',  [ImportController::class, 'import_reach_data']);
Route::get('import_corrective_action_data',  [ImportController::class, 'import_corrective_action_data']);
Route::get('import_pip_data',  [ImportController::class, 'import_pip_data']);


Route::middleware('auth:sanctum')->post('auth/logout', [AuthorizationController::class, 'logout']);
Route::post('auth/login', [AuthorizationController::class, 'login']);
Route::post('auth/send_otp', [EmailOtpController::class, 'send_OTP']);
Route::post('auth/verify_otp', [EmailOtpController::class, 'verify_OTP']);
Route::post('auth/job_seeker_sign_up', [EmailOtpController::class, 'job_seeker_sign_up']);
Route::post('auth/job_seeker_verify_otp', [EmailOtpController::class, 'job_seeker_verify_otp']);
Route::post('auth/forgot_password_send_otp', [EmailOtpController::class, 'forgot_password_send_otp']);
Route::post('auth/forgot_password_verify_otp', [EmailOtpController::class, 'forgot_password_verify_otp']);
Route::post('auth/change_password', [EmailOtpController::class, 'change_password']);
Route::post('account-pendings', [AccountPendingController::class, 'store'])
    ->middleware('throttle:5,1');



Route::get('auth/google/app', [GoogleController::class, 'appRedirectToGoogle']);
Route::middleware('web')->group(function () {
    Route::get('auth/google/web', [GoogleController::class, 'webRedirectToGoogle']);
    Route::get('auth/google/callback', [GoogleController::class, 'handleGoogleCallback']);
});;
Route::resource('location', LocationController::class);

Route::post('add_booking',  [BookingController::class, 'add_booking']);
Route::post('add_appointment',  [BookingController::class, 'add_appointment']);
Route::post('add_consultation',  [BookingController::class, 'add_consultation']);


Route::get('get_inactive_employee',  [AccountEmployeeController::class, 'get_inactive_employee']);

Route::post('job/apply_job_application',  [JobApplicationController::class, 'apply_job_application']);
Route::post('job/checking_applicant',  [JobApplicationController::class, 'checking_applicant']);
Route::get('job/employee_applicants',  [JobApplicationController::class, 'employee_applicants']);
Route::post('job/get_job_application_from_email',  [JobApplicationController::class, 'get_job_application_from_email']);

Route::get('job/postings',  [JobPostingController::class, 'index']);


Route::get('job/active_postings',  [JobPostingController::class, 'index'])->middleware(['auth:sanctum']);

Route::get('get_job_posting_by_location/{location_id}',  [JobPostingController::class, 'get_job_posting_by_location']);
Route::resource('job/job_interviewer_schedules', JobInterviewerScheduleController::class);
Route::get('merge_account',  [AccountPersonalInformationController::class, 'accounts_merge_account']);

Route::get('get_employee', [GoogleController::class, 'get_employee']); // do not remove this
Route::get('merge_data', [GoogleController::class, 'merge_data']); // do not remove this
Route::get('employee_assessment_notifications', [AppController::class, 'employee_assessment_notifications']); // do not remove this
Route::get('get_probationary_evaluation',  [PMEvaluationController::class, 'get_probationary_evaluation']);
Route::get('get_all_email', [GoogleController::class, 'get_all_email']); // do not remove this
// Route::get('assigned_leads', [GoogleController::class, 'assigned_leads']); // do not remove this


Route::post('ask_ai', [AIController::class, 'ask_ai'])->middleware(['auth:sanctum']);

Route::prefix('')->middleware(['auth:sanctum'])->group(function () {
    Route::get('locations/employee-counts', [LocationController::class, 'employeeCounts']);
    Route::get('locations/{location}/employees/export', [LocationController::class, 'exportEmployees']);

    Route::get('coe_requests/status', [COERequestController::class, 'status']);
    Route::get('coe_requests', [COERequestController::class, 'index']);
    Route::post('coe_requests', [COERequestController::class, 'store']);

    Route::apiResource('tickets', TicketingController::class);
    Route::get('my_tickets', [TicketingController::class, 'my_tickets']);

    Route::prefix('asset_inventory')->group(function () {
        Route::get('dashboard', \App\Http\Controllers\API\AssetInventory\AssetDashboardController::class)->name('asset-inventory.dashboard');
        Route::get('inventory-search', AssetInventorySearchController::class)->name('asset-inventory.search');

        Route::prefix('reports')->name('asset-reports.')->group(function () {
            Route::get('/summary', [AssetReportController::class, 'summary'])->name('summary');
            Route::get('/', [AssetReportController::class, 'index'])->name('index');
            Route::post('/', [AssetReportController::class, 'store'])->name('store');
            Route::get('/{report}/rows', [AssetReportController::class, 'rows'])->name('rows');
            Route::get('/{report}/download', [AssetReportController::class, 'download'])->name('download');
            Route::post('/{report}/regenerate', [AssetReportController::class, 'regenerate'])->name('regenerate');
            Route::delete('/{report}', [AssetReportController::class, 'destroy'])->name('destroy');
        });

        Route::prefix('liability_forms')->name('asset-liability-forms.')->group(function () {
            Route::get('/mine', [AssetLiabilityFormController::class, 'mine'])->name('mine');
            Route::get('/', [AssetLiabilityFormController::class, 'index'])->name('index');
            Route::get('/paper/employees', [AssetLiabilityFormController::class, 'paperEmployees'])->name('paper.employees');
            Route::post('/paper', [AssetLiabilityFormController::class, 'storePaper'])->name('paper.store');
            Route::get('/{liabilityForm}', [AssetLiabilityFormController::class, 'show'])->whereUuid('liabilityForm')->name('show');
            Route::post('/{liabilityForm}/acknowledge', [AssetLiabilityFormController::class, 'acknowledge'])->whereUuid('liabilityForm')->name('acknowledge');
            Route::post('/{liabilityForm}/acknowledge-on-behalf', [AssetLiabilityFormController::class, 'acknowledgeOnBehalf'])->whereUuid('liabilityForm')->name('acknowledge-on-behalf');
            Route::post('/{liabilityForm}/void', [AssetLiabilityFormController::class, 'void'])->whereUuid('liabilityForm')->name('void');
            Route::post('/{liabilityForm}/resend', [AssetLiabilityFormController::class, 'resend'])->whereUuid('liabilityForm')
                ->middleware('throttle:5,1')->name('resend');
        });

        Route::prefix('device_returns')->name('asset-device-returns.')->group(function () {
            Route::get('/', [\App\Http\Controllers\API\AssetInventory\AssetReturnController::class, 'index'])->name('index');
            Route::get('/issued', [\App\Http\Controllers\API\AssetInventory\AssetReturnController::class, 'issued'])->name('issued');
            Route::post('/', [\App\Http\Controllers\API\AssetInventory\AssetReturnController::class, 'store'])->name('store');
            Route::post('/{assetReturn}/inspect', [\App\Http\Controllers\API\AssetInventory\AssetReturnController::class, 'inspect'])
                ->whereUuid('assetReturn')->name('inspect');
        });

        Route::prefix('item_requests')->name('asset-item-requests.')->group(function () {
            Route::get('/', [AssetItemRequestController::class, 'index'])->name('index');
            Route::post('/', [AssetItemRequestController::class, 'store'])->name('store');
            Route::get('/lookups', [AssetItemRequestController::class, 'lookups'])->name('lookups');
            Route::get('/{itemRequest}', [AssetItemRequestController::class, 'show'])->whereUuid('itemRequest')->name('show');
            Route::post('/{itemRequest}/approve', [AssetItemRequestController::class, 'approve'])->whereUuid('itemRequest')->name('approve');
            Route::post('/{itemRequest}/reject', [AssetItemRequestController::class, 'reject'])->whereUuid('itemRequest')->name('reject');
        });

        Route::prefix('purchase_requests')->name('asset-purchase-requests.')->group(function () {
            Route::get('/', [AssetPurchaseRequestController::class, 'index'])->name('index');
            Route::get('/approvers', [AssetPurchaseRequestController::class, 'approvers'])->name('approvers');
            Route::post('/', [AssetPurchaseRequestController::class, 'store'])->name('store');
            Route::get('/{purchaseRequest}', [AssetPurchaseRequestController::class, 'show'])->whereUuid('purchaseRequest')->name('show');
            Route::post('/{purchaseRequest}/approve', [AssetPurchaseRequestController::class, 'approve'])->whereUuid('purchaseRequest')->name('approve');
            Route::post('/{purchaseRequest}/reject', [AssetPurchaseRequestController::class, 'reject'])->whereUuid('purchaseRequest')->name('reject');
            Route::get('/{purchaseRequest}/quotation', [AssetPurchaseRequestController::class, 'quotation'])->whereUuid('purchaseRequest')->name('quotation');
        });

        Route::post('devices/import', [AssetDeviceController::class, 'import_devices']);
        Route::get('devices', [AssetDeviceController::class, 'get_all']);
        Route::post('devices', [AssetDeviceController::class, 'create_device']);
        Route::get('devices/{asset_device}', [AssetDeviceController::class, 'get_device']);
        Route::put('devices/{asset_device}', [AssetDeviceController::class, 'update_device']);
        Route::delete('devices/{asset_device}', [AssetDeviceController::class, 'delete_device']);

        Route::post('import/analyze', [AssetImportController::class, 'analyze']);
        Route::post('import/commit', [AssetImportController::class, 'commit']);

        Route::get('monitors', [AssetMonitorController::class, 'get_all']);
        Route::post('monitors', [AssetMonitorController::class, 'create_device']);
        Route::get('monitors/{asset_monitor}', [AssetMonitorController::class, 'get_device']);
        Route::put('monitors/{asset_monitor}', [AssetMonitorController::class, 'update_device']);
        Route::delete('monitors/{asset_monitor}', [AssetMonitorController::class, 'delete_device']);

        Route::get('parts', [AssetPartController::class, 'get_all']);
        Route::post('parts', [AssetPartController::class, 'create_device']);
        Route::get('parts/{asset_part}', [AssetPartController::class, 'get_device']);
        Route::put('parts/{asset_part}', [AssetPartController::class, 'update_device']);
        Route::delete('parts/{asset_part}', [AssetPartController::class, 'delete_device']);

        Route::get('other_assets', [AssetOtherAssetController::class, 'get_all']);
        Route::post('other_assets', [AssetOtherAssetController::class, 'create_device']);
        Route::get('other_assets/{asset_other_asset}', [AssetOtherAssetController::class, 'get_device']);
        Route::put('other_assets/{asset_other_asset}', [AssetOtherAssetController::class, 'update_device']);
        Route::delete('other_assets/{asset_other_asset}', [AssetOtherAssetController::class, 'delete_device']);

        Route::get('peripherals', [AssetPeripheralController::class, 'get_all']);
        Route::post('peripherals', [AssetPeripheralController::class, 'create_device']);
        Route::get('peripherals/{asset_peripheral}', [AssetPeripheralController::class, 'get_device']);
        Route::put('peripherals/{asset_peripheral}', [AssetPeripheralController::class, 'update_device']);
        Route::delete('peripherals/{asset_peripheral}', [AssetPeripheralController::class, 'delete_device']);

        Route::get('system_units', [AssetSystemUnitController::class, 'get_all']);
        Route::post('system_units', [AssetSystemUnitController::class, 'create_device']);
        Route::get('system_units/{asset_system_unit}', [AssetSystemUnitController::class, 'get_device']);
        Route::put('system_units/{asset_system_unit}', [AssetSystemUnitController::class, 'update_device']);
        Route::delete('system_units/{asset_system_unit}', [AssetSystemUnitController::class, 'delete_device']);
    });
    Route::resource('get_app_data', AppController::class);
    Route::resource('accounts_information', AccountPersonalInformationController::class);

    Route::post('/interviews/start', [JobAIInterviewController::class, 'start']);
    Route::post('/interviews/{id}/submitAnswer', [JobAIInterviewController::class, 'submitAnswer']);
    Route::get('/get_job_interview_by_id/{id}', [JobAIInterviewController::class, 'get_job_interview_by_id']);

    Route::prefix('job')->group(function () {
        Route::resource('requisitions', JobRequisitionController::class);
        Route::get('get_job_requisitions_by_user',  [JobRequisitionController::class, 'get_job_requisitions_by_user']);
        Route::post('approve_job_requisition',  [JobRequisitionController::class, 'approve_job_requisition']);
        Route::post('export_job_requisition',  [JobRequisitionController::class, 'export_job_requisition']);

        Route::resource('requisition_logs', JobRequisitionLogController::class);
        Route::resource('postings', JobPostingController::class)->only(['show', 'store', 'update', 'destroy']);
        Route::get('dashboard_stats', [JobPostingController::class, 'dashboard_stats']);
        Route::get('recent_activity', [JobPostingController::class, 'recent_activity']);
        Route::post('change_status', [JobPostingController::class, 'change_status']);
        Route::get('top_performing_jobs', [JobPostingController::class, 'top_performing_jobs']);
        Route::get('get_erps', [JobPostingController::class, 'get_erps']);
        Route::resource('application', JobApplicationController::class);
        Route::post('add_notes_application', [JobApplicationController::class, 'add_notes_application']);
        Route::resource('offers', JobOfferController::class);
        Route::resource('job_interview', JobAIInterviewController::class);
        Route::get('get_job_offers_by_job_posting/{id}',  [JobOfferController::class, 'get_job_offers_by_job_posting']);

        Route::resource('job_applicant_schedules', JobApplicantScheduleController::class);
        Route::post('change_job_applicant_schedule',  [JobApplicantScheduleController::class, 'change_job_applicant_schedule']);


        Route::resource('account_access', AccountAccessController::class);
        Route::get('get_job_offer_by_user',  [JobOfferController::class, 'get_job_offer_by_user']);
        Route::post('submit_job_offer',  [JobOfferController::class, 'submit_job_offer']);
        Route::post('transfer_job_offer',  [JobOfferController::class, 'transfer_job_offer']);
        Route::get('applicants',  [JobApplicationController::class, 'applicants']);
        Route::post('delete_applicant/{id}',  [JobApplicationController::class, 'delete_applicant']);
        Route::get('export_applicant_csv',  [JobApplicationController::class, 'export_applicant_csv']);
        Route::get('export_erp',  [JobApplicationController::class, 'export_erp']);
        Route::get('get_applicant_pooling',  [JobApplicationController::class, 'get_applicant_pooling']);
        Route::get('get_job_application_by_user',  [JobApplicationController::class, 'get_job_application_by_user']);
        Route::post('application_failed_notification',  [JobApplicationController::class, 'application_failed_notification']);

        Route::get('get_applications_by_user',  [JobApplicationController::class, 'get_applications_by_user']);
        Route::post('update_job_application_status',  [JobApplicationController::class, 'update_job_application_status']);
        Route::post('send_job_offer',  [JobApplicationController::class, 'send_job_offer']);
        Route::post('approve_job_offer',  [JobApplicationController::class, 'approve_job_offer']);
        Route::post('delete_job_offer',  [JobApplicationController::class, 'delete_job_offer']);
    });


    Route::prefix('accounts')->group(function () {
        Route::resource('employees',  AccountEmployeeController::class);
        Route::post('export_employee',  [AccountEmployeeController::class, 'export_employee']);
        Route::get('get_hr_director',  [AccountEmployeeController::class, 'get_hr_director']);

        Route::get('get_all_employees',  [AccountEmployeeController::class, 'get_all_employees']);
        Route::post('add_employee',  [AccountEmployeeController::class, 'add_employee']);
        Route::get('get_regular',  [AccountEmployeeController::class, 'get_regular']);
        Route::get('get_account_pendings', [AccountEmployeeController::class, 'get_account_pendings']);
        Route::get('get_account_pending_history', [AccountEmployeeController::class, 'get_account_pending_history']);
        Route::post(
            'account-pendings/{accountPending:uuid}/approve',
            AccountPendingApprovalController::class,
        );
        Route::post(
            'account-pendings/{accountPending:uuid}/decline',
            AccountPendingDeclineController::class,
        );
        Route::get('user',  [AccountPersonalInformationController::class, 'accounts_user']);
        Route::post('personal_information',  [AccountPersonalInformationController::class, 'accounts_personal_information']);
        Route::post('address_information',  [AccountPersonalInformationController::class, 'accounts_address_information']);
        Route::post('government_information',  [AccountPersonalInformationController::class, 'accounts_government_information']);
        Route::post('emergency_contact_information',  [AccountPersonalInformationController::class, 'accounts_emergency_contact_information']);
        Route::post('educational_information',  [AccountPersonalInformationController::class, 'accounts_educational_information']);
        Route::post('save_signature',  [AccountPersonalInformationController::class, 'accounts_save_signature']);
        Route::post('upload_avatar',  [AccountPersonalInformationController::class, 'upload_avatar']);
        Route::get('get_user_by_id/{user_id}',  [AccountPersonalInformationController::class, 'get_user_by_id']);
        Route::resource('contract', AccountContractController::class);
        Route::post('send_contract',  [AccountDocumentController::class, 'send_contract']);

        Route::post('agree_onboarding',  [AccountContractController::class, 'agree_onboarding']);
        Route::post('edit_information',  [AccountContractController::class, 'edit_information']);
        Route::post('update_employee_information',  [AccountContractController::class, 'update_employee_information']);
        Route::post('update_personal_information',  [AccountContractController::class, 'update_personal_information']);

        Route::resource('work_experience', AccountWorkingExperienceController::class);
        Route::resource('skills', AccountSkillsController::class);
        Route::resource('documents', AccountDocumentController::class);
        Route::post('add_documents',  [AccountDocumentController::class, 'add_documents']);
        Route::post('re_upload_documents',  [AccountDocumentController::class, 're_upload_documents']);
        Route::get('get_documents_by_user',  [AccountDocumentController::class, 'get_documents_by_user']);
        Route::post('send_documents',  [AccountDocumentController::class, 'send_documents']);
        Route::get('get_201_files_by_user/{user_id}',  [AccountDocumentController::class, 'get_201_files_by_user']);
    });


    Route::prefix('engagement')->group(function () {
        // Legacy event gallery attachments
        Route::post('post_events/upload-gallery',  [EngagementPostEventFileController::class, 'store']);
        Route::delete('post_events/files/{id}',    [EngagementPostEventFileController::class, 'destroy']);

        // Company gallery resource (standalone gallery module)
        Route::apiResource('engagement_company_galleries', EngagementCompanyGalleryController::class);
        Route::delete('engagement_company_galleries/files/{id}', [EngagementCompanyGalleryController::class, 'destroyFile']);

        Route::resource('post_events', EngagementPostEventController::class);
        Route::get('post_events/{id}/comments',                     [EngagementPostEventCommentController::class, 'index']);
        Route::post('post_events/{id}/comments',                    [EngagementPostEventCommentController::class, 'store']);
        Route::delete('post_events/{id}/comments/{commentId}',      [EngagementPostEventCommentController::class, 'destroy']);
        Route::post('post_events/{id}/react',                       [EngagementPostEventReactController::class,   'toggle']);

        Route::get('surveys', [EngagementPostEventSurveyController::class, 'index']);
        Route::post('surveys', [EngagementPostEventSurveyController::class, 'store']);
        Route::middleware(EnsurePostEventSurvey::class . ':view')->group(function () {
            Route::get('surveys/{id}', [EngagementPostEventSurveyController::class, 'show']);
            Route::get('surveys/{id}/responses', [EngagementPostEventSurveyController::class, 'responses']);
            Route::get('surveys/{id}/responses/export', [EngagementPostEventSurveyController::class, 'exportResponses']);
            Route::get('surveys/{id}/responses/{userId}', [EngagementPostEventSurveyController::class, 'employeeResponse']);
            Route::get('surveys/{id}/analytics', [EngagementPostEventSurveyController::class, 'analytics']);
        });
        Route::middleware(EnsurePostEventSurvey::class)->group(function () {
            Route::put('surveys/{id}', [EngagementPostEventSurveyController::class, 'update']);
            Route::post('surveys/{id}/submit', [EngagementPostEventSurveyController::class, 'submit']);
            Route::post('surveys/{id}/close', [EngagementPostEventSurveyController::class, 'close']);
            Route::post('surveys/{id}/reopen', [EngagementPostEventSurveyController::class, 'reopen']);
            Route::delete('surveys/{id}', [EngagementPostEventSurveyController::class, 'destroy']);
        });

        Route::get('upcoming_birthdays', [EngagementBirthdayController::class, 'upcoming_birthdays']);
        Route::get('upcoming_work_anniversaries', [EngagementBirthdayController::class, 'upcoming_work_anniversaries']);
        Route::post('send_work_anniversary_email', [EngagementBirthdayController::class, 'send_work_anniversary_email']);
        Route::get('upcoming_events',    [EngagementPostEventController::class, 'upcoming_events']);

        Route::get('reward-recognitions', [EngagementRewardRecognitionController::class, 'index']);
        Route::get('reward-recognitions/search-employees', [EngagementRewardRecognitionController::class, 'searchEmployees']);
        Route::post('reward-recognitions', [EngagementRewardRecognitionController::class, 'store']);
        Route::get('reward-recognitions/{engagementRewardRecognition}', [EngagementRewardRecognitionController::class, 'show']);
        Route::put('reward-recognitions/{engagementRewardRecognition}', [EngagementRewardRecognitionController::class, 'update']);
        Route::delete('reward-recognitions/{engagementRewardRecognition}', [EngagementRewardRecognitionController::class, 'destroy']);
        Route::post('reward-recognitions/{id}/react', [EngagementRewardRecognitionController::class, 'toggleReaction']);

        Route::get('reward-challenges', [EngagementRewardChallengesController::class, 'index']);
        Route::get('reward-challenges/my', [EngagementRewardChallengesController::class, 'myChallenges']);
        Route::get('reward-challenges/profile-summary', [EngagementRewardChallengesController::class, 'profileSummary']);
        Route::get('reward-challenges/options', [EngagementRewardChallengesController::class, 'options']);
        Route::get('reward-challenges/report', [EngagementRewardChallengesController::class, 'report']);
        Route::get('reward-challenges/report/export', [EngagementRewardChallengesController::class, 'exportReport']);
        Route::get('reward-challenges/employee-profiles', [EngagementRewardChallengesController::class, 'employeeProfiles']);
        Route::get('reward-challenges/employee-profiles/export', [EngagementRewardChallengesController::class, 'exportEmployeeProfiles']);
        Route::get('reward-challenges/{engagementRewardChallenge}/participants', [EngagementRewardChallengesController::class, 'participants']);
        Route::get('reward-challenges/{engagementRewardChallenge}/my-daily-logs', [EngagementRewardChallengesController::class, 'myDailyLogs']);
        Route::get('reward-challenges/{engagementRewardChallenge}/survey', [ChallengeSurveyController::class, 'show']);
        Route::post('reward-challenges/{engagementRewardChallenge}/survey/submit', [ChallengeSurveyController::class, 'submit']);
        Route::post('reward-challenges', [EngagementRewardChallengesController::class, 'store']);
        Route::post('reward-challenges/{engagementRewardChallenge}/join', [EngagementRewardChallengesController::class, 'join']);
        Route::delete('reward-challenges/{engagementRewardChallenge}/leave', [EngagementRewardChallengesController::class, 'leave']);
        Route::post('reward-challenges/{engagementRewardChallenge}/submit', [EngagementRewardChallengesController::class, 'submitProof']);
        Route::post('reward-challenges/{engagementRewardChallenge}/submit-daily', [EngagementRewardChallengesController::class, 'submitDailyProof']);
        Route::post('reward-challenges/{engagementRewardChallenge}/submit-team', [EngagementRewardChallengesController::class, 'submitTeamProof']);
        Route::put('reward-challenges/{engagementRewardChallenge}', [EngagementRewardChallengesController::class, 'update']);
        Route::delete('reward-challenges/{engagementRewardChallenge}', [EngagementRewardChallengesController::class, 'destroy']);

        Route::get('reward-challenge-submissions', [EngagementChallengeSubmissionsController::class, 'index']);
        Route::get('reward-challenge-team-submissions', [EngagementChallengeSubmissionsController::class, 'teamIndex']);
        Route::get('reward-challenge-submissions/export', [EngagementChallengeSubmissionsController::class, 'export']);
        Route::get('reward-challenge-submissions/stats', [EngagementChallengeSubmissionsController::class, 'stats']);
        Route::get('reward-challenge-submissions/{id}/media/{index}/download', [EngagementChallengeSubmissionsController::class, 'downloadMedia'])
            ->whereNumber('index');
        Route::post('reward-challenge-submissions/{id}/approve', [EngagementChallengeSubmissionsController::class, 'approve']);
        Route::post('reward-challenge-submissions/{id}/decline', [EngagementChallengeSubmissionsController::class, 'decline']);
        Route::apiResource('e-store-items', EngagementEStoreController::class)
            ->parameters(['e-store-items' => 'engagementEStore']);

        Route::get('e-store-redemptions', [EngagementEStoreRedemptionController::class, 'index']);
        Route::get('e-store-redemptions/balance', [EngagementEStoreRedemptionController::class, 'balance']);
        Route::post('e-store-redemptions', [EngagementEStoreRedemptionController::class, 'store'])->middleware('throttle:10,1');
        Route::get('e-store-redemptions/{redemption}', [EngagementEStoreRedemptionController::class, 'show']);
        Route::post('e-store-redemptions/{redemption}/cancel', [EngagementEStoreRedemptionController::class, 'cancel']);

        Route::get('admin/e-store-stock', [EngagementEStoreController::class, 'stock']);
        Route::post('admin/e-store-stock/{engagementEStore}', [EngagementEStoreController::class, 'adjustStock']);

        Route::get('admin/e-store-redemptions', [EngagementEStoreRedemptionAdminController::class, 'index']);
        Route::get('admin/e-store-redemptions/stats', [EngagementEStoreRedemptionAdminController::class, 'stats']);
        Route::get('admin/e-store-redemptions/analytics', [EngagementEStoreRedemptionAdminController::class, 'analytics']);
        Route::get('admin/e-store-redemptions/{redemption}', [EngagementEStoreRedemptionAdminController::class, 'show']);
        Route::post('admin/e-store-redemptions/{redemption}/approve', [EngagementEStoreRedemptionAdminController::class, 'approve']);
        Route::post('admin/e-store-redemptions/{redemption}/process', [EngagementEStoreRedemptionAdminController::class, 'process']);
        Route::post('admin/e-store-redemptions/{redemption}/complete', [EngagementEStoreRedemptionAdminController::class, 'complete']);
        Route::post('admin/e-store-redemptions/{redemption}/reject', [EngagementEStoreRedemptionAdminController::class, 'reject']);
        Route::post('admin/e-store-redemptions/{redemption}/cancel', [EngagementEStoreRedemptionAdminController::class, 'cancel']);

        Route::get('polls/analytics/dashboard',       [EngagementPollController::class, 'dashboard']);
        Route::get('polls/analytics',                 [EngagementPollController::class, 'index']);
        Route::get('polls/{id}/vote-records/export',  [EngagementPollController::class, 'export_vote_records']);
        Route::get('polls/{id}/vote-records',         [EngagementPollController::class, 'vote_records']);
        Route::get('polls/{id}',                      [EngagementPollController::class, 'show']);
        Route::post('polls/{id}/close',               [EngagementPollController::class, 'close_poll']);
        Route::post('polls/{id}/reopen',              [EngagementPollController::class, 'reopen_poll']);
        Route::post('polls/{id}/vote',                [EngagementPollController::class, 'vote']);
    });



    Route::prefix('ai')->group(function () {
        Route::resource('ai_ticket', AITicketingController::class);
        Route::post('ai_ticket_message',  [AITicketingController::class, 'ai_ticket_message']);
        Route::get('ai_ticket/{id}', [AITicketingController::class, 'show']);
        Route::post('ai_ticket_close', [AITicketingController::class, 'ai_ticket_close']);
    });
    Route::prefix('er')->group(function () {
        Route::resource('accounts',  AccountController::class);
        Route::resource('departments',  DepartmentController::class);
        Route::resource('leaders', ERLeaderController::class);
        Route::get('get_all_leader',  [ERLeaderController::class, 'get_all_leader']);
        
        Route::get('get_my_team',  [ERLeaderController::class, 'get_my_team']);
        Route::resource('reach', PMReachController::class);
        Route::resource('corrective_action', PMCorrectiveActionController::class);
        Route::resource('pip', PMPipController::class);
        Route::post('get_ai_cocd', [PMCorrectiveActionController::class, 'get_ai_cocd']);

        Route::post('sign_corrective_action',  [PMCorrectiveActionController::class, 'sign_corrective_action']);
        Route::get('get_corrective_actions_specific_leader',  [PMCorrectiveActionController::class, 'get_corrective_actions_specific_leader']);

        Route::get('get_reach_specific_leader',  [PMReachController::class, 'get_reach_specific_leader']);

        Route::resource('subordinates', ERSubordinateController::class);
        // Route::resource('performance_evaluation', ERPerformanceEvaluationFormController::class);
        Route::resource('performance_evaluation', PMEvaluationController::class);
        Route::post('sign_the_evaluation',  [PMEvaluationController::class, 'sign_the_evaluation']);
        Route::resource('employee_change_form', EREmployeeChangeFormController::class);
        Route::post('accept_employee_change_form',  [EREmployeeChangeFormController::class, 'accept_employee_change_form']);
        Route::post('export_change_form',  [EREmployeeChangeFormController::class, 'export_change_form']);
        Route::resource('acknowledgement', ERAcknowledgementController::class);
        Route::post('add_sub_acknowledgement',  [ERAcknowledgementController::class, 'add_sub_acknowledgement']);
        Route::resource('acknowledgement_employee', ERAcknowledgementEmployeeController::class);
        Route::resource('attrition', EREmployeeAttritionController::class);
        Route::post('export_separation',  [EREmployeeAttritionController::class, 'export_separation']);
        Route::resource('exit_clearance', ERExitClearanceController::class);
        Route::resource('exit_interview', ERExitInterviewController::class);
        Route::get('search_employee',  [AccountEmployeeController::class, 'search_employee']);
        Route::get('get_201_files',  [AccountEmployeeController::class, 'get_201_files']);
        Route::get('performance_management_dashboard',  [AccountEmployeeController::class, 'performance_management_dashboard']);
        Route::post('update_201_files',  [AccountDocumentController::class, 'update_201_files']);


        // Route::get('performance_evaluation_by_user_id/{user_id}',  [ERPerformanceEvaluationFormController::class, 'performance_evaluation_by_user_id']);
    });


    Route::prefix('timekeeping')->group(function () {
        Route::get('attendance/today', [AttendanceController::class, 'today']);
        Route::get('attendance/logs', [AttendanceController::class, 'logs']);
        Route::get('time_sheets', [TimeSheetController::class, 'index'])->name('timekeeping.time_sheets.index');
        Route::get('time_sheets/export', [TimeSheetController::class, 'export'])->name('timekeeping.time_sheets.export');
        Route::post('attendance/clock_in', [AttendanceController::class, 'clock_in']);
        Route::post('attendance/break_start', [AttendanceController::class, 'break_start']);
        Route::post('attendance/break_end', [AttendanceController::class, 'break_end']);
        Route::post('attendance/clock_out', [AttendanceController::class, 'clock_out']);
        Route::get('attendance_employee_settings', [AttendanceEmployeeSettingsController::class, 'index']);
        Route::post('attendance_employee_settings', [AttendanceEmployeeSettingsController::class, 'store']);
        Route::get('holidays', [HolidayController::class, 'index']);
        Route::post('holidays', [HolidayController::class, 'store']);
        Route::delete('holidays/{holiday}', [HolidayController::class, 'destroy']);

        Route::get('overtime_requests', [OvertimeRequestController::class, 'index']);
        Route::post('overtime_requests', [OvertimeRequestController::class, 'store']);
        Route::post('overtime_requests/{overtimeRequest}/endorse', [OvertimeRequestController::class, 'endorse']);
        Route::post('overtime_requests/{overtimeRequest}/approve', [OvertimeRequestController::class, 'approve']);
        Route::post('overtime_requests/{overtimeRequest}/decline', [OvertimeRequestController::class, 'decline']);
        Route::delete('overtime_requests/{overtimeRequest}', [OvertimeRequestController::class, 'destroy']);

        Route::get('leave_requests/credits', [LeaveRequestController::class, 'credits']);
        Route::get('leave_requests', [LeaveRequestController::class, 'index']);
        Route::post('leave_requests', [LeaveRequestController::class, 'store']);

        Route::get('attendance_corrections', [AttendanceCorrectionController::class, 'index']);
        Route::post('attendance_corrections', [AttendanceCorrectionController::class, 'store']);
        Route::post('attendance_corrections/{attendanceCorrection}/endorse', [AttendanceCorrectionController::class, 'endorse']);
        Route::post('attendance_corrections/{attendanceCorrection}/grant', [AttendanceCorrectionController::class, 'grant']);
        Route::post('attendance_corrections/{attendanceCorrection}/decline', [AttendanceCorrectionController::class, 'decline']);

        Route::get('team_requests', [TeamRequestController::class, 'index']);
        Route::get('team_requests/subordinates', [TeamRequestController::class, 'subordinates']);
        Route::post('team_requests/{type}/{id}/approve', [TeamRequestController::class, 'approve'])->whereIn('type', ['overtime', 'schedule', 'leave'])->whereNumber('id');
        Route::post('team_requests/{type}/{id}/decline', [TeamRequestController::class, 'decline'])->whereIn('type', ['overtime', 'schedule', 'leave'])->whereNumber('id');

        Route::get('final_approvals', [FinalApprovalController::class, 'index']);
        Route::post('final_approvals/{type}/{id}/approve', [FinalApprovalController::class, 'approve'])->whereIn('type', ['overtime', 'schedule', 'leave'])->whereNumber('id');
        Route::post('final_approvals/{type}/{id}/decline', [FinalApprovalController::class, 'decline'])->whereIn('type', ['overtime', 'schedule', 'leave'])->whereNumber('id');
    });


    Route::prefix('activities')->group(function () {
        Route::get('upcoming_birthdays', [ActivityBirthdayController::class, 'upcoming_birthdays']);
        Route::get('posts',              [ActivityPostController::class,    'index']);
        Route::post('posts',             [ActivityPostController::class,    'store']);
        Route::put('posts/{activityPost}',    [ActivityPostController::class, 'update']);
        Route::delete('posts/{activityPost}', [ActivityPostController::class, 'destroy']);

        Route::post('posts/{id}/react',                      [ActivityPostInteractionController::class, 'toggle_reaction']);
        Route::get('posts/{id}/comments',                    [ActivityPostInteractionController::class, 'get_comments']);
        Route::post('posts/{id}/comments',                   [ActivityPostInteractionController::class, 'add_comment']);
        Route::delete('posts/{id}/comments/{commentId}',     [ActivityPostInteractionController::class, 'delete_comment']);
        Route::get('upcoming_events',    [ActivityPostController::class,    'upcoming_events']);
        Route::get('polls/analytics/dashboard', [ActivityPollController::class, 'dashboard']);
        Route::get('polls/analytics', [ActivityPollController::class, 'index']);
        Route::get('polls/{id}/vote-records/export', [ActivityPollController::class, 'export_vote_records']);
        Route::get('polls/{id}/vote-records', [ActivityPollController::class, 'vote_records']);
        Route::get('polls/{id}', [ActivityPollController::class, 'show']);
        Route::post('polls/{id}/close', [ActivityPollController::class, 'close_poll']);
        Route::post('polls/{id}/reopen', [ActivityPollController::class, 'reopen_poll']);
        Route::post('polls/{id}/vote', [ActivityPollController::class, 'vote']);

        // post event surveys
        Route::get('surveys',                    [PostEventSurveyController::class, 'index']);
        Route::post('surveys',                   [PostEventSurveyController::class, 'store']);
        Route::get('surveys/{id}',               [PostEventSurveyController::class, 'show']);
        Route::post('surveys/{id}/submit',       [PostEventSurveyController::class, 'submit']);
        Route::get('surveys/{id}/responses',     [PostEventSurveyController::class, 'responses']);
        Route::get('surveys/{id}/analytics',     [PostEventSurveyController::class, 'analytics']);
        Route::post('surveys/{id}/close',        [PostEventSurveyController::class, 'close']);
        Route::post('surveys/{id}/reopen',       [PostEventSurveyController::class, 'reopen']);
        Route::delete('surveys/{id}',            [PostEventSurveyController::class, 'destroy']);
    });
});



Route::resource('departments', DepartmentController::class);
Route::resource('sites', SiteController::class);
Route::get('departments/{department}/users', [DepartmentController::class, 'getDepartmentUsers']);
Route::resource('users', RegisteredUserController::class);
