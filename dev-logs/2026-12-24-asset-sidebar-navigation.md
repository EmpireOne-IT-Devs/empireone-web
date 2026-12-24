### Phase 1: Asset links in the main sidebar

- **Timestamp:** 2026-12-24 17:04 +08:00
- **Mode:** Agent
- **Persona(s) Active:** 🏗️ Tech Lead, 🖥️ Frontend, 🎨 UI/UX, 🧪 QA
- **Files Modified/Created:**
  - `resources/js/app/pages/accounts/__sections/sidebar-section.jsx` — "Asset & Inventory" is now an expandable group with seven asset links (Devices, System Units, Monitors, Peripherals, Parts and Accessories, Other Assets, Device Returns). The group opens automatically on any Asset Inventory page. Clicking it from another module opens the asset dashboard; clicking it inside the module only expands or collapses the list. This is controlled by a new per-item flag, `visitWhenInactive`, so the other groups behave as before.
  - `resources/js/app/pages/accounts/_administrator/asset_inventory/layout.jsx` — Removed the "Assets" dropdown from the top tabs and its unused icon imports. Tabs are now Dashboard, Request Asset and Report.
- **Issues Encountered:** None in the application code.
- **Resolution:** Not applicable.
- **QA Checklist Result:** ✅ All applicable items pass. Checked in an isolated browser preview that renders the real sidebar and asset layout with stubbed Inertia routing and a minimal Redux store: all seven links and their active states, the three remaining tabs and the Request Asset dropdown, entering the module from another page, expand and collapse inside the module, Human Resources still only toggling, the collapsed desktop sidebar, and the mobile drawer. Not checked in the logged-in application. No backend, Redux, route or `_components` changes.
- **Next Steps:** None planned. Asset links are reachable only from the sidebar; in the collapsed desktop sidebar they need the sidebar expanded, as with Human Resources.
