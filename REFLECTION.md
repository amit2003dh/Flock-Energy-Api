# Reflection Notes

### What assumptions did you make?
- Assumed the legacy portal data is read-only and that the default operator credentials (`operator@urja.local` / `urja-ops-2026`) remain static.
- Assumed session tokens expire after 1 hour (or when invalidated by the server), so I designed transparent auto-reauthentication inside `urjaClient.js` whenever a 401 or redirect occurs.
- Assumed the data scale (~400 meters, 20 transformers) fits easily in memory for hierarchy building and simple TTL caching without needing a database for this version.

### Which part was the most difficult, and how did you get unstuck?
- The trickiest part was figuring out why my initial `POST` requests to `/login` kept returning `403 Cross-site POST form submissions are forbidden`.
- I got unstuck by inspecting SvelteKit's CSRF handling rules and checking DevTools network headers. SvelteKit requires the `Origin` header to match the portal domain (`https://urja-ops.flockenergy.tech`). Once I passed explicit `Origin` and `Referer` headers, authentication succeeded.

### If you had another day, what would you improve?
- Add SQLite/PostgreSQL with geospatial indexing (SpatiaLite or PostGIS) so downstream clients can run spatial queries like "find meters within 2km of location X".
- Replace the in-memory cache with Redis and add rate-limiting (`express-rate-limit`) to protect the legacy portal from heavy request spikes.
- Add automated integration tests using `supertest` and `jest`.

### What mistake did you make while solving this?
- Initially, I expected `/meters` to return a fully rendered HTML table with meter rows that I could parse with Cheerio. When raw HTML returned `0 total`, I realized SvelteKit handles page data client-side by calling internal JSON endpoints (`/portal/meters/search` and `__data.json`).

### If you were reviewing your own submission, what would you criticise?
- The in-memory cache resets whenever the server restarts.
- Fallback credentials are stored as default parameters in code (convenient for local evaluation, but ideally all secrets should come strictly from environment variables in production).
