import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "INSTALL Central Financeira",
  description: "Sistema financeiro INSTALL Central Financeira",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className="font-sans">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
