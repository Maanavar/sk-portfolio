# Groq Proxy Setup

This portfolio now expects its AI tools to call a server-side proxy endpoint instead of using a visitor-supplied Groq key in the browser.

## What changed

- The front end now sends AI requests to `/api/groq` by default.
- The proxy URL is configurable through `<meta name="sk-groq-proxy-url" ...>` in `index.html`.
- Live-tool UI is enabled by default and no longer asks visitors for an API key.

## Cloudflare Worker deployment

1. Install Wrangler if you do not already have it:

   ```bash
   npm install --save-dev wrangler
   ```

2. Check `wrangler.jsonc` in the repository root. This is the config that gets deployed. `cloudflare/wrangler.jsonc.example` is a copy of it to start from if you need a new one.
3. Set the Groq secret:

   ```bash
   npx wrangler secret put GROQ_API_KEY
   ```

4. Optional but recommended secrets/vars:

   - `ALLOWED_ORIGINS`: comma-separated list of allowed site origins, such as `https://senthilsivaraman.com`
   - `RATE_LIMIT_MAX_REQUESTS`: default `10`
   - `RATE_LIMIT_WINDOW_MS`: default `3600000` (1 hour)
   - `RATE_LIMIT_SALT`: optional extra salt for hashing visitor IPs before they are used as rate-limit keys. Without it, someone who can see the keys could work out the IPv4 addresses by trying them all. Use a long random value, and set it as a secret rather than in `wrangler.jsonc`:

     ```bash
     npx wrangler secret put RATE_LIMIT_SALT
     ```

   - `GROQ_MODEL`: default `openai/gpt-oss-120b`

5. Before the first deploy with rate limiting, [check the `v1` migration](#checking-the-v1-migration).
6. Deploy:

   ```bash
   npx wrangler deploy
   ```

## Rate limiting

Each visitor can make `RATE_LIMIT_MAX_REQUESTS` requests in any `RATE_LIMIT_WINDOW_MS`. The window slides: a slot frees up once the request that used it is older than the window. Zero, negative and non-numeric values fall back to the defaults.

- **Who counts as a visitor:** the IP address Cloudflare reports in `CF-Connecting-IP`, which a client cannot fake. IPv6 visitors are grouped by `/64` network, because one connection can use any address in it. People behind the same IP share one limit.
- **What is stored:** the times of the recent requests, in a Durable Object (`IpRateLimiter`) named by the SHA-256 hash of the salt and IP. The record is deleted one window after the visitor's last forwarded request. Changing `RATE_LIMIT_SALT` resets everyone's limit.
- **What counts:** every request passed on to Groq, even if Groq then fails. Requests the Worker rejects first (wrong path, method or origin, invalid body, limit already reached) do not count.
- **At the limit:** the Worker answers `429` with the usual CORS headers and a `Retry-After` header in seconds. Groq's own `429`, when the shared key runs out, is also passed on as `429`, without `Retry-After`.
- **If the limiter is missing or failing:** the Worker answers `503` and does not call Groq.

The limit is per visitor. It does not cap the total across all visitors.

If you change either value, change it in both wrangler configs and the test that checks them. The message visitors see at the limit, in `js/ai.js`, gives no number, so it can stay as it is.

`js/ai.js` tells the limits apart by the error text: Groq's says "per minute" or "per day", and anything else is treated as the visitor's own limit. Keep those words out of the Worker's own error.

### Checking the `v1` migration

The Durable Object class is created by the `v1` migration in `wrangler.jsonc`. Wrangler compares the deployed Worker's migration tag with the config and applies only what is missing. To see the deployed tag, get the current version ID:

```bash
npx wrangler deployments status
```

Then look for `migration_tag` in that version's details:

```bash
npx wrangler versions view <version-id> --json
```

- **No `migration_tag`:** `v1` has never run. Deploying applies it.
- **`"migration_tag": "v1"`:** it has already run, and Wrangler skips it. This is fine if it created `IpRateLimiter`. If it created a different class, add a `v2` migration for `IpRateLimiter` instead of editing `v1`.
- **Any other tag:** stop and find out where it came from before deploying.

Once `v1` is applied, `wrangler rollback` cannot go back to a version from before it. To undo the limiter, deploy a new version instead.

### Testing

The tests need Node 22 or later and no packages. Groq is mocked:

```bash
node --test
```

To check the config without deploying:

```bash
npx wrangler deploy --dry-run
```

## Routing options

Use one of these approaches:

- Best UX: route the Worker to `https://senthilsivaraman.com/api/groq` and leave the meta tag as `/api/groq`.
- Fastest setup: use the generated `*.workers.dev/api/groq` URL and update the `sk-groq-proxy-url` meta tag in `index.html` to that full URL.

If you use a separate `workers.dev` hostname, make sure `ALLOWED_ORIGINS` contains the portfolio origin, not the worker origin.

## Notes

- The Worker only accepts `POST /api/groq`.
- Requests are origin-checked, token-capped, and rate-limited per visitor.
- The current browser code still sends the prompt/context payload, but the Groq key never leaves the Worker.
