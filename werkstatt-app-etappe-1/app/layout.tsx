import type { ReactNode } from "react";
import "@fontsource/archivo/latin-600.css";
import "@fontsource/archivo/latin-800.css";
import "./globals.css";

export const metadata = {
  title: "HEK-Autoservice",
  description: "Verwaltung für die Werkstatt von HEK-Autoservice",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('theme');if(t==='hell')document.documentElement.setAttribute('data-theme','light');else if(t==='dunkel')document.documentElement.setAttribute('data-theme','dark')}catch(e){}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
