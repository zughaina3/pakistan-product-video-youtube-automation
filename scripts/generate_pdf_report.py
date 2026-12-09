"""
Phase 4 Capstone Final Project Report Generator
===============================================
Generates a publication-grade executive PDF report:
  reports/Phase4_Automated_YouTube_Publishing_Platform_Report.pdf

Accepts optional --github-url argument so the exact live Phase 4 GitHub
repository URL is embedded as a clickable link on Cover and Appendix pages.
"""

import argparse
import os
from datetime import datetime
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

# Nexus Editorial Design System Palette (consistent with Phases 1-3)
PRIMARY = colors.HexColor("#01696F")
SECONDARY = colors.HexColor("#20808D")
DARK_BG = colors.HexColor("#1B474D")
ACCENT_RUST = colors.HexColor("#A84B2F")
ACCENT_GOLD = colors.HexColor("#D99B26")
BG_LIGHT = colors.HexColor("#F7F6F2")
BORDER_COLOR = colors.HexColor("#D4D1CA")
TEXT_MAIN = colors.HexColor("#28251D")
TEXT_MUTED = colors.HexColor("#64748B")
CALLOUT_BG = colors.HexColor("#EFF6F7")
WARN_BG = colors.HexColor("#FEFCE8")
WARN_BORDER = colors.HexColor("#EAB308")


class NumberedCanvas(canvas.Canvas):
    """Two-pass canvas to render Page X of Y headers and footers."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        print(f"PDF Page Count: {num_pages} pages")
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        page_num = self._pageNumber
        if page_num == 1:
            return

        self.saveState()
        self.setFont("Helvetica-Bold", 7.5)
        self.setFillColor(PRIMARY)
        self.drawString(36, 806, "BAZARIX STUDIO — AUTOMATED YOUTUBE PUBLISHING PLATFORM (PHASE 4)")

        self.setFont("Helvetica", 7.5)
        self.setFillColor(TEXT_MUTED)
        self.drawRightString(559, 806, "Capstone Final Deliverable • Zughaina")

        self.setStrokeColor(BORDER_COLOR)
        self.setLineWidth(0.5)
        self.line(36, 798, 559, 798)

        self.line(36, 30, 559, 30)
        self.drawString(
            36, 20, "Pakistani D2C Marketing & E-Commerce Intelligence Suite (Phases 1–4)"
        )
        self.drawRightString(559, 20, f"Page {page_num} of {page_count}")
        self.restoreState()


def get_styles():
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            name="CoverTitle",
            fontName="Helvetica-Bold",
            fontSize=20,
            leading=24,
            textColor=PRIMARY,
            spaceAfter=6,
        )
    )
    styles.add(
        ParagraphStyle(
            name="CoverSubtitle",
            fontName="Helvetica",
            fontSize=9.2,
            leading=13,
            textColor=TEXT_MAIN,
            spaceAfter=8,
        )
    )
    styles.add(
        ParagraphStyle(
            name="SecHeader",
            fontName="Helvetica-Bold",
            fontSize=11.5,
            leading=15,
            textColor=PRIMARY,
            spaceBefore=4,
            spaceAfter=4,
            keepWithNext=True,
        )
    )
    styles.add(
        ParagraphStyle(
            name="SubSecHeader",
            fontName="Helvetica-Bold",
            fontSize=9.2,
            leading=12.5,
            textColor=DARK_BG,
            spaceBefore=4,
            spaceAfter=2,
            keepWithNext=True,
        )
    )
    styles.add(
        ParagraphStyle(
            name="BodyCustom",
            fontName="Helvetica",
            fontSize=8.3,
            leading=11.8,
            textColor=TEXT_MAIN,
            spaceAfter=4,
        )
    )
    styles.add(
        ParagraphStyle(
            name="CalloutText",
            fontName="Helvetica",
            fontSize=8.0,
            leading=11.3,
            textColor=TEXT_MAIN,
            spaceAfter=2,
        )
    )
    styles.add(
        ParagraphStyle(
            name="TableHead",
            fontName="Helvetica-Bold",
            fontSize=7.8,
            leading=10.5,
            textColor=colors.white,
        )
    )
    styles.add(
        ParagraphStyle(
            name="TableCell",
            fontName="Helvetica",
            fontSize=7.6,
            leading=10.4,
            textColor=TEXT_MAIN,
        )
    )
    return styles


def make_table(data, col_widths, styles):
    styled_rows = []
    for r_idx, row in enumerate(data):
        style = styles["TableHead"] if r_idx == 0 else styles["TableCell"]
        styled_rows.append([Paragraph(str(cell), style) for cell in row])

    tbl = Table(styled_rows, colWidths=col_widths, repeatRows=1)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), DARK_BG),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, BG_LIGHT]),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_COLOR),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    return tbl


def make_callout(title, body_html, styles, bg=CALLOUT_BG, border=PRIMARY):
    content = Paragraph(f"<b>{title}</b><br/>{body_html}", styles["CalloutText"])
    tbl = Table([[content]], colWidths=[7.27 * inch])
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), bg),
                ("BOX", (0, 0), (-1, -1), 0.75, border),
                ("LINEBEFORE", (0, 0), (0, -1), 3.5, border),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    return tbl


def build_pdf(output_path: str, github_url: str | None):
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    styles = get_styles()
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=42,
        bottomMargin=40,
        title="Phase 4 Capstone: Automated Product Video Scheduling & YouTube Publishing Platform",
        author="Zughaina",
    )

    repo_display = (
        f'<link href="{github_url}" color="#01696F"><u>{github_url}</u></link>'
        if github_url
        else "Pending GitHub push (run generate_pdf_report.py --github-url &lt;URL&gt;)"
    )

    story = []

    # =========================================================================
    # PAGE 1: COVER & EXECUTIVE OVERVIEW
    # =========================================================================
    header_bar = Table(
        [[Paragraph("<b>CAPSTONE PHASE 4 • FINAL PROJECT REPORT</b>", styles["TableHead"])]],
        colWidths=[7.27 * inch],
    )
    header_bar.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), PRIMARY),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(header_bar)
    story.append(Spacer(1, 14))

    story.append(
        Paragraph(
            "Bazarix Studio: Automated Product Video Scheduling &amp; YouTube Publishing Platform",
            styles["CoverTitle"],
        )
    )
    story.append(
        Paragraph(
            "End-to-End Full-Stack Marketing Automation Platform for the Pakistani D2C &amp; E-Commerce Ecosystem "
            "(Integrating Phases 1–3 Market, Budget &amp; Audience Intelligence)",
            styles["CoverSubtitle"],
        )
    )

    meta_table = make_table(
        [
            ["Project Metadata", "Details"],
            ["Author / Developer", "Zughaina (zughaina3@gmail.com)"],
            ["Capstone Phase", "Phase 4 of 4 — Production Web Application, Cloud Storage &amp; Publishing Automation"],
            ["Report Date", datetime.now().strftime("%B %d, %Y")],
            ["Phase 4 GitHub Repository", repo_display],
            [
                "Connected Capstone Repos",
                "Phase 1: github.com/zughaina3/pakistan-digital-marketing-intelligence<br/>"
                "Phase 2: github.com/zughaina3/pakistan-digital-advertising-budget-optimizer<br/>"
                "Phase 3: github.com/zughaina3/pakistan-social-audience-intelligence-engine",
            ],
        ],
        [2.0 * inch, 5.27 * inch],
        styles,
    )
    story.append(meta_table)
    story.append(Spacer(1, 12))

    story.append(Paragraph("1. Executive Summary &amp; Business Scope", styles["SecHeader"]))
    story.append(
        Paragraph(
            "Pakistani direct-to-consumer (D2C) fashion and e-commerce brands routinely generate product promotional "
            "videos using external tools, yet lose velocity due to manual upload workflows, inconsistent posting times "
            "(missing the empirically verified 18:00–23:00 PKT prime window), and repetitive manual metadata entry. "
            "Bazarix Studio solves this operational bottleneck by uniting user project workspaces, multi-angle product "
            "image intake, Cloudflare R2 object storage, Google OAuth 2.0 YouTube channel integration, and an "
            "idempotent background publishing worker in a single Next.js + PostgreSQL + BullMQ platform.",
            styles["BodyCustom"],
        )
    )
    story.append(Spacer(1, 6))

    story.append(
        make_callout(
            "Scope Alignment &amp; Non-Fabrication Guarantee",
            "• <b>External Video Workflow:</b> In alignment with the Phase 4 specification, videos are produced externally and "
            "uploaded directly to Cloudflare R2; the platform focuses on storage, previewing, scheduling, OAuth 2.0, and automated publishing.<br/>"
            "• <b>Single Source of Truth (Project 1):</b> All reference videos and customer comments originate strictly from "
            "<i>pakistan-digital-marketing-intelligence</i> (624 authentic videos and 6,246 unique cleaned organic comments). "
            "Unlinked products display a clean <i>'No linked Project 1 records'</i> empty state with zero synthetic fabrication.",
            styles,
        )
    )
    story.append(Spacer(1, 10))

    kpi_table = make_table(
        [
            ["Platform Dimension", "Verified Implementation", "Grounding / Status"],
            ["Relational Database", "14 Prisma models on PostgreSQL 18 (Users, Projects, Products, Angles, Videos, OAuth, Jobs, Logs, Phases 1–3)", "Synced via prisma db push"],
            ["API &amp; Backend", "22 Next.js App Router API endpoints + AES-256-GCM token encryption + HS256 JWT sessions", "Verified in next build"],
            ["Cloud Object Storage", "Cloudflare R2 (@aws-sdk/client-s3 presigned PUT + HTTP Range proxy) with local dev driver toggle", "Tested &amp; Range-streamed"],
            ["Background Worker", "BullMQ + Redis delayed queue paired with durable PostgreSQL atomic lease-lock polling", "Verified running live"],
            ["Cross-Phase Seed Data", "624 Project 1 videos · 6,246 Project 1 comments · 5 Phase 2 campaigns · 5 Phase 3 segments", "Seeded from CSVs on disk"],
        ],
        [1.5 * inch, 4.17 * inch, 1.6 * inch],
        styles,
    )
    story.append(kpi_table)
    story.append(PageBreak())

    # =========================================================================
    # PAGE 2: CROSS-PHASE ARCHITECTURE & TECH STACK
    # =========================================================================
    story.append(Paragraph("2. Four-Phase Capstone Integration Architecture", styles["SecHeader"]))
    story.append(
        Paragraph(
            "Phase 4 operationalizes the analytical insights generated across Phases 1, 2, and 3 into daily YouTube "
            "publishing execution. Each marketing project and product in Phase 4 can optionally link to empirical "
            "records from earlier phases without altering or fabricating upstream datasets:",
            styles["BodyCustom"],
        )
    )

    arch_table = make_table(
        [
            ["Phase", "Source Project / Dataset", "Phase 4 Relational Adapter", "Operational Role in Phase 4"],
            [
                "Phase 1",
                "pakistan-digital-marketing-intelligence\n(pakistani_clothing_videos_metadata.csv,\npakistan_social_media_cleaned.csv)",
                "Project1Video, Project1Comment,\nProject1Reference",
                "Allows marketers to inspect exact benchmark video views/likes and real scraped customer comments (price inquiries, fabric opacity concerns, bag intent).",
            ],
            [
                "Phase 2",
                "project 2 big data\n(campaign_summary.csv,\nbudget_recommendation_strategies.csv)",
                "BudgetCampaignRef",
                "Associates scheduled video launches with SLSQP budget strategies (ROAS, CPA, channel split, top Pakistani cities).",
            ],
            [
                "Phase 3",
                "project 3 big data\n(clustering taxonomy &amp;\ntable_b_audience_comments.csv)",
                "AudienceSegmentRef",
                "Links English / Roman Urdu / Code-Mixed behavioral cohorts to guide video titles, descriptions (e.g., abolishing 'Price in DM'), and PKT slots.",
            ],
            [
                "Phase 4",
                "phase4-platform\n(Next.js + Postgres + R2 + BullMQ)",
                "User, Project, Product, ProductImage,\nVideoAsset, YouTubeChannel,\nScheduledPublishJob, PublishLog",
                "Executes multi-angle product intake, R2 video storage, Google OAuth 2.0 linking, timezone-aware scheduling, and automated YouTube publishing.",
            ],
        ],
        [0.75 * inch, 2.05 * inch, 1.8 * inch, 2.67 * inch],
        styles,
    )
    story.append(arch_table)
    story.append(Spacer(1, 10))

    story.append(Paragraph("3. Production Technology Stack", styles["SecHeader"]))
    stack_table = make_table(
        [
            ["Layer", "Technology / Library", "Architectural Purpose"],
            ["Frontend Framework", "Next.js 15.5 (App Router) + React 19 + TypeScript + Tailwind CSS v4", "Responsive SaaS marketing-ops UI with List/Calendar views, <video> player, and multi-angle gallery."],
            ["Database &amp; ORM", "PostgreSQL 18 + Prisma ORM 6.19", "ACID transactions, optimistic/lease locking, foreign-key integrity across users, assets, and logs."],
            ["Authentication", "bcryptjs + jose (HS256 HTTP-only JWT cookies)", "Secure user registration, login, session verification, and per-user resource ownership checks."],
            ["Object Storage", "Cloudflare R2 via @aws-sdk/client-s3 + @aws-sdk/s3-request-presigner", "Direct presigned PUT uploads, MIME/size validation (.mp4, .mov, .webm), and HTTP 206 Range streaming."],
            ["YouTube Integration", "Google OAuth 2.0 + YouTube Data API v3 (googleapis)", "Offline refresh token consent, channels.list discovery, videos.insert streaming, and thumbnails.set."],
            ["Queue &amp; Worker", "BullMQ 5 + Redis 8.10 + standalone tsx worker", "Delayed job scheduling, stale lock recovery, exponential retry backoff, and DB polling fallback."],
            ["Testing &amp; QA", "Vitest 3 + TypeScript strict mode (tsc --noEmit)", "Automated unit tests for AES-256-GCM crypto, PKT→UTC timezone math, R2 validation, and Project 1 files."],
        ],
        [1.4 * inch, 2.4 * inch, 3.47 * inch],
        styles,
    )
    story.append(stack_table)
    story.append(PageBreak())

    # =========================================================================
    # PAGE 3: SECURITY, DATABASE & CLOUDFLARE R2 STORAGE
    # =========================================================================
    story.append(Paragraph("4. Data Model, Security &amp; Cloudflare R2 Storage Design", styles["SecHeader"]))
    story.append(Paragraph("4.1 Core Relational Entities (prisma/schema.prisma)", styles["SubSecHeader"]))
    story.append(
        Paragraph(
            "Every asset and scheduled action is scoped by authenticated user ownership (`User -> Project -> Product / "
            "VideoAsset / ScheduledPublishJob`) and `User -> YouTubeChannel`. Multi-angle product shots are stored in "
            "`ProductImage` with explicit `ImageAngle` enums (`FRONT`, `BACK`, `LEFT_SIDE`, `RIGHT_SIDE`, `CLOSEUP`, "
            "`LIFESTYLE`, `PACKAGING`, `OTHER`) and persisted `sortOrder` integers for drag/arrow gallery reordering.",
            styles["BodyCustom"],
        )
    )
    story.append(Spacer(1, 4))

    story.append(Paragraph("4.2 Cryptographic Protection of OAuth Tokens at Rest", styles["SubSecHeader"]))
    story.append(
        Paragraph(
            "Google OAuth access tokens and offline refresh tokens are never stored in plaintext or returned in API "
            "responses. In <i>src/lib/crypto.ts</i>, tokens are encrypted before database persistence using "
            "<b>AES-256-GCM</b> with a random 96-bit IV per encryption and an authentication tag (`iv:authTag:ciphertext`). "
            "OAuth authorization starts also set an HTTP-only CSRF nonce cookie paired with an HMAC-SHA256 signed `state` "
            "parameter verified on callback.",
            styles["BodyCustom"],
        )
    )
    story.append(Spacer(1, 4))

    story.append(Paragraph("4.3 Cloudflare R2 Upload &amp; HTTP Range Streaming Pipeline", styles["SubSecHeader"]))
    r2_table = make_table(
        [
            ["Step", "Endpoint / Module", "Behavior &amp; Validation"],
            ["1. Presign Request", "POST /api/uploads/presign", "Validates project ownership, MIME type (video/mp4, video/quicktime, video/webm, image/jpeg, image/png, image/webp), and byte limits (500 MB video / 15 MB image)."],
            ["2. Direct Upload", "Cloudflare R2 Presigned PUT\n(or /api/storage/local-upload)", "Browser uploads directly to R2 via XHR with live progress tracking without buffering large binaries in Next.js memory."],
            ["3. Asset Registration", "POST /api/videos\nPOST /api/products/[id]/images", "Persists R2 object key, file size, MIME type, custom thumbnail key, and product linkage in PostgreSQL."],
            ["4. Range Preview", "GET /api/storage/stream?key=...", "Verifies user ownership in DB and streams bytes from R2 with HTTP 206 Partial Content Range headers for smooth HTML5 <video> seeking."],
            ["5. Safe Cleanup", "DELETE /api/videos/[id]", "Blocks deletion if active SCHEDULED/PENDING/PROCESSING jobs exist; otherwise deletes both R2 objects (video + thumbnail) and DB row."],
        ],
        [1.3 * inch, 2.0 * inch, 3.97 * inch],
        styles,
    )
    story.append(r2_table)
    story.append(Spacer(1, 8))

    story.append(
        make_callout(
            "Local Development Storage Driver Support",
            "When evaluating or demonstrating the platform offline prior to configuring Cloudflare R2 credentials, setting "
            "<code>STORAGE_DRIVER=&quot;local&quot;</code> routes the exact same presigned PUT and HTTP Range streaming interfaces "
            "to workspace-isolated storage (<code>.local-storage/</code>) while keeping <code>STORAGE_DRIVER=&quot;r2&quot;</code> as the production path.",
            styles,
            bg=WARN_BG,
            border=WARN_BORDER,
        )
    )
    story.append(PageBreak())

    # =========================================================================
    # PAGE 4: OAUTH 2.0, YOUTUBE API & BACKGROUND WORKER
    # =========================================================================
    story.append(Paragraph("5. Google OAuth 2.0, YouTube Data API &amp; Scheduling Engine", styles["SecHeader"]))
    story.append(Paragraph("5.1 YouTube Channel Authorization &amp; Token Lifecycle", styles["SubSecHeader"]))
    story.append(
        Paragraph(
            "Users connect channels via <i>/api/oauth/google/start</i>, which requests scopes "
            "<code>youtube.upload</code>, <code>youtube.readonly</code>, and <code>userinfo.email</code> with "
            "<code>access_type=offline</code> and <code>prompt=consent</code>. On callback, the platform queries "
            "<code>youtube.channels.list({ part: ['snippet', 'statistics'], mine: true })</code> to store channel ID, "
            "title, handle, avatar, and subscriber count. Before every upload, <code>ensureValidYouTubeAuth()</code> "
            "checks token expiration (5-minute safety buffer), automatically refreshes via the encrypted refresh token, "
            "rotates the stored token, and marks revoked channels as <code>REVOKED</code> or <code>EXPIRED</code>.",
            styles["BodyCustom"],
        )
    )
    story.append(Spacer(1, 4))

    story.append(Paragraph("5.2 Timezone-Accurate Scheduling (Asia/Karachi Default)", styles["SubSecHeader"]))
    story.append(
        Paragraph(
            "In <i>src/lib/timezone.ts</i>, <code>zonedWallTimeToUtc()</code> converts user-selected wall-clock times "
            "(for example, <code>2026-12-05T20:30</code> in <code>Asia/Karachi</code>, PKT UTC+5) into exact UTC instants "
            "(<code>2026-12-05T15:30:00.000Z</code>) using two-pass `Intl.DateTimeFormat` offset resolution. Users can "
            "optionally enable YouTube native <code>status.publishAt</code> scheduling or let the worker publish at the "
            "exact scheduled instant with chosen visibility (<code>PUBLIC</code>, <code>UNLISTED</code>, or <code>PRIVATE</code>).",
            styles["BodyCustom"],
        )
    )
    story.append(Spacer(1, 6))

    story.append(Paragraph("5.3 Idempotent Background Worker &amp; Retry State Machine", styles["SubSecHeader"]))
    worker_table = make_table(
        [
            ["Lifecycle Stage", "Mechanism / Guarantee", "Database &amp; Log Side Effects"],
            ["Job Enqueue", "API creates ScheduledPublishJob and enqueues delayed BullMQ job (delay = scheduledForUtc - now).", "bullJobId stored; falls back cleanly to DB poller if Redis is offline."],
            ["Atomic Lock", "processPublishJob() executes conditional updateMany where status IN (SCHEDULED, PENDING) and lockToken IS NULL.", "Prevents duplicate YouTube uploads across BullMQ and poller ticks."],
            ["R2 → YouTube Stream", "Opens R2 GetObjectCommand stream and pipes directly into youtube.videos.insert(), then thumbnails.set().", "Logs STARTED, TOKEN_REFRESHED, UPLOADED, THUMBNAIL_SET."],
            ["Success Outcome", "Stores returned youtubeVideoId, watch URL (https://www.youtube.com/watch?v=...), and publishedAt.", "Status transitions to PUBLISHED; lockToken cleared; SUCCEEDED logged."],
            ["Transient Retry", "Detects ECONNRESET, ETIMEDOUT, 429, 5xx; schedules exponential backoff (2^attempt * 60s) up to maxAttempts.", "Status set to PENDING with nextRetryAt; RETRY_SCHEDULED logged."],
            ["Stale Recovery", "Poller recovers PROCESSING jobs with lockedAt older than 15 minutes in case of worker crash.", "Re-queues job to PENDING and records recovery note."],
        ],
        [1.35 * inch, 3.15 * inch, 2.77 * inch],
        styles,
    )
    story.append(worker_table)
    story.append(PageBreak())

    # =========================================================================
    # PAGE 5: USER INTERFACE PAGES & API SURFACE
    # =========================================================================
    story.append(Paragraph("6. Application Pages &amp; User Workflows", styles["SecHeader"]))
    ui_table = make_table(
        [
            ["Route", "Page Module", "Key User Capabilities"],
            ["/login &amp; /register", "Authentication", "Create user account + initial workspace project; sign in with HTTP-only JWT cookie; clear field-level validation feedback."],
            ["/", "Automation Dashboard", "4 KPI cards (Scheduled, Pending/Processing, Published, Failed), status filters, search, List &amp; Calendar views, <video> preview modal, edit/reschedule, cancel, retry now, one-click YouTube link copy/open, and expandable execution logs."],
            ["/projects", "Projects &amp; Phase Links", "Create, edit, switch, and delete projects; bind Phase 2 Budget Campaigns, Phase 3 Audience Segments, and Project 1 Reference Videos."],
            ["/products", "Products &amp; Multi-Angle Studio", "Create products (PKR price, SKU, COD toggle, YouTube metadata), upload multi-angle images (FRONT, BACK, SIDE, CLOSEUP), reorder angles, and view linked Project 1 records."],
            ["/videos", "Video Library (R2)", "Upload externally generated .mp4/.mov/.webm videos with progress bar, attach custom thumbnails, preview in-browser, edit metadata, and safely delete unused assets."],
            ["/scheduler", "Automated Scheduler", "Pick video, connected YouTube channel, date/time, timezone (Asia/Karachi default), visibility, and view Project 1/3 prime posting window hints (18:00–23:00 PKT)."],
            ["/youtube", "YouTube Channels", "Start Google OAuth 2.0 flow, inspect channel status/handle/ID, test/refresh encrypted tokens on demand, or disconnect channels."],
            ["/intelligence", "Phases 1–3 Insights", "Search exact 624 Project 1 videos and 6,246 real comments (sentiment, topic, price/fabric/bag flags), inspect Phase 2 ROAS campaigns &amp; Phase 3 audience cohorts, and trigger dataset sync."],
        ],
        [1.2 * inch, 1.55 * inch, 4.52 * inch],
        styles,
    )
    story.append(ui_table)
    story.append(Spacer(1, 10))

    story.append(Paragraph("7. Folder &amp; Monorepo Layout", styles["SecHeader"]))
    story.append(
        Paragraph(
            "<code>phase4-platform/</code> sits cleanly alongside <code>Final Big Data Analysis Project/</code> without "
            "modifying any Phase 1–3 code or datasets. Key directories include <code>prisma/</code> (schema + "
            "<code>seed-phases.ts</code>), <code>src/app/api/</code> (22 REST route handlers), <code>src/lib/</code> "
            "(auth, AES-256-GCM crypto, R2 storage, YouTube OAuth/upload, BullMQ queue, timezone helpers, Phase 1–3 "
            "loaders), <code>src/worker/</code> (publisher + scheduler), <code>tests/</code>, and <code>scripts/</code>.",
            styles["BodyCustom"],
        )
    )
    story.append(PageBreak())

    # =========================================================================
    # PAGE 6: VERIFICATION, DEMO GUIDE & REPOSITORY LINKS
    # =========================================================================
    story.append(Paragraph("8. Verification &amp; Test Results", styles["SecHeader"]))
    verify_table = make_table(
        [
            ["Verification Check", "Command Executed", "Observed Result"],
            ["TypeScript Type Check", "npx tsc --noEmit", "Passed with 0 errors across all frontend, API, and worker modules."],
            ["Automated Unit Tests", "npm test (vitest run tests/core.test.ts)", "9/9 tests passed (AES-256-GCM round-trip &amp; tamper check, HMAC OAuth state, Asia/Karachi PKT→UTC conversion, R2 MIME/size checks, Project 1 CSV verification)."],
            ["Production Build", "npm run build (Next.js 15.5.29)", "Compiled and linted cleanly; generated all 28 static/dynamic app and API routes."],
            ["Live DB Schema &amp; Seed", "npx prisma db push &amp;&amp; npm run seed:phases", "Synced 14 models to PostgreSQL 18; imported 624 Project 1 videos, 6,246 unique cleaned comments, 5 Phase 2 campaigns, and 5 Phase 3 segments."],
            ["Runtime Health &amp; Worker", "GET /api/health &amp; npm run worker", "Next.js server live on port 3000; Postgres (5433) + Redis (6379) + BullMQ worker active and verified."],
        ],
        [1.5 * inch, 2.2 * inch, 3.57 * inch],
        styles,
    )
    story.append(verify_table)
    story.append(Spacer(1, 10))

    story.append(Paragraph("9. Live Viva / Defense Demonstration Flow", styles["SecHeader"]))
    story.append(
        Paragraph(
            "1. <b>Register &amp; Project Setup (/register, /projects):</b> Create a workspace in Asia/Karachi and link a Phase 2 campaign &amp; Phase 3 segment.<br/>"
            "2. <b>Product &amp; Multi-Angle Intake (/products):</b> Add a product with transparent PKR pricing + COD enabled, upload Front/Back/Close-up images, and reorder angles.<br/>"
            "3. <b>Cross-Phase Grounding (/intelligence):</b> Inspect real Project 1 scraped videos (Maria.B, Asim Jofa, Khaadi) and comments, and demonstrate clean empty states for unlinked items.<br/>"
            "4. <b>External Video Upload (/videos):</b> Upload an external .mp4 promo video + thumbnail to Cloudflare R2 and preview it in-browser.<br/>"
            "5. <b>YouTube OAuth &amp; Auto-Publish (/youtube, /scheduler, /):</b> Connect a YouTube channel via Google OAuth 2.0, schedule a post, and observe the worker execute the upload and log the live YouTube watch URL.",
            styles["BodyCustom"],
        )
    )
    story.append(Spacer(1, 10))

    story.append(Paragraph("10. Official GitHub Repository Links (Phases 1–4)", styles["SecHeader"]))
    repos_table = make_table(
        [
            ["Phase", "Capstone Component", "GitHub Repository URL"],
            ["Phase 1", "Pakistan Digital Marketing Intelligence", '<link href="https://github.com/zughaina3/pakistan-digital-marketing-intelligence" color="#01696F"><u>https://github.com/zughaina3/pakistan-digital-marketing-intelligence</u></link>'],
            ["Phase 2", "Pakistan Digital Advertising Budget Optimizer", '<link href="https://github.com/zughaina3/pakistan-digital-advertising-budget-optimizer" color="#01696F"><u>https://github.com/zughaina3/pakistan-digital-advertising-budget-optimizer</u></link>'],
            ["Phase 3", "Pakistan Social Audience Intelligence Engine", '<link href="https://github.com/zughaina3/pakistan-social-audience-intelligence-engine" color="#01696F"><u>https://github.com/zughaina3/pakistan-social-audience-intelligence-engine</u></link>'],
            ["Phase 4", "Automated Product Video Scheduling &amp; YouTube Publishing Platform", repo_display],
        ],
        [0.75 * inch, 2.35 * inch, 4.17 * inch],
        styles,
    )
    story.append(repos_table)

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Generated PDF: {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output",
        default="reports/Phase4_Automated_YouTube_Publishing_Platform_Report.pdf",
    )
    parser.add_argument("--github-url", default=None)
    args = parser.parse_args()
    build_pdf(args.output, args.github_url)
