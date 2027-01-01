<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // Most suites build admins without an employee profile; AssetInventoryAccessTest covers the department rules.
        config(['asset_inventory.full_departments' => null, 'asset_inventory.liability_departments' => null]);
    }
}
