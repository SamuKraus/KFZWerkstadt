"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase, type Kunde, type Reifensatz } from "@/lib/supabase";
import { datumKurz, euro, parseBetrag } from "@/lib/auftrag";
import { SAISONS, saisonLabel, wechselFaellig } from "@/lib/reifen";

const tag = (d: string) => datumKurz.format(new Date(`${d}T12:00:00`));
const heuteIso = () => {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
};

function Formular({
  kunden,
  initial,
  onFertig,
  onAbbrechen,
}: {
  kunden: Kunde[];
  initial?: Reifensatz;
  onFertig: () => void;
  onAbbrechen: () => void;
}) {
  const startKunde = initial ? kunden.find((k) => k.fahrzeuge.some((f) => f.id === initial.fahrzeug_id))?.id ?? "" : "";
  const [kundeId, setKundeId] = useState(startKunde);
  const [fahrzeugId, setFahrzeugId] = useState(initial?.fahrzeug_id ?? "");
  const [saison, setSaison] = useState(initial?.saison ?? "winter");
  const [groesse, setGroesse] = useState(initial?.groesse ?? "");
  const [platz, setPlatz] = useState(initial?.lagerplatz ?? "");
  const [profil, setProfil] = useState(initial?.profiltiefe_mm != null ? String(initial.profiltiefe_mm).replace(".", ",") : "");
  const [zustand, setZustand] = useState(initial?.zustand ?? "");
  const [preis, setPreis] = useState(initial ? String(initial.preis).replace(".", ",") : "");
  const [datum, setDatum] = useState(initial?.eingelagert_am ?? heuteIso());
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  const kunde = kunden.find((k) => k.id === kundeId);
  const fahrzeug = kunde?.fahrzeuge.find((f) => f.id === fahrzeugId);

  // Reifengröße aus dem Fahrzeug vorschlagen, solange das Feld leer ist
  function vorschlag(f: typeof fahrzeug, s: string) {
    if (!f || groesse.trim()) return;
    const g = s === "sommer" ? f.reifen_sommer : s === "winter" ? f.reifen_winter : null;
    if (g) setGroesse(g);
  }

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    if (!fahrzeugId) return setFehler("Bitte Kunde und Fahrzeug auswählen.");
    let p = 0;
    if (preis.trim()) {
      const x = parseBetrag(preis);
      if (x === null) return setFehler("Bitte den Preis so eintragen: 40,00");
      p = x;
    }
    let tiefe: number | null = null;
    if (profil.trim()) {
      const t = Number(profil.trim().replace(",", "."));
      if (!Number.isFinite(t) || t < 0 || t > 15) return setFehler("Profiltiefe in mm, zum Beispiel 6,5.");
      tiefe = Math.round(t * 10) / 10;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return setFehler("Bitte ein gültiges Datum wählen.");
    const zeile = {
      fahrzeug_id: fahrzeugId,
      saison,
      groesse: groesse.trim() || null,
      lagerplatz: platz.trim() || null,
      profiltiefe_mm: tiefe,
      zustand: zustand.trim() || null,
      preis: p,
      eingelagert_am: datum,
    };
    setBusy(true);
    const q = initial
      ? supabase.from("reifensaetze").update(zeile).eq("id", initial.id).select("id")
      : supabase.from("reifensaetze").insert(zeile).select("id");
    const { data, error } = await q;
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Speichern hat nicht geklappt. Wurde das SQL-Skript für Etappe 5 (etappe5.sql) ausgeführt?");
    onFertig();
  }

  const k = initial?.id ?? "neu";
  return (
    <form className="card" onSubmit={speichern}>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>{initial ? "Reifensatz bearbeiten" : "Reifen einlagern"}</h2>
      <div className="grid">
        <div>
          <label htmlFor={`r-k-${k}`}>Kunde *</label>
          <select
            id={`r-k-${k}`}
            value={kundeId}
            onChange={(e) => {
              setKundeId(e.target.value);
              const kk = kunden.find((x) => x.id === e.target.value);
              const f = kk?.fahrzeuge.length === 1 ? kk.fahrzeuge[0] : undefined;
              setFahrzeugId(f?.id ?? "");
              vorschlag(f, saison);
            }}
          >
            <option value="">Bitte auswählen …</option>
            {kunden.map((x) => (
              <option key={x.id} value={x.id}>{x.name}{x.firma ? ` (${x.firma})` : ""}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`r-f-${k}`}>Fahrzeug *</label>
          <select
            id={`r-f-${k}`}
            value={fahrzeugId}
            disabled={!kunde}
            onChange={(e) => {
              setFahrzeugId(e.target.value);
              vorschlag(kunde?.fahrzeuge.find((f) => f.id === e.target.value), saison);
            }}
          >
            <option value="">{kunde ? (kunde.fahrzeuge.length ? "Bitte auswählen …" : "Kunde hat kein Fahrzeug") : "Erst Kunde wählen"}</option>
            {kunde?.fahrzeuge.map((f) => (
              <option key={f.id} value={f.id}>{f.kennzeichen}{f.marke ? ` – ${f.marke}` : ""}{f.modell ? ` ${f.modell}` : ""}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`r-s-${k}`}>Welche Reifen werden eingelagert?</label>
          <select
            id={`r-s-${k}`}
            value={saison}
            onChange={(e) => {
              setSaison(e.target.value);
              vorschlag(fahrzeug, e.target.value);
            }}
          >
            {SAISONS.map((s) => (
              <option key={s.wert} value={s.wert}>{s.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`r-g-${k}`}>Reifengröße</label>
          <input id={`r-g-${k}`} placeholder="z. B. 205/55 R16" value={groesse} onChange={(e) => setGroesse(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`r-l-${k}`}>Lagerplatz</label>
          <input id={`r-l-${k}`} placeholder="z. B. Regal B, Fach 3" value={platz} onChange={(e) => setPlatz(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`r-d-${k}`}>Eingelagert am</label>
          <input id={`r-d-${k}`} type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`r-t-${k}`}>Profiltiefe in mm (optional)</label>
          <input id={`r-t-${k}`} inputMode="decimal" placeholder="z. B. 6,5" value={profil} onChange={(e) => setProfil(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`r-p-${k}`}>Preis der Einlagerung in Euro (inkl. MwSt.)</label>
          <input id={`r-p-${k}`} inputMode="decimal" placeholder="z. B. 40,00" value={preis} onChange={(e) => setPreis(e.target.value)} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor={`r-z-${k}`}>Zustand (optional)</label>
          <textarea id={`r-z-${k}`} rows={2} placeholder="z. B. Kratzer an Felge vorne links" value={zustand} onChange={(e) => setZustand(e.target.value)} />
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

function Karte({ s, kunden, onChange }: { s: Reifensatz; kunden: Kunde[]; onChange: () => void }) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [aktion, setAktion] = useState<"" | "ausgeben" | "loeschen">("");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  const kunde = kunden.find((k) => k.fahrzeuge.some((f) => f.id === s.fahrzeug_id));
  const fz = kunde?.fahrzeuge.find((f) => f.id === s.fahrzeug_id);
  const faellig = wechselFaellig(s);

  if (bearbeiten) {
    return (
      <Formular
        kunden={kunden}
        initial={s}
        onAbbrechen={() => setBearbeiten(false)}
        onFertig={() => {
          setBearbeiten(false);
          onChange();
        }}
      />
    );
  }

  async function status(neu: "eingelagert" | "ausgegeben") {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase
      .from("reifensaetze")
      .update({ status: neu, ausgegeben_am: neu === "ausgegeben" ? heuteIso() : null })
      .eq("id", s.id)
      .select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Ändern hat nicht geklappt.");
    setAktion("");
    onChange();
  }

  async function weg() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("reifensaetze").delete().eq("id", s.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Löschen hat nicht geklappt.");
    onChange();
  }

  return (
    <div className="card">
      <div className="spread">
        <div>
          <div style={{ fontWeight: 600 }}>
            {fz ? fz.kennzeichen : "Fahrzeug nicht gefunden"}
            {fz && (fz.marke || fz.modell) ? <span className="muted"> · {[fz.marke, fz.modell].filter(Boolean).join(" ")}</span> : null}
          </div>
          <div>{kunde ? kunde.name : ""}</div>
          <div className="muted">
            {saisonLabel(s.saison)}
            {s.groesse ? ` · ${s.groesse}` : ""}
            {s.profiltiefe_mm != null ? ` · Profil ${String(s.profiltiefe_mm).replace(".", ",")} mm` : ""}
          </div>
          <div className="muted">
            {s.status === "eingelagert" ? `eingelagert seit ${tag(s.eingelagert_am)}` : `ausgegeben am ${s.ausgegeben_am ? tag(s.ausgegeben_am) : ""}`}
            {s.preis > 0 ? ` · ${euro.format(s.preis)}` : ""}
          </div>
          {s.zustand && <div className="muted">Zustand: {s.zustand}</div>}
        </div>
        <div style={{ textAlign: "right" }}>
          {s.status === "eingelagert" ? (
            <>
              <div className="bestand">{s.lagerplatz || "–"}</div>
              <div className="muted">Lagerplatz</div>
            </>
          ) : (
            <span className="badge">Ausgegeben</span>
          )}
          {faellig && <div style={{ marginTop: 4 }}><span className="badge warn">{faellig}</span></div>}
        </div>
      </div>

      {aktion === "" && (
        <div className="row" style={{ marginTop: 12 }}>
          {s.status === "eingelagert" ? (
            <button onClick={() => setAktion("ausgeben")}>Ausgegeben</button>
          ) : (
            <button disabled={busy} onClick={() => status("eingelagert")}>Wieder einlagern</button>
          )}
          <button onClick={() => setBearbeiten(true)}>Bearbeiten</button>
          <button className="danger" onClick={() => setAktion("loeschen")}>Löschen</button>
        </div>
      )}
      {aktion === "ausgeben" && (
        <div className="warnbox" style={{ marginTop: 12 }}>
          <div>Reifen sind abgeholt oder aufgezogen und nicht mehr im Lager?</div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" disabled={busy} onClick={() => status("ausgegeben")}>Ja, ausgegeben</button>
            <button onClick={() => setAktion("")}>Abbrechen</button>
          </div>
        </div>
      )}
      {aktion === "loeschen" && (
        <div className="warnbox" style={{ marginTop: 12 }}>
          <div>Diesen Reifensatz wirklich löschen? Das lässt sich nicht rückgängig machen.</div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="danger" disabled={busy} onClick={weg}>Ja, löschen</button>
            <button onClick={() => setAktion("")}>Abbrechen</button>
          </div>
        </div>
      )}
      {fehler && <p className="error">{fehler}</p>}
    </div>
  );
}

export default function Reifenlager() {
  const [saetze, setSaetze] = useState<Reifensatz[]>([]);
  const [kunden, setKunden] = useState<Kunde[]>([]);
  const [suche, setSuche] = useState("");
  const [filter, setFilter] = useState("eingelagert");
  const [zeigeForm, setZeigeForm] = useState(false);
  const [ladefehler, setLadefehler] = useState("");
  const [geladen, setGeladen] = useState(false);

  const laden = useCallback(async () => {
    const [s, k] = await Promise.all([
      supabase.from("reifensaetze").select("*").order("eingelagert_am", { ascending: false }),
      supabase.from("kunden").select("*, fahrzeuge(*)").order("name"),
    ]);
    setGeladen(true);
    if (s.error || k.error) {
      setLadefehler("Das Reifenlager konnte nicht geladen werden. Wurde das SQL-Skript für Etappe 5 (etappe5.sql) ausgeführt?");
      return;
    }
    setLadefehler("");
    setSaetze((s.data ?? []) as Reifensatz[]);
    setKunden((k.data ?? []) as Kunde[]);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  const gefiltert = useMemo(() => {
    const q = suche.trim().toLowerCase();
    return saetze.filter((s) => {
      if (filter !== "alle" && s.status !== filter) return false;
      if (!q) return true;
      const kunde = kunden.find((k) => k.fahrzeuge.some((f) => f.id === s.fahrzeug_id));
      const fz = kunde?.fahrzeuge.find((f) => f.id === s.fahrzeug_id);
      return [kunde?.name, fz?.kennzeichen, s.lagerplatz, s.groesse].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [saetze, kunden, suche, filter]);

  const anzahl = saetze.filter((s) => s.status === "eingelagert").length;

  return (
    <div>
      <div className="topbar">
        <h1>Reifenlager</h1>
        <button className="primary" onClick={() => setZeigeForm(!zeigeForm)}>
          {zeigeForm ? "Abbrechen" : "Reifen einlagern"}
        </button>
      </div>

      {zeigeForm && (
        <Formular
          kunden={kunden}
          onAbbrechen={() => setZeigeForm(false)}
          onFertig={() => {
            setZeigeForm(false);
            laden();
          }}
        />
      )}

      <div className="card">
        <div className="grid">
          <div>
            <label htmlFor="rl-suche">Suchen</label>
            <input id="rl-suche" placeholder="Kennzeichen, Kunde, Lagerplatz, Größe" value={suche} onChange={(e) => setSuche(e.target.value)} />
          </div>
          <div>
            <label htmlFor="rl-filter">Anzeigen</label>
            <select id="rl-filter" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="eingelagert">Eingelagert ({anzahl})</option>
              <option value="ausgegeben">Ausgegeben</option>
              <option value="alle">Alle</option>
            </select>
          </div>
        </div>
      </div>

      {ladefehler && <p className="error">{ladefehler}</p>}
      {geladen && !ladefehler && saetze.length === 0 && <div className="card muted">Noch keine Reifen eingelagert.</div>}
      {gefiltert.map((s) => (
        <Karte key={s.id} s={s} kunden={kunden} onChange={laden} />
      ))}
      {saetze.length > 0 && gefiltert.length === 0 && <div className="card muted">Nichts gefunden.</div>}
    </div>
  );
}
