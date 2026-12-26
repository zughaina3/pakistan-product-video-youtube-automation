# 🇵🇰 Bazarix Studio — Automated Product Video Scheduling & YouTube Publishing Platform
### Full-Stack Marketing Automation, Multi-Angle Product Studio, Cloudflare R2 Storage, Google OAuth 2.0 & Idempotent YouTube Publishing Engine (Phase 4)

[![Next.js](https://img.shields.io/badge/Next.js-15.5%20App%20Router-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8%20Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Executive PDF](https://img.shields.io/badge/Report-Final%20Project%20PDF-red?logo=adobeacrobatreader&logoColor=white)](reports/Phase4_Automated_YouTube_Publishing_Platform_Report.pdf)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18%20%2B%20Prisma-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Cloudflare R2](https://img.shields.io/badge/Storage-Cloudflare%20R2-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/r2/)
[![YouTube API](https://img.shields.io/badge/YouTube-Data%20API%20v3%20%2B%20OAuth%202.0-FF0000?logo=youtube&logoColor=white)](https://developers.google.com/youtube/v3)
[![BullMQ](https://img.shields.io/badge/Queue-BullMQ%20%2B%20Redis%208-DC382D?logo=redis&logoColor=white)](https://docs.bullmq.io/)
[![Vitest](https://img.shields.io/badge/Tests-9%2F9%20Passing-16A34A?logo=vitest&logoColor=white)](tests/core.test.ts)
[![Market](https://img.shields.io/badge/Market-Pakistan%20D2C%20E--Commerce-00563B)](https://en.wikipedia.org/wiki/Economy_of_Pakistan)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 📌 1. Capstone Background & Industry Problem

> **The Operational Bottleneck in Pakistani D2C E-Commerce:**  
> *"We analyzed 6,246 real Pakistani buyer comments (Phase 1), optimized our Rs. 1M ad budget across channels and cities (Phase 2), and clustered English & Roman Urdu buyer personas (Phase 3). Now—how do Pakistani brands automate product intake, cloud video storage, and timed YouTube publishing at scale without manual uploads?"*

Direct-to-consumer (D2C) Pakistani fashion and lifestyle brands launching **stitched lawn pret, festive silk collections, and ready-to-wear kurtis** generate promotional product videos in external tools, yet lose campaign momentum due to manual YouTube uploads, inconsistent posting windows (missing the empirically verified **18:00–23:00 PKT** evening prime slot), and fragmented product/image tracking.

**Bazarix Studio (Phase 4)** closes the loop on the 4-phase capstone suite by delivering a production-ready **Next.js + PostgreSQL + Cloudflare R2 + BullMQ + YouTube Data API v3** automation platform:

1. **Workspace & Product Intake:** User authentication (`bcryptjs` + HTTP-only JWT), multi-project switching, product metadata with transparent PKR pricing + Cash on Delivery (COD) indicators, and a reorderable **Multi-Angle Product Image Gallery** (`FRONT`, `BACK`, `LEFT_SIDE`, `RIGHT_SIDE`, `CLOSEUP`, `LIFESTYLE`, `PACKAGING`).
2. **Cloudflare R2 Video & Asset Storage:** Direct presigned `PUT` uploads with format/size validation (`.mp4`, `.mov`, `.webm`, `.jpg`, `.png`, `.webp`), custom thumbnails, safe asset deletion, and an authenticated **HTTP 206 Range streaming proxy** for instant in-browser `<video>` seeking.
3. **Google OAuth 2.0 & YouTube Data API v3:** Full OAuth 2.0 consent flow (`youtube.upload`, `youtube.readonly`, `userinfo.email`) with **AES-256-GCM encrypted token storage at rest**, automatic refresh token rotation, revocation detection, `videos.insert` streaming, and `thumbnails.set`.
4. **Timezone-Aware Automated Scheduling & Worker:** Explicit `Asia/Karachi` (PKT, UTC+5) to UTC wall-clock conversion, BullMQ + Redis delayed job queue paired with a durable PostgreSQL atomic lease-lock poller, exponential retry backoff, and full `PublishLog` audit trails.
5. **Strictly Grounded Cross-Phase Integration (Phases 1–3):** Connects directly to authentic Phase 1 videos/comments, Phase 2 ROAS/CPA campaigns, and Phase 3 audience segments—with **zero fabricated data**.

---

## 🔬 2. Four-Phase Capstone Architecture

![4-Phase Capstone Architecture](reports/figures/01_capstone_4phase_architecture.png)

```mermaid
flowchart TD
    P1["Phase 1: Market Intelligence<br/>624 Authentic Videos & 6,246 Cleaned Comments"] --> DB["PostgreSQL 18 + Prisma ORM<br/>(14 Relational Models)"]
    P2["Phase 2: Ad Budget Optimizer<br/>SLSQP ROAS, CPA & City Allocations"] --> DB
    P3["Phase 3: Audience Engine<br/>English / Roman Urdu Cohorts & PKT Windows"] --> DB
    UI["Phase 4 Web App (Next.js 15 + Tailwind CSS v4)<br/>Dashboard • Products • Video Library • Scheduler • YouTube • Insights"] --> API["22 Next.js App Router API Endpoints<br/>JWT Auth • Zod Validation • Presigned URLs"]
    API --> DB
    UI -- "Presigned PUT + HTTP 206 Range" --> R2["Cloudflare R2 Bucket<br/>(@aws-sdk/client-s3)"]
    API -- "AES-256-GCM Tokens" --> OAUTH["Google OAuth 2.0<br/>Offline Refresh + CSRF State"]
    API -- "Delayed Job Enqueue" --> REDIS["BullMQ + Redis 8"]
    REDIS --> WORKER["Background Publisher Worker<br/>Atomic DB Lease Lock + Exponential Backoff"]
    DB --> WORKER
    R2 -- "Stream Video & Thumbnail" --> WORKER
    WORKER -- "videos.insert + thumbnails.set" --> YT["YouTube Data API v3<br/>Live Watch URL + Audit PublishLog"]
```

### Connected Capstone Ecosystem (Phases 1–4)

| Phase | Repository | Core Focus | Phase 4 Integration Model |
| :---: | :--- | :--- | :--- |
| **Phase 1** | [pakistan-digital-marketing-intelligence](https://github.com/zughaina3/pakistan-digital-marketing-intelligence) | YouTube review scraping, bilingual NLP, *"Price in DM"* friction discovery | `Project1Video`, `Project1Comment`, `Project1Reference` |
| **Phase 2** | [pakistan-digital-advertising-budget-optimizer](https://github.com/zughaina3/pakistan-digital-advertising-budget-optimizer) | Pandas vs. MapReduce vs. Spark benchmarks & SLSQP Rs. 1M budget optimizer | `BudgetCampaignRef` |
| **Phase 3** | [pakistan-social-audience-intelligence-engine](https://github.com/zughaina3/pakistan-social-audience-intelligence-engine) | TF-IDF + SVD + K-Means English / Roman Urdu behavioral audience cohorts | `AudienceSegmentRef` |
| **Phase 4** | [pakistan-product-video-youtube-automation](https://github.com/zughaina3/pakistan-product-video-youtube-automation) | **Full-stack R2 video management, OAuth 2.0 & automated YouTube publishing** | `User`, `Project`, `Product`, `ProductImage`, `VideoAsset`, `YouTubeChannel`, `ScheduledPublishJob`, `PublishLog` |

---

## 📊 3. Strict Data Grounding Guarantee (Zero Fabrication)

![Project 1 Grounding Summary](reports/figures/02_project1_grounding_brand_summary.png)

> **Single Source of Truth Rule:**  
> Every benchmark video and customer comment inside Phase 4's database is imported **strictly** from Phase 1's authentic scraped datasets (`pakistani_clothing_videos_metadata.csv` and `pakistan_social_media_cleaned.csv`, excluding all non-organic/scaled rows).  
> - **624 authentic YouTube videos** and **6,246 unique cleaned organic comments** loaded via `npm run seed:phases` ([seed-phases.ts](prisma/seed-phases.ts)).  
> - **5 Phase 2 campaigns** (`Flash_Clearance_Sale`, `Lawn_Summer_Pret_2026`, `Eid_Festive_Collection`, `Winter_Shawl_Khaddar`, `Ready_To_Wear_Pret`) and **5 Phase 3 audience segments** loaded automatically.  
> - **Zero Dummy Data:** Any Phase 4 product or project without linked Phase 1 records renders a clean `"No linked Project 1 records"` empty state.

---

## ⚡ 4. Idempotent Scheduling & Publishing Engine

![Publishing Worker State Machine](reports/figures/03_publishing_worker_state_machine.png)

| Pipeline Stage | Implementation Detail | Reliability & Security Guarantee |
| :--- | :--- | :--- |
| **1. Timezone Conversion** | `zonedWallTimeToUtc()` in [`src/lib/timezone.ts`](src/lib/timezone.ts) | Converts `Asia/Karachi` (PKT, UTC+5) or user local wall time into exact UTC via two-pass `Intl.DateTimeFormat` offset math. |
| **2. Dual Queue + Poller** | [`src/lib/queue.ts`](src/lib/queue.ts) & [`src/worker/scheduler.ts`](src/worker/scheduler.ts) | Dispatches delayed BullMQ jobs in Redis while maintaining a durable PostgreSQL polling loop every 15s. |
| **3. Atomic Lease Lock** | `processPublishJob()` in [`src/worker/publisher.ts`](src/worker/publisher.ts) | Conditional `updateMany` (`status IN (SCHEDULED, PENDING) AND lockToken IS NULL`) eliminates duplicate uploads across workers. |
| **4. OAuth Auto-Refresh** | `ensureValidYouTubeAuth()` in [`src/lib/youtube.ts`](src/lib/youtube.ts) | Decrypts AES-256-GCM tokens, refreshes within 5 min of expiry, rotates encrypted credentials, and flags `REVOKED` / `EXPIRED` channels. |
| **5. R2 → YouTube Stream** | `uploadAssetToYouTube()` in [`src/lib/youtube.ts`](src/lib/youtube.ts) | Streams video bytes directly from Cloudflare R2 to YouTube `videos.insert()`, then applies custom thumbnail via `thumbnails.set()`. |
| **6. Retry & Audit Trail** | `PublishLog` in [`prisma/schema.prisma`](prisma/schema.prisma) | Exponential backoff (`2^attempt` min) for transient `429`/`5xx`/network errors, 15-min stale lock recovery, and immutable logs. |

---

## 🖥️ 5. Application Pages & Features

| Route | View | Capabilities |
| :--- | :--- | :--- |
| **`/`** | **Automation Dashboard** | KPI cards (**Scheduled**, **Pending/Processing**, **Published**, **Failed**), status tabs, search, **List & Calendar** views, pre-publish `<video>` preview modal, edit/reschedule, cancel, retry now, one-click copy/open YouTube link, and expandable `PublishLog` timeline. |
| **`/projects`** | **Projects & Phase Links** | Create, edit, switch, and delete projects; attach Phase 2 budget campaigns, Phase 3 audience segments, and exact Project 1 videos. |
| **`/products`** | **Products & Multi-Angle Studio** | Create products (SKU, PKR price, COD badge, YouTube title/description/tags), upload multi-angle images (`FRONT`, `BACK`, `LEFT_SIDE`, `RIGHT_SIDE`, `CLOSEUP`, `LIFESTYLE`, `PACKAGING`), reorder gallery shots, and inspect linked Project 1 records. |
| **`/videos`** | **Video Library (Cloudflare R2)** | Upload external `.mp4` / `.mov` / `.webm` videos with XHR progress bar, attach custom thumbnails, preview with Range seeking, edit metadata, and safely delete unused assets. |
| **`/scheduler`** | **Automated Scheduler** | Select video, channel, date/time, timezone (`Asia/Karachi` default), visibility (`PUBLIC`/`UNLISTED`/`PRIVATE`), optional YouTube native `publishAt`, and Phase 1/3 prime window hints (`18:00–23:00 PKT`). |
| **`/youtube`** | **YouTube OAuth 2.0** | Connect/disconnect Google channels, view channel avatar/handle/ID, test/refresh encrypted tokens, and handle revocation gracefully. |
| **`/intelligence`** | **Phases 1–3 Insights** | Search all 624 Project 1 videos and inspect exact 6,246 comments (sentiment, topic, price-inquiry, fabric-concern, bag-intent flags), Phase 2 ROAS benchmarks, and Phase 3 cohorts. |
| **`/login` & `/register`** | **Authentication** | Account creation with automatic workspace initialization, `bcryptjs` hashing, HS256 HTTP-only JWT cookies, and field-level Zod error feedback. |

---

## ✅ 6. Verification & Test Suite Results

| Check | Command | Verified Result |
| :--- | :--- | :--- |
| **TypeScript Check** | `npx tsc --noEmit` | **0 errors** across Next.js UI, API routes, Prisma services, and BullMQ worker |
| **Unit & Grounding Tests** | `npm test` (`vitest run`) | **9/9 passing** ([`tests/core.test.ts`](tests/core.test.ts)): AES-256-GCM encryption & tamper rejection, HMAC OAuth CSRF state, `Asia/Karachi` PKT→UTC conversion, R2 MIME/size checks, and Project 1 CSV source verification |
| **Production Build** | `npm run build` | **Succeeded** (Next.js 15.5.29, all 28 app & API routes compiled and linted cleanly) |
| **Live DB & Seed** | `npx prisma db push && npm run seed:phases` | **14 models synced**; **624 videos**, **6,246 comments**, **5 Phase 2 campaigns**, **5 Phase 3 segments** imported |

---

## 💻 7. Quickstart & How to Run

### 1. Clone & Configure Environment
```bash
git clone https://github.com/zughaina3/pakistan-product-video-youtube-automation.git
cd pakistan-product-video-youtube-automation
cp .env.example .env
npm install
```
Update `.env` with your PostgreSQL, Redis, **Cloudflare R2** (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`), and **Google OAuth 2.0** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`) credentials.  
*(Tip: for local offline evaluation without R2 keys, set `STORAGE_DRIVER="local"` in `.env`.)*

### 2. Start PostgreSQL & Redis + Push Schema & Seed Phases 1–3
```bash
docker compose up -d
npx prisma db push
npm run seed:phases
```
*(To load Project 1 data from a standalone checkout, drop `pakistani_clothing_videos_metadata.csv` and `pakistan_social_media_cleaned.csv` into `data/project1/` or set `PROJECT1_DATA_DIR`.)*

### 3. Run the Web App & Background Worker
```bash
# Terminal 1: Next.js Web Application (http://localhost:3000)
npm run dev

# Terminal 2: Persistent BullMQ + PostgreSQL Publishing Worker
npm run worker
```

---

## 📁 8. Repository Structure

```text
├── prisma/
│   ├── schema.prisma                 # 14-model PostgreSQL schema (Phase 4 + Phases 1-3 adapters)
│   └── seed-phases.ts                # Strictly grounded Phase 1-3 CLI dataset importer
├── reports/
│   ├── figures/                      # 300 DPI architectural & Project 1 grounding diagrams
│   └── Phase4_Automated_YouTube_Publishing_Platform_Report.pdf  # 6-page Executive Final Report
├── scripts/
│   ├── generate_pdf_report.py        # ReportLab PDF compiler with live GitHub link embedding
│   └── generate_readme_figures.py    # 300 DPI diagram & Project 1 brand chart generator
├── src/
│   ├── app/
│   │   ├── api/                      # 22 REST routes (auth, oauth, phases, products, projects, schedules, storage, uploads, videos, youtube)
│   │   ├── intelligence/             # Phases 1-3 Insights Explorer
│   │   ├── login/ & register/        # Authentication pages
│   │   ├── products/                 # Product Intake & Multi-Angle Image Studio
│   │   ├── projects/                 # Project Management & Cross-Phase Linking
│   │   ├── scheduler/                # Timezone-Aware Scheduler (Asia/Karachi)
│   │   ├── videos/                   # Cloudflare R2 Video Library & Preview Player
│   │   ├── youtube/                  # Google OAuth 2.0 Channel Connection Manager
│   │   └── page.tsx                  # Main Automation & Publishing Dashboard
│   ├── components/                   # AppShell navigation + StatusBadge
│   ├── lib/                          # auth, crypto (AES-256-GCM), env, phase-loaders, prisma, queue, storage (R2), timezone, youtube
│   └── worker/
│       ├── publisher.ts              # Idempotent lease lock, R2->YouTube stream, retry backoff
│       └── scheduler.ts              # BullMQ + Redis worker with PostgreSQL polling
├── tests/
│   └── core.test.ts                  # Vitest unit & grounding test suite (9/9 passing)
├── docker-compose.yml                # PostgreSQL 16 + Redis 7 services
├── .env.example                      # Complete environment variable template
└── LICENSE                           # MIT License
```
