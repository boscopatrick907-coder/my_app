import type { Metadata, Viewport } from "next";
import { Anybody, Hanken_Grotesk } from "next/font/google";
import { RegisterSW } from "@/components/pwa";
import { TzCookie } from "@/components/tz-cookie";
import "./globals.css";

const display = Anybody({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-display",
  display: "swap",
});

const body = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "ma_app", template: "%s · ma_app" },
  applicationName: "ma_app",
  appleWebApp: { capable: true, title: "ma_app", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  description: "Your timetable, your life plan and your goals in one phone app. One kept promise at a time.",
};

export const viewport: Viewport = {
  themeColor: "#070920",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <TzCookie />
        <RegisterSW />
        {children}
      </body>
    </html>
  );
}
