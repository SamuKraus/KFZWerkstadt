"use client";

import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import Lager from "@/components/Lager";
import Kunden from "@/components/Kunden";
import Auftraege from "@/components/Auftraege";
import Bestellungen from "@/components/Bestellungen";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";

type Seite = "auftraege" | "bestellungen" | "lager" | "kunden";

export default function Shell({ session }: { session: Session }) {
  const [seite, setSeite] = useState<Seite>("auftraege");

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
        <button
          role="tab"
          aria-selected={seite === "auftraege"}
          className={seite === "auftraege" ? "tab aktiv" : "tab"}
          onClick={() => setSeite("auftraege")}
        >
          Aufträge
        </button>
        <button
          role="tab"
          aria-selected={seite === "kunden"}
          className={seite === "kunden" ? "tab aktiv" : "tab"}
          onClick={() => setSeite("kunden")}
        >
          Kunden und Fahrzeuge
        </button>
        <button
          role="tab"
          aria-selected={seite === "bestellungen"}
          className={seite === "bestellungen" ? "tab aktiv" : "tab"}
          onClick={() => setSeite("bestellungen")}
        >
          Bestellungen
        </button>
        <button
          role="tab"
          aria-selected={seite === "lager"}
          className={seite === "lager" ? "tab aktiv" : "tab"}
          onClick={() => setSeite("lager")}
        >
          Lager
        </button>
      </div>

      {seite === "auftraege" ? <Auftraege /> : seite === "bestellungen" ? <Bestellungen /> : seite === "lager" ? <Lager /> : <Kunden />}
    </div>
  );
}
