"use client";

import { useState } from "react";
import { supabase, type Auftrag, type AuftragTeil, type Fahrzeug, type Kunde, type Teil } from "@/lib/supabase";
import { STATUS, datumKurz, euro, statusInfo, summeMaterial } from "@/lib/auftrag";
import AuftragFormular from "@/components/AuftragFormular";
import AuftragTeilFormular from "@/components/AuftragTeilFormular";

function Position({ p, onChange }: { p: AuftragTeil; onChange: () => void }) {
  const [aendern, setAendern] = useState(false);
  const [menge, setMenge] = useState(String(p.menge));
  const [entfernen, setEntfernen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  async function mengeSpeichern() {
    setFehler("");
    const m = parseInt(menge, 10);
    if (!Number.isInteger(m) || m <= 0 || String(m) !== menge.trim()) return setFehler("Bitte eine ganze Zahl größer als 0 eintragen.");
    setBusy(true);
    const { data, error } = await supabase.from("auftrag_teile").update({ menge: m }).eq("id", p.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) {
      return setFehler(error?.message.includes("Nicht genug im Lager") ? error.message : "Ändern hat nicht geklappt.");
    }
    setAendern(false);
    onChange();
  }

  async function entfernenBestaetigt() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("auftrag_teile").delete().eq("id", p.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Entfernen hat nicht geklappt.");
    onChange();
  }

  return (
    <div className="pos">
      <div style={{ flex: "1 1 220px" }}>
        <div>
          <strong>{p.menge} ×</strong> {p.bezeichnung}
          {p.artikelnummer && <span className="muted"> ({p.artikelnummer})</span>}{" "}
          <span className="badge">{p.aus_lager ? "aus Lager" : "extra gekauft"}</span>
        </div>
        <div className="muted">
          je {euro.format(p.einkaufspreis)} Einkauf · zusammen {euro.format(p.menge * p.einkaufspreis)}
        </div>
        {aendern && (
          <div className="row" style={{ marginTop: 8 }}>
            <input
              aria-label="Neue Menge"
              inputMode="numeric"
              style={{ width: 90 }}
              value={menge}
              onChange={(e) => setMenge(e.target.value)}
            />
            <button className="primary" disabled={busy} onClick={mengeSpeichern}>Speichern</button>
            <button onClick={() => { setAendern(false); setMenge(String(p.menge)); setFehler(""); }}>Abbrechen</button>
          </div>
        )}
        {entfernen && (
          <div className="warnbox" style={{ marginTop: 8 }}>
            <div>
              Teil aus dem Auftrag entfernen?{p.teil_id ? ` ${p.menge} Stück gehen zurück ins Lager.` : ""}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="danger" disabled={busy} onClick={entfernenBestaetigt}>Ja, entfernen</button>
              <button onClick={() => setEntfernen(false)}>Abbrechen</button>
            </div>
          </div>
        )}
        {fehler && <p className="error">{fehler}</p>}
      </div>
      {!aendern && !entfernen && (
        <div className="row">
          <button onClick={() => setAendern(true)}>Menge ändern</button>
          <button className="danger" onClick={() => setEntfernen(true)}>Entfernen</button>
        </div>
      )}
    </div>
  );
}

export default function AuftragKarte({
  auftrag,
  kunde,
  fahrzeug,
  kunden,
  lagerTeile,
  startMitTeil,
  onChange,
}: {
  auftrag: Auftrag;
  kunde?: Kunde;
  fahrzeug?: Fahrzeug;
  kunden: Kunde[];
  lagerTeile: Teil[];
  startMitTeil: boolean;
  onChange: () => void;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [teilFormular, setTeilFormular] = useState(startMitTeil);
  const [loeschen, setLoeschen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  if (bearbeiten) {
    return (
      <AuftragFormular
        kunden={kunden}
        initial={auftrag}
        onAbbrechen={() => setBearbeiten(false)}
        onFertig={() => {
          setBearbeiten(false);
          onChange();
        }}
      />
    );
  }

  async function statusAendern(neu: string) {
    setFehler("");
    const { data, error } = await supabase.from("auftraege").update({ status: neu }).eq("id", auftrag.id).select("id");
    if (error || !data || data.length === 0) return setFehler("Status ändern hat nicht geklappt.");
    onChange();
  }

  async function endgueltigLoeschen() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("auftraege").delete().eq("id", auftrag.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Löschen hat nicht geklappt.");
    onChange();
  }

  const st = statusInfo(auftrag.status);
  const positionen = [...auftrag.auftrag_teile].sort((a, b) => a.bezeichnung.localeCompare(b.bezeichnung));
  const ausLager = positionen.filter((p) => p.teil_id);
  const fz = fahrzeug
    ? `${fahrzeug.kennzeichen}${[fahrzeug.marke, fahrzeug.modell].filter(Boolean).length ? ` – ${[fahrzeug.marke, fahrzeug.modell].filter(Boolean).join(" ")}` : ""}`
    : null;

  return (
    <div className="card" id={`auftrag-${auftrag.nummer}`}>
      <div className="spread">
        <div>
          <div style={{ fontWeight: 600 }}>
            Auftrag {auftrag.nummer} <span className={`badge ${st.klasse}`}>{st.label}</span>
          </div>
          <div className="muted">angelegt am {datumKurz.format(new Date(auftrag.erstellt_am))}</div>
          <div style={{ marginTop: 8 }}>
            {kunde ? (
              <>
                <strong>{kunde.name}</strong>
                {kunde.firma ? ` (${kunde.firma})` : ""}
              </>
            ) : (
              <span className="muted">Kunde nicht gefunden</span>
            )}
          </div>
          <div className="muted">
            {fz ? `Fahrzeug: ${fz}` : "Kein Fahrzeug ausgewählt"}
            {auftrag.km_stand != null ? ` · ${auftrag.km_stand.toLocaleString("de-DE")} km` : ""}
          </div>
        </div>
        <div className="row">
          <label className="themewahl" style={{ margin: 0 }}>
            <span>Status</span>
            <select className="klein" value={auftrag.status} onChange={(e) => statusAendern(e.target.value)}>
              {STATUS.map((s) => (
                <option key={s.wert} value={s.wert}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div style={{ whiteSpace: "pre-line", marginTop: 12 }}>{auftrag.beschreibung}</div>

      <div style={{ marginTop: 16 }}>
        <div style={{ fontWeight: 600 }}>Teile</div>
        {positionen.length === 0 && !teilFormular && <div className="muted">Noch keine Teile im Auftrag.</div>}
        {positionen.map((p) => (
          <Position key={p.id} p={p} onChange={onChange} />
        ))}
        {positionen.length > 0 && (
          <div className="summe">
            <span>Materialkosten (Einkauf)</span>
            <span>{euro.format(summeMaterial(positionen))}</span>
          </div>
        )}
        {teilFormular ? (
          <AuftragTeilFormular
            auftragId={auftrag.id}
            teile={lagerTeile}
            onAbbrechen={() => setTeilFormular(false)}
            onFertig={() => {
              setTeilFormular(false);
              onChange();
            }}
          />
        ) : (
          <div style={{ marginTop: 12 }}>
            <button onClick={() => setTeilFormular(true)}>+ Teil hinzufügen</button>
          </div>
        )}
      </div>

      {!loeschen ? (
        <div className="row" style={{ marginTop: 16 }}>
          <button onClick={() => setBearbeiten(true)}>Bearbeiten</button>
          <button className="danger" onClick={() => setLoeschen(true)}>Löschen</button>
        </div>
      ) : (
        <div className="warnbox" style={{ marginTop: 16 }}>
          <div>
            Auftrag <strong>{auftrag.nummer}</strong> wirklich löschen?
            {ausLager.length > 0 && ` Die ${ausLager.length === 1 ? "1 Lagerposition geht" : `${ausLager.length} Lagerpositionen gehen`} zurück ins Lager.`}{" "}
            Das lässt sich nicht rückgängig machen.
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="danger" disabled={busy} onClick={endgueltigLoeschen}>
              {busy ? "Löscht …" : "Ja, endgültig löschen"}
            </button>
            <button onClick={() => setLoeschen(false)}>Abbrechen</button>
          </div>
        </div>
      )}
      {fehler && <p className="error">{fehler}</p>}
    </div>
  );
}
