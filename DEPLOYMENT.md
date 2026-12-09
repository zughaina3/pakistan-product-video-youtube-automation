# Deploy Bazarix Phase 4 to a public URL

This app needs **PostgreSQL**, **Redis**, a **Next.js web process**, and a **background worker** (YouTube scheduler). You cannot get a stable public URL from `npm run dev` alone—you deploy to a cloud host (or a VPS) and point a URL at it.

The repo includes:

| File | Purpose |
|------|---------|
| `Dockerfile` | Production container image |
| `docker-compose.prod.yml` | Full stack on your own server |
| `render.yaml` | One-click blueprint on [Render](https://render.com) |

---

## Free hosting without hurting your capstone / demo

Examiners care that the **live product matches your architecture** (Postgres, Redis, R2, OAuth, scheduled publish)—not whether you paid for servers. Free is fine if you avoid these **value killers**:

| Pitfall | Why it looks bad | Free fix |
|--------|-------------------|----------|
| Videos/images “vanish” after redeploy | Looks unfinished | Use **Cloudflare R2** (`STORAGE_DRIVER=r2`) — generous free tier; matches your README architecture |
| YouTube connect fails | Core Phase 4 feature broken | Set production `APP_URL` + `GOOGLE_REDIRECT_URI` in Google Cloud **and** Render |
| “Site is down” at viva start | Free Render **sleeps** after ~15 min idle | Open the URL **2–3 minutes before** presenting; hit `/api/health` once |
| Empty intelligence screens | Data not loaded | Run `npm run seed:phases` once against production DB |
| Only showing `localhost` | Not really “deployed” | Share `https://….onrender.com` (HTTPS public URL is professional enough) |

**Recommended free stack (keeps full project value):**

1. **Render** blueprint (`render.yaml`) — web + Postgres + Redis, $0 plans.  
2. **Cloudflare R2** — free account, bucket + API keys (same as local dev, plus production CORS).  
3. **Google OAuth** — production redirect URI on your Render URL.  
4. **`RUN_WORKER_IN_WEB=true`** (already in blueprint) — scheduler works without a paid worker.  

**If sleep-on-idle is unacceptable** (always-on for a week-long evaluation): use **Oracle Cloud “Always Free”** ARM VM ($0/month, does not sleep) and run `docker-compose.prod.yml` there. More setup (~1–2 hours); see [Oracle Always Free](https://www.oracle.com/cloud/free/). Functionally the same capstone, just on your own small server.

---

## Option A — Render (fastest public URL, free tier)

Best if you want a URL like `https://bazarix-phase4-web.onrender.com` without managing a server.

### 1. Push code to GitHub

Your remote is already set:

`https://github.com/zughaina3/pakistan-product-video-youtube-automation.git`

Commit and push the deployment files, then sign in to GitHub if needed (`gh auth login`).

### 2. Create the blueprint on Render

1. Sign up at [render.com](https://render.com) and connect GitHub.
2. **New → Blueprint** → select this repository.
3. Render reads `render.yaml` and creates **Web**, **Postgres**, and **Key Value (Redis)**.
4. When prompted, set these **manual** environment variables on the web service:

| Variable | How to set |
|----------|------------|
| `APP_URL` | After first deploy: `https://<your-service-name>.onrender.com` (no trailing slash) |
| `GOOGLE_REDIRECT_URI` | `https://<your-service-name>.onrender.com/api/oauth/google/callback` |
| `TOKEN_ENCRYPTION_KEY` | 64 hex chars: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

**Do this for capstone quality (still free):** Cloudflare **R2** keys and `STORAGE_DRIVER=r2`. The blueprint defaults to `local` only so the first deploy works without R2; change to `r2` before you demo uploads/publishing. Local storage **is lost on redeploy** on Render.

The blueprint sets `RUN_WORKER_IN_WEB=true` so scheduling runs inside the web container (Render’s separate workers are paid).

### 3. Google OAuth & R2 for production

In [Google Cloud Console](https://console.cloud.google.com/):

- Add **Authorized redirect URI**: `https://YOUR-APP.onrender.com/api/oauth/google/callback`
- Set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` on Render.

For R2, add your production origin to the bucket **CORS** policy (PUT/GET from `https://YOUR-APP.onrender.com`).

### 4. Seed Phase 1–3 data (optional)

On Render Shell for the web service (or locally against prod `DATABASE_URL`):

```bash
npm run seed:phases
```

Upload CSVs into the repo under `data/project1/` and set `PROJECT1_DATA_DIR`, etc., if paths differ from defaults.

### 5. Verify

- Open `https://YOUR-APP.onrender.com`
- Check `https://YOUR-APP.onrender.com/api/health` → `"status":"ok"`

**Note:** Free web services spin down after ~15 minutes of no traffic; the first visit may take 30–60 seconds to wake up.

---

## Option B — VPS with Docker Compose (always-on, custom domain)

Use any cloud VM (DigitalOcean, AWS Lightsail, Hetzner, etc.) with Docker installed.

1. Copy `.env.example` → `.env` and set:
   - `POSTGRES_PASSWORD` (used by `docker-compose.prod.yml`)
   - `APP_URL=https://yourdomain.com`
   - `GOOGLE_REDIRECT_URI` matching `APP_URL`
   - Strong `JWT_SECRET` and `TOKEN_ENCRYPTION_KEY`
   - `DATABASE_URL` / `REDIS_URL` are overridden by compose for internal services

2. Build and run:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

3. Put **Nginx** or **Caddy** in front of port `3000` for HTTPS (Let’s Encrypt).

4. Seed data:

```bash
docker compose -f docker-compose.prod.yml exec web npm run seed:phases
```

---

## Option C — Railway / Fly.io

Same `Dockerfile` works:

- **Web:** default `CMD` (`npm run start`)
- **Worker:** second service, command `npm run worker`, same image
- Add managed **Postgres** and **Redis** plugins; copy env vars from `.env.example`

Set `APP_URL` to Railway/Fly’s generated HTTPS URL before using Google OAuth.

---

## Environment checklist (production)

| Variable | Required |
|----------|----------|
| `APP_URL` | Yes — public `https://...` base URL |
| `DATABASE_URL` | Yes |
| `REDIS_URL` | Yes (or set `USE_BULLMQ=false` for DB-only polling; worker still required) |
| `JWT_SECRET` | Yes — long random string |
| `TOKEN_ENCRYPTION_KEY` | Yes — 64 hex characters |
| `GOOGLE_*` | For YouTube connect |
| `R2_*` | For durable video/image storage (else `STORAGE_DRIVER=local`) |

---

## What we cannot do from your laptop alone

Publishing a URL requires **your** cloud account (Render, VPS, etc.) and **secrets** (Google OAuth, optional R2). After you push this repo and follow Option A or B, the site is reachable worldwide at the URL your host assigns (or your custom domain).

If you want help on a specific host (Render vs Railway vs a university server), say which one and we can tailor the env vars step by step.