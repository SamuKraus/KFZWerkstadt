"use client";

import { useState, type FormEvent } from "react";
import { supabase, type Bestellung } from "@/lib/supabase";
import { sichererLink } from "@/lib/link";

export default function BestellungFormular({
  initial,
  onFertig,
  onAbbrechen,
}: {
  initial?: Bestellung;
  onFertig: (id: string) => void;
  onAbbrechen: () => void;
}) {
  const [haendler, setHaendler] = useState(initial?.haendler ?? "");
  const [link, setLink] = useState(initial?.haendler_link ?? "");
  const [nummer, setNummer] = useState(initial?.extern_nummer ?? "");
  const [notiz, setNotiz] = useState(initial?.notiz ?? "");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    const l = link.trim();
    if (l && !sichererLink(l)) return setFehler("Der Link muss mit https:// oder http:// beginnen.");
    const zeile = {
      haendler: haendler.trim() || null,
      haendler_link: l || null,
      extern_nummer: nummer.trim() || null,
      notiz: notiz.trim() || null,
    };
    setBusy(true);
    const q = initial
      ? supabase.from("bestellungen").update(zeile).eq("id", initial.id).select("id")
      : supabase.from("bestellungen").insert(zeile).select("id");
    const { data, error } = await q;
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Speichern hat nicht geklappt. Wurde das SQL-Skript für Etappe 4 (etappe4.sql) ausgeführt?");
    onFertig(data[0].id as string);
  }

  const k = initial?.id ?? "neu";
  return (
    <form className="card" onSubmit={speichern}>
      <h2 style={{ marginTop: 0 }}>{initial ? `Bestellung ${initial.nummer} bearbeiten` : "Neue Bestellung"}</h2>
      <div className="grid">
        <div>
          <label htmlFor={`b-h-${k}`}>Händler / Shop</label>
          <input id={`b-h-${k}`} placeholder="z. B. autodoc.de, Teile-Müller" value={haendler} onChange={(e) => setHaendler(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`b-l-${k}`}>Link zum Shop (optional)</label>
          <input id={`b-l-${k}`} placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`b-n-${k}`}>Bestellnummer des Händlers (optional)</label>
          <input id={`b-n-${k}`} value={nummer} onChange={(e) => setNummer(e.target.value)} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor={`b-o-${k}`}>Notiz (optional)</label>
          <textarea id={`b-o-${k}`} rows={2} value={notiz} onChange={(e) => setNotiz(e.target.value)} />
        </div>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="primary" disabled={busy}>{busy ? "Speichert …" : "Speichern"}</button>
        <button type="button" onClick={onAbbrechen}>Abbrechen</button>
      </div>
      {fehler && <p className="error">{fehler}</p>}
    </form>
  );
}
