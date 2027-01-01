<?php

// Department IDs (account_employees.department_id) whose admin-role users may use Asset & Inventory.
// Set a list to null to skip the department check for that ability.
return [
    // Dashboard, Request Asset, Report, every asset category and Device Return.
    'full_departments' => [1, 2],

    // Liability Forms are limited further, to these departments.
    'liability_departments' => [1],
];
