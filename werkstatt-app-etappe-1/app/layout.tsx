import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Werkstatt",
  description: "Verwaltung für unsere Kfz-Werkstatt",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
