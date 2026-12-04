<?php

namespace App\Services\Account;

use App\Models\Account\AccountEmployee;
use App\Models\User;

class FindDuplicateEmployeeService
{
    public function hasDuplicate(array $details): bool
    {
        $eid = mb_strtolower(trim($details['eid']));
        $email = mb_strtolower(trim($details['employee_email']));

        if (AccountEmployee::query()
            ->whereRaw('LOWER(TRIM(employee_id)) = ?', [$eid])
            ->exists()) {
            return true;
        }

        if (User::query()
            ->whereRaw('LOWER(TRIM(email)) = ?', [$email])
            ->exists()
            || AccountEmployee::query()
                ->whereRaw('LOWER(TRIM(eogs_email)) = ?', [$email])
                ->exists()) {
            return true;
        }

        $normalizedName = $this->normalizeName($details['full_name']);
        if (AccountEmployee::query()
            ->whereHas('user', fn ($query) => $query->whereRaw(
                "LOWER(REPLACE(TRIM(name), ' ', '')) = ?",
                [$normalizedName],
            ))
            ->exists()) {
            return true;
        }

        $nameParts = preg_split('/\s+/u', trim($details['full_name']), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        if ($nameParts === []) {
            return false;
        }

        $singlePartName = count($nameParts) === 1;
        if ($singlePartName) {
            $firstName = $lastName = mb_strtolower($nameParts[0]);
        } else {
            $firstName = mb_strtolower(array_shift($nameParts));
            $lastName = mb_strtolower(array_pop($nameParts));
        }

        $employees = AccountEmployee::query()
            ->whereHas('personal_information', function ($query) use ($firstName, $lastName, $singlePartName) {
                if ($singlePartName) {
                    $query->where(function ($query) use ($firstName) {
                        $query->whereRaw('LOWER(TRIM(first_name)) = ?', [$firstName])
                            ->orWhereRaw('LOWER(TRIM(last_name)) = ?', [$firstName]);
                    });
                    return;
                }

                $query->whereRaw('LOWER(TRIM(first_name)) = ?', [$firstName])
                    ->whereRaw('LOWER(TRIM(last_name)) = ?', [$lastName]);
            })
            ->with('personal_information:user_id,first_name,middle_name,last_name')
            ->get();

        return $employees->contains(function (AccountEmployee $employee) use ($normalizedName) {
            $personalInformation = $employee->personal_information;
            $fullName = implode(' ', array_filter([
                $personalInformation->first_name,
                $personalInformation->middle_name,
                $personalInformation->last_name,
            ]));

            return $this->normalizeName($fullName) === $normalizedName;
        });
    }

    private function normalizeName(string $name): string
    {
        return preg_replace('/\s+/u', '', mb_strtolower(trim($name))) ?? '';
    }
}
