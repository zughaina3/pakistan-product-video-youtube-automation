import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bazarix Studio | Automated Product Video Scheduling & YouTube Publishing",
  description:
    "Phase 4 Capstone Platform: Multi-angle product intake, Cloudflare R2 video storage, Google OAuth 2.0 YouTube publishing, and Pakistani D2C Cross-Phase Intelligence.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
