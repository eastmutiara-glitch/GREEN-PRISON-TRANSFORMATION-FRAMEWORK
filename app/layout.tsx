import type { Metadata } from "next";
import { Barlow_Semi_Condensed, Inter } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/sidebar";
import { DemoBanner } from "@/components/layout/demo-banner";
import { StoreNotices } from "@/components/layout/store-notices";
import { StoreProvider } from "@/lib/store";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const barlow = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-barlow" });

export const metadata: Metadata = {
  title: "GREENPRISON AI",
  description:
    "MVP sustainability dashboard for the Green Prison Transformation Framework (Penjara Kajang pilot). Demonstration data only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${barlow.variable}`}>
      <body className="antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
          Skip to content
        </a>
        <StoreProvider>
          <div className="min-h-dvh md:flex">
            <Sidebar />
            <main id="main" className="min-w-0 flex-1 px-4 py-5 md:px-7">
              <DemoBanner />
              <StoreNotices />
              {children}
            </main>
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
