import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { GlobalSearch } from "@/components/global-search";
import { Appearance } from "@/components/appearance";
import { Analytics } from "@vercel/analytics/next"
import { HabitProvider } from "@/components/habit-provider";
import { Toaster } from "@/components/ui/sonner";
import { OfflineProvider } from "@/components/offline-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = { themeColor: "#040914" };

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  icons: { icon: "/trackr.svg", apple: "/trackr-180.png" },
  appleWebApp: { capable: true, title: "Trackr", statusBarStyle: "black" },
  title: "Trackr - Build Better Habits",
  description: "Priority-based habit tracker with visual analytics and smart insights. Transform your daily routine into consistent progress.",
  keywords: ["habit tracker", "productivity", "goal tracking", "habits", "daily tracker"],
  verification: {
    google: "LlcGh97wfD8VMKTmwdRoP9AddnOlThOhU2s6vTR1xZk",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable}`}
      >
        <Appearance />
        <Analytics />
        <Toaster theme="dark" closeButton />
        <OfflineProvider><HabitProvider><GlobalSearch />{children}</HabitProvider></OfflineProvider>
      </body>
    </html>
  );
}
