"use client";

import { useState, type FormEvent } from "react";
import { supabase, type Teil, type Bewegung } from "@/lib/supabase";
import { sichererLink } from "@/lib/link";

const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const datum = new Intl.DateTimeFormat("de-DE", { dateStyle: "short", timeStyle: "short" });

export default function TeilKarte({ teil, onChange }: { teil: Teil; onChange: () => void }) {
  const [modus, setModus] = useState<null | "zugang" | "abgang">(null);
  const [menge, setMenge] = useState("1");
  const [grund, setGrund] = useState("");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);
  const [verlauf, setVerlauf] = useState<Bewegung[] | null>(null);
  const [loeschInfo, setLoeschInfo] = useState<null | { buchungen: number }>(null);
  const [loeschFehler, setLoeschFehler] = useState("");

  const niedrig = teil.mindestbestand > 0 && teil.bestand <= teil.mindestbestand;
  const link = teil.bezugsquelle_link ? sichererLink(teil.bezugsquelle_link) : null;

  async function buchen(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    const m = parseInt(menge, 10);
    if (!Number.isInteger(m) || m <= 0) return setFehler("Bitte eine ganze Zahl größer als 0 eintragen.");
    if (modus === "abgang" && m > teil.bestand) {
      return setFehler(`Es sind nur ${teil.bestand} auf Lager.`);
    }
    setBusy(true);
    const { error } = await supabase.from("lagerbewegungen").insert({
      teil_id: teil.id,
      menge: modus === "abgang" ? -m : m,
      grund: grund.trim() || (modus === "abgang" ? "Abgang" : "Zugang"),
    });
    setBusy(false);
    if (error) return setFehler("Buchen hat nicht geklappt. Bitte nochmal versuchen.");
    setModus(null);
    setMenge("1");
    setGrund("");
    if (verlauf) ladeVerlauf();
    onChange();
  }

  async function loeschenFragen() {
    setLoeschFehler("");
    const { count } = await supabase
      .from("lagerbewegungen")
      .select("id", { count: "exact", head: true })
      .eq("teil_id", teil.id);
    setLoeschInfo({ buchungen: count ?? 0 });
  }

  async function endgueltigLoeschen() {
    setBusy(true);
    setLoeschFehler("");
    const { data, error } = await supabase.from("teile").delete().eq("id", teil.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) {
      return setLoeschFehler("Löschen hat nicht geklappt. Bitte nochmal versuchen.");
    }
    onChange();
  }

  async function ladeVerlauf() {
    const { data } = await supabase
      .from("lagerbewegungen")
      .select("id, menge, grund, erstellt_am")
      .eq("teil_id", teil.id)
      .order("erstellt_am", { ascending: false })
      .limit(20);
    setVerlauf((data ?? []) as Bewegung[]);
  }

  async function verlaufUmschalten() {
    if (verlauf) return setVerlauf(null);
    await ladeVerlauf();
  }

  return (
    <div className="card">
      <div className="spread">
        <div>
          <div style={{ fontWeight: 600 }}>{teil.bezeichnung}</div>
          <div className="muted">
            {teil.artikelnummer ? `Art.-Nr. ${teil.artikelnummer} · ` : ""}
            Einkauf {euro.format(teil.einkaufspreis)}
          </div>
          {(teil.bezugsquelle_name || link) && (
            <div className="muted">
              Gekauft bei:{" "}
              {link ? (
                <a href={link} target="_blank" rel="noopener noreferrer">
                  {teil.bezugsquelle_name || "Link öffnen"}
                </a>
              ) : (
                teil.bezugsquelle_name
              )}
            </div>
          )}
          {teil.notiz && <div className="muted">{teil.notiz}</div>}
        </div>
        <div style={{ textAlign: "right" }}>
          <div className={`bestand ${niedrig ? "low" : ""}`}>{teil.bestand}</div>
          <div className="muted">Mindestens {teil.mindestbestand}</div>
          {niedrig && <span className="badge warn">Bestand niedrig</span>}
        </div>
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button onClick={() => setModus(modus === "zugang" ? null : "zugang")}>+ Zugang</button>
        <button onClick={() => setModus(modus === "abgang" ? null : "abgang")}>− Abgang</button>
        <button onClick={verlaufUmschalten}>{verlauf ? "Verlauf zu" : "Verlauf"}</button>
        {!loeschInfo && <button className="danger" onClick={loeschenFragen}>Löschen</button>}
      </div>

      {loeschInfo && (
        <div className="warnbox" style={{ marginTop: 12 }}>
          <div>
            Teil <strong>{teil.bezeichnung}</strong> wirklich löschen? Der Bestand ({teil.bestand}) und{" "}
            {loeschInfo.buchungen === 1 ? "die 1 Buchung" : `alle ${loeschInfo.buchungen} Buchungen`} dieses Teils
            werden mit gelöscht. Das lässt sich nicht rückgängig machen.
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="danger" disabled={busy} onClick={endgueltigLoeschen}>
              {busy ? "Löscht …" : "Ja, endgültig löschen"}
            </button>
            <button onClick={() => setLoeschInfo(null)}>Abbrechen</button>
          </div>
          {loeschFehler && <p className="error">{loeschFehler}</p>}
        </div>
      )}

      {modus && (
        <form onSubmit={buchen} style={{ marginTop: 12 }}>
          <div className="grid">
            <div>
              <label htmlFor={`m-${teil.id}`}>Menge</label>
              <input
                id={`m-${teil.id}`}
                inputMode="numeric"
                value={menge}
                onChange={(e) => setMenge(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor={`g-${teil.id}`}>Grund (optional)</label>
              <input
                id={`g-${teil.id}`}
                placeholder={modus === "zugang" ? "z. B. Lieferung" : "z. B. Einbau, Korrektur"}
                value={grund}
                onChange={(e) => setGrund(e.target.value)}
              />
            </div>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" disabled={busy}>
              {busy ? "Bucht …" : modus === "zugang" ? "Zugang buchen" : "Abgang buchen"}
            </button>
          </div>
          {fehler && <p className="error">{fehler}</p>}
        </form>
      )}

      {verlauf && (
        <table className="hist">
          <thead>
            <tr><th>Datum</th><th>Menge</th><th>Grund</th></tr>
          </thead>
          <tbody>
            {verlauf.length === 0 && (
              <tr><td colSpan={3} className="muted">Noch keine Buchungen.</td></tr>
            )}
            {verlauf.map((b) => (
              <tr key={b.id}>
                <td>{datum.format(new Date(b.erstellt_am))}</td>
                <td className={b.menge > 0 ? "plus" : "minus"}>{b.menge > 0 ? `+${b.menge}` : b.menge}</td>
                <td>{b.grund}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
