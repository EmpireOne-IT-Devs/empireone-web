<?php

namespace App\Models\ER;

use App\Models\Account\AccountEmployee;
use App\Models\Account\AccountPersonalInformation;
use App\Models\Location;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ERLeader extends Model
{
    protected $fillable = [
        'user_id',
        'location_id',
    ];

    protected function hasManyLeaderOrManager(Builder $query): HasMany
    {
        return new class($query, $this, 'account_employees.e_r_leader_id', 'id') extends HasMany
        {
            public function addConstraints()
            {
                if (static::$constraints) {
                    $parentKey = $this->getParentKey();
                    $this->query->where(function ($q) use ($parentKey) {
                        $q->where($this->foreignKey, '=', $parentKey)
                            ->orWhere($this->related->qualifyColumn('department_manager_id'), '=', $parentKey);
                    });
                }
            }

            public function addEagerConstraints(array $models)
            {
                $keys = $this->getKeys($models, $this->localKey);
                $this->query->where(function ($q) use ($keys) {
                    $q->whereIn($this->foreignKey, $keys)
                        ->orWhereIn($this->related->qualifyColumn('department_manager_id'), $keys);
                });
            }

            public function match(array $models, Collection $results, $relation)
            {
                $dictionary = [];

                foreach ($results as $result) {
                    if (!is_null($result->e_r_leader_id)) {
                        $dictionary[$result->e_r_leader_id][$result->getKey()] = $result;
                    }
                    if (!is_null($result->department_manager_id)) {
                        $dictionary[$result->department_manager_id][$result->getKey()] = $result;
                    }
                }

                foreach ($models as $model) {
                    $key = $model->getAttribute($this->localKey);
                    if (isset($dictionary[$key])) {
                        $model->setRelation(
                            $relation,
                            $this->related->newCollection(array_values($dictionary[$key]))
                        );
                    }
                }

                return $models;
            }

            public function getRelationExistenceQuery(Builder $query, Builder $parentQuery, $columns = ['*'])
            {
                if ($query->getQuery()->from == $parentQuery->getQuery()->from) {
                    return $this->getRelationExistenceQueryForSelfRelation($query, $parentQuery, $columns);
                }

                return $query->select($columns)->where(function ($q) {
                    $q->whereColumn($this->getQualifiedParentKeyName(), '=', $this->foreignKey)
                        ->orWhereColumn($this->getQualifiedParentKeyName(), '=', $this->related->qualifyColumn('department_manager_id'));
                });
            }
        };
    }

    public function subordinates(): HasMany
    {
        $instance = $this->newRelatedInstance(AccountEmployee::class);

        return $this->hasManyLeaderOrManager($instance->newQuery())
            ->with(['personal_information', 'department', 'department_manager', 'er_leader', 'account']);
    }

    public function subordinates_completion(): HasMany
    {
        $instance = $this->newRelatedInstance(AccountEmployee::class);

        return $this->hasManyLeaderOrManager($instance->newQuery())
            ->select([
                'id',
                'user_id',
                'e_r_leader_id',
                'location_id',
                'site_id',
                'signature',
                'department_manager_id',
                'employee_id',
                'department_id',
                'account_id',
                'position',
                'eogs_email',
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
        return $this->subordinates()->count();
    }

    public function leader(): int
    {
        return $this->hasMany(AccountEmployee::class, 'user_id', 'user_id')->count();
    }
}
