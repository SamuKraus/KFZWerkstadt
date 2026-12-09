"use client";

import { useState, type FormEvent } from "react";
import { supabase, type Kunde } from "@/lib/supabase";

export default function KundeFormular({
  initial,
  onFertig,
  onAbbrechen,
}: {
  initial?: Kunde;
  onFertig: () => void;
  onAbbrechen: () => void;
}) {
  const [f, setF] = useState({
    name: initial?.name ?? "",
    firma: initial?.firma ?? "",
    adresse: initial?.adresse ?? "",
    telefon: initial?.telefon ?? "",
    email: initial?.email ?? "",
    notiz: initial?.notiz ?? "",
  });
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  function feld(name: keyof typeof f) {
    return { value: f[name], onChange: (e: { target: { value: string } }) => setF({ ...f, [name]: e.target.value }) };
  }

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    if (!f.name.trim()) return setFehler("Bitte einen Namen eintragen.");
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) {
      return setFehler("Die E-Mail-Adresse sieht nicht richtig aus.");
    }
    const daten = {
      name: f.name.trim(),
      firma: f.firma.trim() || null,
      adresse: f.adresse.trim() || null,
      telefon: f.telefon.trim() || null,
      email: f.email.trim() || null,
      notiz: f.notiz.trim() || null,
    };
    setBusy(true);
    const { error } = initial
      ? await supabase.from("kunden").update(daten).eq("id", initial.id)
      : await supabase.from("kunden").insert(daten);
    setBusy(false);
    if (error) return setFehler("Speichern hat nicht geklappt. Wurde das SQL-Skript für Etappe 2 ausgeführt?");
    onFertig();
  }

  return (
    <form className="card" onSubmit={speichern}>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>{initial ? "Kunde bearbeiten" : "Neuer Kunde"}</h2>
      <div className="grid">
        <div>
          <label htmlFor="k-name">Name *</label>
          <input id="k-name" required {...feld("name")} />
        </div>
        <div>
          <label htmlFor="k-firma">Firma (bei Firmenkunden)</label>
          <input id="k-firma" {...feld("firma")} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor="k-adr">Adresse</label>
          <textarea id="k-adr" rows={2} placeholder={"Straße Hausnummer\nPLZ Ort"} {...feld("adresse")} />
        </div>
        <div>
          <label htmlFor="k-tel">Telefon</label>
          <input id="k-tel" inputMode="tel" {...feld("telefon")} />
        </div>
        <div>
          <label htmlFor="k-mail">E-Mail</label>
          <input id="k-mail" type="email" inputMode="email" {...feld("email")} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor="k-notiz">Notiz</label>
          <textarea id="k-notiz" rows={2} {...feld("notiz")} />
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
