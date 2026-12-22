"use client";

import { useState } from "react";
import { supabase, type Auftrag, type AuftragLeistung, type AuftragTeil, type Leistung, type Fahrzeug, type Kunde, type Teil } from "@/lib/supabase";
import { STATUS, artInfo, datumKurz, euro, parseBetrag, parseMenge, statusInfo, summeLeistungen, summeMaterial, zahl } from "@/lib/auftrag";
import AuftragFormular from "@/components/AuftragFormular";
import AuftragTeilFormular from "@/components/AuftragTeilFormular";
import { mengeText, parseMengeEinheit, euroPreis } from "@/lib/einheit";
import AuftragLeistungFormular from "@/components/AuftragLeistungFormular";

function Position({ p, einheit, onChange }: { p: AuftragTeil; einheit: string; onChange: () => void }) {
  const [aendern, setAendern] = useState(false);
  const [menge, setMenge] = useState(String(p.menge).replace(".", ","));
  const [entfernen, setEntfernen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  async function mengeSpeichern() {
    setFehler("");
    const m = parseMengeEinheit(menge, einheit);
    if (m === null) return setFehler(einheit === "Stück" ? "Bitte eine ganze Zahl größer als 0 eintragen." : "Bitte eine Menge größer als 0 eintragen, zum Beispiel 2,5.");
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
          <strong>{mengeText(p.menge, einheit)}</strong> {p.bezeichnung}
          {p.artikelnummer && <span className="muted"> ({p.artikelnummer})</span>}{" "}
          <span className="badge">{p.aus_lager ? "aus Lager" : "extra gekauft"}</span>
        </div>
        <div className="muted">
          je {euroPreis.format(p.einkaufspreis)}{einheit !== "Stück" ? ` pro ${einheit}` : ""} Einkauf · zusammen {euro.format(Math.round(p.menge * p.einkaufspreis * 100) / 100)}
        </div>
        {aendern && (
          <div className="row" style={{ marginTop: 8 }}>
            <input
              aria-label="Neue Menge"
              inputMode="decimal"
              style={{ width: 90 }}
              value={menge}
              onChange={(e) => setMenge(e.target.value)}
            />
            <button className="primary" disabled={busy} onClick={mengeSpeichern}>Speichern</button>
            <button onClick={() => { setAendern(false); setMenge(String(p.menge).replace(".", ",")); setFehler(""); }}>Abbrechen</button>
          </div>
        )}
        {entfernen && (
          <div className="warnbox" style={{ marginTop: 8 }}>
            <div>
              Teil aus dem Auftrag entfernen?{p.teil_id ? ` ${mengeText(p.menge, einheit)} gehen zurück ins Lager.` : ""}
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

function Abschnitt({
  titel,
  anzahl,
  info,
  offen,
  setOffen,
  children,
}: {
  titel: string;
  anzahl: number;
  info?: string;
  offen: boolean;
  setOffen: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginTop: 16 }}>
      <button
        type="button"
        className="abschnitt-kopf"
        aria-expanded={offen}
        onClick={() => setOffen(!offen)}
      >
        <span aria-hidden="true">{offen ? "▾" : "▸"}</span>
        <span style={{ fontWeight: 600 }}>{titel}</span>
        <span className="badge">{anzahl}</span>
        {info && <span className="muted">{info}</span>}
      </button>
      {offen && <div>{children}</div>}
    </div>
  );
}

function LeistungPosition({ p, onChange }: { p: AuftragLeistung; onChange: () => void }) {
  const [aendern, setAendern] = useState(false);
  const [menge, setMenge] = useState(String(p.menge).replace(".", ","));
  const [preis, setPreis] = useState(String(p.preis).replace(".", ","));
  const [entfernen, setEntfernen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");
  const a = artInfo(p.art);

  async function speichern() {
    setFehler("");
    const m = parseMenge(menge);
    if (m === null) return setFehler(`Bitte ${a.mengeLabel} größer als 0 eintragen.`);
    const pr = parseBetrag(preis);
    if (pr === null) return setFehler("Bitte einen Preis wie 39,90 eintragen.");
    setBusy(true);
    const { data, error } = await supabase.from("auftrag_leistungen").update({ menge: m, preis: pr }).eq("id", p.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Ändern hat nicht geklappt.");
    setAendern(false);
    onChange();
  }

  async function weg() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("auftrag_leistungen").delete().eq("id", p.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Entfernen hat nicht geklappt.");
    onChange();
  }

  return (
    <div className="pos">
      <div style={{ flex: "1 1 220px" }}>
        <div>
          <strong>{p.art === "pauschal" && Number(p.menge) === 1 ? "" : `${zahl.format(p.menge)} ${p.art === "stunde" ? "Std." : "×"} `}</strong>
          {p.bezeichnung} <span className="badge">{a.label}</span>
        </div>
        <div className="muted">
          {euro.format(p.preis)} {a.einheit} · zusammen {euro.format(Math.round(p.menge * p.preis * 100) / 100)}
        </div>
        {aendern && (
          <div className="row" style={{ marginTop: 8 }}>
            <input aria-label={a.mengeLabel} inputMode="decimal" style={{ width: 90 }} value={menge} onChange={(e) => setMenge(e.target.value)} />
            <input aria-label="Preis in Euro" inputMode="decimal" style={{ width: 110 }} value={preis} onChange={(e) => setPreis(e.target.value)} />
            <button className="primary" disabled={busy} onClick={speichern}>Speichern</button>
            <button onClick={() => { setAendern(false); setFehler(""); }}>Abbrechen</button>
          </div>
        )}
        {entfernen && (
          <div className="warnbox" style={{ marginTop: 8 }}>
            <div>Leistung aus dem Auftrag entfernen?</div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="danger" disabled={busy} onClick={weg}>Ja, entfernen</button>
              <button onClick={() => setEntfernen(false)}>Abbrechen</button>
            </div>
          </div>
        )}
        {fehler && <p className="error">{fehler}</p>}
      </div>
      {!aendern && !entfernen && (
        <div className="row">
          <button onClick={() => setAendern(true)}>Menge und Preis ändern</button>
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
  leistungen,
  startMitTeil,
  hervorgehoben,
  onChange,
}: {
  auftrag: Auftrag;
  kunde?: Kunde;
  fahrzeug?: Fahrzeug;
  kunden: Kunde[];
  lagerTeile: Teil[];
  leistungen: Leistung[];
  startMitTeil: boolean;
  hervorgehoben?: boolean;
  onChange: () => void;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [teilFormular, setTeilFormular] = useState(startMitTeil);
  const [leistungFormular, setLeistungFormular] = useState(false);
  const [teileOffen, setTeileOffen] = useState(startMitTeil);
  const [leistungenOffen, setLeistungenOffen] = useState(true);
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
  const leistungsPos = [...(auftrag.auftrag_leistungen ?? [])].sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am));
  const ausLager = positionen.filter((p) => p.teil_id);
  const fz = fahrzeug
    ? `${fahrzeug.kennzeichen}${[fahrzeug.marke, fahrzeug.modell].filter(Boolean).length ? ` – ${[fahrzeug.marke, fahrzeug.modell].filter(Boolean).join(" ")}` : ""}`
    : null;

  return (
    <div className={hervorgehoben ? "card hervor" : "card"} id={`auftrag-${auftrag.nummer}`}>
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

      <Abschnitt
        titel="Teile"
        anzahl={positionen.length}
        info={positionen.length > 0 ? `Material ${euro.format(summeMaterial(positionen))}` : undefined}
        offen={teileOffen}
        setOffen={setTeileOffen}
      >
        {positionen.length === 0 && !teilFormular && <div className="muted">Noch keine Teile im Auftrag.</div>}
        {positionen.map((p) => (
          <Position key={p.id} p={p} einheit={lagerTeile.find((t) => t.id === p.teil_id)?.einheit ?? "Stück"} onChange={onChange} />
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
      </Abschnitt>

      <Abschnitt
        titel="Leistungen und Arbeitszeit"
        anzahl={leistungsPos.length}
        info={leistungsPos.length > 0 ? euro.format(summeLeistungen(leistungsPos)) : undefined}
        offen={leistungenOffen}
        setOffen={setLeistungenOffen}
      >
        {leistungsPos.length === 0 && !leistungFormular && <div className="muted">Noch keine Leistungen im Auftrag.</div>}
        {leistungsPos.map((p) => (
          <LeistungPosition key={p.id} p={p} onChange={onChange} />
        ))}
        {leistungsPos.length > 0 && (
          <div className="summe">
            <span>Leistungen (Endpreis inkl. MwSt.)</span>
            <span>{euro.format(summeLeistungen(leistungsPos))}</span>
          </div>
        )}
        {leistungFormular ? (
          <AuftragLeistungFormular
            auftragId={auftrag.id}
            leistungen={leistungen}
            onAbbrechen={() => setLeistungFormular(false)}
            onFertig={() => {
              setLeistungFormular(false);
              onChange();
            }}
          />
        ) : (
          <div style={{ marginTop: 12 }}>
            <button onClick={() => setLeistungFormular(true)}>+ Leistung hinzufügen</button>
          </div>
        )}
      </Abschnitt>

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
