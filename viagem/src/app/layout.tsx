import type { Metadata, Viewport } from "next";
import "./globals.css";
import { RegistrarServiceWorker } from "@/componentes/fila";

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
    { media: "(prefers-color-scheme: light)", color: "#f3f6f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f0e" },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="font-texto antialiased">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
