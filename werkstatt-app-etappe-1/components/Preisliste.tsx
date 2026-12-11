"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase, type Leistung } from "@/lib/supabase";
import { ARTEN, artInfo, euro, parseBetrag } from "@/lib/auftrag";

function LeistungFormular({
  initial,
  onFertig,
  onAbbrechen,
}: {
  initial?: Leistung;
  onFertig: () => void;
  onAbbrechen: () => void;
}) {
  const [bez, setBez] = useState(initial?.bezeichnung ?? "");
  const [art, setArt] = useState(initial?.art ?? "pauschal");
  const [preis, setPreis] = useState(initial ? String(initial.preis).replace(".", ",") : "");
  const [notiz, setNotiz] = useState(initial?.notiz ?? "");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    if (!bez.trim()) return setFehler("Bitte eine Bezeichnung eintragen.");
    const p = parseBetrag(preis);
    if (p === null) return setFehler("Bitte einen Preis wie 60,00 eintragen.");
    const zeile = { bezeichnung: bez.trim(), art, preis: p, notiz: notiz.trim() || null };
    setBusy(true);
    const q = initial
      ? supabase.from("leistungen").update(zeile).eq("id", initial.id).select("id")
      : supabase.from("leistungen").insert(zeile).select("id");
    const { data, error } = await q;
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Speichern hat nicht geklappt. Wurde das SQL-Skript für Etappe 5 (etappe5.sql) ausgeführt?");
    onFertig();
  }

  const k = initial?.id ?? "neu";
  return (
    <form className="card" onSubmit={speichern}>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>{initial ? "Leistung bearbeiten" : "Neue Leistung"}</h2>
      <div className="grid">
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor={`pl-b-${k}`}>Bezeichnung *</label>
          <input id={`pl-b-${k}`} placeholder="z. B. Reifenwechsel 4 Räder" value={bez} onChange={(e) => setBez(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`pl-a-${k}`}>Abrechnung</label>
          <select id={`pl-a-${k}`} value={art} onChange={(e) => setArt(e.target.value)}>
            {ARTEN.map((a) => (
              <option key={a.wert} value={a.wert}>{a.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`pl-p-${k}`}>Preis in Euro ({artInfo(art).einheit}, inkl. MwSt.) *</label>
          <input id={`pl-p-${k}`} inputMode="decimal" placeholder="z. B. 60,00" value={preis} onChange={(e) => setPreis(e.target.value)} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor={`pl-n-${k}`}>Notiz (optional)</label>
          <input id={`pl-n-${k}`} placeholder="z. B. was ist enthalten" value={notiz} onChange={(e) => setNotiz(e.target.value)} />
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

function Zeile({ l, onChange }: { l: Leistung; onChange: () => void }) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [loeschen, setLoeschen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");
  const a = artInfo(l.art);

  if (bearbeiten) {
    return (
      <LeistungFormular
        initial={l}
        onAbbrechen={() => setBearbeiten(false)}
        onFertig={() => {
          setBearbeiten(false);
          onChange();
        }}
      />
    );
  }

  async function umschalten() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("leistungen").update({ aktiv: !l.aktiv }).eq("id", l.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Ändern hat nicht geklappt.");
    onChange();
  }

  async function weg() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("leistungen").delete().eq("id", l.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Löschen hat nicht geklappt.");
    onChange();
  }

  return (
    <div className="card" style={l.aktiv ? undefined : { opacity: 0.7 }}>
      <div className="spread">
        <div>
          <div style={{ fontWeight: 600 }}>
            {l.bezeichnung} {!l.aktiv && <span className="badge">Ausgeblendet</span>}
          </div>
          {l.notiz && <div className="muted">{l.notiz}</div>}
          <div className="muted">{a.label}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="bestand">{euro.format(l.preis)}</div>
          <div className="muted">{a.einheit}</div>
        </div>
      </div>
      {!loeschen ? (
        <div className="row" style={{ marginTop: 12 }}>
          <button onClick={() => setBearbeiten(true)}>Bearbeiten</button>
          <button disabled={busy} onClick={umschalten}>{l.aktiv ? "Ausblenden" : "Wieder einblenden"}</button>
          <button className="danger" onClick={() => setLoeschen(true)}>Löschen</button>
        </div>
      ) : (
        <div className="warnbox" style={{ marginTop: 12 }}>
          <div>
            <strong>{l.bezeichnung}</strong> aus der Preisliste löschen? Bereits angelegte Aufträge behalten ihre Positionen und Preise.
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="danger" disabled={busy} onClick={weg}>Ja, löschen</button>
            <button onClick={() => setLoeschen(false)}>Abbrechen</button>
          </div>
        </div>
      )}
      {fehler && <p className="error">{fehler}</p>}
    </div>
  );
}

export default function Preisliste() {
  const [liste, setListe] = useState<Leistung[]>([]);
  const [suche, setSuche] = useState("");
  const [zeigeForm, setZeigeForm] = useState(false);
  const [ladefehler, setLadefehler] = useState("");
  const [geladen, setGeladen] = useState(false);

  const laden = useCallback(async () => {
    const { data, error } = await supabase.from("leistungen").select("*").order("bezeichnung");
    setGeladen(true);
    if (error) {
      setLadefehler("Die Preisliste konnte nicht geladen werden. Wurde das SQL-Skript für Etappe 5 (etappe5.sql) ausgeführt?");
      return;
    }
    setLadefehler("");
    setListe((data ?? []) as Leistung[]);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  const gefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return liste.filter((l) => !s || l.bezeichnung.toLowerCase().includes(s) || (l.notiz ?? "").toLowerCase().includes(s));
  }, [liste, suche]);

  return (
    <div>
      <div className="topbar">
        <h1>Preisliste</h1>
        <button className="primary" onClick={() => setZeigeForm(!zeigeForm)}>
          {zeigeForm ? "Abbrechen" : "Neue Leistung"}
        </button>
      </div>
      <p className="muted" style={{ marginTop: 0 }}>
        Alle Preise sind Endpreise inkl. MwSt. Im Auftrag lässt sich der Preis jeder Leistung trotzdem frei ändern, oder du trägst eine eigene Leistung ein.
      </p>

      {zeigeForm && (
        <LeistungFormular
          onAbbrechen={() => setZeigeForm(false)}
          onFertig={() => {
            setZeigeForm(false);
            laden();
          }}
        />
      )}

      {liste.length > 3 && (
        <div className="card">
          <label htmlFor="pl-suche">Suchen</label>
          <input id="pl-suche" placeholder="Leistung suchen" value={suche} onChange={(e) => setSuche(e.target.value)} />
        </div>
      )}

      {ladefehler && <p className="error">{ladefehler}</p>}
      {geladen && !ladefehler && liste.length === 0 && (
        <div className="card muted">Noch keine Leistungen. Lege oben die erste an, zum Beispiel „Reifenwechsel 4 Räder“ oder „Mechanik pro Stunde“.</div>
      )}
      {gefiltert.map((l) => (
        <Zeile key={l.id} l={l} onChange={laden} />
      ))}
      {liste.length > 0 && gefiltert.length === 0 && <div className="card muted">Nichts gefunden.</div>}
    </div>
  );
}
