"use client";

import { useCallback, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import Lager from "@/components/Lager";
import Kunden from "@/components/Kunden";
import Auftraege from "@/components/Auftraege";
import Bestellungen from "@/components/Bestellungen";
import Startseite, { type Seite } from "@/components/Startseite";
import Preisliste from "@/components/Preisliste";
import Reifenlager from "@/components/Reifenlager";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";

const TABS: { wert: Seite; label: string }[] = [
  { wert: "start", label: "Überblick" },
  { wert: "auftraege", label: "Aufträge" },
  { wert: "kunden", label: "Kunden und Fahrzeuge" },
  { wert: "bestellungen", label: "Bestellungen" },
  { wert: "lager", label: "Lager" },
  { wert: "reifen", label: "Reifenlager" },
  { wert: "preise", label: "Preisliste" },
];

export default function Shell({ session }: { session: Session }) {
  const [seite, setSeite] = useState<Seite>("start");
  const [fokusAuftrag, setFokusAuftrag] = useState<string | null>(null);
  const zumAuftrag = useCallback((id: string) => {
    setFokusAuftrag(id);
    setSeite("auftraege");
  }, []);
  const fokusErledigt = useCallback(() => setFokusAuftrag(null), []);

  return (
    <div className="wrap">
      <div className="topbar" style={{ marginBottom: 8 }}>
        <Logo groesse={44} />
        <div className="row">
          <span className="muted kopf-mail">{session.user.email}</span>
          <ThemeToggle />
          <button onClick={() => supabase.auth.signOut()}>Abmelden</button>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.wert}
            role="tab"
            aria-selected={seite === t.wert}
            className={seite === t.wert ? "tab aktiv" : "tab"}
            onClick={() => setSeite(t.wert)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {seite === "start" ? (
        <Startseite gehe={setSeite} />
      ) : seite === "auftraege" ? (
        <Auftraege fokusId={fokusAuftrag} onFokusErledigt={fokusErledigt} />
      ) : seite === "bestellungen" ? (
        <Bestellungen />
      ) : seite === "lager" ? (
        <Lager />
      ) : seite === "reifen" ? (
        <Reifenlager />
      ) : seite === "preise" ? (
        <Preisliste />
      ) : (
        <Kunden zumAuftrag={zumAuftrag} />
      )}
    </div>
  );
}
