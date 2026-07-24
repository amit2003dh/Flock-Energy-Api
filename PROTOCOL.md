# How Urja Meter Ops Works Under the Hood (PROTOCOL.md)

This document notes my findings after reverse-engineering the internal **Urja Meter Ops** legacy portal (`https://urja-ops.flockenergy.tech`).

---

## 1. Stack & Architecture

- The portal is built with **SvelteKit** and bundled using Vite.
- Page navigation relies on internal SvelteKit JSON data loaders (`__data.json`) and lightweight backend micro-service endpoints under `/portal/*`.
- Authentication uses a standard session cookie named `__Secure-better-auth.session_token`.

---

## 2. Authentication Flow

- **Endpoint**: `POST /login`
- **Body**: `email=operator%40urja.local&password=urja-ops-2026` (`application/x-www-form-urlencoded`)
- **Key Headers**:
  - `Origin: https://urja-ops.flockenergy.tech`
  - `Referer: https://urja-ops.flockenergy.tech/login`
  - `x-sveltekit-action: true`

**Note on CSRF protection**: SvelteKit checks `Origin` and `Referer` headers on form actions. If you send a POST request without these headers, the portal returns `403 Cross-site POST form submissions are forbidden`. Upon successful login, the server responds with a `303` redirect and sets `__Secure-better-auth.session_token`.

---

## 3. Micro-service Endpoints Discovered

1. **Meter Search & List**:
   - `GET /portal/meters/search?q={query}&page={page}`
   - Returns paginated list of smart meters with fields: `meterId`, `serialNo`, `make`, `phaseType`, `installStatus`, `dtCode`.

2. **Meter Nameplate & Hierarchy**:
   - `GET /meters/{meterId}/__data.json`
   - SvelteKit page data node format. Contains parameter nameplate pairs (Serial No, Phase Type, Make, DT Code) and grid hierarchy mapping (`Zone`, `Circle`, `Division`, `Subdivision`, `Substation`, `Feeder`, `DT`).

3. **Geographic Coordinates**:
   - `GET /portal/meters/{meterId}/geo`
   - Returns `{ "data": { "latitude": "...", "longitude": "..." } }`.

4. **Energy Consumption**:
   - `GET /portal/meters/{meterId}/energy`
   - Returns array of interval readings: `timestamp`, `kwh`, `kvah`, `voltR`.

5. **Transformers List**:
   - `GET /portal/dts?page={page}`
   - Returns paginated distribution transformers list.

6. **HMAC-Signed Bulk Export Path**:
   - By inspecting SvelteKit JavaScript chunk `4.2Bgc2kUI.js`, I found an internal export feature that uses Web Crypto HMAC SHA-256 signing:
   - Secret key endpoint: `GET /portal/keys` -> returns `{"data": {"signingSecret": "..."}}`
   - Signed export request: `GET /portal/export?page={page}`
   - Headers required:
     - `x-timestamp`: UNIX epoch timestamp in seconds.
     - `x-signature`: HMAC-SHA256 hex string generated from `GET\n/portal/export\npage={page}\n{timestamp}` using `signingSecret`.
   - This endpoint returns full detailed meter objects along with their complete nested network hierarchy (`zone`, `circle`, `division`, `subdivision`, `substation`, `feeder`, `dt`) for all 403 meters in a single call.

---

## 4. Summary of Quirks Found

- Standard form posts fail with `403` unless the `Origin` header matches the portal domain.
- SvelteKit initial HTML render of `/meters` displays `0 total` because data is fetched client-side after mounting.
- Session token expires after 1 hour or on server restart, requiring automated re-authentication logic in client wrappers.
