import type { Metadata, Viewport } from "next";
import { Quicksand } from "next/font/google";
import { TEXTOS } from "@/lib/i18n";
import { leerIdioma } from "@/lib/i18n-server";
import "./globals.css";

const fuente = Quicksand({ subsets: ["latin"], weight: ["500", "600", "700"] });

export async function generateMetadata(): Promise<Metadata> {
  return {
  title: "Reparte",
  description: TEXTOS[await leerIdioma()].descripcion,
  icons: { apple: "/apple-icon.png", icon: "/icon-192.png" },
  appleWebApp: { capable: true, title: "Reparte", statusBarStyle: "black-translucent" },
  };
}

export const viewport: Viewport = { themeColor: "#0f172a", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={await leerIdioma()}>
      <body className={fuente.className}>{children}</body>
    </html>
  );
}
