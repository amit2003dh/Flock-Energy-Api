# Flock Energy — Urja Meter Ops REST API Wrapper

A clean REST API service written in Node.js and Express that wraps the legacy Urja Meter Ops portal (`https://urja-ops.flockenergy.tech`).

It automates authentication, handles session cookies, cleans up raw HTML / SvelteKit payloads into structured JSON, and exposes documented REST endpoints.

---

## Deliverables & Documents

- **Protocol Breakdown**: [PROTOCOL.md](PROTOCOL.md) — How the Urja portal works under the hood.
- **OpenAPI Spec**: [openapi.json](openapi.json) — OpenAPI 3.0 specification for this API.
- **Reflection Notes**: [REFLECTION.md](REFLECTION.md) — Answers to reflection prompts.

---

## Quick Start

### Requirements
- Node.js (v18+)
- npm

### Installation & Run

```bash
git clone https://github.com/your-username/flock-energy-api.git
cd flock-energy-api
npm install
npm start
```

The server runs at `http://localhost:3000`.

### Interactive API Docs
Open `http://localhost:3000/docs` in your browser to view and test endpoints using Swagger UI.

### Verification Test
Run the automated endpoint test suite:
```bash
npm test
```

---

## Project Structure

```
flock-energy-api/
├── src/
│   ├── client/
│   │   └── urjaClient.js      # Portal adapter (Auth, cookies, HMAC signing, requests)
│   ├── routes/
│   │   ├── auth.js            # Auth routes
│   │   ├── meters.js          # Meter listing, details, location, consumption, bulk export
│   │   ├── hierarchy.js       # Reconstructed electricity distribution network tree
│   │   └── transformers.js   # Transformers listing
│   ├── utils/
│   │   └── cache.js           # Simple in-memory TTL cache
│   └── app.js                 # Express app configuration
├── test/
│   └── verify_api.js          # Integration test script
├── openapi.json               # OpenAPI 3.0 description
├── PROTOCOL.md                # Portal reverse-engineering notes
├── REFLECTION.md              # Reflection answers
├── package.json
└── server.js                  # Entry point
```

---

## API Endpoints & Examples

### Overview
- `GET /` — API welcome and endpoint summary
- `GET /docs` — Interactive Swagger UI
- `GET /openapi.json` — Raw OpenAPI spec

### Auth
- `POST /api/v1/auth/login` — Log into Urja portal
- `GET /api/v1/auth/status` — Check current session status

### Meters
- `GET /api/v1/meters?q={search}&page={page}` — List/search meters
- `GET /api/v1/meters/{id}` — Meter nameplate details, location & latest readings
- `GET /api/v1/meters/{id}/location` — Meter coordinates
- `GET /api/v1/meters/{id}/consumption` — Energy consumption history
- `GET /api/v1/meters/export/bulk` — HMAC-signed bulk export of all meters with grid hierarchy

#### Sample Request:
```bash
curl http://localhost:3000/api/v1/meters/J100000
```

#### Sample Response:
```json
{
  "meterId": "J100000",
  "detail": {
    "Serial No": "SE33962",
    "Make": "HPL",
    "Phase Type": "single",
    "Installation Status": "Decommissioned",
    "Installation Type": "Whole Current",
    "Build": "legacy",
    "DT Code": "DT-001"
  },
  "location": {
    "latitude": "26.938961002479868",
    "longitude": "75.83095696146852"
  },
  "latestConsumption": [
    {
      "timestamp": "23/06/2026 23:30",
      "kwh": "48438.74",
      "kvah": "52313.84",
      "voltR": "226"
    }
  ]
}
```

### Transformers & Network Hierarchy
- `GET /api/v1/transformers?page={page}` — List distribution transformers
- `GET /api/v1/hierarchy` — Reconstructed grid hierarchy (`Zone -> Circle -> Division -> Subdivision -> Substation -> Feeder -> DT -> Meters`)

#### Sample Request:
```bash
curl http://localhost:3000/api/v1/hierarchy
```

---

## Trade-offs & Design Decisions

1. **Express.js & Modular Routes**: Simple, clear structure split into client adapter, routes, and cache.
2. **Auto Re-authentication**: The client adapter detects 401s and redirects, logging back in automatically so downstream consumers don't have to handle session cookies.
3. **HMAC SHA-256 Signed Bulk Export**: Discovered an internal `/portal/export` endpoint that signs requests using HMAC SHA-256 with a key from `/portal/keys`. Using this allows fetching the full dataset efficiently instead of hammering individual pages.
4. **Simple In-Memory Cache**: A lightweight TTL cache (`src/utils/cache.js`) prevents unnecessary repetitive traffic to the portal.

---

## Skipped & Future Improvements

- **Persistent Database**: Left out database storage to keep setup zero-config for evaluation.
- **Geospatial Indexing**: With more time, I'd add SQLite/PostgreSQL with spatial indexing for proximity queries.
- **Redis Caching**: Upgrade the in-memory cache to Redis for multi-instance scaling.

---

## Reflection

### Assumptions
Assumed portal data is read-only and credentials (`operator@urja.local`) stay static. Assumed session tokens expire hourly and added dynamic re-login in the adapter.

### Most Difficult Part
Solving `403 Cross-site POST form submissions are forbidden` on login. SvelteKit checks `Origin` and `Referer` headers on form POSTs. Passing matching headers resolved it.

### What to Improve with Another Day
Add SQLite with geospatial indexing for proximity search, Redis caching, and contract tests with `supertest`.

### Mistake Made
Initially expected `/meters` to be a server-rendered HTML table. Realized SvelteKit loads table data asynchronously from `/portal/meters/search`.

### Self-Criticism
In-memory cache resets on process restart. Fallback credentials exist in code for quick evaluation, whereas production code should require env vars.
