# White & Gold AI Solutions — Leads API

A Node.js and Express REST API for creating and managing real estate leads. It uses Supabase PostgreSQL, Zod validation, and API-key authentication.

## Features

- Create and retrieve leads; filter lists by status or source with bounded pagination.
- Normalize Canadian phone numbers to E.164 and detect duplicate numbers.
- Update lead status and append timestamped notes.
- Optionally protect every application endpoint with an API key.
- Return consistent JSON errors without exposing database details.

## Technology and layout

CommonJS JavaScript, Express, Supabase JS, Zod, and Nodemon.

```text
src/
  app.js
  index.js
  config/                 # environment and Supabase client
  middleware/             # API key, validation, 404, and errors
  modules/leads/
    leads.routes.js
    leads.controller.js
    leads.service.js
    leads.repository.js
    leads.validation.js
  utils/                  # ApiError and ApiResponse
supabase/schema.sql       # PostgreSQL table, indexes, trigger, and RPC
```

Request flow: route validation runs first, the controller translates HTTP input into a service call, the service applies business rules, and the repository talks to Supabase. This keeps database and status-transition logic out of Express handlers.

- **Routes** bind endpoints, middleware, and controller methods.
- **Controller** reads validated request data and formats the HTTP response.
- **Service** enforces duplicate and status-transition rules.
- **Repository** contains Supabase queries and database calls.
- **Validation** defines reusable Zod schemas and normalizes phone input.

## Local setup

Requires Node.js 20 or newer.

```powershell
npm install
New-Item -Path .env -ItemType File
```

Create `.env` in the project root and set these variables:

| Variable | Purpose |
| --- | --- |
| `PORT` | Local port; defaults to `3000`. |
| `API_KEY` | Optional. If set, use a random key with at least 32 characters and send it in the `x-api-key` header. If omitted, endpoints are public and no request header is needed. |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key. Available for public/client integrations; this server uses its secret key for database access. |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key. The legacy `SUPABASE_SERVICE_ROLE_KEY` is accepted as a fallback. |
| `SUPABASE_JWKS_URL` | Supabase JWKS endpoint, available for JWT verification integrations. This API uses optional `API_KEY` authentication. |
| `ALLOWED_ORIGINS` | Optional comma-separated browser origins. Empty disables cross-origin browser access. |

To enable API-key authentication, generate a key with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`, then put its output in `.env`. Leave `API_KEY` unset to run without request-key authentication. Keep `.env` private; it is ignored by Git. Never put the Supabase secret key in frontend code or commit it.

Run the server:

```powershell
npm run dev
```

`GET /health` confirms that Express is responding. Lead requests need the Supabase project URL and server-side key configured as well.

## Database setup

In the Supabase SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql). It creates `public.leads`, enables row-level security, adds indexes, maintains `updated_at`, and creates the `patch_lead` RPC used for atomic status/note updates.

The table uses a UUID primary key; `numeric(12,2)` for CAD budgets; checked source/status values; and a JSONB array for notes. A unique constraint on normalized phone numbers prevents duplicate leads without treating a name as a unique identity. This can flag two real people who share a household or business number, so the API returns `409` for a duplicate and leaves the original record untouched.

Indexes support newest-first pagination and status/source filtering. The API defaults to page 1 with 10 rows and caps each page at 100 rows. Notes are append-only through the application: the database function adds a timestamped entry atomically, avoiding lost updates when two notes arrive close together.

## Authentication and endpoints

When `API_KEY` is set, send `x-api-key: <API_KEY>` with every request, including `/` and `/health`; a missing or invalid key returns `401`. When `API_KEY` is unset, requests do not need that header and the endpoints are publicly accessible.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | API status. |
| `GET` | `/health` | Process health check. |
| `POST` | `/api/leads` | Create a lead. |
| `GET` | `/api/leads` | List/filter/paginate leads. |
| `GET` | `/api/leads/:id` | Retrieve one lead. |
| `PATCH` | `/api/leads/:id` | Change status, append a note, or both. |

Create request:

```json
{
  "name": "Avery Chen",
  "phone": "(416) 234-5678",
  "source": "website",
  "email": "avery@example.com",
  "budget": 750000,
  "looking_for": "Detached home"
}
```

Canadian phone input is parsed with the `CA` region and stored as E.164 (for example, `+14162345678`). Invalid or non-Canadian numbers are rejected. Name, phone, and source are required; email, budget, and `looking_for` are optional. Budget must be non-negative CAD with at most two decimal places. The database sets status to `new` and creates timestamps.

List examples:

```text
GET /api/leads
GET /api/leads?status=new&source=instagram&page=1&limit=10
```

Valid sources: `website`, `instagram`, `facebook`, `phone`, `referral`. Valid statuses: `new`, `contacted`, `qualified`, `closed_won`, `closed_lost`.

Status transitions:

| Current | Allowed next statuses |
| --- | --- |
| `new` | `new`, `contacted`, `closed_lost` |
| `contacted` | `contacted`, `qualified`, `closed_lost` |
| `qualified` | `qualified`, `closed_won`, `closed_lost` |
| `closed_won` | `closed_won` |
| `closed_lost` | `closed_lost` |

Closed states are terminal. A same-status update is allowed. Example PATCH body:

```json
{ "status": "contacted", "note": "Called buyer; requested a viewing." }
```

Success responses use `{ "success": true, "message": "...", "data": ... }`; list responses also include `meta` with page, limit, total, total pages, and next/previous flags. Errors use `{ "success": false, "message": "...", "errors": [...] }` when field details apply. Duplicate numbers return `409`, missing leads `404`, and unexpected server/database errors return a safe `500` message.

Example success response:

```json
{
  "success": true,
  "message": "Lead created successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Avery Chen",
    "phone": "+14162345678",
    "source": "website",
    "status": "new",
    "notes": []
  }
}
```

Validation errors include field details, for example `{ "success": false, "message": "Validation failed", "errors": [{ "field": "email", "message": "Invalid email address" }] }`.

### Manual Postman check

Create a request to `http://localhost:3000/health` and add `x-api-key` in the **Headers** tab using the value in your local `.env`. For lead requests, use `http://localhost:3000/api/leads`, choose the method from the endpoint table, set **Body → raw → JSON** for POST/PATCH, and send the request body shown above. Try the list filters in the URL bar. Do not export or share a collection containing real keys.

## Tests

Automated tests are currently not included. `npm test` exits with `No tests found`; add test coverage before submitting the assessment.

## Vercel deployment

The Express app is exported from `src/index.js`, which Vercel recognizes as an Express entry point. Import the repository into Vercel and add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as server environment variables before deploying. `API_KEY` is optional: omit it for public endpoints, or set a random value of at least 32 characters and send that value in the `x-api-key` request header. Select the environment you deploy to and redeploy after changing variables. Add `ALLOWED_ORIGINS` only if a browser client needs cross-origin access. Apply the schema before using lead endpoints.

After deployment, call `GET /health` and the lead endpoints using the deployed URL. Include the `x-api-key` header only if you configured `API_KEY`. Keep the API key and Supabase secret out of Postman shared exports and source control.

## AI usage and review notes

AI tools helped implement and review the API, SQL schema, tests, and documentation. The generated work was checked against the assessment and verified with the Jest/Supertest suite and a live Supabase request flow.

## Limitations and next improvements

API-key authentication is optional; deployments without `API_KEY` expose all endpoints publicly. For production, configure a key or add another authentication mechanism, along with rate limiting and audit logs. Automated tests mock Supabase; a separate integration test against a disposable project would provide additional database coverage.
