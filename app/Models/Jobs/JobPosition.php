<?php

namespace App\Models\Jobs;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class JobPosition extends Model
{
    protected $fillable = [
        'title',
        'department_id',
    ];

    public function job_requisition(): HasOne
    {
        return $this->hasOne(JobRequisition::class, 'title', 'title')
            ->with(['job_posting']);
    }

    public function job_requisitions(): HasMany
    {
        return $this->hasMany(JobRequisition::class, 'department_id', 'department_id')
            ->whereIn('id', function ($query) {
                $query->selectRaw('MIN(id)')
                    ->from('job_requisitions')
                    ->groupBy('account_id');
            });
    }
}
