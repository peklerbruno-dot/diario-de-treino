import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Archivo } from "next/font/google";
import { RegistrarServiceWorker } from "@/componentes/fila";

/** Uma família só, a Archivo, com a largura ajustável: larga nos valores, normal no texto. */
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--fonte", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Racha", template: "%s · Racha" },
  description: "Divida as contas do grupo: viagem, casa, casal ou rolê.",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Racha", statusBarStyle: "default" },
  icons: { icon: "/icone-192.png", apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }] },
  other: {
    // Sem esta etiqueta o ícone da tela de início abre com as barras do
    // Safari: o `appleWebApp.capable` do Next 15 emite só
    // `mobile-web-app-capable`, que o iOS não conhece.
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1530" },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={archivo.variable}>
      <body className="font-texto antialiased">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
