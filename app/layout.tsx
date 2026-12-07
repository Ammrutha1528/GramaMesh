import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { HomeLanguageProvider } from "@/components/home/LanguageContext";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GramaMesh — Every Need. One Connected Village.",
  description:
    "GPS-enabled village services and civic management platform connecting residents, verified local workers, and village administration.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-[#F8FAFC] text-[#0F172A]`}>
        <HomeLanguageProvider>
          <Suspense fallback={null}>{children}</Suspense>
        </HomeLanguageProvider>
      </body>
    </html>
  );
}
