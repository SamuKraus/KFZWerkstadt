"use client";

import { useState, type FormEvent } from "react";
import { supabase, type Auftrag, type Kunde } from "@/lib/supabase";

export default function AuftragFormular({
  kunden,
  initial,
  onFertig,
  onAbbrechen,
}: {
  kunden: Kunde[];
  initial?: Auftrag;
  onFertig: (id: string) => void;
  onAbbrechen: () => void;
}) {
  const [kundeId, setKundeId] = useState(initial?.kunde_id ?? "");
  const [fahrzeugId, setFahrzeugId] = useState(initial?.fahrzeug_id ?? "");
  const [beschreibung, setBeschreibung] = useState(initial?.beschreibung ?? "");
  const [km, setKm] = useState(initial?.km_stand != null ? String(initial.km_stand) : "");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  const kunde = kunden.find((k) => k.id === kundeId);
  const fahrzeuge = [...(kunde?.fahrzeuge ?? [])].sort((a, b) => a.kennzeichen.localeCompare(b.kennzeichen));

  function kundeGewaehlt(id: string) {
    setKundeId(id);
    const k = kunden.find((x) => x.id === id);
    // Hat der Kunde genau ein Fahrzeug, wird es gleich vorausgewählt
    setFahrzeugId(k && k.fahrzeuge.length === 1 ? k.fahrzeuge[0].id : "");
  }

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    if (!kundeId) return setFehler("Bitte einen Kunden auswählen.");
    if (!beschreibung.trim()) return setFehler("Bitte eintragen, was gemacht werden muss.");
    let kmWert: number | null = null;
    if (km.trim()) {
      kmWert = Number(km.replace(/\./g, ""));
      if (!Number.isInteger(kmWert) || kmWert < 0) return setFehler("Der Kilometerstand muss eine ganze Zahl sein.");
    }

    const daten = {
      fahrzeug_id: fahrzeugId || null,
      beschreibung: beschreibung.trim(),
      km_stand: kmWert,
    };

    setBusy(true);
    if (initial) {
      const { error } = await supabase.from("auftraege").update(daten).eq("id", initial.id);
      setBusy(false);
      if (error) return setFehler("Speichern hat nicht geklappt. Bitte nochmal versuchen.");
      return onFertig(initial.id);
    }
    const { data, error } = await supabase
      .from("auftraege")
      .insert({ ...daten, kunde_id: kundeId })
      .select("id")
      .single();
    setBusy(false);
    if (error || !data) return setFehler("Speichern hat nicht geklappt. Wurde das SQL-Skript für Etappe 3 ausgeführt?");
    onFertig(data.id);
  }

  return (
    <form className="card" onSubmit={speichern}>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>{initial ? `Auftrag ${initial.nummer} bearbeiten` : "Neuer Auftrag"}</h2>
      <div className="grid">
        <div>
          <label htmlFor="a-kunde">Kunde *</label>
          {initial ? (
            <div style={{ padding: "10px 0" }}>
              {kunde?.name}
              {kunde?.firma ? ` (${kunde.firma})` : ""}
            </div>
          ) : (
            <select id="a-kunde" value={kundeId} onChange={(e) => kundeGewaehlt(e.target.value)}>
              <option value="">Bitte auswählen …</option>
              {[...kunden].sort((a, b) => a.name.localeCompare(b.name)).map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                  {k.firma ? ` (${k.firma})` : ""}
                </option>
              ))}
            </select>
          )}
        </div>
        <div>
          <label htmlFor="a-fz">Fahrzeug</label>
          <select id="a-fz" value={fahrzeugId} onChange={(e) => setFahrzeugId(e.target.value)} disabled={!kundeId}>
            <option value="">{kundeId ? "Kein Fahrzeug" : "Erst Kunde auswählen"}</option>
            {fahrzeuge.map((f) => (
              <option key={f.id} value={f.id}>
                {f.kennzeichen}
                {[f.marke, f.modell].filter(Boolean).length ? ` – ${[f.marke, f.modell].filter(Boolean).join(" ")}` : ""}
              </option>
            ))}
          </select>
          {kundeId && fahrzeuge.length === 0 && (
            <div className="muted" style={{ marginTop: 4 }}>
              Dieser Kunde hat noch kein Fahrzeug. Du kannst es im Reiter „Kunden und Fahrzeuge“ anlegen.
            </div>
          )}
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor="a-text">Was muss gemacht werden? *</label>
          <textarea
            id="a-text"
            rows={4}
            maxLength={5000}
            placeholder="z. B. Bremsscheiben und Beläge vorne wechseln, Bremsflüssigkeit prüfen"
            value={beschreibung}
            onChange={(e) => setBeschreibung(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="a-km">Kilometerstand</label>
          <input id="a-km" inputMode="numeric" placeholder="optional" value={km} onChange={(e) => setKm(e.target.value)} />
        </div>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="primary" disabled={busy}>{busy ? "Speichert …" : initial ? "Speichern" : "Auftrag anlegen"}</button>
        <button type="button" onClick={onAbbrechen}>Abbrechen</button>
      </div>
      {fehler && <p className="error">{fehler}</p>}
    </form>
  );
}
