### Phase 1: Backend site and location support for assets and imports

- **Timestamp:** 2026-12-03 (session date)
- **Mode:** Agent
- **Persona(s) Active:** Tech Lead, Backend Engineer, QA Engineer
- **Files Modified/Created:**
  - `database/migrations/2026_12_04_000000_add_site_and_location_to_asset_tables.php` — Added nullable, indexed site/location foreign keys on all six asset tables, conservative name backfill, and reversible rollback.
  - `app/Models/AssetInventory/Concerns/HasAssetSite.php` — Shared eager-loaded `assetSite` and `assetLocation` relationships.
  - `app/Models/AssetInventory/AssetDevice.php`, `AssetSystemUnit.php`, `AssetMonitor.php`, `AssetPeripheral.php`, `AssetPart.php`, `AssetOtherAsset.php` — Enabled the shared relationships and fillable foreign keys.
  - `app/Services/AssetSiteService.php` — Resolved a selected site, derived its location, and synchronized legacy location text. Client-supplied location IDs cannot override the site's location.
  - Six `StoreAsset*Request.php` files in `app/Http/Requests/AssetInventory/` — Added optional `siteId` validation. System Unit creation can derive location from a selected site.
  - Six asset CRUD controllers in `app/Http/Controllers/API/AssetInventory/` — Applied the shared assignment service on create/update without changing authorization or existing usage guards.
  - Six asset resources in `app/Http/Resources/AssetInventory/` — Added `siteId`, `siteName`, `locationId`, and `locationName` without removing legacy fields.
  - `app/Http/Controllers/API/AssetInventory/AssetImportController.php` — Validated an optional batch site and passed it to the import service.
  - `app/Http/Requests/AssetInventory/ImportAssetDevicesRequest.php` — Added optional batch-site validation for the legacy device-only import.
  - `app/Services/AssetImportService.php`, `app/Services/AssetDeviceImportService.php` — Applied the batch selection to every inserted row while preserving duplicate skipping and ignoring untrusted row-level site/location IDs.
  - `tests/Feature/AssetSiteTest.php` — Covered all six categories, optional legacy submissions, invalid sites, both import paths, conservative backfill, rollback, and deletion behavior.
  - `dev-logs/2026-12-03-asset-sites.md` — Recorded implementation and QA.
- **Issues Encountered:**
  - The planned `site()` relation would collide with the existing text attribute, so relations are named `assetSite()` and `assetLocation()`.
  - Monitor legacy `site` text represents a station. Backfill does not infer a site from Monitor or System Unit station values.
  - Existing site records can have no parent location. Selecting one keeps the site but returns null location fields rather than guessing a location.
- **Resolution:**
  - Kept legacy station/site text untouched, introduced distinct relation names, and matched only unambiguous location/site names.
  - New `siteId` remains optional in Phase 1 so the existing forms/import window continue working. Phase 2 must enable the requirement together with the dropdowns.
- **QA Checklist Result:** All checks applicable to this backend-only phase passed. Frontend/browser checks are not applicable because no UI files were changed.
  - 35 feature tests passed, with 593 assertions, across `AssetSiteTest`, `AssetInventoryCrudTest`, `AssetSystemUnitTest`, `AssetInventorySearchTest`, and `AssetDashboardTest`.
  - PHP syntax checks passed for all 32 added/modified PHP files.
  - PHP diagnostics on the helper, trait, migration, and new tests contained no errors/warnings; informational Eloquent magic-property and namespace-optimization hints remain.
- **Next Steps:** Phase 2 adds the Site dropdown to the import modal and all six add/edit forms, wires `siteId` through Redux/services, and enables required site selection for new assets/imports. Awaiting separate approval.

#### QA checklist

| Check | Result |
|---|---|
| Plain JavaScript; no TypeScript | Pass - no JavaScript changes |
| Web routes render Inertia | Pass - routes unchanged |
| API routes return JSON | Pass - routes unchanged |
| Form Requests for POST/PUT | Pass - existing asset/legacy import Form Requests extended; smart import retains existing inline validation |
| Policies protect resources | Pass - existing policies/guards unchanged |
| Eloquent Resources wrap asset responses | Pass - existing resources extended; import summary response shapes unchanged |
| Migrations have reversible down methods | Pass - rollback tested on all six asset tables |
| Non-trivial business logic is in services | Pass - shared assignment/import services |
| Axios calls isolated in services | Pass - frontend unchanged |
| Thunks handle async actions | Pass - frontend unchanged |
| 422 errors map to field inputs | Pass - server exposes siteId errors; dropdown/error rendering is Phase 2 |
| Internal navigation uses Inertia Link | Pass - navigation unchanged |
| Authenticated pages use persistent layouts | Pass - layouts unchanged |
| Shared UI primitives have no Redux/API dependencies | Pass - shared UI untouched |
| Existing primitives checked before adding UI | Pass - no UI created |
| React component PascalCase naming | Pass - no components created |
| Redux/service kebab-case filenames | Pass - no frontend files created |
| Thunk/service snake_case functions | Pass - no frontend functions created |
| Route pages use page.jsx | Pass - pages unchanged |
| New slices registered | Pass - no slices added |
| Network operations have loading feedback | Pass - no new frontend operations |
| Destructive actions have confirmation | Pass - no destructive UI actions added |
| Inline validation errors shown | Pass - no frontend changes; site selector rendering deferred |
| Empty list states have messaging/CTA | Pass - lists unchanged |
| Keyboard accessibility | Not applicable - no UI changed; browser verification deferred to Phase 2 |
| Responsive sm/md/lg layout | Not applicable - no UI changed; browser verification deferred to Phase 2 |
| Modal focus trapping | Not applicable - no UI changed; browser verification deferred to Phase 2 |
| Sanctum/session authentication preserved | Pass - authentication unchanged |
| Asset JSON uses API Resources | Pass - resources retain existing fields and add site/location fields |
| UUID/slug routes rather than primary keys | Pass - existing UUID routes unchanged; siteId is a payload field |
| No guarded terminal commands run | Pass - only tests and PHP lint ran; migration execution was limited to in-memory tests |

#### Deployment and scope

- The migration was not run against the application database. Apply it through the normal deployment process before sending `siteId` in live requests.
- No Purchase Request, Item Request, Liability Form, frontend, or route files were modified.
- No live browser check or frontend build was run for this backend-only phase.
- The deleted EOD report was not recreated.

### Phase 2: Site selection for asset forms and Excel imports

- **Timestamp:** 2026-12-04 (UTC+08:00; final verification resumed after 15:29)
- **Mode:** Agent
- **Persona(s) Active:** Tech Lead, Frontend Engineer, Backend Engineer, UI/UX Designer, QA Engineer
- **Files Modified/Created:**
  - `resources/js/app/_hooks/use-asset-sites.js` — Loads sites when an asset form or import window opens, normalizes the existing response envelope, and exposes loading, errors, and retry.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/_components/asset-site-field.jsx` — Composes the existing Select and Button primitives into a feature-level site field with keyboard selection, required-on-create validation, lookup feedback, and legacy-record hints.
  - Six inventory `page.jsx` files in `devices`, `system_unit`, `monitors`, `peripherals`, `parts_and_accessories`, and `other_assets` — Connect the lookup to forms/imports and convert selected IDs to numeric payload fields. Empty legacy-edit selections omit siteId and location rather than clearing existing location data.
  - The six corresponding `sections/create-*-section.jsx` files — Replace location inputs with Site dropdowns, restore saved site selection when editing, and enable the existing modal focus trap. Monitor Station and System Unit Station retain their separate meanings.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/_components/smart-import-modal.jsx` — Requires one destination site before analysis/import, preserves it through preview, submits it with all grouped modules, resets it on close, and displays site validation errors inline without losing the preview. The upload input and worksheet selector are keyboard-accessible.
  - `resources/js/app/redux/asset-import-thunk.js`, `resources/js/app/services/asset-import-service.js` — Carry the selected site with every module/chunk.
  - `resources/js/app/redux/asset-device-thunk.js`, `resources/js/app/services/asset-device-service.js` — Keep the legacy device-only import wrapper consistent with required batch-site validation.
  - Six `StoreAsset*Request.php` files in `app/Http/Requests/AssetInventory/` — Require a valid site for new assets while allowing existing records to be edited without selecting a site.
  - `app/Http/Requests/AssetInventory/ImportAssetDevicesRequest.php`, `app/Http/Controllers/API/AssetInventory/AssetImportController.php` — Require a valid batch site for both import paths.
  - `tests/Feature/AssetSiteTest.php` — Covers required sites on all six create endpoints, optional legacy edits, missing/invalid import sites without writes, derived locations, and preservation of station text.
  - `tests/Feature/AssetSystemUnitTest.php` — Adds isolated master-site fixtures and site IDs to successful create/import requests.
  - `dev-logs/2026-12-03-asset-sites.md` — Appends this phase without changing the Phase 1 record.
- **Issues Encountered:**
  - The existing Sites slice stores its successful GET response as an envelope rather than a plain array.
  - Passing a React Hook Form ref through an ordinary function component would not focus the underlying input correctly.
  - Removing the old location inputs must not cause legacy edits to submit null locations.
  - The isolated browser harness initially needed the automatic JSX transform used by Vite. Its setup was corrected; this was not an application defect.
- **Resolution:**
  - Normalized the existing slice response in the hook without changing the slice contract or adding a slice.
  - Passed the form ref explicitly to the existing Select input.
  - Omitted unselected site/location fields from edit payloads; the server retains existing legacy location values.
  - Rebuilt and exercised the isolated browser harness using the correct JSX transform.
- **QA Checklist Result:** All applicable implementation checks passed. Full deployed-page visual/responsive verification remains outstanding; isolated browser checks do not claim a production end-to-end pass.
  - `php artisan test --filter="AssetSiteTest|AssetInventoryCrudTest|AssetSystemUnitTest|AssetInventorySearchTest|AssetDashboardTest"` — **35 passed, 613 assertions** on the final run.
  - PHP syntax checks — Passed for the ten PHP files changed in Phase 2.
  - Targeted esbuild compilation — All six inventory pages and their local dependencies compiled; no production build was run.
  - Import thunk/service checks — A 401-row module used chunks of 200, 200, and 1; an additional module retained the same site ID. The legacy device import likewise retained its site in every chunk. Site-specific 422 errors survived thunk rejection.
  - Isolated browser checks — All six forms require a site on create, support keyboard site selection, restore linked sites on edit, and allow legacy edits without a site. Monitor Station remained intact.
  - Isolated browser checks — Focus remained inside all six form modals and the import modal. Escape closed the open site menu before closing the modal.
  - Isolated browser checks — Import required a site, retained the selected destination through preview, submitted both grouped modules with one numeric site ID, reset on close, and displayed a rejected site inline on the preview.
  - Isolated browser checks — Loading, empty-site, failed-lookup, reload, and retry states worked.
  - Hook integration check — The actual hook, Redux thunk, and Axios service requested `/api/sites` only after enabling the lookup, normalized the response, surfaced a failure without a message, and recovered on retry.
  - IDE diagnostics checked before interruption reported no errors in the new hook/feature components or the six pages. Checked PHP files had no errors/warnings; informational Eloquent magic-property hints remain in the test file.
- **Next Steps:** Site filters and dashboard location/site scoping are not implemented. Any subsequent phase requires a separate plan and approval.

#### QA checklist

Results apply to this change, not to an unrelated whole-repository compliance audit.

| Check | Result |
|---|---|
| Plain JavaScript; no TypeScript | Pass |
| Web routes render Inertia | Pass - routes unchanged |
| API routes return JSON | Pass - routes unchanged |
| Form Requests for POST/PUT | Pass - existing requests extended; smart import retains existing inline validation |
| Policies protect resources | Pass - existing authorization retained and covered by regressions |
| Eloquent Resources wrap asset responses | Pass - resource-backed asset responses retained; import summary shape unchanged |
| Migrations have reversible down methods | Pass - Phase 1 rollback regression passes; no new migration in Phase 2 |
| Non-trivial business logic is in services | Pass - shared assignment/import services retained |
| Axios calls isolated in services | Pass |
| Thunks handle async actions and dispatch | Pass - existing Sites thunk reused without moving its existing slice-file definition |
| 422 errors map to field inputs | Pass - siteId errors displayed inline in forms/import |
| Internal navigation uses Inertia Link | Pass - navigation unchanged |
| Authenticated pages use persistent layouts | Pass - existing layout wrappers retained |
| Shared UI primitives have no new Redux/API dependencies | Pass - primitives unchanged; lookup is owned by pages/hook |
| Existing primitives checked before adding UI | Pass - Select, Button, and Modal reused |
| React component identifiers are PascalCase | Pass - feature filenames follow the repository's kebab-case convention |
| Redux/service filenames use kebab-case | Pass |
| Thunk/service functions use snake_case | Pass |
| Route pages use page.jsx | Pass |
| New slices registered | Pass - no new slice; existing Sites registration reused |
| Network operations have loading feedback | Pass |
| Destructive actions have confirmation | Pass - no destructive actions added or changed |
| Inline validation errors shown | Pass |
| Empty lists have message and CTA | Pass - site lookup includes icon, heading, explanation, and reload action |
| Keyboard accessibility | Code-level pass; isolated site-selection/upload checks passed; requires deployed-browser verification |
| Responsive sm/md/lg layout | Code-level pass - existing full-width/responsive containers preserved; requires deployed-browser verification |
| Modal focus trapping | Code-level pass; isolated focus/Tab/Escape checks passed; requires deployed-browser verification |
| Sanctum/session authentication preserved | Pass - existing Axios setup and API guards unchanged |
| No new raw-model API responses | Pass - existing asset resources retained |
| UUID/slug routes rather than primary keys | Pass - existing UUID URLs retained; siteId is a request field |
| No guarded terminal commands run | Pass - no git commands, production build/dev server, destructive terminal commands, or live migrations |

#### Deployment and scope

- The Phase 1 migration has **not** been run against the application database. Apply `database/migrations/2026_12_04_000000_add_site_and_location_to_asset_tables.php` through the normal deployment process before using these forms/imports against live data.
- Configure sites in the existing site master. Location is derived from the chosen site's parent location; a site without a parent location does not invent one.
- One selected site applies to every row in an import, regardless of spreadsheet location fields. Duplicate skipping remains unchanged.
- Existing unlinked assets remain editable. This phase does not automatically guess their sites.
- No shared UI primitives, Purchase Request, Item Request, Liability Form, routes, or unrelated request-ID migration were changed in this phase.
- No dependencies were installed. Browser verification used isolated session-local fixtures, not the live application database.
- The deleted EOD report was not recreated.

### Phase 3: Location-qualified site dropdown labels

- **Timestamp:** 2026-12-04 (UTC+08:00)
- **Mode:** Agent
- **Persona(s) Active:** Tech Lead, Backend Engineer, Frontend Engineer, QA Engineer
- **Files Modified/Created:**
  - `app/Http/Controllers/SiteController.php` — Eager-loads each site's location for the existing GET lookup and uses a resource collection without changing the response envelope or ordering.
  - `app/Http/Resources/SiteResource.php` — Preserves the existing serialized site attributes and adds nullable `locationName`; does not expose an extra nested relationship.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/_components/asset-site-field.jsx` — Labels the field Location / Site and displays Location — Site options. Identical option labels receive their existing site IDs as suffixes. Missing locations are explicitly labeled Location not linked. Saved-record fallback labels also retain location names.
  - `tests/Feature/AssetSiteTest.php` — Adds a lookup regression for identically named sites in different locations, a site with no parent location, and preservation of the existing response fields.
  - `dev-logs/2026-12-03-asset-sites.md` — Appends this phase's implementation and QA results.
- **Issues Encountered:** Some sites have no linked location, and multiple sites can share both the same location and site name.
- **Resolution:** Do not guess missing locations. Display explicit unlinked-location text and append site IDs only where the complete visible labels still collide.
- **QA Checklist Result:** All checks applicable to the change passed. Full deployed-page visual and responsive verification remains outstanding.
  - `php artisan test --filter=AssetSiteTest` — **13 tests passed, 262 assertions**.
  - PHP syntax checks passed for the new resource, modified controller, and modified feature test.
  - Targeted esbuild compilation passed for all six inventory pages and their local dependencies.
  - Existing session-local thunk checks passed: numeric site IDs survive every smart-import and legacy-import chunk, and site-specific 422 errors are retained.
  - Isolated browser checks passed for all six forms: different locations distinguish same-name sites; completely duplicate labels have distinct ID suffixes; unlinked sites are explicitly identified; searching by location and keyboard selection work.
  - Isolated browser checks passed for all six edit forms: qualified labels are restored and the selected site ID stays unchanged. A selected record missing from the lookup retains its own location-qualified fallback label.
  - Isolated browser import check passed: the qualified label persists through preview and the same numeric site ID is submitted.
  - PHP diagnostics reported no errors/warnings in the resource/controller. The resource has informational unused-parameter and Eloquent magic-property hints. The modified JSX file has no reported IDE errors.
- **Next Steps:** No subsequent phase started. Configure missing site-to-location relationships through the established data-management process; automatic association or site-master editing is outside this phase.

#### QA checklist

Results apply to this change; unchanged areas retain their existing behavior rather than claiming a whole-repository audit.

| Check | Result |
|---|---|
| Plain JavaScript; no TypeScript | Pass |
| Web routes render Inertia | Pass - unchanged |
| API routes return JSON | Pass - existing GET route and response envelope retained |
| Form Requests for POST/PUT | Pass - no write endpoints or validation changed |
| Policies protect resources | Pass - authorization unchanged |
| Eloquent Resources wrap JSON model responses | Pass - lookup now uses SiteResource collection |
| Migrations have reversible down methods | Pass - no new migration; existing rollback test passes |
| Non-trivial business logic is in services | Pass - assignment/import logic unchanged |
| Axios calls isolated in services | Pass - existing site service reused |
| Thunks handle async actions and dispatch | Pass - existing Sites thunk reused |
| 422 errors map to field inputs | Pass - unchanged; chunk rejection checks pass |
| Internal navigation uses Inertia Link | Pass - no navigation changes |
| Authenticated pages use persistent layouts | Pass - unchanged |
| Shared UI primitives have no new Redux/API dependencies | Pass - primitives untouched |
| Existing primitives checked before adding UI | Pass - existing feature field and Select reused |
| React identifiers are PascalCase | Pass - existing exports retained |
| Redux/service filenames use kebab-case | Pass - no Redux/service file changes |
| Thunk/service functions use snake_case | Pass - unchanged |
| Route pages use page.jsx | Pass - unchanged |
| New slices registered | Pass - no new slice |
| Network operations have loading feedback | Pass - existing feedback retained |
| Destructive actions have confirmation | Pass - no destructive actions introduced |
| Inline validation errors shown | Pass - existing validation retained |
| Empty lists have message and CTA | Pass - existing empty-state message and reload retained |
| Keyboard accessibility | Code-level pass; isolated search/keyboard/Escape checks passed; requires deployed-browser verification |
| Responsive sm/md/lg layout | Code-level pass - existing containers preserved; requires deployed-browser verification |
| Modal focus trapping | Code-level pass - existing focus trapping retained; requires deployed-browser verification |
| Sanctum/session authentication preserved | Pass - existing request/authentication setup unchanged |
| No new raw-model API responses | Pass - resource collection used |
| UUID/slug routes rather than primary keys | Pass - URLs unchanged; existing site IDs remain selection values |
| No guarded terminal commands run | Pass - no git commands, production build/dev server, destructive terminal commands, or live migrations |

#### Scope

- This is a label improvement, not a switch to selecting Location records: the saved `siteId`, required-selection behavior, and server-side location derivation are unchanged.
- The shared feature field updates all six asset forms and Excel Import without changing shared UI primitives.
- Item Request, Purchase Request, Liability Form, site creation, database records, and migrations were not modified in this phase.
- The application database migration remains unapplied by this session. No live database writes were made.

### Phase 4: Reusing Job Requisition's dependent Location and Site selection

- **Timestamp:** 2026-12-04 (UTC+08:00)
- **Mode:** Agent
- **Persona(s) Active:** Tech Lead, Frontend Engineer, UI/UX Designer, QA Engineer
- **Files Modified/Created:**
  - `resources/js/app/_hooks/use-asset-sites.js` — Reuses `state.app.data.locations` and its nested sites, matching Job Requisition's existing data source. Reuses `get_app_data_thunk` only for missing-data recovery or explicit reload; cached master data does not trigger a separate site request. Existing retry behavior reports lookup failures visibly.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/_components/asset-site-field.jsx` — Reuses the existing Select primitive for separate Location and Site dropdowns. Filters sites by the selected location and formats site labels as Name (Address), omitting empty address parentheses. Removes the earlier combined-label helper rather than adding another helper.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/_components/smart-import-modal.jsx` — Updates the destination guidance to explain selecting a location and site for the whole import.
  - `dev-logs/2026-12-03-asset-sites.md` — Appends this phase's implementation and QA results.
- **Issues Encountered:**
  - Changing location must clear the old site instead of allowing an asset to retain a destination from another location.
  - Existing unlinked assets must remain editable, but an intentional location change during an edit must require a matching site.
  - Existing application bootstrap data has a different shape from the separate Sites slice used by the earlier asset lookup.
- **Resolution:**
  - Site selection stays disabled until a location with sites is selected. Changing location clears the selected site; selecting the same location preserves it.
  - Untouched legacy edits remain optional. Changing location requires a new site before saving. Existing linked records restore both selectors, with record-based fallback labels where master data is unavailable.
  - Reused the Job Requisition master-data structure and the existing application thunk/service rather than adding a new API, slice, service, or helper function.
- **QA Checklist Result:** All checks applicable to this frontend phase passed. Isolated browser checks used the repository's existing Tailwind configuration; they do not replace a final check on deployed application pages.
  - Targeted esbuild compilation passed for all six inventory pages and their local dependencies.
  - Existing session-local import thunk/service assertions passed: all smart-import and legacy-import chunks preserve the selected numeric site ID, and site-specific 422 errors survive rejection.
  - All six create forms passed browser checks for required destination selection, site disabling before location selection, address-based site labels, location-specific filtering, stale-site clearing, and keyboard selection.
  - All six edit forms restored Location and Site and retained the same site ID on submission.
  - All six legacy edit forms submitted successfully without acquiring a new site.
  - Selecting the same location preserved the existing site. Choosing another location prevented an edit from saving until a new site was selected.
  - Import checks passed for missing destinations, locations without sites, preservation of both selections through preview, one numeric site ID across mixed modules, and resetting both selectors when closing.
  - The actual lookup hook reused cached application master data without any additional request. Missing-data recovery surfaced a failure once without a retry loop, and explicit retry recovered through the existing `/api/get_app_data` service.
  - Loading, lookup-error retry, empty-location reload, and no-sites-for-location states passed browser checks.
  - All six forms displayed the pair side by side on desktop. Width checks at 320, 640, 768, 1024, and 1280 pixels confirmed mobile stacking, desktop pairing, and no selector overflow outside the dialog.
  - The extra dropdown remained within the existing modal focus trap during repeated Tab navigation.
  - IDE diagnostics reported no errors in the three changed JavaScript/JSX files.
  - No PHP code changed in this phase; no PHP suite was rerun for this frontend-only change.
- **Next Steps:** No subsequent phase started. Final deployed-page verification and normal deployment of the previously added asset foreign-key migration remain outside this session's execution.

#### QA checklist

Results apply to this change; unchanged areas are not claimed as a whole-repository compliance audit.

| Check | Result |
|---|---|
| Plain JavaScript; no TypeScript | Pass |
| Web routes render Inertia | Pass - unchanged |
| API routes return JSON | Pass - unchanged; no new endpoint |
| Form Requests for POST/PUT | Pass - existing validation unchanged |
| Policies protect resources | Pass - existing authorization unchanged |
| Eloquent Resources wrap JSON model responses | Pass - backend unchanged |
| Migrations have reversible down methods | Pass - no migration changes |
| Non-trivial business logic is in services | Pass - assignment/import services unchanged |
| Axios calls isolated in services | Pass - existing application service reused |
| Thunks handle async actions and dispatch | Pass - existing application thunk reused |
| 422 errors map to field inputs | Pass - existing siteId mapping retained |
| Internal navigation uses Inertia Link | Pass - no navigation changes |
| Authenticated pages use persistent layouts | Pass - existing wrappers retained |
| Shared UI primitives have no new Redux/API dependencies | Pass - primitives untouched; lookup remains in the existing hook |
| Existing primitives checked before adding UI | Pass - existing Select, Button, and Modal reused |
| React identifiers are PascalCase | Pass - existing component exports retained |
| Redux/service filenames use kebab-case | Pass - no Redux/service file changes |
| Thunk/service functions use snake_case | Pass - existing functions reused |
| Route pages use page.jsx | Pass - unchanged |
| New slices registered | Pass - no new slice; existing app registration reused |
| Network operations have loading feedback | Pass - lookup recovery has loading/error feedback |
| Destructive actions have confirmation | Pass - no destructive actions introduced |
| Inline validation errors shown | Pass - required pair errors appear beneath the relevant selector |
| Empty lists have message and CTA | Pass - empty locations and location-without-sites have configuration guidance and reload |
| Keyboard accessibility | Code-level pass; isolated keyboard checks passed; requires deployed-browser verification |
| Responsive sm/md/lg layout | Code-level pass; isolated 320/640/768/1024/1280px checks passed; requires deployed-browser verification |
| Modal focus trapping | Code-level pass; isolated repeated-Tab check passed; requires deployed-browser verification |
| Sanctum/session authentication preserved | Pass - existing application service/authentication setup reused |
| No new raw-model API responses | Pass - backend unchanged |
| UUID/slug routes rather than primary keys | Pass - URLs unchanged; existing siteId remains a request field |
| No guarded terminal commands run | Pass - no git commands, production build/dev server, destructive terminal commands, or live migrations |

#### Scope

- No new production files, helper functions, Redux slices, services, endpoints, or migrations were introduced in this phase.
- The existing hook and feature components were updated; the prior combined-label helper was removed.
- Job Requisition itself, Item Request, Purchase Request, Liability Form, shared UI primitives, and backend files were not changed.
- The selected site ID still controls the server-derived location. The frontend location selector filters choices rather than introducing a second competing assignment source.
- No live database migration or live data change was performed.
