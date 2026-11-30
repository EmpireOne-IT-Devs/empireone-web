### Phase 3: Subdomain routes for careers and myempire

- **Timestamp:** 2026-11-30
- **Mode:** Agent
- **Persona(s) Active:** ⚙️ Backend
- **Files Modified/Created:**
  - `routes/web.php` — Replaced `view()` calls with `Inertia::render('talent/location')` (careers) and `route_page()` (myempire); domains read from config.
  - `config/app.php` — Added `careers_domain` and `myempire_domain`.
  - `.env.example` — Documented `CAREERS_DOMAIN`, `MYEMPIRE_DOMAIN`, and production `SESSION_DOMAIN` / `SANCTUM_STATEFUL_DOMAINS` guidance.
- **Issues Encountered:** None.
- **Resolution:** N/A
- **QA Checklist Result:** ✅ All pass (`php artisan route:list` confirms both domain routes register)
- **Next Steps:** Set `SESSION_DOMAIN`, `SANCTUM_STATEFUL_DOMAINS`, and Google OAuth redirect URIs in the real environment — awaiting further instructions.
