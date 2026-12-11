"use client";

import { useState, type FormEvent } from "react";
import { supabase, type Leistung } from "@/lib/supabase";
import { ARTEN, artInfo, parseBetrag, parseMenge } from "@/lib/auftrag";

export default function AuftragLeistungFormular({
  auftragId,
  leistungen,
  onFertig,
  onAbbrechen,
}: {
  auftragId: string;
  leistungen: Leistung[];
  onFertig: () => void;
  onAbbrechen: () => void;
}) {
  const [auswahl, setAuswahl] = useState("");
  const [bezeichnung, setBezeichnung] = useState("");
  const [art, setArt] = useState("pauschal");
  const [menge, setMenge] = useState("1");
  const [preis, setPreis] = useState("");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  // Aus der Preisliste übernehmen: füllt die Felder vor, alles bleibt änderbar
  function waehlen(id: string) {
    setAuswahl(id);
    const l = leistungen.find((x) => x.id === id);
    if (l) {
      setBezeichnung(l.bezeichnung);
      setArt(l.art);
      setPreis(String(l.preis).replace(".", ","));
    }
  }

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    if (!bezeichnung.trim()) return setFehler("Bitte eine Bezeichnung eintragen.");
    const m = parseMenge(menge);
    if (m === null) return setFehler(`Bitte ${artInfo(art).mengeLabel} größer als 0 eintragen, zum Beispiel 1,5.`);
    const p = parseBetrag(preis);
    if (p === null) return setFehler("Bitte einen Preis eintragen, zum Beispiel 39,90 (0 ist auch erlaubt).");
    setBusy(true);
    const { error } = await supabase.from("auftrag_leistungen").insert({
      auftrag_id: auftragId,
      leistung_id: auswahl || null,
      bezeichnung: bezeichnung.trim(),
      art,
      menge: m,
      preis: p,
    });
    setBusy(false);
    if (error) return setFehler("Hinzufügen hat nicht geklappt. Bitte nochmal versuchen.");
    onFertig();
  }

  const k = auftragId;
  const a = artInfo(art);
  return (
    <form onSubmit={speichern} className="fahrzeug" style={{ marginTop: 12 }}>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>Leistung hinzufügen</div>
      <label htmlFor={`l-w-${k}`}>Aus der Preisliste übernehmen (optional)</label>
      <select id={`l-w-${k}`} value={auswahl} onChange={(e) => waehlen(e.target.value)}>
        <option value="">Eigene Leistung – alles selbst eintragen</option>
        {leistungen.map((l) => (
          <option key={l.id} value={l.id}>
            {l.bezeichnung} ({String(l.preis).replace(".", ",")} € {artInfo(l.art).einheit})
          </option>
        ))}
      </select>
      <div className="grid" style={{ marginTop: 8 }}>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor={`l-b-${k}`}>Bezeichnung *</label>
          <input id={`l-b-${k}`} value={bezeichnung} onChange={(e) => setBezeichnung(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`l-a-${k}`}>Abrechnung</label>
          <select id={`l-a-${k}`} value={art} onChange={(e) => setArt(e.target.value)}>
            {ARTEN.map((x) => (
              <option key={x.wert} value={x.wert}>{x.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`l-m-${k}`}>{a.mengeLabel}</label>
          <input id={`l-m-${k}`} inputMode="decimal" value={menge} onChange={(e) => setMenge(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`l-p-${k}`}>Preis in Euro ({a.einheit}, inkl. MwSt.) *</label>
          <input id={`l-p-${k}`} inputMode="decimal" placeholder="z. B. 60,00" value={preis} onChange={(e) => setPreis(e.target.value)} />
        </div>
      </div>
      <div className="muted" style={{ marginTop: 4 }}>
        Den Preis aus der Liste kannst du für diesen Auftrag frei ändern. Die Preisliste selbst bleibt unverändert.
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="primary" disabled={busy}>{busy ? "Fügt hinzu …" : "Hinzufügen"}</button>
        <button type="button" onClick={onAbbrechen}>Abbrechen</button>
      </div>
      {fehler && <p className="error">{fehler}</p>}
    </form>
  );
}
