import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: "ShiftGenie 2.0 - Smart Shift Bartering for Nursing Teams",
  description:
    "Swap shifts effortlessly with your nursing team. AI-powered matching, ShiftCoin rewards, and seamless scheduling.",
  keywords: [
    "nursing",
    "shift swap",
    "healthcare scheduling",
    "nurse shifts",
    "shift trading",
  ],
  authors: [{ name: "ShiftGenie" }],
  creator: "ShiftGenie",
  publisher: "ShiftGenie",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ShiftGenie",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://shiftgenie.app",
    siteName: "ShiftGenie",
    title: "ShiftGenie 2.0 - Smart Shift Bartering",
    description: "Swap shifts effortlessly with your nursing team",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "ShiftGenie - Smart Shift Bartering",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ShiftGenie 2.0 - Smart Shift Bartering",
    description: "Swap shifts effortlessly with your nursing team",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0d9488" },
    { media: "(prefers-color-scheme: dark)", color: "#0f766e" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <head>
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body
        className={`${inter.className} min-h-screen bg-clinical-offwhite text-clinical-text antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
