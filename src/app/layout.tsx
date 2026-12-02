import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://switchprep-sat.vercel.app"),
  title: {
    default: "SwitchPrep SAT — Digital SAT Mock Exams & Practice",
    template: "%s | SwitchPrep SAT",
  },
  description:
    "Practice with real Bluebook-style adaptive Digital SAT mock exams, built-in Desmos calculator, instant analytics, and AI tutoring.",
  openGraph: {
    type: "website",
    url: "/",
    siteName: "SwitchPrep SAT",
    title: "SwitchPrep SAT — Digital SAT Mock Exams",
    description:
      "Take real adaptive Digital SAT mock exams with built-in Desmos, official reference sheets, and AI explanations.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SwitchPrep SAT — Digital SAT Mock Exams",
    description: "Real adaptive Digital SAT mock exams, Desmos calculator, and AI tutoring.",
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
