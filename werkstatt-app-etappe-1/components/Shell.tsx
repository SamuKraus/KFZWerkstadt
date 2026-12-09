"use client";

import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import Lager from "@/components/Lager";
import Kunden from "@/components/Kunden";
import ThemeToggle from "@/components/ThemeToggle";

type Seite = "lager" | "kunden";

export default function Shell({ session }: { session: Session }) {
  const [seite, setSeite] = useState<Seite>("kunden");

  return (
    <div className="wrap">
      <div className="topbar" style={{ marginBottom: 8 }}>
        <div className="muted">Angemeldet als {session.user.email}</div>
        <div className="row">
          <ThemeToggle />
          <button onClick={() => supabase.auth.signOut()}>Abmelden</button>
        </div>
      </div>

      <div className="tabs" role="tablist">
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
          aria-selected={seite === "lager"}
          className={seite === "lager" ? "tab aktiv" : "tab"}
          onClick={() => setSeite("lager")}
        >
          Lager
        </button>
      </div>

      {seite === "lager" ? <Lager /> : <Kunden />}
    </div>
  );
}
