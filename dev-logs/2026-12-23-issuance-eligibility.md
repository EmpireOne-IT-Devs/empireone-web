### Phase 7: Automatic issuance eligibility

- **Timestamp:** 2026-12-23 19:26 local
- **Mode:** Agent
- **Persona(s) Active:** Backend, QA, Tech Lead
- **Files Modified/Created:**
  - `app/Services/AssetImportClassifier.php` — recognize serviceable rows with a blank account, preserving literal N/A restrictions.
  - `app/Services/AssetUsageGuard.php` — evaluate current stock, assignment, source metadata and outstanding liability/return records for historical account holds.
  - `app/Models/AssetInventory/AssetItemRequest.php` — apply the same rule to digital request availability and acknowledgment.
  - `app/Services/PaperLiabilityFormService.php` — explain blocked paper issuance.
  - `app/Http/Controllers/API/AssetInventory/AssetSystemUnitController.php` — count eligible system units consistently.
  - `tests/Feature/AssetImportIntegrityTest.php`, `tests/Feature/AssetItemRequestTest.php` — cover all six categories, cleared accounts, repeat issuance, returns and disposal.
- **Issues Encountered:** A historical account hold could remain after the current account was cleared. The supplied workbook lists Admin for SCLAP01; the screenshot shows no current account.
- **Resolution:** Evaluate qualifying historical holds at issuance time without changing stored history. Preserve holds with missing source evidence, historical notes, assignment indicators, unresolved liabilities or unsafe conditions. No release button, migration or production update.
- **QA Checklist Result:** Scoped backend checks passed: 36 tests, 866 assertions on SQLite. Two-workbook replay: 2,076 saved, 29 duplicate skips, no review or invalid rows. No UI, routes, authorization, Redux or schema changes. Live inventory and MySQL not tested in this phase.
- **Next Steps:** Retry the existing liability form after deployment. No reimport needed.

### Phase 7.1: Cleared account with historical Assigned availability

- **Timestamp:** 2026-12-23 20:26 local
- **Mode:** Agent
- **Persona(s) Active:** Backend, QA, Tech Lead
- **Files Modified/Created:**
  - `app/Services/AssetUsageGuard.php` — recognize a historical Assigned marker after a named account has cleared; retain current status, quantity, assignment, liability and return checks.
  - `app/Services/PaperLiabilityFormService.php` — identify untagged items by serial and explain active account and availability restrictions.
  - `tests/Feature/AssetItemRequestTest.php`, `tests/Feature/AssetImportIntegrityTest.php` — reproduce historical Assigned availability across categories and test paper issuance after clearance.
- **Issues Encountered:** SCLAP01 had a blank current account but historical Assigned availability. The previous regression fixture used null. A second System Unit still had a current account.
- **Resolution:** Corrected the shared paper and digital eligibility check. No migration, reimport, or inventory write. Existing import validation remains intact for unresolved assignments.
- **QA Checklist Result:** The updated laptop fixture failed before the fix and passed afterward. 36 tests, 867 assertions on isolated SQLite. Read-only MySQL 8.3 checks confirmed the actual laptop passes both eligibility checks and the other unit remains blocked. No UI, route, authentication, or schema changes.
- **Next Steps:** Retry the paper form for the laptop only. Verify the other unit's account return separately.
