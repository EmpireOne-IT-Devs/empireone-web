### Phase 4: Historical inventory registration

- **Timestamp:** 2026-12-22 20:30 +08:00
- **Mode:** Agent
- **Persona(s) Active:** Backend, Frontend, QA, Tech Lead
- **Files Modified/Created:**
  - `database/migrations/2026_12_22_201500_add_historical_inventory_fields.php` — adds nullable JSON `import_source` and boolean `import_hold` (default false) to devices, monitors, system units, parts, peripherals and other assets. No existing inventory is reclassified.
  - `app/Services/AssetImportClassifier.php` — preserve original account, status, condition, nature, brand, model, purchase date and availability; recognize YJack and device labels.
  - `app/Services/AssetImportRowValidator.php` — shared validation, optional identifiers, one asset per row, non-issuable holds and warnings.
  - `app/Services/AssetImportService.php` — save validated metadata, batch existing identifier lookups, retain transactional duplicate checks including soft-deleted assets.
  - `app/Http/Controllers/API/AssetInventory/AssetImportController.php` — preview holds, warnings and database duplicates.
  - `app/Models/AssetInventory/AssetItemRequest.php`, `app/Services/AssetUsageGuard.php`, `app/Services/PaperLiabilityFormService.php` — protect requests, acknowledgment, edits and paper issuance.
  - `app/Http/Controllers/API/AssetInventory/AssetSystemUnitController.php`, `app/Services/AssetDashboardService.php` — exclude held inventory from available counts.
  - `resources/js/app/redux/asset-import-thunk.js` — detect repeated identifiers across preview batches.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/_components/smart-import-modal.jsx` — separate warning and skipped totals, display holds, submit eligible warnings.
  - `tests/Feature/AssetImportIntegrityTest.php`, `tests/Feature/AssetItemRequestTest.php`, `tests/Feature/AssetSystemUnitTest.php`, `tests/Feature/AssetSiteTest.php`, `tests/Feature/AssetDashboardTest.php`, `tests/Feature/AssetReturnInspectionTest.php` — isolated migration fixtures, revised import tests and issuance protections.
- **Issues Encountered:** The previous validator treated department references as new employee assignments. Existing schemas did not distinguish source status from operational status or support a consistent hold. A row with an explicit employee request initially lacked the hold flag in preview.
- **Resolution:** Preserve source fields separately. Derive holds server-side, keep explicit employee issuance requests in review and reject inconsistent availability. Do not create employee assignments or liability documents.
- **QA Checklist Result:** Import-specific tests passed (39 tests, 860 assertions). Six inventory pages compiled in memory without warnings. Broader regression run not green; see below.
- **Next Steps:** Resolve unrelated regression issues and perform browser verification before deployment. Production migration and import require separate approval.

#### Workbook verification

Both workbooks were read locally. The Excel parser, analysis controller, Redux chunk merging, commit controller and persistence were exercised with SQLite in memory, AI advice disabled, and no production data. Summary rows were excluded. Ready excludes warning rows.

| Sheet | Detected | Ready | With warnings | Skipped | Saved |
|---|---:|---:|---:|---:|---:|
| System Unit | 428 | 34 | 394 | 0 | 428 |
| Monitor | 725 | 34 | 687 | 4 | 721 |
| Laptop | 23 | 1 | 20 | 2 | 21 |
| UPS | 388 | 20 | 364 | 4 | 384 |
| Cellphone | 3 | 0 | 3 | 0 | 3 |
| Headset | 439 | 0 | 424 | 15 | 424 |
| Web Cam | 88 | 0 | 88 | 0 | 88 |
| Other Items | 11 | 0 | 7 | 4 | 7 |
| **Total** | **2,105** | **89** | **1,987** | **29** | **2,076** |

Zero review or invalid rows. 2,076 distinct UUIDs, no requests or liability forms, no failed location/account/hold checks. Each pair below is skipped Excel row → retained Excel row.

- Monitor, duplicate serials: 184→119, 185→120, 699→256, 702→254.
- Laptop, duplicate tags: 22→18, 24→17.
- UPS, duplicate serials: 16→15, 225→224, 254→253, 297→296.
- Headset, duplicate serials: 14→4, 66→61, 79→63, 82→72, 102→101, 144→48, 178→107, 209→208, 238→215, 284→212, 300→141, 307→18, 364→43, 367→167, 440→269.
- Other Items, duplicate serials: 5→4, 6→4, 7→4, 8→4.

#### Compatibility and limitations

- The workbooks route to five categories: laptops and cellphones follow the existing Parts mapping. Devices were exercised separately. The standalone MySQL 8.3 check used synthetic identifiers and models based on workbook row counts and statuses, plus two tagless tablets. All 2,107 saved across six categories, with distinct UUIDs and zero requests/forms. Both database engines retained record counts after migration reversal. The temporary MySQL instance was stopped. The final batched duplicate lookup was rechecked on SQLite, not on MySQL.
- No external identifiers means no reliable repeat-import detection. Database collation and pre-existing records may increase skips. Preview is advisory; commit checks duplicates again. Held records require separate reconciliation; no automatic release is included.
- The wider 99-test run had three issues. The import hold assertion was fixed and passed on rerun. Two unrelated checks remain unresolved: `AssetItemRequestTest::test_paper_asset_returns_apply_category_dispositions_and_restore_stock_only_after_restock` expects `Good` instead of a null device condition, and `test_email_link_returns_to_the_assignees_signing_page_after_login` encountered a Symfony error-rendering parse error. No return, authentication or vendor code was changed.
- QA (changed scope): ✅ plain JavaScript, existing routes/authorization/requests/response contracts, service separation, reversible migration, Axios/Redux boundaries, field errors, navigation/layout, component reuse, naming, loading and error handling, no new destructive UI or unbounded preview list, UUID and site checks. No new route, slice, component or form. Keyboard, responsive layout and focus: Code-level ✅ — requires browser verification. No production migration or import.

#### Deployment and rollback (not executed)

Apply the new migration before enabling the code, after confirming previous inventory migrations are installed. Keep import and issuance paused during deployment. Before rollback, back up all six tables including metadata and reconcile held assets. Removing `import_hold` loses the issuance safeguard; never reopen issuance with unreconciled records. If this migration is in the latest batch, use `php artisan migrate:rollback --path=database/migrations/2026_12_22_201500_add_historical_inventory_fields.php` with the matching code rollback. Otherwise use a reviewed targeted rollback plan. The down migration drops only the two new columns; it neither deletes imported rows nor restores their metadata.
