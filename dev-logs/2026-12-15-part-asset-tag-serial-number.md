### Phase 1: Add optional Part asset identifiers

- **Timestamp:** 2026-12-15 21:58
- **Mode:** Agent
- **Persona(s) Active:** 🏗️ Tech Lead + 🖥️ Frontend + 🧪 QA
- **Files Modified/Created:**
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/parts_and_accessories/sections/create-part-section.jsx` — Added Asset Tag and Serial Number inputs, edit initialization, and field-level API validation mapping.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/parts_and_accessories/page.jsx` — Sends both identifiers; generates the existing `PT-...` asset tag when the optional new-part field is blank.
  - `dev-logs/2026-12-15-part-asset-tag-serial-number.md` — Recorded implementation and QA results.
- **Issues Encountered:** None.
- **Resolution:** Kept the API-required asset tag behavior by retaining automatic generation when a new part's tag is omitted. Serial Number remains optional and is sent as `null` when blank.
- **QA Checklist Result:** ✅ JSX parsing passed for both changed files. ✅ `php artisan test --filter=AssetInventoryCrudTest` passed (10 tests, 140 assertions). ✅ Existing API contract supports nullable serial numbers and required asset tags. ✅ Both fields are mapped to their correct inline validation errors. ✅ Existing Modal, Input, loading/submitting feedback, and responsive form layout are reused. Code-level ✅ keyboard/focus/responsive behavior preserved; requires browser verification. Browser verification was not performed.
- **Next Steps:** None.
