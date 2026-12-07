# AGENTS.md — PBAS Admin Portal (`pbas_admin`)

This repository is the standalone React + Vite Admin & Super-Admin Portal served at `/panel` (`https://pbas.dypiu.ac.in/panel`).

> For full 3-repo architecture, Agile engineering workflow, VM deployment runbook, dynamic form builder & multi-year preservation rules, and backend security invariants, see `Faculty_appraisal/Docs/HANDOVER_GUIDE.md`, `Faculty_appraisal/Docs/DYNAMIC_FORM_BUILDER_GUIDE.md`, and `Faculty_appraisal/Docs/TESTING_AND_DEPLOYMENT_RUNBOOK.md`.

---

## Architecture Quick Map
- `public/config.js` — Runtime configuration (`window.APP_CONFIG`) with relative defaults (`VITE_API_BASE_URL: "/api/v1"`, `VITE_ROUTER_BASENAME: "/panel"`).
- `docker-entrypoint.sh` — Overwrites `config.js` at container startup using environment variables passed via `docker run --env-file ...`.
- `src/api/client.js` — Central API client reading `window.APP_CONFIG.VITE_API_BASE_URL`.
- `src/pages/` — Overview, User Registration/Management, Schools, Form Builder, NT Workflows, Settings/Config, Backup & Restore.

---

## Past Pitfalls & Guardrails (Do Not Repeat)

1. **NEVER hardcode a VM IP in `public/config.js`:**
   - A previous hardcoded stale IP (`http://<OLD_IP>:8002/api/v1`) broke Admin Panel logins completely.
   - Always keep `public/config.js` using relative `"/api/v1"` and `"/panel"` so Nginx proxies requests cleanly on the same origin. Pass environment-specific overrides only at container runtime via `--env-file`.
2. **NEVER commit `.env`, `.env.test`, `.sql` dumps, or `.xlsx` files:**
   - `.gitignore` blocks `.env.*`, `*.sql`, `*.dump`, `*.xlsx`. Only `.env.example` should be committed.
3. **Settings / Secret Masking Contract:**
   - `GET /api/v1/admin/config` masks `MAIL_PASSWORD`, `RESEND_API_KEY`, and `SENDGRID_API_KEY` as `"********"`. When saving other settings via `PUT /api/v1/admin/config`, leaving `"********"` intact preserves the real secret on the server.
4. **Admin DB Restore Safety:**
   - `POST /api/v1/admin/restore/db` rejects `.sql` files with `psql` meta-commands (`\!`, `\i`, `\copy`, etc.) and requires valid `pg_dump` output. Always take a backup first, and verify `/panel/schools` shows all 10 schools after any restore.
5. **Known minor items to watch:**
   - Creating an `hod` via the Add User wizard may initially save as `faculty` — verify role on User List (Edit User updates it cleanly).
   - Non-Teaching workflow templates (`Standard NT Flow`, `Direct to Registrar`, `Direct To Vc Flow`) need approval steps configured in `/panel` to activate custom routing beyond the default `RO → VC` path.

---

## Testing & Deployment Workflow

Before pushing or deploying:
```bash
npm ci
npm run build
```

Docker deployment uses runtime `--env-file` injection (no build args needed):
- **Testing:** container `pbas_admin_test` (`-p 127.0.0.1:3006:8080`, `--env-file /home/dypiu/pbas_admin/.env.test`)
- **Production:** container `pbas_admin` (`-p 127.0.0.1:8007:8080`, `--env-file /home/dypiu/pbas_admin/.env`)

Always verify login, User List, Schools, and Settings on `pbas_admin_test` before updating `pbas_admin`.
