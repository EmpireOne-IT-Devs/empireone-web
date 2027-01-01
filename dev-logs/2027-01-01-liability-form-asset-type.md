### Phase 1: Liability form Asset Type label fix

- **Timestamp:** 2027-01-01 20:45
- **Mode:** Agent
- **Persona(s) Active:** 🖥️ Frontend + ⚙️ Backend
- **Files Modified/Created:**
  - `resources/js/app/pages/acknowledgment/liability_form/sections/accountability-template.js` — Added `assetTypeLabel` if/else: monitors → "Monitor", system units → "System Unit", other equipment → recorded type (Webcam, Keyboard, …), else "Other Equipment". Display-only, used by both the on-screen form and the PDF.
  - `app/Http/Resources/AssetInventory/AssetLiabilityFormResource.php` — Exposes `assetCategory` (from the linked item request) on detail responses for digital forms.
  - `app/Http/Controllers/API/AssetInventory/AssetLiabilityFormController.php` — Detail load includes `asset_type`.
- **Issues Encountered:** The stored `assetType` is compared against a fresh snapshot during acknowledgment, so changing the saved value would break pending forms. Three `AssetItemRequestTest` tests fail, and they fail identically with this change reverted (pre-existing).
- **Resolution:** Kept the stored value unchanged and mapped only the displayed label; the row grouping still uses the stored type.
- **QA Checklist Result:** ✅ Plain JS, `php -l` and esbuild pass, label output verified via Node (Monitor, System Unit, Webcam, Headset, Other Equipment fallback). 50/53 liability tests pass; 3 failures are pre-existing.
- **Next Steps:** None.
