"""
Generates 3 high-resolution (300 DPI) showcase figures for the Phase 4 GitHub README:
  1. reports/figures/01_capstone_4phase_architecture.png
  2. reports/figures/02_project1_grounding_brand_summary.png  (computed strictly from Project 1 CSVs)
  3. reports/figures/03_publishing_worker_state_machine.png
"""

import csv
import os
from collections import Counter
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches

FIG_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "reports", "figures")
os.makedirs(FIG_DIR, exist_ok=True)

TEAL = "#01696F"
DARK_TEAL = "#1B474D"
MED_TEAL = "#20808D"
RUST = "#A84B2F"
GOLD = "#D99B26"
BG = "#F7F6F2"
TEXT = "#28251D"
MUTED = "#64748B"


def make_architecture_diagram():
    fig, ax = plt.subplots(figsize=(12, 6.4), dpi=300)
    fig.patch.set_facecolor(BG)
    ax.set_facecolor(BG)
    ax.set_xlim(0, 12)
    ax.set_ylim(0, 6.4)
    ax.axis("off")

    ax.text(
        6.0, 5.95,
        "4-Phase Pakistani D2C Marketing & Video Automation Architecture",
        ha="center", va="center", fontsize=15, fontweight="bold", color=DARK_TEAL
    )
    ax.text(
        6.0, 5.60,
        "Strictly Grounded Cross-Phase Relational Integration (Phases 1-3 -> Phase 4 Platform)",
        ha="center", va="center", fontsize=9.5, color=MUTED
    )

    def draw_box(x, y, w, h, title, lines, header_color=TEAL, border_color=DARK_TEAL):
        rect = patches.FancyBboxPatch(
            (x, y), w, h, boxstyle="round,pad=0.06,rounding_size=0.12",
            facecolor="white", edgecolor=border_color, linewidth=1.4
        )
        ax.add_patch(rect)
        hdr = patches.FancyBboxPatch(
            (x, y + h - 0.42), w, 0.42, boxstyle="round,pad=0.06,rounding_size=0.10",
            facecolor=header_color, edgecolor=header_color, linewidth=0
        )
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - 0.21, title, ha="center", va="center",
                fontsize=9.5, fontweight="bold", color="white")
        for idx, line in enumerate(lines):
            ax.text(x + 0.14, y + h - 0.70 - idx * 0.26, line,
                    ha="left", va="center", fontsize=8.0, color=TEXT)

    # Top row: Phases 1, 2, 3
    draw_box(
        0.4, 3.65, 3.5, 1.55,
        "PHASE 1: Market Intelligence",
        [
            "• 624 Authentic YouTube Videos",
            "• 6,246 Cleaned Organic Comments",
            "• Price DM & Fabric Opacity Signals",
            "• Zero Fabrication Guarantee",
        ],
        header_color=TEAL,
    )
    draw_box(
        4.25, 3.65, 3.5, 1.55,
        "PHASE 2: Budget Optimizer",
        [
            "• 5 Campaign Benchmarks (ROAS/CPA)",
            "• SLSQP Optimal Channel Allocation",
            "• Tier-1 City Spend Corridors",
            "• BudgetCampaignRef Adapter",
        ],
        header_color=MED_TEAL,
    )
    draw_box(
        8.1, 3.65, 3.5, 1.55,
        "PHASE 3: Audience Engine",
        [
            "• 5 Behavioral Audience Segments",
            "• English / Roman Urdu / Code-Mixed",
            "• Prime Window: 18:00-23:00 PKT",
            "• AudienceSegmentRef Adapter",
        ],
        header_color=DARK_TEAL,
    )

    # Arrows down to Phase 4
    for cx in [2.15, 6.0, 9.85]:
        ax.annotate(
            "", xy=(cx, 3.15), xytext=(cx, 3.60),
            arrowprops=dict(arrowstyle="->", color=TEAL, lw=2.0)
        )

    # Bottom Phase 4 boxes
    draw_box(
        0.4, 0.45, 3.5, 2.6,
        "PHASE 4 UI: Next.js 15 App",
        [
            "• Auth & Multi-Project Workspaces",
            "• Product & Multi-Angle Image Studio",
            "• R2 Video Upload + Range Preview",
            "• Timezone Scheduler (Asia/Karachi)",
            "• Google OAuth 2.0 Channel Linking",
            "• Status Dashboard (List + Calendar)",
            "• Phases 1-3 Grounded Explorer",
        ],
        header_color=DARK_TEAL,
    )
    draw_box(
        4.25, 0.45, 3.5, 2.6,
        "CORE DATA & STORAGE LAYER",
        [
            "• PostgreSQL 18 + Prisma (14 Models)",
            "• Cloudflare R2 (@aws-sdk/client-s3)",
            "• Presigned PUT + HTTP 206 Range",
            "• AES-256-GCM Encrypted Tokens",
            "• HS256 HTTP-Only JWT Sessions",
            "• 22 Verified Next.js API Routes",
            "• Clean Empty States on Unlinked",
        ],
        header_color=RUST,
        border_color=RUST,
    )
    draw_box(
        8.1, 0.45, 3.5, 2.6,
        "AUTOMATION WORKER & YOUTUBE",
        [
            "• BullMQ + Redis 8 Delayed Queue",
            "• Durable PostgreSQL Lease Poller",
            "• Auto Google OAuth Token Refresh",
            "• Stream R2 -> YouTube videos.insert",
            "• Custom Thumbnail thumbnails.set",
            "• Exponential Retry & Stale Recovery",
            "• Immutable PublishLog Audit Trail",
        ],
        header_color=GOLD,
        border_color=GOLD,
    )

    ax.annotate("", xy=(4.22, 1.75), xytext=(3.93, 1.75),
                arrowprops=dict(arrowstyle="<->", color=DARK_TEAL, lw=2.0))
    ax.annotate("", xy=(8.07, 1.75), xytext=(7.78, 1.75),
                arrowprops=dict(arrowstyle="<->", color=DARK_TEAL, lw=2.0))

    out = os.path.join(FIG_DIR, "01_capstone_4phase_architecture.png")
    plt.tight_layout()
    plt.savefig(out, dpi=300, bbox_inches="tight")
    plt.close(fig)
    print("Saved:", out)


def make_project1_grounding_chart():
    base = os.path.abspath(
        os.path.join(
            os.path.dirname(__file__),
            "..", "..", "Final Big Data Analysis Project", "web_scrapping", "data", "processed"
        )
    )
    vid_path = os.path.join(base, "pakistani_clothing_videos_metadata.csv")
    com_path = os.path.join(base, "pakistan_social_media_cleaned.csv")

    brand_videos = Counter()
    with open(vid_path, "r", encoding="utf-8", errors="replace") as f:
        for r in csv.DictReader(f):
            if r.get("brand"):
                brand_videos[r["brand"]] += 1

    brand_comments = Counter()
    with open(com_path, "r", encoding="utf-8", errors="replace") as f:
        for r in csv.DictReader(f):
            if r.get("brand"):
                brand_comments[r["brand"]] += 1

    top_brands = [b for b, _ in brand_comments.most_common(12)]
    top_brands.reverse()
    v_counts = [brand_videos[b] for b in top_brands]
    c_counts = [brand_comments[b] for b in top_brands]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 5.4), dpi=300)
    fig.patch.set_facecolor(BG)
    for ax in (ax1, ax2):
        ax.set_facecolor("white")
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)

    bars1 = ax1.barh(top_brands, v_counts, color=TEAL, height=0.65)
    ax1.set_title("Exact Project 1 Videos Seeded by Brand (624 Total)", fontsize=11, fontweight="bold", color=DARK_TEAL)
    ax1.set_xlabel("Verified YouTube Videos (pakistani_clothing_videos_metadata.csv)", fontsize=8.5, color=MUTED)
    for bar, val in zip(bars1, v_counts):
        ax1.text(val + 0.8, bar.get_y() + bar.get_height() / 2, str(val), va="center", fontsize=8, color=TEXT, fontweight="bold")
    ax1.set_xlim(0, max(v_counts) * 1.18)

    bars2 = ax2.barh(top_brands, c_counts, color=RUST, height=0.65)
    ax2.set_title("Exact Cleaned Organic Comments Seeded (6,246 Unique)", fontsize=11, fontweight="bold", color=DARK_TEAL)
    ax2.set_xlabel("Verified Cleaned Comments (pakistan_social_media_cleaned.csv)", fontsize=8.5, color=MUTED)
    for bar, val in zip(bars2, c_counts):
        ax2.text(val + 12, bar.get_y() + bar.get_height() / 2, f"{val:,}", va="center", fontsize=8, color=TEXT, fontweight="bold")
    ax2.set_xlim(0, max(c_counts) * 1.18)

    fig.suptitle(
        "Phase 4 Strict Grounding Dataset: Authentic Project 1 Records Imported into PostgreSQL",
        fontsize=13, fontweight="bold", color=DARK_TEAL, y=1.01
    )

    out = os.path.join(FIG_DIR, "02_project1_grounding_brand_summary.png")
    plt.tight_layout()
    plt.savefig(out, dpi=300, bbox_inches="tight")
    plt.close(fig)
    print("Saved:", out)


def make_worker_state_machine():
    fig, ax = plt.subplots(figsize=(12, 4.6), dpi=300)
    fig.patch.set_facecolor(BG)
    ax.set_facecolor(BG)
    ax.set_xlim(0, 12)
    ax.set_ylim(0, 4.6)
    ax.axis("off")

    ax.text(
        6.0, 4.2,
        "Idempotent Automated Scheduling & YouTube Publishing Pipeline",
        ha="center", va="center", fontsize=14, fontweight="bold", color=DARK_TEAL
    )
    ax.text(
        6.0, 3.85,
        "Atomic Lease Locking + Encrypted OAuth Refresh + R2 Streaming + Exponential Retry",
        ha="center", va="center", fontsize=9, color=MUTED
    )

    steps = [
        (0.35, 1.9, 2.05, 1.45, "1. SCHEDULED", ["Wall time -> UTC", "(Asia/Karachi PKT)", "BullMQ delayed job", "+ DB row created"], MED_TEAL),
        (2.75, 1.9, 2.05, 1.45, "2. PROCESSING", ["Atomic updateMany", "lockToken acquired", "Duplicate execution", "strictly prevented"], TEAL),
        (5.15, 1.9, 2.05, 1.45, "3. OAUTH + R2", ["Decrypt AES-256-GCM", "Auto-refresh token", "Stream video from", "Cloudflare R2"], DARK_TEAL),
        (7.55, 1.9, 2.05, 1.45, "4. YOUTUBE API", ["videos.insert()", "title, desc, tags,", "visibility + optional", "thumbnails.set()"], TEAL),
        (9.95, 1.9, 1.75, 1.45, "5. PUBLISHED", ["youtubeVideoId", "Watch URL saved", "Audit PublishLog", "SUCCEEDED"], "#0F766E"),
    ]

    for x, y, w, h, title, lines, col in steps:
        box = patches.FancyBboxPatch(
            (x, y), w, h, boxstyle="round,pad=0.05,rounding_size=0.1",
            facecolor="white", edgecolor=col, linewidth=1.6
        )
        ax.add_patch(box)
        hdr = patches.FancyBboxPatch(
            (x, y + h - 0.38), w, 0.38, boxstyle="round,pad=0.05,rounding_size=0.08",
            facecolor=col, edgecolor=col, linewidth=0
        )
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - 0.19, title, ha="center", va="center", fontsize=8.5, fontweight="bold", color="white")
        for i, line in enumerate(lines):
            ax.text(x + w / 2, y + h - 0.62 - i * 0.22, line, ha="center", va="center", fontsize=7.6, color=TEXT)

    for x_start, x_end in [(2.42, 2.73), (4.82, 5.13), (7.22, 7.53), (9.62, 9.93)]:
        ax.annotate("", xy=(x_end, 2.62), xytext=(x_start, 2.62),
                    arrowprops=dict(arrowstyle="->", color=DARK_TEAL, lw=2.0))

    # Retry & Failure branch
    retry_box = patches.FancyBboxPatch(
        (2.75, 0.35), 4.45, 0.95, boxstyle="round,pad=0.05,rounding_size=0.1",
        facecolor="#FEFCE8", edgecolor=GOLD, linewidth=1.4
    )
    ax.add_patch(retry_box)
    ax.text(4.97, 1.07, "TRANSIENT FAILURE -> PENDING (Exponential Backoff)", ha="center", va="center", fontsize=8.4, fontweight="bold", color="#854D0E")
    ax.text(4.97, 0.78, "429 / 5xx / network timeout: backoff = 2^attempt min", ha="center", va="center", fontsize=7.5, color=TEXT)
    ax.text(4.97, 0.54, "Stale worker locks (>15 min) recovered automatically", ha="center", va="center", fontsize=7.5, color=TEXT)

    fail_box = patches.FancyBboxPatch(
        (7.55, 0.35), 4.15, 0.95, boxstyle="round,pad=0.05,rounding_size=0.1",
        facecolor="#FEF2F2", edgecolor=RUST, linewidth=1.4
    )
    ax.add_patch(fail_box)
    ax.text(9.62, 1.07, "PERMANENT ERROR / REVOKED -> FAILED", ha="center", va="center", fontsize=8.4, fontweight="bold", color=RUST)
    ax.text(9.62, 0.78, "Marks channel REVOKED/EXPIRED on invalid_grant", ha="center", va="center", fontsize=7.5, color=TEXT)
    ax.text(9.62, 0.54, "One-click Retry Now available on Dashboard", ha="center", va="center", fontsize=7.5, color=TEXT)

    ax.annotate("", xy=(4.97, 1.33), xytext=(6.17, 1.88),
                arrowprops=dict(arrowstyle="->", color=GOLD, lw=1.6, ls="--"))
    ax.annotate("", xy=(9.62, 1.33), xytext=(8.57, 1.88),
                arrowprops=dict(arrowstyle="->", color=RUST, lw=1.6, ls="--"))

    out = os.path.join(FIG_DIR, "03_publishing_worker_state_machine.png")
    plt.tight_layout()
    plt.savefig(out, dpi=300, bbox_inches="tight")
    plt.close(fig)
    print("Saved:", out)


if __name__ == "__main__":
    make_architecture_diagram()
    make_project1_grounding_chart()
    make_worker_state_machine()
