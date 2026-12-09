"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";

export default function Login() {
  const [email, setEmail] = useState("");
  const [passwort, setPasswort] = useState("");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  async function anmelden(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: passwort,
    });
    setBusy(false);
    if (error) setFehler("Anmeldung nicht möglich. Bitte E-Mail und Passwort prüfen.");
  }

  return (
    <div className="wrap" style={{ maxWidth: 420, paddingTop: 48 }}>
      <div className="card">
        <div style={{ margin: "8px 0 20px" }}>
          <Logo groesse={64} />
        </div>
        <h1 className="sr-only">HEK-Autoservice – Anmeldung</h1>
        <p className="muted">Bitte melde dich an.</p>
        <form onSubmit={anmelden}>
          <div style={{ marginBottom: 12 }}>
            <label htmlFor="email">E-Mail</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label htmlFor="pw">Passwort</label>
            <input
              id="pw"
              type="password"
              autoComplete="current-password"
              required
              value={passwort}
              onChange={(e) => setPasswort(e.target.value)}
            />
          </div>
          <button className="primary" disabled={busy} style={{ width: "100%" }}>
            {busy ? "Moment …" : "Anmelden"}
          </button>
          {fehler && <p className="error">{fehler}</p>}
        </form>
        <div style={{ marginTop: 16 }}>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}
