<?php

namespace App\Http\Controllers\API\Jobs;

use App\Http\Controllers\API\Account\AccountContractController;
use App\Http\Controllers\Controller;
use App\Mail\ApplicantRejected;
use App\Mail\JobOfferMail;
use App\Mail\LeadAttributionNotificationMail;
use App\Mail\SendEmailAccountCreation;
use App\Models\Account\AccountDocument;
use App\Models\Account\AccountEmployee;
use App\Models\Account\AccountEmployeeAllowance;
use App\Models\Account\AccountPersonalInformation;
use App\Models\Jobs\JobAIInterview;
use App\Models\Jobs\JobApplicantSchedule;
use App\Models\Jobs\JobApplication;
use App\Models\Jobs\JobOffer;
use App\Models\Jobs\JobPosting;
use App\Models\Jobs\JobRequisition;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use GuzzleHttp\Client;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Response;
use Illuminate\Support\Str;

class JobApplicationController extends Controller
{


    function base64ToFile($base64String)
    {
        // Split "data:mime/type;base64,XXXXX"
        [$meta, $data] = explode(',', $base64String, 2);

        // Decode Base64
        return base64_decode($data);
    }

    public function add_notes_application(Request $request)
    {
        $validated = $request->validate([
            'id'    => ['required', 'exists:job_applications,id'],
            'stage' => ['required', 'string', 'max:255'],
            'text'  => ['required', 'string', 'max:5000'],
        ]);

        $application = JobApplication::findOrFail($validated['id']);

        // Retrieve existing notes array or initialize an empty array
        $existingNotes = $application->notes ?? [];

        $newNote = [
            'id'         => (string) Str::uuid(),
            'stage'      => $validated['stage'],
            'text'       => $validated['text'],
            'author'     => Auth::user()?->personal_information?->first_name
                ? Auth::user()->personal_information->first_name . ' ' . Auth::user()->personal_information->last_name
                : (Auth::user()?->name ?? 'Recruiter'),
            'created_at' => now()->toISOString(),
        ];

        // Prepend the new note so the newest entries appear first
        array_unshift($existingNotes, $newNote);

        $application->update([
            'notes' => $existingNotes,
        ]);

        return response()->json([
            'message' => 'Note added successfully.',
            'notes'   => $application->notes,
        ], 200);
    }
    public function delete_applicant($id)
    {
        $application = JobApplication::findOrFail($id);
        $application->update([
            'removed_by' => Auth::id()
        ]);
        return response()->json([
            'status' => 'success',
            'message' => 'Applicant deleted successfully.'
        ], 200);
    }
    public function checking_applicant(Request $request)
    {
        $latestApplication = JobApplication::where('job_posting_id', $request->job_posting_id)
            ->where(function ($query) use ($request) {
                // Group the OR conditions together
                $query->whereHas('user', function ($q) use ($request) {
                    $q->where('email', $request->email);
                });
                // ->orWhereHas('personal_information', function ($q) use ($request) {
                //     $q->where('first_name', $request->first_name);
                //     $q->where('last_name', $request->last_name);
                // });
            })
            // Eager load nested relationship to prevent lazy-loading errors
            ->with(['job_posting.job_requisition'])
            ->latest()
            ->first();

        if ($latestApplication) {
            $now = Carbon::now();

            // Use Eloquent object syntax instead of array syntax
            $position = $latestApplication->job_posting->job_requisition->title ?? 'specified';

            // 1. Check if they Failed the final status (3rd Month cooldown)
            if ($latestApplication->final_status === 'Failed') {
                $reapplyDate = $latestApplication->created_at->copy()->addMonths(3);
                if ($now->lessThan($reapplyDate)) {
                    return response()->json([
                        'status' => 'cooldown',
                        'message' => "You recently applied at EmpireOne for the {$position} position. You can reapply on " . $reapplyDate->format('F j, Y') . ".",
                    ]);
                }
            }
            // 2. Check if they Failed the interview status (1 month cooldown)
            elseif ($latestApplication->interview_status === 'Failed') {
                $reapplyDate = $latestApplication->created_at->copy()->addMonth();
                if ($now->lessThan($reapplyDate)) {
                    return response()->json([
                        'status' => 'cooldown',
                        'message' => "You recently applied at EmpireOne for the {$position} position. You can reapply on " . $reapplyDate->format('F j, Y') . ".",
                    ]);
                }
            }
            // 3. If they have an existing application that isn't failed, block them
            else {
                return response()->json([
                    'status' => 'found',
                    'message' => 'You already have an active application. Please wait for the Talent Acquisition team to contact you for your initial interview.'
                ]);
            }
        }

        // If no previous application exists, or if they passed their cooldown periods:
        return response()->json([
            'data' => $request->email,
            'status' => 'available',
            'message' => 'Email is available.'
        ]);
    }
    public function export_erp(Request $request)
    {
        // 1. Fetch the data
        $erps = JobApplication::whereNotNull('referral_id')
            ->with([
                'referral',
                'applicant.personal_information',
                'employee.account',
                'employee.department'
            ])
            ->when($request->filled('job_posting_id'), function ($query) use ($request) {
                $query->where('job_posting_id', $request->job_posting_id);
            })
            ->get();

        $filename = "erp_export_" . now()->format('Y-m-d_H-i') . ".csv";

        // 2. Set headers
        $headers = [
            "Content-type"        => "text/csv",
            "Content-Disposition" => "attachment; filename=$filename",
            "Pragma"              => "no-cache",
            "Cache-Control"       => "must-revalidate, post-check=0, pre-check=0",
            "Expires"             => "0"
        ];

        // 3. Define the exact columns
        $columns = [
            'Referral Name',
            'Contact',
            'Referrer Name',
            'Employee Id',
            'Email',
            'Department/Account',
            'Date Submitted',
            'Assessment Status',
            'Interview Status',
            'Final Status',
        ];

        // 4. Stream the data directly into the CSV
        $callback = function () use ($erps, $columns) {
            $file = fopen('php://output', 'w');
            fputcsv($file, $columns); // Write the Header Row

            $totalCount = 0; // Optional: Keep track of total rows if you want to add a total at the bottom

            foreach ($erps as $erp) {
                // Format Referral Name
                $applicantInfo = $erp->applicant->personal_information ?? null;
                $referralName = $applicantInfo
                    ? trim(($applicantInfo->first_name ?? '') . ' ' . ($applicantInfo->last_name ?? ''))
                    : 'N/A';

                // Format Referrer Name
                $referrerName = $erp->referral
                    ? trim(($erp->referral->first_name ?? '') . ' ' . ($erp->referral->last_name ?? ''))
                    : 'N/A';

                // Format Account/Department
                $account = 'N/A';
                if ($erp->employee) {
                    $account = $erp->employee->account->name ?? $erp->employee->department->name ?? 'N/A';
                }

                // Write the row
                $row = [
                    $referralName,
                    $erp->referral->contact ?? 'N/A',
                    $referrerName,
                    $erp->employee->employee_id ?? 'N/A',
                    $erp->employee->eogs_email ?? 'N/A',
                    $account,
                    $erp->created_at ? $erp->created_at->format('F j, Y') : 'N/A',
                    $erp->screening_status ?? 'N/A',
                    $erp->interview_status ?? 'N/A',
                    $erp->final_status ?? 'N/A',
                ];

                fputcsv($file, $row);
                $totalCount++;
            }

            // Optional: Append a Total Row at the bottom (matching your other export style)
            $totalRow = [
                'TOTAL',      // Referral Name Column
                '',          // Contact
                '',          // Referrer Name
                '',          // Employee Id
                '',          // Department/Account
                $totalCount, // Date Submitted (Putting count here as an example)
                '',          // Assessment Status
                '',          // Interview Status
                '',          // Final Status
            ];

            fputcsv($file, $totalRow);

            fclose($file);
        };

        return Response::stream($callback, 200, $headers);
    }

    public function application_failed_notification(Request $request)
    {
        return 'hello';
    }
    public function employee_applicants(Request $request)
    {
        $locationId = $request->query('location_id');

        $applications = JobApplication::where([
            ['interview_status', '=', 'Passed'],
            ['final_status', '=', 'Passed']
        ])
            ->whereNull('removed_by')
            ->with(['job_posting.job_requisition', 'applicant', 'user', 'change_form'])
            ->whereHas('user', function ($query) use ($request) {
                $query->whereIn('role', [1, 2]);

                // Check if employee_id is present in the request
                if ($request->filled('employee_id')) {
                    // Since account_employee is likely a relationship on the User model,
                    // you need a nested whereHas to query its columns.
                    $query->whereHas('account_employee', function ($subQuery) use ($request) {
                        $subQuery->where('employee_id', $request->employee_id);
                    });
                }
            })
            // Apply the location filter across nested relationships dynamically
            ->when($locationId, function ($query) use ($locationId) {
                $query->whereHas('job_posting.job_requisition', function ($q) use ($locationId) {
                    $q->where('location_id', $locationId);
                });
            })
            ->orderBy('id', 'desc')
            ->paginate(10);

        return response()->json($applications, 200);
    }

    public function get_applicant_pooling(Request $request)
    {
        $locationId = $request->query('location_id');
        $query = JobApplication::whereIn('final_status', ['Pooled', 'Sent Job Offer', 'Accepted Job Offer'])
            ->with(['job_posting.job_requisition', 'applicant']);
        if ($locationId) {
            $query->whereHas('job_posting.job_requisition', function ($q) use ($locationId) {
                $q->where('location_id', $locationId);
            });
        }

        $applications = $query->get();
        return response()->json([
            'data' => $applications,
            'status' => 'success',
        ], 200);
    }
    public function get_job_application_from_email(Request $request)
    {
        // The Google Apps Script sends an array of email objects
        $emails = $request->all();

        if (empty($emails)) {
            return response()->json(['status' => 'ignored', 'message' => 'No data received.']);
        }

        foreach ($emails as $emailData) {
            // 1. Extract raw data from the JS payload
            $rawSubject = $emailData['subject'] ?? '';
            $applicantEmail = $emailData['from'] ?? null;

            // Initialize defaults
            $applicantName = 'Unknown Applicant';
            $jobTitle = null;

            // Parse the subject to extract Job Title and Applicant Name
            // This Regex looks for "Application: [Job Title] - [Name]" (is flexible with spaces)
            if (preg_match('/Application:\s*(.*?)\s*-\s*(.*)/i', $rawSubject, $matches)) {
                $jobTitle = trim($matches[1]);       // Extracts: "Web Developer"
                $applicantName = trim($matches[2]);  // Extracts: "Marlou Flores Pepito"
            }

            // Ensure we have the minimum required data to proceed
            if (!$applicantEmail || !$jobTitle) {
                continue;
            }

            // 2. Create or find the User (prevents duplicate email crashes)
            $user = User::firstOrCreate(
                ['email' => $applicantEmail],
                [
                    'name' => $applicantName,
                    'password' => Hash::make('Business12'), // Always hash passwords!
                    'role' => 3
                ]
            );


            if ($user->wasRecentlyCreated) {
                // Mail::to($user->email)->send(
                //     new SendEmailAccountCreation($user, url('/auth/login'))
                // );
            }

            if (!empty($emailData['attachments'])) {
                foreach ($emailData['attachments'] as $attachment) {

                    // Decode the base64 string from Google Apps Script
                    $fileContent = base64_decode($attachment['base64']);

                    // Create a unique filename utilizing the original extension and user ID
                    $extension = pathinfo($attachment['name'], PATHINFO_EXTENSION);
                    $fileName = 'resume_' . $user->id . '_' . time() . '.' . $extension;

                    // MUST append the filename to the S3 path!
                    $path = "unified/account/resume/" . $fileName;

                    Storage::disk('s3')->put($path, $fileContent);
                    $url = Storage::disk('s3')->url($path);

                    AccountDocument::updateOrCreate(
                        [
                            'user_id' => $user->id,
                            'type'    => 'Resume',
                        ],
                        [
                            'name'   => $attachment['name'], // Keep original name for display purposes
                            'url'    => $url,
                            'status' => 'Approved',
                        ]
                    );
                }
            }


            // 3. Find the Active Job Requisition
            $job_requisition = JobRequisition::where('title', $jobTitle)
                ->with(['job_posting'])
                ->whereHas('job_posting', function ($query) {
                    $query->where('status', 'Active');
                })
                ->first();

            // 4. Create the Job Application (if the posting exists)
            if ($job_requisition && $job_requisition->job_posting) {
                JobApplication::firstOrCreate([
                    'user_id' => $user->id,
                    'threadId' => $request->threadId,
                    'job_posting_id' => $job_requisition->job_posting->id,
                    'source' => $request->source
                ]);
            }

            // 5. (Optional) Handle Attachments
            // You have Base64 encoded PDFs coming in $emailData['attachments']!
            // Example:
            // foreach($emailData['attachments'] as $attachment) {
            //     $decodedFile = base64_decode($attachment['base64']);
            //     // Storage::put('resumes/' . $attachment['name'], $decodedFile);
            // }
        }

        return response()->json([
            'status' => 'success',
            'processed' => count($emails)
        ]);
    }

    public function get_job_application_by_user(Request $request)
    {
        $applications =  JobApplication::where('user_id', Auth::id())->with(['applicant', 'job_posting.job_requisition'])->get();

        return response()->json([
            'status' => 'success',
            'data' => $applications
        ], 200);
    }


    public function send_job_offer(Request $request)
    {
        $request->validate([
            'job_posting_id' => 'required',
            'job_application_id' => 'required',
            'start_date' => 'required|string',
            'salary' => 'required|numeric',
            'allowances' => 'nullable|array', // Ensure it's an array if present
            'allowance.*.allowance' => 'nullable|numeric',
            'allowance.*.allowance_type' => 'nullable|string',
        ]);
        $data = $request->all();
        if (!isset($data['allowances'])) {
            $data['allowances'] = [];
        }
        $send_to = $request->applicant['email'];
        $jo = JobOffer::where('id', $request->id)->first();
        if ($request->status == 'Re-Offered') {
            $jo->update([
                'status' => $request->status,
            ]);
        }
        if ($jo && $request->status != 'Re-Offered') {
            $jo->delete();
        }
        $ja = JobApplication::where('id', $request->job_application_id)->with(['job_posting'])->first();
        $manager = AccountEmployee::where('position', 'PH Lead, Talent Acquisition')->orderBy('id', 'desc')->first();
        if ($ja) {
            if ($ja->job_posting_id != $request->job_posting_id) {
                $ja->update([
                    'final_status' => 'Transferred',
                    'transferred_to' => Auth::id()
                ]);
                $nja =  JobApplication::create([
                    $ja,
                    'user_id' => $ja->user_id,
                    'job_posting_id' => $request->job_posting_id,
                    'final_status' => 'Sent Job Offer'
                ]);
                $jo = JobOffer::create([
                    'talent_acquisition_manager_id' => $manager->user_id,
                    'user_id' => $request->user_id,
                    'job_application_id' => $nja->id,
                    'status' => $request->status,
                    'start_date' => $request->start_date,
                    'salary' => $request->salary,
                    'role' => $request->role,
                    'room' => $request->room,
                    'dependent' => $request->dependent,
                    'benefit_limit' => $request->benefit_limit,
                    'annual_leave' => $request->annual_leave,
                    'effective_period' => $request->effective_period,
                    'medical_benefits' => $request->medical_benefits,
                    'leave_notes' => $request->leave_notes,
                    'e_r_leader_id' => $request->e_r_leader_id
                ]);
                $jo->load('user');
            } else {

                $jo = JobOffer::create([
                    'talent_acquisition_manager_id' => $manager->user_id,
                    'job_application_id' => $ja->id,
                    'status' => $request->status,
                    'user_id' => $request->user_id,
                    'start_date' => $request->start_date,
                    'salary' => $request->salary,
                    'role' => $request->role,
                    'room' => $request->room,
                    'dependent' => $request->dependent,
                    'benefit_limit' => $request->benefit_limit,
                    'annual_leave' => $request->annual_leave,
                    'effective_period' => $request->effective_period,
                    'medical_benefits' => $request->medical_benefits,
                    'leave_notes' => $request->leave_notes,
                    'e_r_leader_id' => $request->e_r_leader_id
                ]);
            }
        }
        $ja->load('job_posting');

        foreach ($request->allowances as $key => $value) {
            AccountEmployeeAllowance::create([
                'user_id' => $request->user_id,
                'job_offer_id' => $jo->id,
                'allowance_type' => $value['allowance_type'],
                'allowance' => $value['allowance'],
            ]);
        }



        return response()->json([
            'status' => 'success',
        ], 200);
    }

    public function delete_job_offer(Request $request)
    {
        $jo = JobOffer::where('id', $request->id)->first();
        if ($jo) {
            $jo->delete();
        }
        return response()->json([
            'status' => 'success',
        ], 200);
    }
    public function approve_job_offer(Request $request)
    {

        $ja = JobApplication::where('id', $request->job_application['id'])->first();
        if ($ja) {
            $ja->update([
                'final_status' => 'Sent Job Offer',
                'job_posting_id' => $request->job_application['job_posting']['id'],
            ]);
        }
        $jo = JobOffer::where('id', $request->id)->first();
        if ($jo) {
            $jo->update([
                'status' => 'Pending'
            ]);
        }

        Mail::to($request->user['email'])->send(new JobOfferMail(
            array_merge($request->all(), [
                'name' => $request->user['personal_information']['first_name'] . ' ' . $request->user['personal_information']['last_name'],
                'job_offer_id' => $request->id,
                'user_role' => 3,
                'position' => $request['job_application']['job_posting']['job_requisition']['title']
            ])
        ));
        return response()->json([
            'status' => 'success',
        ], 200);
    }

    public function send_interview_schedule($data)
    {
        $scriptUrl = env('SEND_INTERVIEW_SCHEDULE');
        $client = new Client();
        $response = $client->post($scriptUrl, [
            'headers' => [
                'Content-Type' => 'application/x-www-form-urlencoded'
            ],
            'form_params' => $data
        ]);
        $body = $response->getBody()->getContents();
        return $body;
    }


    private function lead_attribution(Request $request): array
    {
        $clean = fn($key) => ($v = trim((string) $request->input($key, ''))) === ''
            ? null
            : mb_substr($v, 0, 255);

        $attribution = [
            'utm_source'        => $clean('utm_source'),
            'utm_medium'        => $clean('utm_medium'),
            'utm_campaign'      => $clean('utm_campaign'),
            'utm_content'       => $clean('utm_content'),
            'utm_term'          => $clean('utm_term'),
            'lead_referrer'     => $clean('lead_referrer'),
            'lead_landing_page' => $clean('lead_landing_page'),
        ];

        // Rebuilt server-side so a stale or empty client value can't blank the source.
        $parts = array_filter([
            $attribution['utm_source'],
            $attribution['utm_medium'],
            $attribution['utm_campaign'],
            $attribution['utm_content'],
        ]);

        return ['lead_source' => $parts ? implode(' / ', $parts) : 'direct/unknown'] + $attribution;
    }

    public function apply_job_application(Request $request)
    {
        // 1. Create or Find User
        $fullName = trim($request->first_name . ' ' . $request->last_name);

        $user = User::firstOrCreate(
            ['email' => $request->email],
            [
                'name' => ucwords(strtolower($fullName)),
                'password' => Hash::make('Business12'),
                'role' => 3,
                'email_verified_at' => now()
            ]
        );

        AccountEmployee::firstOrCreate(
            ['user_id' => $user->id]
        );

        // 2. Save Personal Info
        AccountPersonalInformation::updateOrCreate(
            ['user_id' => $user->id],
            [
                'street' => $request->street ?? null,
                'region' => $request->region ?? null,
                'province' => $request->province ?? null,
                'city' => $request->city ?? null,
                'barangay' => $request->barangay ?? null,
                'zip_code' => $request->zip_code ?? null,
                'first_name' => $request->first_name ?? null,
                'middle_name' => $request->middle_name ?? null,
                'last_name' => $request->last_name ?? null,
                'suffix' => $request->suffix ?? null,
                'gender' => $request->gender ?? null,
                'date_of_birth' => $request->date_of_birth ?? null,
                'birth_place' => $request->birth_place ?? null,
                'nationality' => $request->nationality ?? null,
                'previous_employee_status' => $request->previous_employee_status ?? null,
                'marital_status' => $request->marital_status ?? null,
                'contact' => $request->contact ?? null,
                'school_name' => $request->school_name ?? null,
                'course' => $request->course ?? null,
                'year_graduated' => $request->year_graduated ?? null,
                'awards' => $request->award ?? null,
                'degree' => $request->degree ?? null,
            ]
        );

        // 3. Save Job Application
        $referral_id = $request->referral_id ? base64_decode($request->referral_id) : null;

        $job_posting = JobPosting::where('id', $request->job_posting_id)
            ->with(['job_requisition'])
            ->first();

        $interviewers = $job_posting->job_requisition->interviewers ?? [];
        $assigned_interviewer_id = null;

        if (!empty($interviewers)) {
            // 1. Check the database to see how many applications each interviewer received TODAY
            $assignmentCounts = JobApplication::whereIn('interviewer_id', $interviewers)
                ->whereDate('created_at', now()->toDateString())
                ->selectRaw('interviewer_id, count(*) as total')
                ->groupBy('interviewer_id')
                ->pluck('total', 'interviewer_id')
                ->toArray();

            // 2. Build an array of everyone's current load (defaulting to 0 if they haven't received any today)
            $interviewerLoads = [];
            foreach ($interviewers as $id) {
                $interviewerLoads[$id] = $assignmentCounts[$id] ?? 0;
            }

            // 3. Find what the lowest amount of work is right now (e.g., 0, 1, or 2 applications)
            $lowestCount = min($interviewerLoads);

            // 4. Get all interviewers tied for that lowest count
            $eligibleInterviewers = array_keys($interviewerLoads, $lowestCount);

            // 5. Pick randomly ONLY from the interviewers who have the least amount of work
            $assigned_interviewer_id = Arr::random($eligibleInterviewers);
        }

        // Finally, create the application
        $attribution = $this->lead_attribution($request);

        $application = JobApplication::firstOrCreate(
            // 1. Search conditions: Does this user already have an application for this job?
            [
                'user_id'        => $user->id,
                'job_posting_id' => $request->job_posting_id,
            ],
            // 2. Creation values: If they don't, create it using these additional fields
            [
                'interviewer_id' => $assigned_interviewer_id,
                'referral_id'    => $referral_id,
                'source'         => $request->source ?? null,
                'interview_type' => $request->interview_type,
                ...$attribution,
            ]
        );

        if ($application->wasRecentlyCreated) {
            try {
                Mail::to(config('services.lead_notification.to'))->send(
                    new LeadAttributionNotificationMail(
                        trim(($request->first_name ?? '') . ' ' . ($request->last_name ?? '')),
                        $user->email,
                        $request->position,
                        $attribution,
                    )
                );
            } catch (\Throwable $e) {
                report($e);
            }
        }


        // 4. Format Times (DB vs Google Calendar)
        // DB needs H:i:s
        $formattedStartTime = Carbon::parse($request->start_time)->format('H:i:s');
        $formattedEndTime   = Carbon::parse($request->end_time)->format('H:i:s');


        $googleStartTime = Carbon::parse($request->scheduled_date . ' ' . $request->start_time, 'Asia/Manila')->toIso8601String();
        $googleEndTime   = Carbon::parse($request->scheduled_date . ' ' . $request->end_time, 'Asia/Manila')->toIso8601String();
        // 5. Save Schedule to Database
        $schedule = JobApplicantSchedule::updateOrCreate(
            // 1. Search criteria: find the existing schedule for this specific application
            [
                'application_id' => $application->id,
            ],
            // 2. Values to update or create
            [
                'interviewer_id' => $assigned_interviewer_id,
                'scheduled_date' => $request->scheduled_date,
                'start_time'     => $formattedStartTime,
                'end_time'       => $formattedEndTime,
                'status'         => 'Pending', // Resets to 'Pending' if the schedule is updated
            ]
        );

        // 6. Generate Google Meet Link
        // Fetch the interviewer to get their email address
        $interviewer = User::find($assigned_interviewer_id);

        if ($interviewer) {
            // $ji = JobAIInterview::create([
            //     'user_id'        => $user->id,
            //     'job_title' => $request->position,
            //     'questions_limit' => 5,
            //     'current_step' => 0,
            // ]);

            $interview_type = ($request->interview_type ?? 'Virtual');
            if ($interview_type == 'Virtual') {
                $result =  $this->send_interview_schedule([
                    // 'job_interview_id' => url("/accounts/talent/{$ji->id}/ai_interview"),
                    'applicant_email' => $user->email,
                    'applicant_name'  => $user->name, // Pass the real name so Apps Script doesn't have to guess
                    'start_time'      => $googleStartTime, // Must be a valid date string (e.g., '2026-05-22T10:40:00')
                    'end_time'        => $googleEndTime,
                    'job_title'       => $request->position,
                ]);

                $googleData = json_decode($result, true);
                $meetLink = $googleData['eventId']['meetLink'];
                $eventId = $googleData['eventId']['eventId'];
                $schedule->update([
                    'meeting_link' => $meetLink,
                    'status'       => 'Scheduled',
                    'google_calendar_event_id' => $eventId,
                ]);
            }

            Mail::to($user->email)->send(
                new SendEmailAccountCreation($user, url('/auth/login'), [
                    'start_time' => $googleStartTime,
                    'end_time'   => $googleEndTime,
                    'meet_link'  => $meetLink ?? ''
                ])
            );
            if ($request->file) {
                // 1. Decode the base64 string and extract data
                $commaPosition = strpos($request->file, ',');
                $base64Data = $commaPosition !== false ? substr($request->file, $commaPosition + 1) : $request->file;
                $fileData = base64_decode($base64Data);

                $extension = 'pdf';
                $timestamp = date("YmdHis");
                $fileName = $timestamp . '.' . $extension;
                $path = date("Y") . '/' . 'unified/' . 'resume/' . $fileName;
                // 3. Upload directly to S3
                Storage::disk('s3')->put($path, $fileData);

                // 4. Get the public S3 URL
                $url = Storage::disk('s3')->url($path);

                // 5. Save or update the record in the database
                AccountDocument::updateOrCreate(
                    [
                        'user_id' => $user->id,
                        'type'    => 'Resume',
                    ],
                    [
                        'name'   => $fileName,
                        'url'    => $url,
                        'status' => 'Approved',
                    ]
                );
            }
        }


        return response()->json([
            'status' => 'success',
        ], 200);
    }
    public function generate_employee_id($user_id, $start_date)
    {
        $employee = AccountEmployee::firstOrCreate(
            ['user_id' => $user_id]
        );

        // Instantiate controller if method is non-static, or call directly
        $contractController = app(AccountContractController::class);
        $contractController->processEmployeeHiring($employee, $user_id, $start_date);

        return $employee->fresh();
    }

    public function update_job_application_status(Request $request)
    {
        $ja = JobApplication::with(['job_posting.job_requisition', 'applicant'])
            ->find($request->id);
        if ($request->final_status == 'Failed' || $request->interview_status == 'Failed') {
            Mail::to($request->user['email'])->send(new ApplicantRejected($ja));
        } else if ($request->final_status == 'Hired') {
            $this->generate_employee_id($ja->user_id, $request->start_date);
        }
        if (!$ja) {
            return response()->json([
                'status' => 'error',
                'message' => 'Job application not found'
            ], 404);
        }
        $ja->update($request->only(['final_status', 'interview_status', 'screening_status']));

        return response()->json([
            'status' => $ja,
            'message' => 'Job application updated successfully.'
        ], 200);
        // if (
        //     $request->final_status === 'Hired' &&
        //     $ja->interview_status === 'Passed' &&
        //     $ja->screening_status === 'Passed'
        // ) {
        //     $send_to =$ja->applicant['email'];
        //     Mail::to('webdev@empireonegroup.com')->send(new JobOfferMail($ja));
        // } else 

        if (
            $request->final_status === 'Hired' &&
            $ja->interview_status === 'Passed' &&
            $ja->screening_status === 'Screened Passed'
        ) {
            // generate employee_id
            // $todayEmployeeIds = AccountEmployee::whereDate('created_at', Carbon::today())
            //     ->pluck('employee_id')
            //     ->toArray();
            // $todaySequences = array_map(function ($id) {
            //     return (int)substr($id, -2);
            // }, $todayEmployeeIds);
            // $sequence = 1;
            // while (in_array($sequence, $todaySequences)) {
            //     $sequence++;
            // }
            // $employee_id = date('y') . date('m') . date('d') . str_pad($sequence, 2, '0', STR_PAD_LEFT);
            // $position = optional($ja->job_posting->job_requisition)->title ?? 'N/A';
            // $isExist = in_array($request->applicant['account_employee']['employee_id'], $todayEmployeeIds);

            // if (!$isExist || $request->applicant['account_employee']['employee_id'] == null) {
            //     AccountEmployee::updateOrCreate(
            //         ['user_id' => $ja->user_id],
            //         [
            //             'employee_id' => $employee_id,
            //             'account_id' => $ja->account_id,
            //             'position' => $position,
            //         ]
            //     );
            //     $user = User::findOrFail($request->user_id);
            //     Mail::to($user->email)->send(new DocumentFileInstructions($user));
            // }


            $position = optional($ja->job_posting->job_requisition)->title ?? 'N/A';
            AccountEmployee::updateOrCreate(
                ['user_id' => $ja->user_id],
                [
                    'account_id' => $ja->account_id,
                    'position' => $position,
                ]
            );
        } else {
            AccountEmployee::updateOrCreate(
                ['user_id' => $ja->user_id],
                [
                    'employee_id' => null,
                    'position' => null,
                ]
            );
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Job application updated successfully.'
        ], 200);
    }
    public function get_applications_by_user()
    {

        $ja = JobApplication::where('user_id', Auth::id())->with(['job_posting', 'applicant'])->get();
        return response()->json([
            'data' => $ja,
            'status' => 'success',
        ], 200);
    }

    public function export_applicant_csv(Request $request)
    {
        $locationId = $request->location_id ?? Auth::user()->account_employee->location_id;
        $searchDate = $request->search_date;
        $baseQuery = JobApplication::query();

        // 1. Filter by location via the relationship
        $baseQuery->whereHas('job_posting.job_requisition', function ($query) use ($locationId) {
            $query->where('location_id', $locationId);
            $query->whereNull('removed_by');
        });

        // 2. Filter by application date directly on the base table
        if (!empty($searchDate)) {
            $baseQuery->whereDate('created_at', $searchDate);
        }

        // 3. Build query and FETCH data using ->cursor() for memory efficiency
        $applications = (clone $baseQuery)->with(['job_posting', 'applicant', 'job_offer', 'user', 'personal_information', 'schedule'])
            ->when($request->search, function ($query) use ($request) {
                $searchTerm = '%' . $request->search . '%';
                $query->where(function ($subQuery) use ($searchTerm) {
                    $subQuery->whereHas('user', function ($q) use ($searchTerm) {
                        $q->where('name', 'like', $searchTerm)
                            ->orWhere('email', 'like', $searchTerm);
                    })->orWhereHas('personal_information', function ($q) use ($searchTerm) {
                        $q->where('first_name', 'like', $searchTerm)
                            ->orWhere('last_name', 'like', $searchTerm);
                    });
                });
            })
            ->when($request->job_posting_id, function ($query) use ($request) {
                $query->where('job_posting_id', $request->job_posting_id);
            })
            ->when($request->final_status, function ($query) use ($request) {
                $query->where('final_status', $request->final_status);
            })
            ->when($request->interview_status, function ($query) use ($request) {
                $query->where('interview_status', $request->interview_status);
            })
            ->when($request->statuses == 'For Initial Interview', function ($query) {
                $query->whereNull('interview_status')
                    ->whereNull('final_status')
                    ->where('screening_status', '<>', 'Screened Failed');
            })
            ->when($request->statuses == 'For Final Interview', function ($query) {
                $query->where('interview_status', 'Passed')
                    ->whereNull('final_status');
            })
            ->cursor(); // <--- REMOVED withQueryString() AND ADDED cursor()

        $filename = "applicants_export_" . now()->format('Y-m-d_H-i') . ".csv";

        // 4. Set headers
        $headers = [
            "Content-type"        => "text/csv",
            "Content-Disposition" => "attachment; filename=$filename",
            "Pragma"              => "no-cache",
            "Cache-Control"       => "must-revalidate, post-check=0, pre-check=0",
            "Expires"             => "0"
        ];

        // 5. Define the exact columns (21 Total Columns)
        $columns = [
            'DATE',
            'SOURCE',
            'FIRST NAME',
            'FAMILY NAME',
            'ADDRESS',
            'PROVINCE',
            'SCHOOL',
            'COURSE',
            'LEVEL',
            'DOB',
            'POB',
            'EMAIL ADDRESS',
            'MOBILE NUMBER',
            'PASSED INI',
            'POOL',
            'for FI',
            'FI',
            'FAILED FI',
            'PASSED FI',
            'PASSED FI w/ CONDITIONS', // Fixed minor typo here (PASSSED)
            'NO SHOW',
        ];

        // 6. Stream the data directly into the CSV
        $callback = function () use ($applications, $columns) {
            $file = fopen('php://output', 'w');
            fputcsv($file, $columns);

            $totals = [
                'passedIni'    => 0,
                'pool'         => 0,
                'forFi'        => 0,
                'fi'           => 0,
                'failedFi'     => 0,
                'passedFi'     => 0,
                'passedFiCond' => 0,
                'noShow'       => 0,
            ];

            foreach ($applications as $app) {
                $pi = $app->personal_information;
                $user = $app->user;

                $passedIni = $app->interview_status === 'Passed' ? 'Yes' : 'No';
                $pool = $app->final_status === 'Pooled' ? 'Yes' : 'No';
                $forFi = ($app->interview_status === 'Passed' && is_null($app->final_status)) ? 'Yes' : 'No';
                $fi = !is_null($app->final_status) ? 'Yes' : 'No';
                $failedFi = $app->final_status === 'Failed' ? 'Yes' : 'No';
                $passedFi = $app->final_status === 'Passed' ? 'Yes' : 'No';
                $passedFiCond = $app->final_status === 'Passed with Condition' ? 'Yes' : 'No';
                $noShow = $app->final_status === 'No Show' ? 'Yes' : 'No';

                if ($passedIni === 'Yes')    $totals['passedIni']++;
                if ($pool === 'Yes')         $totals['pool']++;
                if ($forFi === 'Yes')        $totals['forFi']++;
                if ($fi === 'Yes')           $totals['fi']++;
                if ($failedFi === 'Yes')     $totals['failedFi']++;
                if ($passedFi === 'Yes')     $totals['passedFi']++;
                if ($passedFiCond === 'Yes') $totals['passedFiCond']++;
                if ($noShow === 'Yes')       $totals['noShow']++;

                $address = $pi ? trim("{$pi->street} {$pi->barangay} {$pi->city} {$pi->province} {$pi->zip_code}") : '';

                $row = [
                    $app->created_at ? $app->created_at->format('M d, Y') : '',
                    $app->source ?? '',
                    $pi->first_name ?? '',
                    $pi->last_name ?? '',
                    $address,
                    $pi->province ?? '',
                    $pi->school_name ?? '',
                    $pi->course ?? '',
                    $pi->degree ?? '',
                    $pi->date_of_birth ?? '',
                    $pi->birth_place ?? '',
                    $user->email ?? '',
                    $pi->contact ?? '',
                    $passedIni,
                    $pool,
                    $forFi,
                    $fi,
                    $failedFi,
                    $passedFi,
                    $passedFiCond,
                    $noShow
                ];

                fputcsv($file, $row);
            }

            // Append the Total Row at the bottom (21 elements to match header)
            $totalRow = [
                'TOTAL', // DATE 
                '',      // SOURCE
                '',      // FIRST NAME
                '',      // FAMILY NAME
                '',      // ADDRESS
                '',      // PROVINCE
                '',      // SCHOOL
                '',      // COURSE
                '',      // LEVEL
                '',      // DOB
                '',      // POB
                '',      // EMAIL ADDRESS
                '',      // MOBILE NUMBER <--- ADDED MISSING BLANK SPACE
                $totals['passedIni'],
                $totals['pool'],
                $totals['forFi'],
                $totals['fi'],
                $totals['failedFi'],
                $totals['passedFi'],
                $totals['passedFiCond'],
                $totals['noShow']
            ];

            fputcsv($file, $totalRow);
            fclose($file);
        };

        return response()->stream($callback, 200, $headers);
    }
    public function applicants(Request $request)
    {
        $hasSearch  = $request->filled('search');
        $locationId = $hasSearch
            ? null
            : ($request->location_id ?? Auth::user()?->account_employee?->location_id);

        $searchDate = $request->search_date;

        // 1. Start the query on JobApplication
        $baseQuery = JobApplication::query();

        // 2. Filter by location via the relationship (skipped when searching)
        $baseQuery->whereHas('job_posting.job_requisition', function ($query) use ($locationId) {
            $query->when($locationId, function ($q) use ($locationId) {
                $q->where('location_id', $locationId);
            });

            $query->whereNull('removed_by');
        });
        // 3. CORRECTED: Filter by application date directly on the base table
        if (!empty($searchDate)) {
            // This now correctly targets job_applications.created_at
            $baseQuery->whereDate('created_at', $searchDate);
        }
        // 2. Fetch the paginated applications
        $applications = (clone $baseQuery)->with(['job_posting', 'applicant', 'job_offer', 'user', 'personal_information', 'schedule', 'referral'])
            ->when($request->search, function ($query) use ($request) {
                $searchTerm = '%' . $request->search . '%';
                $query->where(function ($subQuery) use ($searchTerm) {
                    $subQuery->whereHas('user', function ($q) use ($searchTerm) {
                        $q->where('name', 'like', $searchTerm)
                            ->orWhere('email', 'like', $searchTerm);
                    })->orWhereHas('personal_information', function ($q) use ($searchTerm) {
                        $q->where('first_name', 'like', $searchTerm)
                            ->orWhere('last_name', 'like', $searchTerm);
                    });
                });
            })

            ->when($request->job_posting_id, function ($query) use ($request) {
                $query->where('job_posting_id', $request->job_posting_id);
            })
            // B. Apply STATUS filters independently of the text search
            ->when($request->final_status, function ($query) use ($request) {
                if ($request->final_status === 'Sent Documents') {
                    $query->whereIn('final_status', ['Sent Documents', 'Sent Contract']);
                } else {
                    $query->where('final_status', $request->final_status);
                }
            })

            ->when($request->interview_status, function ($query) use ($request) {
                $query->where('interview_status', $request->interview_status);
            })

            ->when($request->statuses == 'For Initial Interview', function ($query) {
                $query->whereNull('interview_status')
                    ->whereNull('final_status')
                    ->where('screening_status', '<>', 'Screened Failed');
            })
            ->when($request->statuses == 'For Final Interview', function ($query) {
                $query->where('interview_status', 'Passed')
                    ->whereNull('final_status');
            })
            ->orderBy('id', 'desc')
            ->paginate(12)
            ->withQueryString();
        // 3. Count today's statuses using the UNFILTERED base query
        $statuses = (clone $baseQuery)
            // ->whereDate('updated_at', now()->toDateString())
            ->selectRaw("
            -- Initial Statuses
            SUM(CASE WHEN interview_status = 'Passed' THEN 1 ELSE 0 END) as initial_passed,
            SUM(CASE WHEN interview_status = 'Failed' THEN 1 ELSE 0 END) as initial_failed,
            
            -- Final Statuses (From Image)
            SUM(CASE WHEN final_status = 'Passed' THEN 1 ELSE 0 END) as final_passed,
            SUM(CASE WHEN final_status = 'Failed' THEN 1 ELSE 0 END) as final_failed,
            SUM(CASE WHEN final_status = 'Withdrawn' THEN 1 ELSE 0 END) as final_withdrawn,
            SUM(CASE WHEN final_status = 'Pooled' THEN 1 ELSE 0 END) as final_pooled,
            SUM(CASE WHEN final_status = 'Sent Job Offer' THEN 1 ELSE 0 END) as final_sent_job_offer,
            SUM(CASE WHEN final_status = 'Accepted Job Offer' THEN 1 ELSE 0 END) as final_accepted_job_offer,
            SUM(CASE WHEN final_status = 'Declined Job Offer' THEN 1 ELSE 0 END) as final_declined_job_offer,
            SUM(CASE WHEN final_status = 'Passed With Condition' THEN 1 ELSE 0 END) as final_passed_with_condition,
            SUM(CASE WHEN final_status = 'Hired' THEN 1 ELSE 0 END) as final_hired,
            SUM(CASE WHEN final_status = 'Rejected' THEN 1 ELSE 0 END) as final_rejected,
            SUM(CASE WHEN final_status = 'No Show' THEN 1 ELSE 0 END) as no_shows,
            SUM(CASE WHEN final_status IN ('Sent Documents', 'Sent Contract') THEN 1 ELSE 0 END) as sent_documents,
            
            
            -- Pipeline Computations
            SUM(CASE WHEN interview_status IS NULL AND final_status IS NULL THEN 1 ELSE 0 END) as remaining_applicants,
            SUM(CASE WHEN interview_status IS NULL AND final_status IS NULL AND screening_status != 'Screened Failed' THEN 1 ELSE 0 END) AS for_initial,
            SUM(CASE WHEN interview_status = 'Passed' AND final_status IS NULL THEN 1 ELSE 0 END) as for_final,
            
            COUNT(id) as total_applicant
        ")
            ->first();

        // started_at
        // start_date
        // foreach ($applications as $key => $value) {
        //     $ae = AccountEmployee::where('user_id', $value['user_id'])
        //         ->where('started_at', 'August 4, 2026')->first();
        //     if ($ae) {
        //         $ae->update([
        //             'started_at' => 'August 3, 2026'
        //         ]);
        //     }
        // }
        return response()->json([
            'data' => $applications,
            'statuses' => [
                'initial_passed' => (int) $statuses->initial_passed,
                'initial_failed' => (int) $statuses->initial_failed,

                // Final Statuses
                'final_passed' => (int) $statuses->final_passed,
                'final_failed' => (int) $statuses->final_failed,
                'final_withdrawn' => (int) $statuses->final_withdrawn,
                'final_pooled' => (int) $statuses->final_pooled,
                'final_sent_job_offer' => (int) $statuses->final_sent_job_offer,
                'final_accepted_job_offer' => (int) $statuses->final_accepted_job_offer,
                'final_declined_job_offer' => (int) $statuses->final_declined_job_offer,
                'final_passed_with_condition' => (int) $statuses->final_passed_with_condition,
                'final_hired' => (int) $statuses->final_hired,
                'final_rejected' => (int) $statuses->final_rejected,
                'no_shows' => (int) $statuses->no_shows,
                'sent_documents' => (int) $statuses->sent_documents,

                // Pipeline
                'for_initial' => (int) $statuses->for_initial,
                'for_final' => (int) $statuses->for_final,
                'remaining_applicants' => (int) $statuses->remaining_applicants,
                'total_applicant' => (int) $statuses->total_applicant,
            ],
            'status' => 'success',
        ], 200);
    }
    public function index()
    {

        $applications = JobApplication::query()->with(['job_posting', 'applicant'])->orderBy('id', 'desc')->paginate();

        return response()->json([
            'data' => $applications,
            'status' => 'success',
        ], 200);
    }


    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        JobApplication::create([
            'user_id' => Auth::id(),
            'job_posting_id' => $request->job_posting_id,
        ]);
        return response()->json([
            'status' => 'success',
        ]);
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {

        // 1. Fetch all applications for this specific job once
        $applications = JobApplication::where('job_posting_id', $id)->with(['job_posting', 'applicant', 'job_offer', 'user'])->get();
        $job_posting = JobPosting::where('id', $id)->with(['job_requisition', 'job_application'])->first();
        return response()->json([
            'job_applications' => $applications,
            'job_posting' => $job_posting
        ], 200);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(JobApplication $jobApplication)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        // 1. Validate incoming data
        $validated = $request->validate([
            'ai_status' => 'string',
            'ai_score' => 'nullable'
        ]);
        $application = JobApplication::findOrFail($id);
        $application->update($validated);
        return response()->json([
            'message' => 'Job application updated successfully.',
            'data' => $application,
        ], 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(JobApplication $jobApplication)
    {
        //
    }
}
