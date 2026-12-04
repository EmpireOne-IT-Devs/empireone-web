<?php

namespace App\Models\ER;

use App\Models\Account\AccountEmployee;
use App\Models\Account\AccountPersonalInformation;
use App\Models\Location;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ERLeader extends Model
{
    protected $fillable = [
        'user_id',
        'location_id',
    ];

    public function subordinates(): HasMany
    {
        return $this->hasMany(AccountEmployee::class, 'e_r_leader_id', 'id')
            ->with(['personal_information', 'department', 'department_manager', 'er_leader']);
    }

    public function subordinates_completion(): HasMany
    {
        return $this->hasMany(AccountEmployee::class, 'e_r_leader_id', 'id')
            ->select([
                'id',
                'user_id',
                'e_r_leader_id',
                'employee_id',
                'department_id',
                'account_id',
                'position',
                'eogs_email',
                'department_manager_id',
            ])
            ->selectRaw("CASE WHEN signature IS NOT NULL AND signature != '' THEN 1 ELSE 0 END as has_signature")
            ->with(['personal_information:id,user_id,first_name,last_name,contact']);
    }

    public function user(): HasOne
    {
        return $this->hasOne(User::class, 'id', 'user_id')->with(['personal_information', 'account_employee']);
    }

    public function employee(): HasOne
    {
        return $this->hasOne(AccountEmployee::class, 'user_id', 'user_id')->with(['personal_information', 'department', 'department_manager']);
    }

    public function location(): HasOne
    {
        return $this->hasOne(Location::class, 'id', 'location_id');
    }

    public function second_level_manager()
    {
        return $this->hasOne(AccountEmployee::class, 'user_id', 'user_id')->with(['personal_information']);
    }

    public function personal_information(): HasOne
    {
        return $this->hasOne(AccountPersonalInformation::class, 'user_id', 'user_id');
    }

    public function member_handled(): int
    {
        return $this->hasMany(ERSubordinate::class, 'er_leader_id', 'id')->count();
    }

    public function leader(): int
    {
        return $this->hasMany(AccountEmployee::class, 'user_id', 'user_id')->count();
    }
}
