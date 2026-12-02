import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://switchprep-sat.vercel.app"
  ),
  title: {
    default: "SwitchPrep SAT",
    template: "%s | SwitchPrep SAT",
  },
  description:
    "Take adaptive Digital SAT mocks with Desmos built in, drill weak topics, and track your score.",
  openGraph: {
    type: "website",
    url: "/",
    siteName: "SwitchPrep SAT",
    title: "SwitchPrep SAT",
    description:
      "Take adaptive Digital SAT mocks with Desmos built in, drill weak topics, and track your score.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SwitchPrep SAT",
    description:
      "Take adaptive Digital SAT mocks with Desmos built in, drill weak topics, and track your score.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-blue-950">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
