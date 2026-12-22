# Devinator

Devinator is a lightweight personal uptime dashboard and keep-alive ping service for Render-hosted websites. It runs on Vercel Hobby and is triggered every 10 minutes by cron-job.org, so your computer does not need to be on.

## How it works

- `data/monitors.json` is the only configuration file.
- cron-job.org calls `GET /api/keep-alive` with a secret header.
- The API checks every enabled website independently (8 second timeout, max 5 concurrent checks).
- Results are kept in the server instance's memory and shown on the dashboard via `GET /api/status`.
- The **Check All Now** button calls `/api/dashboard/check`, which securely forwards to the protected `POST /api/check`.
- The **Manage** button lets you add, edit, disable, and delete websites from the GUI. It commits `data/monitors.json` to your private GitHub repo through the free GitHub REST API, which triggers a Vercel redeploy.

Monitoring itself is never driven by the dashboard. It is driven only by the external scheduler.

## Requirements

- Node.js 20+
- npm
- Free GitHub account (private repository)
- Free Vercel account
- Free cron-job.org account

## Local setup

```bash
npm install
cp .env.example .env.local
# Edit .env.local and set a strong random MONITOR_TOKEN
npm run dev
```

Open <http://localhost:3000>.

Edit `data/monitors.json` to add websites:

```json
{
  "monitors": [
    {
      "id": "1",
      "name": "Portfolio Website",
      "url": "https://portfolio.onrender.com",
      "enabled": true
    }
  ]
}
```

Only `http` and `https` URLs are accepted. Localhost, private IP ranges, link-local/metadata addresses, credentials in URLs, and non-default ports are rejected to prevent SSRF.

## API endpoints

| Endpoint | Auth | Purpose |
| --- | --- | --- |
| `GET /api/keep-alive` | `x-monitor-token` header or `Bearer` token | Checks all enabled monitors; called by cron-job.org |
| `GET /api/status` | None | Returns cached results for the dashboard |
| `POST /api/check` | `x-monitor-token` header or `Bearer` token | Runs a fresh check |
| `POST /api/dashboard/check` | None (server adds secret) | Dashboard proxy for the manual button |
| `GET /api/monitors` | None | Returns the current monitor list for the editor |
| `PUT /api/monitors` | `x-monitor-token` header | Validates and commits the edited list to GitHub |

Example:

```bash
curl -H "x-monitor-token: YOUR_TOKEN" https://YOUR-VERCEL-DOMAIN/api/keep-alive
```

## Testing

```bash
npm test
```

Individual test groups:

```bash
npm run test:validation   # URL/SSRF and config validation
npm run test:timeout      # Request timeout behavior
npm run test:integration  # Real API flow against public endpoints
```

## Deploy to Vercel

1. Create a **private** GitHub repository and push this project.
2. In Vercel, choose **Add New → Project** and import that private repository.
3. Framework preset: **Next.js**. Build command and output are auto-detected.
4. Add these Environment Variables:
   - `MONITOR_TOKEN` — a long random secret (for example, output of `openssl rand -hex 32`)
   - `GITHUB_TOKEN` — a fine-grained GitHub token (setup below)
   - `GITHUB_REPO` — `owner/repo`, e.g. `your-username/Devinator`
   - `GITHUB_BRANCH` — optional, defaults to `main`
   - Apply them to **Production**, **Preview**, and **Development** as needed.
5. Click **Deploy**.
6. Visit `https://YOUR-VERCEL-DOMAIN/api/status` to confirm it returns JSON.

Never commit `.env.local`. Secrets must only live in Vercel environment variables.

### GitHub token for GUI editing

1. In GitHub, go to **Settings → Developer settings → Fine-grained tokens → Generate new token**.
2. Name it `Devinator`, choose an expiry, and select **Only select repositories** → your private Devinator repo.
3. Under **Permissions → Repository permissions**, set **Contents: Read and write**.
4. Generate the token and copy it immediately.
5. Paste it into Vercel as `GITHUB_TOKEN` and set `GITHUB_REPO` to `owner/repo`.

If the default branch is not `main`, also set `GITHUB_BRANCH` to its exact name. Protected branch rules can block commits from the token; allow the token or use an unprotected branch.

## cron-job.org setup (manual)

This is not configured automatically. You must do it yourself:

1. Sign up at <https://cron-job.org> and verify your email.
2. Go to **Cronjobs → Create cronjob**.
3. Set **Title**: `Devinator Keep-Alive`.
4. Set **URL**: `https://YOUR-VERCEL-DOMAIN/api/keep-alive`.
5. Set **HTTP method**: `GET`.
6. Set **Schedule** to **Every 10 minutes**.
7. Under **Advanced → Request headers**, add:
   - Header name: `x-monitor-token`
   - Header value: the same `MONITOR_TOKEN` value from Vercel.
8. Enable **Notifications on failure** if available, and add your email.
9. Save the job, then click **Run now / Test** and confirm the response is HTTP 200 with `"ok": true`.

Alternative: cron-job.org may offer an **Authorization** setting. If you use it, choose Bearer and enter the same token; the API accepts both `x-monitor-token` and `Authorization: Bearer ...`.

## Adding websites later

### Option A — Dashboard (GUI)

1. Open the dashboard and click **Manage**.
2. Enter your `MONITOR_TOKEN` (the same one used in cron-job.org). It is kept only in memory for that request.
3. Add, edit, disable, or remove websites, then click **Save changes**.
4. Devinator commits `data/monitors.json` to your private repo and Vercel redeploys automatically.
5. The next scheduled cron run uses the new list.

Private/loopback URLs, duplicate IDs, and non-HTTP(S) URLs are rejected before any commit happens. A maximum of 50 monitors is allowed.

### Option B — Edit the JSON file

1. Edit `data/monitors.json`.
2. Commit and push to the private GitHub repository.
3. Vercel automatically redeploys from the new commit.
4. The next scheduled cron run picks up the change.

Set `enabled` to `false` to pause a monitor without deleting it.

## Limitations (important)

- **Uptime is not guaranteed.** Devinator reduces the chance Render free services spin down, but Render's policies can still suspend services and Vercel/cron-job.org can have outages.
- **No database:** results live in memory. A Vercel function restart clears the dashboard until the next scheduled check. Multiple Vercel regions/instances may show different cached results. This is intentional to stay free and simple.
- **Configuration requires a redeploy:** whether you use the GUI or edit JSON manually, Vercel needs about 1–2 minutes to redeploy before the running instance uses the new list. The running instance's in-memory cached list is not mutated by a GUI save.
- **GitHub token scope:** the fine-grained token can write to the JSON file in your repo. Treat it like a password and never expose `GITHUB_TOKEN` to the browser. GitHub API rate limits and protected branch rules can block a GUI save.
- **Free-tier limits:** Vercel Hobby and cron-job.org have fair-use limits. A 10-minute interval is typically fine for a small number of websites, but excessive monitors could increase function duration.
- **Costs:** this project uses free tiers only. Unexpected costs are unlikely, but you should keep your provider accounts on free plans and review their current limits.
- **Vercel cold starts:** the first request after inactivity may be slower.
- **Redirects are followed:** a monitor is `UP` when the final response is 2xx/3xx.

## Project structure

```text
app/
  page.tsx
  layout.tsx
  globals.css
  api/
    monitors/route.ts
    keep-alive/route.ts
    status/route.ts
    check/route.ts
    dashboard/check/route.ts
components/
  dashboard/
    dashboard.tsx
    monitor-card.tsx
    monitor-manager.tsx
    stat-card.tsx
  ui/
data/
  monitors.json
lib/
  github.ts
  monitor.ts
  validation.ts
  security.ts
  types.ts
  utils.ts
scripts/
  test-validation.mjs
  test-timeout.mjs
  test-monitoring.mjs
.env.example
README.md
```
