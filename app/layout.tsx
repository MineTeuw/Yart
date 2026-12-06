import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Manrope, Sora } from "next/font/google";
import "./globals.css";
import Snowfall from "@/components/Snowfall";
import ScrollReveal from "@/components/ScrollReveal";
import { site } from "@/lib/config";

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://yartclient.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "Yart Client — Own the night. Rule the winter.",
    template: "%s · Yart Client",
  },
  description: site.description,
  applicationName: site.name,
  keywords: [
    "Yart Client",
    "Minecraft client",
    "Fabric client",
    "Minecraft 1.21.11",
    "ClickGUI",
    "Yart+",
    "Minecraft utility mod",
  ],
  authors: [{ name: "Yart Client" }],
  creator: "Yart Client",
  icons: {
    icon: "/assets/icon.png",
    apple: "/assets/icon.png",
  },
  openGraph: {
    type: "website",
    siteName: site.name,
    title: "Yart Client — Own the night. Rule the winter.",
    description: site.description,
    url: "/",
    images: [
      {
        url: "/assets/home.png",
        width: 1918,
        height: 1001,
        alt: "Yart Client winter main menu",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Yart Client — Own the night. Rule the winter.",
    description: site.description,
    images: ["/assets/home.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#070a12",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sora.variable} ${manrope.variable} ${mono.variable}`}>
      <body>
        <div className="page-bg" aria-hidden="true" />
        <div className="page-aurora" aria-hidden="true" />
        <Snowfall />
        <ScrollReveal />
        {children}
      </body>
    </html>
  );
}
