import type { Metadata } from "next";
import "glisse/styles.css";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { FeedbackButton } from "@/components/FeedbackButton";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  metadataBase: new URL("https://switchprep-sat.vercel.app"),
  title: {
    default: "SwitchPrep SAT",
    template: "%s | SwitchPrep SAT",
  },
  description:
    "Take adaptive Digital SAT mocks with Desmos built in, drill weak topics, and track your score.",
  verification: { google: "YzxNL856TqCfAyW5gRC01DWTUnHO3-dNh9nc-Q7FeKQ" },
  openGraph: {
    type: "website",
    url: "https://switchprep-sat.vercel.app",
    siteName: "SwitchPrep SAT",
    title: "SwitchPrep SAT",
    description:
      "Take adaptive Digital SAT mocks with Desmos built in, drill weak topics, and track your score.",
    images: [
      { url: "/og-image.png", width: 1200, height: 630, alt: "SwitchPrep SAT" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SwitchPrep SAT",
    description:
      "Take adaptive Digital SAT mocks with Desmos built in, drill weak topics, and track your score.",
    images: ["/og-image.png"],
  },
  // Icons are served from /brand/* route handlers instead of app/icon.tsx:
  // Next's metadata-route loader fails on project paths containing an apostrophe.
  icons: {
    icon: [{ url: "/brand/icon?v=2", type: "image/png", sizes: "32x32" }],
    apple: [{ url: "/brand/apple-icon?v=2", type: "image/png", sizes: "180x180" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-mode="light" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-black font-sans text-white">
        <Providers>
          {children}
          <FeedbackButton />
        </Providers>
      </body>
    </html>
  );
}
