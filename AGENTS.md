# AGENTS.md — PBAS Admin Panel (`pbas_admin`)

This repository is the standalone React + Vite Admin & Super Admin control panel hosted at `/panel/`.

> For the full 4-repo PBAS architecture, database migrations, deployment runbook, and security postmortem, see `Faculty_appraisal/Docs/HANDOVER_GUIDE.md`, `Faculty_appraisal/Docs/TESTING_AND_DEPLOYMENT_RUNBOOK.md`, and `Faculty_appraisal/Docs/LOCAL_LLM_AND_AI_INTEGRATION_GUIDE.md`.

---

## Architecture Quick Map
- `src/api/client.js` — Central fetch client reading `window.APP_CONFIG` (Docker runtime injection via `docker-entrypoint.sh` → `public/config.js`) or Vite env vars. Includes `users`, `stats`, `schools`, `formSchemas`, `logs`, `maintenance`, `analyticsAccess`, and `llm`.
- `src/layout/Sidebar.jsx` — Role-filtered navigation, Maintenance Alert quick-trigger button (`pbas-open-maintenance-modal`), and Analytics launch via `openAnalyticsPortal()`.
- `src/utils/analyticsHandoff.js` — Opens `Faculty_appraisal_Analytics` using a **URL hash fragment (`#token=...`)** rather than `?token=...` so tokens never leak into Nginx/proxy logs.
- `src/pages/dashboard/OverviewPage.jsx` — Real-time submission KPIs, school breakdown, Dynamic Form awareness, and the **"Detailed Analytics →"** CTA button.
- `src/pages/forms/DynamicFormPage.jsx` + `src/components/AiFormDraftModal.jsx` — 4-step Dynamic Form Builder (**Details → Tables → Preview → Publish**) + **AI Draft Form (Prompt / PDF / DOCX)** modal.
- `src/pages/settings/SecurityPage.jsx` — 2FA / Session / Audit toggles, **Local LLM VM** status row, **Analytics Portal Access Control** (Super Admin–only role toggles & confidentiality scopes), and VC credential generator.
- `src/pages/monitoring/MonitoringPage.jsx` + `src/utils/auditLogMeta.js` — Server-side `activity_logs` viewer (Security / Admin / Faculty tabs, deleted-user retention, CSV export).
- `src/components/MaintenanceControlModal.jsx` — Starts/cancels scheduled maintenance broadcasts and triggers the admin-only `00:00` *"Safe to Stop Server"* desktop notification & chime.

---

## Guardrails & Past Pitfalls (Do Not Repeat)

1. **Never remove `<script src="/panel/config.js">` in `index.html`:**
   - Vite prints a benign warning during `npm run build` (`can't be bundled without type="module"`). This tag is intentional — Docker's `docker-entrypoint.sh` injects runtime env vars (`VITE_API_BASE_URL`, `VITE_ANALYTICS_URL`, `VITE_ROUTER_BASENAME`) into `/panel/config.js`.
2. **Keep Analytics Handoff Using `#token=` (`src/utils/analyticsHandoff.js`):**
   - Never revert to `?token=` query strings (which leak JWTs into Nginx access logs and browser Referer headers).
3. **Always Render Modals via `createPortal(..., document.body)` at `zIndex >= 1200`:**
   - Avoids stacking-context clipping behind sidebars or sticky headers.
4. **Super Admin vs Admin Boundaries:**
   - `PUT /api/v1/admin/analytics-access` is strictly `super_admin` only (`can_edit: false` for regular `admin`). Never allow disabling `super_admin` or enabling `faculty`/`non_teaching_staff`.
5. **AI Form Drafting Is Always Human-in-the-Loop:**
   - `AiFormDraftModal.jsx` MUST load drafts into the interactive Form Builder (`step = 1` Tables) with locked `Faculty Score` columns (`maxMarks` set) — never auto-publish without Admin review.
6. **Do NOT Touch `Faculty_appraisal/admin_ui/`:**
   - That folder is a retired legacy copy. All active Admin UI work lives here in `pbas_admin`.
7. **Never Commit `.env*` (except `.env.example`), Credentials, or VM IPs.**

---

## Pre-Commit Verification
```bash
npm run build
```
*(On Windows PowerShell 5.1, use `npm.cmd run build`.)*
