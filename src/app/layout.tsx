import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "SwitchPrep SAT — Digital SAT Mock Exam & Adaptive Training Platform",
  description:
    "Faithful Digital SAT Bluebook testing experience with adaptive modules, Desmos graphing calculator, KaTeX math rendering, mistake bank, and analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
