### Phase 8: Show unavailable inventory in item request search

- **Timestamp:** 2026-12-23 20:57 PHT
- **Mode:** Agent
- **Persona(s) Active:** Backend, Frontend, UI/UX, QA
- **Files Modified/Created:**
  - `app/Services/AssetItemRequestService.php` — search all six categories, rank eligible items before limiting, return restrictions and recheck at submission.
  - `app/Services/AssetUsageGuard.php` — classify request status using reservations, liabilities, stock and return state.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/item_request/sections/create-item-req-section.jsx` — status badges and dismissible restriction warnings without selecting blocked inventory.
  - `tests/Feature/AssetItemRequestTest.php` — cover partial matching, issued and reserved results, holds, defective items, blocked requests and result ordering.
- **Issues Encountered:** Boston matched one held System Unit. The previous lookup searched only digitally requestable categories and excluded unavailable items.
- **Resolution:** Search includes System Units, without expanding digital issuance beyond supported categories. Unrestricted System Units indicate paper form only. Existing Redux request IDs and Axios cancellation already protect against stale results.
- **QA Checklist Result:** 10 tests / 261 assertions passed; page compiled without warnings. Redux rapid typing, cancellation and stale response checks passed. Read-only MySQL checks for B, Bos, Bosto and Boston returned 20, 20, 1 and 1 options. Keyboard, focus and responsive behavior require browser verification.
- **Next Steps:** Verify the dropdown and warning in an authenticated browser. No migration, reimport or live inventory updates.
