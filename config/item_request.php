<?php

$approver = env('ITEM_REQUEST_APPROVER_EMAIL');

return [
    // Step keys are stored on existing requests, so only the labels may be renamed.
    'steps' => [
        'department_head' => ['label' => 'Department Head', 'description' => 'Confirms the request is needed for the role', 'email' => $approver],
        'asset_custodian' => ['label' => 'Site Director', 'description' => 'Reviews and endorses the request for the site', 'email' => $approver],
        'general_manager' => ['label' => 'Site IT Manager', 'description' => 'Final sign-off to release the item', 'email' => $approver],
    ],
    'types' => ['New Assignment', 'Replacement', 'Temporary Loan', 'Return & Reassign'],
    'priorities' => ['Low', 'Normal', 'High', 'Urgent'],
];
