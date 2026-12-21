### Phase 1C-1: Backend dashboard valuation correction and regression tests

- **Timestamp:** 2026-12-21 18:28 +08:00
- **Mode:** Agent
- **Persona(s) Active:** ⚙️ Backend + 🧪 QA + 🏗️ Tech Lead
- **Files Modified/Created:**
  - `app/Services/AssetDashboardService.php` — Ledger-aware ownership valuation. Owned units are split into mutually exclusive classes: disposal, then inspection, then assigned/issued, then attention, then available. Stock ownership is quantity + held + pending inspection + pending disposal. Adds missing-price, priced-unit and legacy System Unit reporting. Adds a Peripherals repair alert for `Defective` and `For Repair`.
  - `tests/Feature/AssetDashboardTest.php` — Loads the existing ledger migrations in memory. Covers issuance, returns, disposal, assignment markers, legacy System Units, missing versus zero prices, defective stock and an unavailable ledger.
  - `dev-logs/2026-12-21-asset-dashboard-valuation-1c.md` — This log.
- **Calculation summary:**
  - The ledger subquery groups by `(asset_category, asset_id)` and counts:
    - held: form `Acknowledged` with no return
    - `Pending Inspection` returns
    - `For Disposal` returns

    `Restocked` returns are ignored because restocked units are already back in quantity. Reservations are ignored because they never leave stock.
  - Individual assets always count as 1 owned unit, so repeated historical issuances never double-count them.
  - Individual assignments can be indicated by status, availability or a recipient without an active issuance. For Other Assets, `Assigned` is sufficient even with no named holder; the placeholder `Available` alone is not. Open returns take priority.
  - Legacy System Unit: status `Assigned` and no held issuance. Read-only classification; records stay unchanged.
  - Category `value` is null when units exist but none are priced, and stays null for System Units. An explicit price of 0 counts as priced.
  - Existing fields are preserved. New top-level fields: `issuedStockValue`, `unassignedValue`, `pendingInspectionValue`, `pendingDisposalValue`, `ownedUnits`, `pricedUnits`, `legacyAssigned`. New category fields: `owned`, `issued`, `pendingInspection`, `pendingDisposal`, `attention`, `missingPrices`, `legacyAssigned`.
  - If the return ledger is not ready, the dashboard reports HTTP 409 rather than treating unverified issuance and return counts as zero.
- **Before → after (local MySQL, read-only, 0 write queries):**
  - value ₱1,001 → ₱1,001
  - missingPrices 960 → 961
  - 961 previously counted units → 962 owned units, including 1 issued unpriced peripheral. Existing category `count` fields retain their original meaning.
  - 369 assigned System Units: 2 held and 367 legacy assignments, verified independently with a read-only query.
  - issued peripherals (new) 1
  - peripherals value 0 → null
  - new alert "Peripherals: needs attention" (1)
- **Issues Encountered:** A focused regression initially reported 0 assigned Other Assets instead of 1 for an `Assigned` record without a holder or issuance.
- **Resolution:** Recognize status-only assignments and the corresponding monitor/device markers in the dashboard query. Verify that a pending return still overrides an assignment marker. No lifecycle or inventory records were changed.
- **QA Checklist Result:**
  - ✅ AssetDashboardTest: 8 passed. AssetImportIntegrityTest, AssetSiteTest and AssetReturnInspectionTest: 28 passed. Combined: 36 passed, 630 assertions on isolated SQLite.
  - ✅ `php -l` passed for both PHP files. Local MySQL SELECT-only checks reconciled owned units, missing prices, financial classes and the legacy count.
  - No migrations, routes, Redux, frontend or excluded-module changes. No records modified.
- **Known interim limitation:** The unchanged frontend still uses on-hand counts and says "Excludes issued stock"; it does not yet display the new ownership totals.
- **Next Steps:** Phase 1C-2 frontend presentation was completed after 1C-1. Phase 1C-3 final verification is completed in this phase entry.

### Phase 1C-2: Dashboard ownership and valuation presentation

- **Timestamp:** 2026-12-21 18:32 +08:00
- **Mode:** Agent
- **Persona(s) Active:** 🖥️ Frontend + 🎨 UI/UX + 🏗️ Tech Lead
- **Files Modified/Created:**
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/dashboard/sections/card-section.jsx` — Displays ownership-based card totals, issued counts for stock categories and legacy assigned System Unit counts.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/dashboard/sections/statistic-card-section.jsx` — Uses `ownedUnits` for distribution totals, displays issued stock, pending inspection and pending disposal values, and removes the old unavailable issued-stock placeholder.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/dashboard/sections/total-asset-card-section.jsx` — Replaces "Excludes issued stock" with company-owned lifecycle language and shows owned units alongside missing prices.
- **Issues Encountered:** The first frontend pass removed an icon import still used by the Recorded Values card.
- **Resolution:** Restored `Wallet` to `statistic-card-section.jsx`.
- **QA Checklist Result:** Frontend JSX is covered by the final Vite production build. Exact frontend accessibility/browser behavior remains browser-verification only.
- **Next Steps:** 1C-3 final build and regression verification.

### Phase 1C-3: Full Phase 1C final verification

- **Timestamp:** 2026-12-21 18:32 +08:00
- **Mode:** Agent
- **Persona(s) Active:** 🧪 QA + 🏗️ Tech Lead
- **Files Modified/Created:**
  - No additional implementation files.
- **Issues Encountered:** None in final backend or production-build verification.
- **Resolution:** Full Phase 1C is complete.
- **QA Checklist Result:**
  - ✅ AssetDashboardTest and relevant lifecycle suites: 36 tests passed, 630 assertions.
  - ✅ PHP syntax: passed.
  - ✅ Vite production build: passed.
  - ✅ No migrations or existing records modified.
  - ✅ No routes, Redux, Item Request, Purchase Request or Liability Form changes.
- **Next Steps:** Phase 1C complete. Phase 2 and additional modules are unchanged and not started.
