import type { Metadata } from "next";
import "./globals.css";
import { Navigation } from "@/components/Navigation";

export const metadata: Metadata = {
  title: "AI Judge — Automated Answer Evaluation",
  description: "AI-powered evaluation platform for annotation submissions",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">
        <Navigation />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-border bg-card py-4 text-center text-sm text-muted">
          Built for Besimple AI — AI Judge Platform
        </footer>
      </body>
    </html>
  );
}
