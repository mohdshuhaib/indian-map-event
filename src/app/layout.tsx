import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "India Map Quiz — Live Campus Competition",
  description:
    "Fast, touch-ready Interactive India Map Quiz for large screens, smartboards, and live campus competitions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900">
        {children}
      </body>
    </html>
  );
}
