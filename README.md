# PBAS Admin UI

> **New Maintainers & AI Agents:** Read [AGENTS.md](AGENTS.md) (and `Faculty_appraisal/Docs/HANDOVER_GUIDE.md`) before modifying code or deploying.

A React + Vite admin dashboard for the Performance Based Appraisal System (PBAS). This repository contains the decoupled admin UI, which can be configured and deployed independently to support multiple modules (e.g., Faculty Appraisal, Outcome-Based Education (OBE), etc.).

---

## Features

- **Decoupled Architecture:** Runs as a standalone Single Page Application (SPA) hosted at `/panel/`.
- **Dynamic Form Builder + Conversational AI Form Co-Pilot (Guardrails & Zero-Persistence BYOK):** Build, preview, and publish custom multi-part appraisal schemas — or collaborate across up to 10 chat turns with the split-pane **AI Form Co-Pilot** (`AiFormDraftModal.jsx`) featuring clarifying questions, a live Blueprint Overview card, persistent **PDF / DOCX / TXT** rubric context, prompt-injection & out-of-domain guardrails, full `activity_logs` security auditing, and optional zero-persistence `sessionStorage` BYOK keys (Gemini, OpenAI, Groq, OpenRouter) when the college Local LLM VM is offline. Background status polling (`45s`) automatically locks/unlocks AI controls when the LLM VM goes offline or online.
- **Sidebar Hover Tooltips & Page Guide Strips:** Every sidebar section provides hover descriptions (`src/constants/pageDescriptions.js`) and an inline page guide inside `PageHead.jsx` to orient new admins.
- **Analytics Integration & Super Admin Access Control:** One-click **"Detailed Analytics →"** launch from Overview & Sidebar using safer `#token=` URL hash handoff, plus live role & data-scope (`all` / `division` / `school` / `department`) policy toggles under **Developer → Security**.
- **Scheduled Maintenance Broadcast:** Trigger a live countdown alert (default 10 min) notifying all online faculty via banner + OS desktop popup, with an admin-only `00:00` *"Safe to Stop Server"* alert.
- **Server-Side Audit Logs & Exports:** Persistent `activity_logs` viewer (retains logs even after a user is deleted), CSV exports, and Dynamic Form–aware Faculty Marks & Excel exports.
- **Runtime Environment Injection:** Single Docker image configured at container startup via Nginx `config.js` injection.

---

## Quick Start

> **Full Localhost Demo (Zero-Postgres, Auto-Seeded Dummy Data):**
> Start the backend demo server from `Faculty_appraisal` with `python scripts/local_demo/run_backend.py`, create `.env.local` here with `VITE_BACKEND_URL=http://localhost:8000`, `VITE_APP_BASE_PATH=/panel/`, `VITE_ROUTER_BASENAME=/panel`, `VITE_API_BASE_URL=/api/v1`, and `VITE_KEYCLOAK_URL=`, then run `npm install && npm run dev -- --port 5174` and open `http://localhost:5174/panel/` (`admin@demo.dypiu.ac.in` / `Demo@1234`). See `Faculty_appraisal/Docs/LOCAL_DEMO_SETUP.md` for full details.

### 1. Installation

Install the frontend dependencies:
```bash
npm install
```

### 2. Configuration

Copy the example environment file and configure it:
```bash
cp .env.example .env
```

Review and adjust variables in `.env` (details below).

### 3. Run Development Server

Start the Vite development server:
```bash
npm run dev
```

Open `http://localhost:5174/panel/` in your browser.

---

## Environment Variables (.env)

The application uses the following environment variables (both in `.env` files for development, and at container runtime for Docker):

| Variable | Description | Example / Default |
|---|---|---|
| `VITE_BACKEND_URL` | *(Development Only)* Vite dev proxy target to route local `/api` calls. | `http://localhost:8002` |
| `VITE_ROUTER_BASENAME` | React Router basename (path under which the UI is hosted). | `/panel` or `/` |
| `VITE_API_BASE_URL` | Backend API prefix. Absolute URL for standalone deployments or relative `/api/v1` for same-origin. | `/api/v1` or `http://localhost:8002/api/v1` |
| `VITE_ANALYTICS_URL` | *(Optional)* Target URL for the **"Detailed Analytics →"** `#token=` handoff button. | `/Analytics` (prod) or `http://localhost:8080/Analytics` (local) |

---

## Docker Deployment (Using `--env-file`)

With our runtime configuration injection pattern, you do not need long build commands with build-args. You can build a generic image once and run it with different environment configurations.

### 1. Build the Docker Image
Run a simple Docker build command:
```bash
docker build -t pbas-admin .
```

### 2. Run the Container using an Env File
To run the container, use the `--env-file` parameter to pass your configuration (e.g., `.env.test` for testing, `.env` for development, or a production environment file):

```bash
docker run -d \
  --name pbas-admin-test \
  --env-file .env.test \
  -p 8080:8080 \
  pbas-admin
```

This runs Nginx on port `8080` and dynamically generates a `config.js` file with the environment variables from `.env.test`.

### Automated Testing-Server CI/CD (`staging` Branch)
`.github/workflows/ci-cd-testing.yml` runs Cloud CI (`npm ci && npm run build`) on pushes/PRs to `staging` and `main`, and automatically deploys ONLY `staging` commits to `pbas_admin_test` (`:3006`). Production (`:3007`) stays 100% manual. See `Faculty_appraisal/Docs/CICD_TESTING_PIPELINE_GUIDE.md` for full setup details.

---

## Project Structure

```
pbas_admin/
├── index.html
├── vite.config.js       ← Standard Vite configuration
├── package.json
├── docker-entrypoint.sh ← Startup script that writes env variables into config.js
├── public/
│   └── config.js        ← Static config placeholder, dynamic in production
├── src/
│   ├── main.jsx         ← Reads basename dynamically from window.APP_CONFIG
│   ├── App.jsx          ← Router configurations
│   ├── api/
│   │   └── client.js    ← Reads API base URL dynamically from window.APP_CONFIG
```
