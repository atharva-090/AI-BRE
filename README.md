# Visual BRE Platform — AI-Powered Business Rules Engine

A full-stack platform for visually designing, testing and deploying business policies with sub-millisecond execution.

> **Stack at a glance**
> - **Frontend** — React 19 + Vite + TailwindCSS + shadcn/ui + React Flow
> - **AI / NLU backend** — Python FastAPI + Google Gemini
> - **DB proxy / REST** — Node.js (Express + pg)
> - **Workflow automation** — n8n (self-hosted)
> - **Execution engine** — Rust (Actix-web + sqlx) for sub-1ms policy execution
> - **Database** — PostgreSQL 14+

---

## Table of Contents
1. [Architecture overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Clone the repository](#clone-the-repository)
4. [Step 1 — PostgreSQL & schema](#step-1--postgresql--schema)
5. [Step 2 — Database proxy (Node.js)](#step-2--database-proxy-nodejs)
6. [Step 3 — Python AI backend](#step-3--python-ai-backend)
7. [Step 4 — n8n workflows](#step-4--n8n-workflows)
8. [Step 5 — Rust execution engine](#step-5--rust-execution-engine)
9. [Step 6 — Frontend](#step-6--frontend)
10. [Default ports & URLs](#default-ports--urls)
11. [Smoke tests](#smoke-tests)
12. [Troubleshooting](#troubleshooting)
13. [Project structure](#project-structure)

---

## Architecture overview

```
┌─────────────────┐
│  React frontend │  http://localhost:5173
│  (visual-bre)   │
└────────┬────────┘
         │
         ├────► Node DB proxy   (3000) ──► PostgreSQL (5432)
         ├────► Python AI API   (8000) ──► Gemini + Postgres
         ├────► n8n webhooks    (5678) ──► Postgres + AI API
         └────► Rust BRE engine (8080) ──► Postgres (execution_cache)
```

The platform is intentionally service-oriented so each piece can be scaled, replaced, or skipped during development.


---

## Prerequisites

Install the following before you start. Versions listed are the ones the project was built with — older minor versions usually work fine.

| Tool | Version | Why | Download |
|---|---|---|---|
| **Node.js** | 18.x or newer | DB proxy + frontend | [nodejs.org](https://nodejs.org) |
| **Python** | 3.10+ | AI/NLU backend | [python.org](https://www.python.org/downloads/) |
| **PostgreSQL** | 14+ | Primary database | [postgresql.org](https://www.postgresql.org/download/) |
| **Rust** | 1.75+ | Execution engine | [rustup.rs](https://rustup.rs) |
| **n8n** | 1.x | Workflow automation | `npm i -g n8n` |
| **Git** | any | Cloning | [git-scm.com](https://git-scm.com) |

You also need:
- A **Google Gemini API key** (free tier works) — https://aistudio.google.com/app/apikey
- **Postman** (optional, for testing deployed policies)

---

## Clone the repository

```bash
git clone <your-repo-url> "BRE AI"
cd "BRE AI"
```

The repo layout (high level):

```
BRE AI/
├── database_schema.sql              ← single-file DB setup
├── visual-bre-platform/             ← React frontend
├── db-proxy/                        ← Node.js REST proxy
├── python backend/                  ← FastAPI + Gemini
├── n8n backend services/            ← n8n workflow JSON exports
├── Rust BRE API/bre_execution_engine/  ← Rust execution engine
└── README.md                        ← you are here
```


---

## Step 1 — PostgreSQL & schema

### 1.1 Start PostgreSQL

After installing PostgreSQL, make sure the service is running. The default superuser is `postgres`.

Set / remember the password for the `postgres` user — you will need it in every service config.

### 1.2 Create the schema

The repo ships with a single consolidated SQL file that creates every table, index, trigger and the seed data. Run it once:

```bash
# from the project root
psql -U postgres -d postgres -f database_schema.sql
```

Or paste the file into pgAdmin's Query Tool and execute.

The script is idempotent (`CREATE TABLE IF NOT EXISTS`, `ON CONFLICT DO NOTHING`) so it is safe to re-run.

You should see, at the end:

```
Visual BRE Platform schema created successfully
```

and a row-count summary like:

```
 categories              | 4
 attributes              | 8
 rules                   | 6
 policies                | 1
 policy_nodes            | 8
 ...
```

### 1.3 What the schema includes

| Table | Purpose |
|---|---|
| `categories` / `attributes` | Data dictionary used in expressions like `[Bureau.Credit_Score]` |
| `policies` | Top-level policy metadata |
| `rules` / `rule_attributes` | Reusable rule definitions and the attributes they reference |
| `policy_nodes` / `policy_connections` | Visual canvas representation (start / rule / end nodes + edges) |
| `output_parameters` / `policy_output_parameters` | Master list of output fields and per-policy selections |
| `output_configurations` | Path-based output values for end nodes |
| `policy_execution_cache` | Denormalised, execution-ready snapshot used by the Rust engine for sub-1ms runs |


---

## Step 2 — Database proxy (Node.js)

A small Express server that talks to Postgres and exposes the REST endpoints the frontend uses (categories, attributes, policies, rules, deployment status, etc.).

```bash
cd db-proxy
npm install
```

Open `db-proxy/server.js` and update the connection block at the top to match your Postgres credentials:

```js
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'postgres',
  password: 'YOUR_POSTGRES_PASSWORD',  // <-- change this
  port: 5432,
});
```

Start the proxy:

```bash
npm start
```

You should see:

```
✅ Connected to PostgreSQL database
Server listening on port 3000
```

Health check:

```bash
curl http://localhost:3000/health
# → {"status":"OK","message":"Database proxy is running"}
```

---

## Step 3 — Python AI backend

This service handles natural-language requests from the chat UI: classifying intent, generating SQL, building rules, and creating full policies via Google Gemini.

```bash
cd "python backend"

# 1. create and activate a virtual environment
python -m venv venv

# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

# 2. install dependencies
pip install fastapi uvicorn psycopg2-binary google-generativeai pydantic
```

> **Note** — `requirements.txt` may be empty in your clone. The four packages above are everything `main.py` imports.

Open `main.py` and update two things near the top:

```python
DB_CONFIG = {
    "host": "localhost",
    "database": "postgres",
    "user": "postgres",
    "password": "YOUR_POSTGRES_PASSWORD",   # <-- change
    "port": 5432
}

GEMINI_API_KEY = "YOUR_GEMINI_API_KEY"      # <-- change
```

Run the server:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Swagger UI is then available at `http://localhost:8000/docs`.


---

## Step 4 — n8n workflows

n8n orchestrates the heavier flows: saving policy canvases, deploying policies, building the execution cache, and routing chat traffic to the AI backend.

### 4.1 Install and start n8n

```bash
npm install -g n8n
n8n
```

n8n opens at `http://localhost:5678`. Create an account on first launch.

### 4.2 Set up Postgres credentials in n8n

In the n8n UI:
1. Click **Credentials** → **New** → **Postgres**.
2. Use the same connection details you used for the DB proxy.
3. Save.

### 4.3 Import the workflows

The repo ships with 6 ready-to-import workflows under `n8n backend services/`. The webhook **path** (UUID) baked into each JSON is what the frontend and DB proxy expect — if you import them as-is, **no code changes are needed**.

| Workflow file | Webhook UUID baked into the JSON | What it does |
|---|---|---|
| `BRE AI chat.json` | `1a3b6274-6b5f-4852-a3f6-718f40b9da39` | Routes chat messages to the Python AI backend |
| `policy save.json` | `4ada441e-9d6e-4240-bf53-0748d270ba2f` | Persists canvas (nodes + connections) for a policy |
| `end node save.json` | `c67de354-c9b8-482f-9cd7-b1c6489ab7b0` | Saves output configurations for end nodes |
| `Policy output parameters save.json` | `25e4923c-34df-4783-8417-da5265c041b8` | Saves output parameter selection per policy |
| `policy delete.json` | `f5d72910-d39c-4801-94c7-6de27eb4ff87` | Deletes a policy and all related data |
| `publish policy.json` | `e5439010-928b-412a-870c-b366d457725b` | Builds `policy_execution_cache` and marks policy as deployed |

For each file:
1. In n8n, click **Workflows** → **Add workflow** → **Import from File**.
2. Select the JSON file from `n8n backend services/`.
3. Open each Postgres node in the imported workflow and re-bind it to the credential you created in 4.2.
4. **Activate** the workflow (toggle in the top-right corner).
5. Copy the **Production URL** from the webhook node — you will need it only if you re-generate the path.

### 4.4 Where the webhook URLs live in the code

Every webhook URL is hard-coded in the frontend or DB proxy. **If you imported the workflows above without changing the path, the URLs already match and you can skip this section.**

If n8n ever assigns a new UUID (for example because you re-created a workflow), update the corresponding line in the file listed below — that's the **only** place the URL appears.

| Action / workflow | File to edit | Line | Constant / call |
|---|---|---|---|
| **AI chat** (`BRE AI chat.json`) | `visual-bre-platform/src/services/chatService.ts` | ~78 | `const CHAT_API_URL = 'http://localhost:5678/webhook/<UUID>'` |
| **Policy save** (`policy save.json`) | `visual-bre-platform/src/pages/PolicyEditor.tsx` | ~13 | `const N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/<UUID>'` |
| **End-node output config** (`end node save.json`) | `visual-bre-platform/src/components/canvas/OutputConfigPanel.tsx` | ~659 | inline `fetch('http://localhost:5678/webhook/<UUID>')` |
| **Policy output parameters save** (`Policy output parameters save.json`) | `visual-bre-platform/src/services/policyOutputParameterService.ts` | ~3 | `const N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/<UUID>'` |
| **Policy delete** (`policy delete.json`) — primary | `visual-bre-platform/src/services/policyService.ts` | ~23 | inline `fetch('http://localhost:5678/webhook/<UUID>')` |
| **Policy delete** (`policy delete.json`) — config copy | `visual-bre-platform/src/lib/webhookUtils.ts` | ~214 | `N8N_WEBHOOK_CONFIG.url` and `.path` |
| **Publish policy** (`publish policy.json`) | `visual-bre-platform/src/services/deployService.ts` | ~40 | inline `fetch('http://localhost:5678/webhook/<UUID>')` |
| **Frontend default base** (used by misc helpers) | `visual-bre-platform/src/config.ts` | ~2 | `export const API_BASE_URL = 'http://localhost:5678/webhook-test/<UUID>'` |
| **Rule sync (DB proxy → n8n chat)** | `db-proxy/server.js` | ~265 | `const n8nWebhookUrl = 'http://localhost:5678/webhook-test/<UUID>'` |

There are also two webhook URLs the frontend calls that don't ship as JSON in `n8n backend services/` — these are workflows you can build later or remove if not needed:

| Action | File | Line | UUID currently used |
|---|---|---|---|
| Rule node sync (when a rule node is dropped on canvas) | `visual-bre-platform/src/pages/PolicyEditor.tsx` | ~65 | `bd9b1ec5-aeb8-416f-85fd-b743d30ebdd3` |
| Test policy execution from the canvas Test dialog | `visual-bre-platform/src/components/canvas/TestPolicyDialog.tsx` | ~133 | `cf794e1e-0e78-425b-8c24-b93884f8b602` |

> **Production URL vs Test URL** — n8n exposes two URLs per webhook: `/webhook/<id>` (production, only fires when the workflow is **active**) and `/webhook-test/<id>` (only fires while the n8n editor is open and you click **Listen for test event**). The codebase uses production URLs for everything except the Rule-sync and AI-chat-DB-proxy calls. Keep the prefix from each URL in sync with the constants above.

---

## Step 5 — Rust execution engine

The Rust service is the heart of the runtime — it reads `policy_execution_cache`, evaluates rules in-memory, and returns decisions in well under 1 ms.

### 5.1 Install Rust

```bash
# Windows: download and run rustup-init.exe from https://rustup.rs
# macOS / Linux:
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Verify:

```bash
rustc --version
cargo --version
```

### 5.2 Configure and build

```bash
cd "Rust BRE API/bre_execution_engine"
```

Open `src/main.rs` and update the `DATABASE_URL` constant:

```rust
const DATABASE_URL: &str = "postgresql://postgres:YOUR_PASSWORD@localhost:5432/postgres";
```

Then build (the first build downloads dependencies — expect 3–10 minutes):

```bash
cargo build --release
```

### 5.3 Run

```bash
cargo run --release
```

You should see:

```
✓ Database connection pool initialized
Starting server on http://0.0.0.0:8080

Endpoints:
  POST /execute-policy
  GET  /health
```

Health check:

```bash
curl http://localhost:8080/health
```

> See `Rust BRE API/rust_setup_guide.md` for a deeper walkthrough and troubleshooting tips.


---

## Step 6 — Frontend

```bash
cd visual-bre-platform
npm install
npm run dev
```

Vite serves the app at **http://localhost:5173**.

If your backend services run on different ports than the defaults, update the API base URLs in `visual-bre-platform/src/services/` (each service file points to `http://localhost:3000`, `http://localhost:8000`, etc.).

> **Tip** — start the services in this order so the frontend has everything it needs:
> 1. PostgreSQL
> 2. DB proxy (3000)
> 3. Python AI backend (8000)
> 4. n8n (5678)
> 5. Rust engine (8080)
> 6. Frontend (5173)

---

## Default ports & URLs

| Service | URL |
|---|---|
| PostgreSQL | `localhost:5432` |
| DB proxy | `http://localhost:3000` |
| Python AI backend | `http://localhost:8000` (Swagger at `/docs`) |
| n8n | `http://localhost:5678` |
| Rust BRE engine | `http://localhost:8080` |
| Frontend (Vite) | `http://localhost:5173` |

---

## Smoke tests

Once everything is up, run these in order to verify the stack.

### 1. Database has data
```bash
psql -U postgres -d postgres -c "SELECT id, name, status FROM policies;"
```
Expect to see at least the seeded `Personal Loan Approval Policy`.

### 2. DB proxy reaches Postgres
```bash
curl http://localhost:3000/categories
curl http://localhost:3000/policies
```

### 3. Python AI backend is alive
Open `http://localhost:8000/docs`, expand `POST /api/bre`, and try:
```json
{ "message": "How many categories are there?", "step_status": 0 }
```

### 4. Rust engine executes a deployed policy
After publishing a policy from the UI (which writes into `policy_execution_cache`):
```bash
curl -X POST http://localhost:8080/execute-policy \
  -H "Content-Type: application/json" \
  -d '{"policy_id":"1","input_data":{"Applicant.Age":25,"Financial.Annual Income":60000,"Bureau.Credit Score":720}}'
```
The response includes `execution_time_ms` — typically `< 1` for cached policies.

### 5. Full UX flow
- Open the frontend
- Create a category + attribute via the chat (`Create a category called Demo`)
- Build a small policy on the canvas
- Hit **Test Policy** with sample input
- **Publish** the policy
- Hit the deployed endpoint via Postman and confirm the sub-millisecond response time


---

## Troubleshooting

**`psql: FATAL: password authentication failed`**
Your password in the SQL command, `db-proxy/server.js`, `python backend/main.py` or `Rust BRE API/.../main.rs` is wrong. Make sure all four match your actual Postgres password.

**`relation "policy_execution_cache" does not exist`**
You ran a service before applying `database_schema.sql`. Re-run the script.

**`error: failed to connect to database` (Rust)**
- Confirm Postgres is up (`pg_isready`).
- URL-encode special characters in passwords: `@` becomes `%40`, `:` becomes `%3A`.

**Vite proxy / CORS errors**
The DB proxy already enables CORS for `*` in development. If you serve the frontend from a different host, double-check `app.use(cors())` in `db-proxy/server.js`.

**n8n webhook returns 404**
The workflow is not activated, or the webhook UUID in the workflow doesn't match what the code calls. Open the workflow, click the webhook node, copy its **Production URL**, and replace the URL in the file listed in the table under [Step 4.4 — Where the webhook URLs live in the code](#44-where-the-webhook-urls-live-in-the-code).

**Gemini quota / 429**
You are hitting the free-tier rate limit. Either wait a minute or switch to a paid key.

**Port already in use**
Each service has a single line where the port is set. Change it there and update any consumers (frontend service files / proxy URL / etc.).

---

## Project structure

```
BRE AI/
├── database_schema.sql                ← ★ run this first
├── README.md                          ← you are here
│
├── visual-bre-platform/               ← React 19 + Vite + Tailwind + React Flow
│   ├── src/
│   │   ├── components/                ← canvas, chat, deploy, ui primitives
│   │   ├── pages/                     ← Policies, PolicyEditor, DeployedPolicies
│   │   ├── services/                  ← REST clients
│   │   └── hooks/                     ← React Query hooks
│   └── package.json
│
├── db-proxy/                          ← Express server, single file
│   ├── server.js
│   ├── migrations/                    ← per-feature historical migrations
│   └── package.json
│
├── python backend/                    ← FastAPI + Gemini
│   ├── main.py
│   ├── bre_api.py / bre_api_error.py
│   └── instructions
│
├── n8n backend services/              ← workflow exports (import into n8n)
│   ├── BRE AI chat.json
│   ├── policy save.json
│   ├── end node save.json
│   ├── Policy output parameters save.json
│   ├── publish policy.json
│   └── policy delete.json
│
├── Rust BRE API/
│   ├── rust_setup_guide.md
│   └── bre_execution_engine/
│       ├── Cargo.toml
│       └── src/main.rs
│
└── db backup/                         ← CSVs of sample data (reference only)
```

---

## License

Proprietary — all rights reserved.

## Acknowledgements

Built with shadcn/ui, React Flow, Actix-web, sqlx, FastAPI and the n8n community.
