import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Hanken_Grotesk } from "next/font/google";
import { TzCookie } from "@/components/tz-cookie";
import "./globals.css";

const display = Big_Shoulders({
  subsets: ["latin"],
  axes: ["opsz"],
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
  description: "Your timetable, your life plan and your goals, in one place. Keep the promise, light the day.",
};

export const viewport: Viewport = {
  themeColor: "#0b0d09",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <TzCookie />
        {children}
      </body>
    </html>
  );
}
