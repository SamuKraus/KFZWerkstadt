"use client";

import { useState } from "react";
import { supabase, type Bestellung } from "@/lib/supabase";
import type { Vorschlag } from "@/lib/bestellung";
import { mengeText, parseMengeEinheit } from "@/lib/einheit";

function Zeile({
  v,
  offene,
  ignoriert,
  onChange,
}: {
  v: Vorschlag;
  offene: Bestellung[];
  ignoriert: boolean;
  onChange: () => void;
}) {
  const [menge, setMenge] = useState(String(v.menge).replace(".", ","));
  const [ziel, setZiel] = useState(offene[0]?.id ?? "neu");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");
  const t = v.teil;
  const zielGueltig = ziel === "neu" || offene.some((o) => o.id === ziel);

  async function hinzufuegen() {
    setFehler("");
    const m = parseMengeEinheit(menge, t.einheit);
    if (m === null) return setFehler(t.einheit === "Stück" ? "Bitte eine ganze Zahl größer als 0 eintragen." : "Bitte eine Menge größer als 0 eintragen, zum Beispiel 2,5.");
    setBusy(true);
    let bid = zielGueltig && ziel !== "neu" ? ziel : "";
    if (!bid) {
      const { data, error } = await supabase
        .from("bestellungen")
        .insert({ haendler: t.bezugsquelle_name, haendler_link: t.bezugsquelle_link })
        .select("id");
      if (error || !data || data.length === 0) {
        setBusy(false);
        return setFehler("Neue Bestellung anlegen hat nicht geklappt.");
      }
      bid = data[0].id as string;
    }
    const { error } = await supabase
      .from("bestell_positionen")
      .insert({ bestellung_id: bid, teil_id: t.id, menge: m, bezeichnung: t.bezeichnung });
    setBusy(false);
    if (error) return setFehler("Hinzufügen hat nicht geklappt.");
    onChange();
  }

  async function ignorieren() {
    setBusy(true);
    setFehler("");
    const { error } = await supabase.from("bestellvorschlag_ignoriert").upsert({ teil_id: t.id, bestand: t.bestand });
    setBusy(false);
    if (error) return setFehler("Ignorieren hat nicht geklappt.");
    onChange();
  }

  async function wiederAnzeigen() {
    setBusy(true);
    setFehler("");
    const { error } = await supabase.from("bestellvorschlag_ignoriert").delete().eq("teil_id", t.id);
    setBusy(false);
    if (error) return setFehler("Hat nicht geklappt.");
    onChange();
  }

  return (
    <div className="pos">
      <div style={{ flex: "1 1 240px" }}>
        <div>
          <strong>{t.bezeichnung}</strong>
          {t.artikelnummer && <span className="muted"> ({t.artikelnummer})</span>}
        </div>
        <div className="muted">
          {mengeText(t.bestand, t.einheit)} auf Lager, Mindestbestand {mengeText(t.mindestbestand, t.einheit)}
          {v.schonBestellt > 0 ? ` · schon bestellt: ${mengeText(v.schonBestellt, t.einheit)}` : ""}
          {t.bezugsquelle_name ? ` · sonst bei: ${t.bezugsquelle_name}` : ""}
        </div>
        {fehler && <p className="error">{fehler}</p>}
      </div>
      {ignoriert ? (
        <button disabled={busy} onClick={wiederAnzeigen}>Wieder vorschlagen</button>
      ) : (
        <div className="row">
          <input aria-label={`Menge für ${t.bezeichnung}`} inputMode="decimal" style={{ width: 70 }} value={menge} onChange={(e) => setMenge(e.target.value)} />
          <select aria-label={`Bestellung für ${t.bezeichnung}`} className="klein" value={ziel} onChange={(e) => setZiel(e.target.value)}>
            {offene.map((o) => (
              <option key={o.id} value={o.id}>Bestellung {o.nummer}{o.haendler ? ` (${o.haendler})` : ""}</option>
            ))}
            <option value="neu">Neue Bestellung</option>
          </select>
          <button className="primary" disabled={busy} onClick={hinzufuegen}>Zur Bestellung</button>
          <button disabled={busy} onClick={ignorieren}>Ignorieren</button>
        </div>
      )}
    </div>
  );
}

export default function Bestellvorschlaege({
  aktiv,
  ignorierte,
  bestellungen,
  onChange,
}: {
  aktiv: Vorschlag[];
  ignorierte: Vorschlag[];
  bestellungen: Bestellung[];
  onChange: () => void;
}) {
  const [zeigeIgn, setZeigeIgn] = useState(false);
  const offene = bestellungen.filter((b) => b.status === "offen").sort((a, b) => b.nummer - a.nummer);
  if (aktiv.length === 0 && ignorierte.length === 0) return null;

  return (
    <div className="card">
      <div style={{ fontWeight: 600 }}>Bestellvorschläge</div>
      <div className="muted">
        Diese Teile haben den Mindestbestand erreicht. Der Vorschlag füllt bis zum doppelten Mindestbestand auf – die Menge kannst du ändern.
        „Ignorieren“ blendet den Vorschlag aus, bis der Bestand weiter sinkt.
      </div>
      {aktiv.length === 0 && <div className="muted" style={{ marginTop: 8 }}>Keine offenen Vorschläge.</div>}
      {aktiv.map((v) => (
        <Zeile key={v.teil.id} v={v} offene={offene} ignoriert={false} onChange={onChange} />
      ))}
      {ignorierte.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <button onClick={() => setZeigeIgn(!zeigeIgn)}>
            {zeigeIgn ? "Ignorierte ausblenden" : `Ignorierte anzeigen (${ignorierte.length})`}
          </button>
          {zeigeIgn && ignorierte.map((v) => <Zeile key={v.teil.id} v={v} offene={offene} ignoriert onChange={onChange} />)}
        </div>
      )}
    </div>
  );
}
