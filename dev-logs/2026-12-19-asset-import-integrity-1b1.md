### Phase 1B-1: Import validation and status mapping

- **Timestamp:** 2026-12-19 05:40 +08:00
- **Mode:** Agent
- **Persona(s) Active:** Backend, Frontend, QA
- **Files Modified/Created:**
  - `app/Services/AssetImportRowValidator.php` — Added server-side per-category row validation, assignment-review gates, and report-only Excel row validation.
  - `app/Services/AssetImportClassifier.php` — Added per-category status mappings and validation errors for unknown status, condition, nature, and date values.
  - `app/Services/AssetImportService.php` — Added row-isolated import handling, duplicate checks within supported transactions, unique-index conflict handling, and row reports.
  - `app/Http/Controllers/API/AssetInventory/AssetImportController.php` — Added analyze/commit row structure validation and row/category metadata.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/_lib/excel-utils.js` — Preserved original spreadsheet row numbers.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/_components/smart-import-modal.jsx` — Displays row results and reasons; carries source row as report metadata.
  - `resources/js/app/redux/asset-import-thunk.js` — Preserved per-row reports across request chunks.
  - `tests/Feature/AssetImportIntegrityTest.php` — Added focused import validation, mapping, identifier, assignment and reporting tests.
  - `tests/Feature/AssetSiteTest.php` — Marked the batch import fixture as Stock to retain its site/location test purpose under the approved non-stock review rule.
  - `dev-logs/2026-12-19-asset-import-integrity-1b1.md` — Recorded implementation and QA.
- **Issues Encountered:** MySQL asset tables use MyISAM, which does not support transactions/savepoints. The service uses row transactions only for transaction-capable engines and relies on existing unique indexes for MyISAM concurrency conflicts.
- **Resolution:** Duplicate checks run inside supported per-row transactions. Unique-index conflicts are reported as duplicates; other row insert errors are logged and reported without stopping later rows.
- **QA Checklist Result:** Focused ✅ All pass: AssetImportIntegrityTest (5 tests, 49 assertions); AssetSiteTest (14 tests, 269 assertions); isolated legacy import tests (3 tests, 24 assertions); changed PHP syntax and frontend JS/JSX parsing. No migration or production data changes.
- **Next Steps:** Step 1B-2 will protect UUID ownership across the five asset models that currently accept UUID mass assignment, with tests for all six asset categories. Awaiting separate approval.

### Step 1B-2: Protect asset UUIDs

- **Timestamp:** 2026-12-21 15:18 +08:00
- **Mode:** Agent
- **Persona(s) Active:** Backend, QA
- **Files Modified/Created:**
  - `app/Models/AssetInventory/AssetDevice.php` — Removed UUID mass assignment; UUIDs are generated on creation and retained on update.
  - `app/Models/AssetInventory/AssetMonitor.php` — Removed UUID mass assignment; UUIDs are generated on creation and retained on update.
  - `app/Models/AssetInventory/AssetPart.php` — Removed UUID mass assignment; UUIDs are generated on creation and retained on update.
  - `app/Models/AssetInventory/AssetPeripheral.php` — Removed UUID mass assignment; UUIDs are generated on creation and retained on update.
  - `app/Models/AssetInventory/AssetOtherAsset.php` — Removed UUID mass assignment; UUIDs are generated on creation and retained on update.
  - `app/Models/AssetInventory/AssetSystemUnit.php` — Verified UUID was already non-mass-assignable; hardened creation and update hooks to enforce backend ownership.
  - `tests/Feature/AssetImportIntegrityTest.php` — Added all-six-category checks for forged create/update UUIDs and direct UUID mutation.
- **Issues Encountered:** None.
- **Resolution:** Not applicable.
- **QA Checklist Result:** ✅ AssetImportIntegrityTest (6 tests, 79 assertions); ✅ AssetSiteTest (14 tests, 269 assertions); ✅ PHP syntax checks for all changed PHP files. No migrations or production records were changed. Frontend and browser checks are not applicable; no frontend code changed.
- **Next Steps:** Step 1B-3 device-only import row validation, pending separate approval.

### Step 1B-3: Isolate device import row failures

- **Timestamp:** 2026-12-21 15:45 +08:00
- **Mode:** Agent
- **Persona(s) Active:** Backend, QA
- **Files Modified/Created:**
  - `app/Http/Requests/AssetInventory/ImportAssetDevicesRequest.php` — Kept batch-level Site and row-count validation; row data now reaches server-side validation individually.
  - `app/Services/AssetDeviceImportService.php` — Reused the shared import service for per-row validation, duplicate handling, and reporting; malformed row shapes are isolated.
  - `app/Services/AssetImportRowValidator.php` — Validated and retained legacy device `site` text as descriptive data; linked Site and Location remain derived from the batch Site.
  - `tests/Feature/AssetImportIntegrityTest.php` — Added mixed valid, invalid, duplicate, and site-ownership coverage.
  - `tests/Feature/AssetSiteTest.php` — Marked valid legacy device fixtures as Stock and verified mixed-row reporting through the API.
- **Issues Encountered:** The shared validator previously filtered legacy device `site` text that the legacy importer preserved.
- **Resolution:** Added validation for that descriptive text without accepting spreadsheet Site/Location IDs or allowing them to override batch Site ownership.
- **QA Checklist Result:** ✅ AssetImportIntegrityTest (7 tests, 89 assertions); ✅ AssetSiteTest (14 tests, 281 assertions); ✅ PHP syntax checks for all five changed PHP files. No migrations or production records were changed. Frontend and browser checks are not applicable; no frontend code changed.
- **Next Steps:** Step 1B-4 will minimize data sent to AI classification, pending separate approval.

### Step 1B-4: Minimize AI classification data

- **Timestamp:** 2026-12-21 15:48 +08:00
- **Mode:** Agent
- **Persona(s) Active:** Backend, QA
- **Files Modified/Created:**
  - `app/Services/AssetImportAiAdvisor.php` — Projects candidate rows to approved classification fields, caps text length, and sends only stock/identifier-presence flags for excluded fields.
  - `tests/Feature/AssetImportIntegrityTest.php` — Verifies the outgoing fake AI request excludes account values, employee details, asset identifiers, remarks, and source row metadata while returning the AI suggestion.
- **Issues Encountered:** None.
- **Resolution:** Not applicable.
- **QA Checklist Result:** ✅ AssetImportIntegrityTest (8 tests, 102 assertions); ✅ PHP syntax checks for the advisor and test. The AI request was intercepted with an HTTP fake; no external AI service, migration, or production data was used.
- **Next Steps:** Step 1B-5 final import verification is pending separate approval.

### Step 1B-5: Final import verification

- **Timestamp:** 2026-12-21 15:51 +08:00
- **Mode:** Agent
- **Persona(s) Active:** QA, Backend
- **Files Modified/Created:**
  - `dev-logs/2026-12-19-asset-import-integrity-1b1.md` — Recorded final verification results.
- **Issues Encountered:** None.
- **Resolution:** Not applicable.
- **QA Checklist Result:** ✅ AssetImportIntegrityTest (8 tests, 102 assertions); ✅ AssetSiteTest (14 tests, 281 assertions); ✅ PHP syntax checks for all 15 Phase 1B PHP files. No failures or skips in the focused suites. Excluded module tests were not run or modified; no migrations or production records were changed.
- **Next Steps:** Phase 1B complete. Phase 1C requires separate authorization.
