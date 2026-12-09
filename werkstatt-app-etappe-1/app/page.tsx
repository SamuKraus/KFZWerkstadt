"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, konfiguriert } from "@/lib/supabase";
import Login from "@/components/Login";
import Lager from "@/components/Lager";

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [laedt, setLaedt] = useState(true);

  useEffect(() => {
    if (!konfiguriert) {
      setLaedt(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLaedt(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!konfiguriert) {
    return (
      <div className="wrap">
        <div className="card">
          <h1>Fast geschafft</h1>
          <p>
            Die Verbindung zur Datenbank ist noch nicht eingetragen. Lege eine Datei
            <code> .env.local </code> an (Vorlage: <code>.env.example</code>) und trage
            dort die Adresse und den Schlüssel aus Supabase ein. Die genaue Anleitung steht in der README.
          </p>
        </div>
      </div>
    );
  }

  if (laedt) {
    return <div className="wrap muted">Lädt …</div>;
  }

  if (!session) return <Login />;

  return <Lager email={session.user.email ?? ""} />;
}
