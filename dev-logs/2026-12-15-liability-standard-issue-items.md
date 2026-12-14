### Phase 1: Liability Form automatic ID rows and hiding empty rows

- **Timestamp:** 2026-12-15 02:20 +08:00
- **Mode:** Agent
- **Persona(s) Active:** Tech Lead, Backend, Frontend, QA
- **Files Modified/Created:**
  - `app/Services/AssetLiabilityFormService.php` — Added `withStandardItems()`; digital forms now store an ID & Lanyard row for every employee and an Access Badge/RFID row for leaders (a record in `e_r_leaders`).
  - `app/Services/PaperLiabilityFormService.php` — Paper records store the same automatic rows after the inventory assets.
  - `database/migrations/2026_12_15_000000_add_standard_issue_items_to_asset_liability_forms.php` — Adds the missing rows to every existing form using current leader status; `down()` removes only the rows it added (marked `backfilled`).
  - `resources/js/app/pages/acknowledgment/liability_form/sections/accountability-template.js` — The asset table (screen and PDF) lists only asset types the employee holds.
  - `tests/Feature/AssetItemRequestTest.php` — Added `user_id` to the test `e_r_leaders` table; covered the automatic rows on digital and paper forms, acknowledgment with the extra rows, and the migration up/down.
- **Issues Encountered:** The full feature file still has one unrelated failure: `email link returns to the assignees signing page after login` (its in-memory schema omits `account_personal_information`). It failed the same way before this phase. The shared browser page was offline.
- **Resolution:** Left the unrelated test untouched. The migration was written but not run; the user runs `php artisan migrate` to update existing forms.
- **QA Checklist Result:** ✅ Plain JavaScript; ✅ no route, controller, Form Request, Resource or Redux changes needed; ✅ existing policies unchanged; ✅ migration has a working `down()`; ✅ logic lives in the service classes; ✅ no duplicate row when the issued asset is itself an ID & Lanyard or Access Badge; ✅ inventory asset stays first so the acknowledgment check is unaffected; ✅ feature file: 48 passed, 1 unrelated pre-existing failure; ✅ template output checked with sample data (employee, leader, form not yet migrated); ✅ PHP and template syntax checks passed; ✅ no guarded commands run. Code-level ✅ — browser verification required for the table layout on screen and in the PDF.
- **Next Steps:** Run `php artisan migrate`, then open an existing Liability Form and its PDF to confirm the rows.

### Phase 2: Fill in the automatic Liability Form rows

- **Timestamp:** 2026-12-15 02:22 +08:00
- **Mode:** Agent
- **Persona(s) Active:** Tech Lead, Frontend, QA
- **Files Modified/Created:**
  - `resources/js/app/pages/acknowledgment/liability_form/sections/accountability-template.js` — Automatic rows (`standardIssue`) now show the employee number as the serial number, "Standard issue" in Remarks, and "N/A" in the other columns, on screen and in the PDF.
- **Issues Encountered:** The automatic rows displayed "—" in every column because no values are stored for them. The shared browser page was offline.
- **Resolution:** Filled the values at display time, so no saved data or migration changed and every form picks it up, including rows added by the migration. Inventory rows keep their real values.
- **QA Checklist Result:** ✅ Plain JavaScript; ✅ no backend, Redux or `_components` changes; ✅ template loaded and exercised with sample data: employee, leader with migrated rows, and an inventory ID card that keeps its own values; ✅ no guarded commands run. Code-level ✅ — browser verification required for the table on screen and in the PDF.
- **Next Steps:** Reload a Liability Form and its PDF to confirm the two rows.
