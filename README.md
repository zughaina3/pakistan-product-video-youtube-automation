# Bazarix Studio — Phase 4: Automated Product Video Scheduling & YouTube Publishing Platform

> **Capstone Phase 4** of the 4-phase Pakistani D2C Digital Marketing & E-Commerce Intelligence Suite.

---

## 1. Cross-Phase Architecture (Phases 1–4)

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ Phase 1: Market & Content Intelligence (pakistan-digital-marketing-intel)  │
│  • 624 real scraped YouTube videos (pakistani_clothing_videos_metadata.csv)│
│  • 6,247 real cleaned comments (pakistan_social_media_cleaned.csv)         │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ Project1Video + Project1Comment (Strict)
┌───────────────────────────────────▼────────────────────────────────────────┐
│ Phase 2: Ad Budget Optimizer      │ Phase 3: Audience Intelligence         │
│  • SLSQP campaign ROAS/CPA/city   │  • English / Roman Urdu / Code-Mixed   │
│    allocations (BudgetCampaignRef)│    segments & PKT windows (AudienceRef)│
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────────┐
│ Phase 4: Automated Video Scheduling & YouTube Publishing Platform          │
│                                                                            │
│  [Next.js App Router UI] ──► [API Routes] ──► [PostgreSQL + Prisma]        │
│         │                         │                     │                  │
│         │ Presigned PUT           │                     │ Lease Lock       │
│         ▼                         ▼                     ▼                  │
│  [Cloudflare R2 Bucket]    [Google OAuth 2.0]   [BullMQ + Redis Worker]    │
│   Videos & Multi-Angle     AES-256-GCM Tokens   Streams R2 ──► YouTube     │
│   Product Images           + Auto Refresh       videos.insert + thumbnails │
└────────────────────────────────────────────────────────────────────────────┘
```

### Strict Data & Grounding Guarantee
- **Single Source of Truth:** Only exact videos (`pakistani_clothing_videos_metadata.csv`) and organic cleaned comments (`pakistan_social_media_cleaned.csv`) from Project 1 are imported into `Project1Video` and `Project1Comment`.
- **Zero Fabrication:** No synthetic videos, fake view counts, or invented comments are ever generated. Unlinked products cleanly display `"No linked Project 1 records"`.
- **External Video Workflow:** Product videos are produced in external tools and uploaded directly to Cloudflare R2; this platform focuses on product/angle intake, R2 storage, scheduling, OAuth 2.0 channel linking, and automated YouTube publishing.

---

## 2. Folder Structure

```text
phase4-platform/
├── prisma/
│   ├── schema.prisma          # PostgreSQL models (Users, Projects, Products, Angles, Videos, OAuth, Jobs, Logs, Phases 1-3)
│   └── seed-phases.ts         # Idempotent CLI loader for Phase 1, 2, and 3 datasets
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/          # register, login, logout, me
│   │   │   ├── oauth/google/  # start, callback (CSRF state + AES-256-GCM encrypted token storage)
│   │   │   ├── phases/        # GET/POST strictly grounded Phase 1-3 queries & sync
│   │   │   ├── products/      # CRUD + multi-angle image attach, reorder, delete
│   │   │   ├── projects/      # CRUD + Phase 1/2/3 linking
│   │   │   ├── schedules/     # create, filter, edit/reschedule, cancel, retry
│   │   │   ├── storage/       # HTTP Range video/image stream proxy + local dev fallback
│   │   │   ├── uploads/       # presigned R2 PUT URL generator
│   │   │   ├── videos/        # CRUD + custom thumbnail management
│   │   │   └── youtube/       # connected channels, token refresh verification, disconnect
│   │   ├── intelligence/      # Cross-Phase Explorer UI (Phases 1-3)
│   │   ├── login/ & register/ # Authentication UI
│   │   ├── products/          # Product Intake & Multi-Angle Image Gallery UI
│   │   ├── projects/          # Workspace & Cross-Phase Linking UI
│   │   ├── scheduler/         # Timezone-aware Scheduler (Asia/Karachi default)
│   │   ├── videos/            # Cloudflare R2 Uploader, Library & Preview Player
│   │   ├── youtube/           # Google OAuth 2.0 Channel Connection Manager
│   │   └── page.tsx           # Main Automation & Publishing Dashboard (List + Calendar)
│   ├── components/            # AppShell & StatusBadge
│   ├── lib/                   # auth, crypto (AES-256-GCM), env, phase-loaders, prisma, queue, storage (R2), timezone, youtube
│   └── worker/
│       ├── publisher.ts       # Idempotent DB lease lock + R2 stream -> YouTube videos.insert + retry backoff
│       └── scheduler.ts       # BullMQ + Redis worker with durable PostgreSQL polling fallback
├── tests/core.test.ts         # Vitest unit/grounding tests
├── docker-compose.yml         # Local PostgreSQL 16 + Redis 7
└── .env.example               # Complete environment template
```

---

## 3. Setup & Quickstart

### Step 1: Environment Variables
```bash
cp .env.example .env
```
Fill in:
- `DATABASE_URL` (PostgreSQL)
- `REDIS_URL` (Redis for BullMQ)
- `JWT_SECRET` & `TOKEN_ENCRYPTION_KEY` (64-char hex string for AES-256-GCM)
- **Cloudflare R2:** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`
  - Configure CORS on your Cloudflare R2 bucket to allow `PUT` and `GET` from `http://localhost:3000`.
  - For offline local demos without R2 keys, you may set `STORAGE_DRIVER="local"`.
- **Google OAuth 2.0 & YouTube Data API v3:**
  1. In Google Cloud Console, enable **YouTube Data API v3**.
  2. Create an OAuth 2.0 Web Client with Authorized Redirect URI: `http://localhost:3000/api/oauth/google/callback`.
  3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in `.env`.

### Step 2: Start Infrastructure & Push Schema
```bash
docker compose up -d
npm install
npx prisma db push
```

### Step 3: Import Project 1–3 Datasets (Strict Grounding)
By default, `PROJECT1_DATA_DIR`, `PROJECT2_DATA_DIR`, and `PROJECT3_DATA_DIR` point directly to `../Final Big Data Analysis Project/...`.
If moving this app standalone, drop Project 1 CSVs (`pakistani_clothing_videos_metadata.csv` and `pakistan_social_media_cleaned.csv`) into `phase4-platform/data/project1/`.
```bash
npm run seed:phases
```

### Step 4: Deploy to a public URL
See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for Render, VPS (Docker Compose), or Railway/Fly instructions.

### Step 5: Run Web App & Background Worker (local)
In Terminal 1 (Next.js App):
```bash
npm run dev
```
In Terminal 2 (Persistent Scheduler & YouTube Publishing Worker):
```bash
npm run worker
```

---

## 4. Technical Demo / Viva Walkthrough Script
1. **Register & Project Context (`/register`, `/projects`):** Create a Pakistani fashion brand project (default timezone `Asia/Karachi`), and link a Phase 2 Budget Campaign (`Eid_Festive_Collection`) and Phase 3 Audience Segment (`Price-Sensitive Bargain Seekers`).
2. **Product & Multi-Angle Intake (`/products`):** Create a product (with transparent PKR price + COD badge to avoid Project 1's "Price in DM" friction), upload `FRONT`, `BACK`, `CLOSEUP` shots, and reorder them.
3. **Cross-Phase Insights (`/intelligence`):** Show real Project 1 scraped videos (`Maria.B`, `Asim Jofa`, `Khaadi`) and exact comments—or show the clean `"No linked Project 1 records"` state on unlinked products.
4. **R2 Video Upload & Preview (`/videos`):** Upload an externally generated `.mp4` promo video + custom thumbnail to Cloudflare R2 and preview it via the Range-streaming player.
5. **YouTube OAuth 2.0 (`/youtube`):** Connect a YouTube channel via Google consent screen; show AES-256-GCM encrypted token status and automatic refresh verification.
6. **Schedule & Automated Publish (`/scheduler`, `/`):** Schedule the video for 1–2 minutes ahead in `Asia/Karachi`. Watch the background worker acquire the atomic DB lock, refresh the OAuth token if needed, stream the video from R2 to YouTube Data API v3, apply the thumbnail, and populate the live `https://www.youtube.com/watch?v=...` link and audit trail on the Dashboard.
