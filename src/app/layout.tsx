import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/manrope/800.css";
import { QueryProvider } from "@/context/QueryProvider";
import { OmniAdaptProvider } from "@/context/OmniAdaptContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "omniXperience — One Intelligence. Infinite Experiences.",
  description:
    "Interconnected personal intelligence ecosystem powered by OmniFluid — Chromatic Fusion.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} dark`}
      data-omni-theme="dark"
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-[#7265E8]/25 selection:text-[#F4F3FA]">
        <QueryProvider>
          <OmniAdaptProvider>
            <ThemeProvider>
              <AuthProvider>
                <ToastProvider>{children}</ToastProvider>
              </AuthProvider>
            </ThemeProvider>
          </OmniAdaptProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
