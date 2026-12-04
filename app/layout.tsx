import type { Metadata } from "next";
import { Barlow_Semi_Condensed, Inter } from "next/font/google";
import { SkipLink } from "@/components/layout/skip-link";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const barlow = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-barlow" });

export const metadata: Metadata = {
  title: "GREEN PRISON DASHBOARD",
  description:
    "MVP sustainability dashboard for the Green Prison Transformation Framework (Jabatan Penjara Malaysia, Kajang pilot). Demonstration data only.",
};

// Staff pages (sidebar, session and role checks) are in app/(staff)/layout.tsx; the sign-in page is outside it.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${barlow.variable}`}>
      <body className="antialiased">
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
