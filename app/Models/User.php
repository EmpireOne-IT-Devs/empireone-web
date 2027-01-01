<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;

use App\Models\Account\AccountContract;
use App\Models\Account\AccountDocument;
use App\Models\Account\AccountEmployee;
use App\Models\Account\AccountEmployeeAllowance;
use App\Models\Account\AccountPersonalInformation;
use App\Models\Account\AccountSkills;
use App\Models\Account\AccountWorkingExperience;
use App\Models\ER\ERLeader;
use App\Models\ER\ERPerformanceEvaluationForm;
use App\Models\ER\ERSubordinate;
use App\Models\Engagement\EngagementRewardChallengeParticipant;
use App\Models\Jobs\JobApplication;
use App\Models\Jobs\JobOffer;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable, HasApiTokens;

    // Role constants
    public const ROLE_ADMIN = 1;
    public const ROLE_EMPLOYEE = 2;
    public const ROLE_APPLICANT = 3;

    private int|false|null $assetDepartmentId = false;

    private ?bool $assetRequestLeader = null;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'avatar',
        'google_id'
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => 'integer',
        ];
    }

    public function evaluations(): HasMany
    {
        return $this->hasMany(ERPerformanceEvaluationForm::class, 'user_id', 'id')->with(['section1s', 'section2s', 'supervisor']);
    }
    public function files(): HasMany
    {
        return $this->hasMany(AccountDocument::class, 'user_id', 'id');
    }
    public function subordinate(): HasOne
    {
        return $this->hasOne(ERSubordinate::class, 'subordinate_id', 'id')->with(['leader']);
    }
    public function allowances(): HasMany
    {
        return $this->hasMany(AccountEmployeeAllowance::class, 'user_id', 'id');
    }
    public function leader(): HasOne
    {
        return $this->hasOne(ERLeader::class, 'user_id', 'id')->with(['subordinates']);
    }
    public function department()
    {
        return $this->belongsTo(Department::class);
    }
    public function personal_information(): HasOne
    {
        return $this->hasOne(AccountPersonalInformation::class, 'user_id', 'id');
    }
    public function account_employee(): HasOne
    {
        return $this->hasOne(AccountEmployee::class, 'user_id', 'id')->with(['account', 'site', 'department', 'er_leader', 'department_manager']);
    }

    public function hasAssetInventoryAccess(): bool
    {
        return $this->inAssetDepartments(config('asset_inventory.full_departments'));
    }

    public function canManageLiabilityForms(): bool
    {
        return $this->inAssetDepartments(config('asset_inventory.liability_departments'));
    }

    public function isAssetRequestLeader(): bool
    {
        return $this->assetRequestLeader ??= ERLeader::query()->where('user_id', $this->getKey())->exists();
    }

    public function canUseAssetRequests(): bool
    {
        return $this->hasAssetInventoryAccess() || $this->isAssetRequestLeader();
    }

    public function assetArea(): string
    {
        return $this->role === self::ROLE_ADMIN ? 'administrator' : 'employee';
    }

    private function inAssetDepartments(?array $departments): bool
    {
        // A null list skips the department check and falls back to the admin role.
        if ($departments === null) {
            return $this->role === self::ROLE_ADMIN;
        }
        if (! in_array($this->role, [self::ROLE_ADMIN, self::ROLE_EMPLOYEE], true)) {
            return false;
        }
        // Resolved once per request; reuses the profile when it is already loaded (same record the sidebar reads).
        if ($this->assetDepartmentId === false) {
            $departmentId = $this->relationLoaded('account_employee')
                ? $this->account_employee?->department_id
                : $this->account_employee()->toBase()->value('department_id');
            $this->assetDepartmentId = $departmentId === null ? null : (int) $departmentId;
        }

        return in_array($this->assetDepartmentId, $departments, true);
    }
    public function documents(): HasMany
    {
        return $this->hasMany(AccountDocument::class);
    }
    public function working_experience(): HasMany
    {
        return $this->hasMany(AccountWorkingExperience::class);
    }
    public function skills(): HasMany
    {
        return $this->hasMany(AccountSkills::class);
    }

    public function challengeParticipations(): HasMany
    {
        return $this->hasMany(EngagementRewardChallengeParticipant::class, 'user_id', 'id');
    }

    public function cover_letter(): HasOne
    {
        return $this->hasOne(AccountDocument::class, 'user_id', 'id')->where('type', 'Cover Letter');
    }
    public function resume(): HasOne
    {
        return $this->hasOne(AccountDocument::class, 'user_id', 'id')->where('type', 'Resume');
    }
    public function salary(): HasOne
    {
        return $this->hasOne(JobOffer::class, 'user_id', 'id')->where('status', 'Accepted Job Offer');
    }
    public function account_contract(): HasOne
    {
        return $this->hasOne(AccountContract::class, 'user_id', 'id');
    }
    public function job_offer(): HasOne
    {
        return $this->hasOne(JobOffer::class, 'user_id', 'id')->with(['allowances', 'job_application'])->orderBy('id', 'desc');
    }
    public function application(): HasOne
    {
        return $this->hasOne(JobApplication::class, 'user_id', 'id')->orderBy('id', 'desc');
    }
    public function is_passed(): HasOne
    {
        return $this->hasOne(JobApplication::class, 'user_id', 'id')
            ->where(function ($query) {
                $query->where([
                    ['final_status', 'Accepted Job Offer'],
                    ['interview_status', 'Passed'],
                    ['screening_status', 'Screened Passed'],
                ]);
                // ->orWhere([
                //     ['final_status', 'Passed'],
                //     ['interview_status', 'Passed'],
                //     ['screening_status', 'Accepted Job Offer'],
                // ]);
                // ->orWhere([
                //     ['final_status', 'Passed'],
                //     ['interview_status', 'Passed'],
                //     ['screening_status', 'Hired'],
                // ]);
            })
            ->orderBy('id', 'desc')
            ->with(['job_posting']);
    }
    public function is_has_documents(): HasOne
    {
        return $this->hasOne(JobApplication::class, 'user_id', 'id')
            ->whereIn('final_status', [
                'Sent Documents',
                'Sent Contract',
                'Sent Job Offer',
            ])
            ->orderBy('id', 'desc')
            ->with(['job_posting','job_offer']);
    }
}
