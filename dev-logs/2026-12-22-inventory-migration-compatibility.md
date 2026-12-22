### Phase 4.1: Inventory migration compatibility

- **Timestamp:** 2026-12-22 20:35 +08:00
- **Mode:** Agent
- **Persona(s) Active:** Backend, QA, Tech Lead
- **Files Modified/Created:**
  - `database/migrations/2026_12_22_190000_add_price_to_asset_system_units.php` — validate existing nullable decimal prices and add only when absent.
  - `database/migrations/2026_12_22_201500_add_historical_inventory_fields.php` — preflight both fields on all six tables; add only missing fields.
  - `database/migrations/support/InventoryColumnMigration.php` — share compatibility and rollback tracking outside the migration discovery glob.
  - `tests/Feature/AssetSystemUnitTest.php` — test repeated migration, partial schema rollback, value preservation and incompatible schema rejection.
- **Issues Encountered:** MySQL 1060 when a pending migration attempted to add an existing price column.
- **Resolution:** Compatible columns are retained. Incompatible definitions stop the corresponding migration before it modifies tables. `asset_inventory_migration_columns` records only newly created columns for rollback across processes. Without ownership evidence rollback leaves columns intact, including installations migrated before this patch. Back up newly created columns before rollback; dropping them removes their values and issuance holds.
- **QA Checklist Result:** ✅ SQLite: 23 tests, 531 assertions. ✅ Isolated MySQL 8.3: fresh creation, retries, partial schema, rollback and existing price/JSON preservation. ✅ No live database operations. No changes to application routes, requests, policies, resources, Redux or UI.
- **Next Steps:** Operator to run pending migrations after backup. The live price definition was not inspected or changed.
