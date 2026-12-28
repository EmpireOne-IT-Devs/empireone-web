<?php

namespace App\Models\PM;

use App\Models\Account;
use App\Models\Account\AccountEmployee;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PMEvaluation extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'employee_id',
        'location_id',
        'evaluator_id',
        'position',
        'evaluation_type',
        'scores',
        'average_score',
        'decision',
        'supervisor_id',
        'supervisor_user_id',
        'supervisor_name',
        'supervisor_email',
        'supervisor_signature',
        'employee_signature',
        'manager_id',
        'manager_user_id',
        'manager_name',
        'manager_email',
        'manager_signature',
        'hr_user_id',
        'hr_id',
        'hr_first_name',
        'hr_last_name',
        'hr_email',
        'hr_signature',
        'is_supervisor_approved',
        'is_manager_approved',
        'is_hr_approved',
        'evaluation_period',
        'started_at',
        'status',
        'account_id',
        'effective_date'
    ];


    protected $casts = [
        'scores' => 'array',
        'average_score' => 'decimal:2',
        'is_supervisor_approved' => 'boolean',
        'is_manager_approved' => 'boolean',
        'is_hr_approved' => 'boolean',
        'started_at' => 'date',
    ];

    public function employee(): HasOne
    {
        return $this->hasOne(AccountEmployee::class, 'employee_id', 'employee_id')->with(['personal_information']);
    }
    public function account(): HasOne
    {
        return $this->hasOne(Account::class, 'id', 'account_id');
    }
}
