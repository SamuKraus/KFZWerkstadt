"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase, type Kategorie, type Teil } from "@/lib/supabase";
import TeilKarte from "@/components/TeilKarte";
import { sichererLink } from "@/lib/link";
import { findeAehnliche, type Treffer } from "@/lib/teil";
import { EINHEITEN, parseMengeOhneNull, preisProEinheit } from "@/lib/einheit";
import KategorienVerwaltung from "@/components/KategorienVerwaltung";
import PreisFelder from "@/components/PreisFelder";

const leer = {
  bezeichnung: "",
  artikelnummer: "",
  einkaufspreis: "",
  bezugsquelle_name: "",
  bezugsquelle_link: "",
  mindestbestand: "0",
  anfangsbestand: "0",
  notiz: "",
  einheit: "Stück",
  gebinde: "",
  kategorie_id: "",
};

export default function Lager() {
  const [teile, setTeile] = useState<Teil[]>([]);
  const [kategorien, setKategorien] = useState<Kategorie[]>([]);
  const [zeigeKat, setZeigeKat] = useState(false);
  const [katFilter, setKatFilter] = useState("alle");
  const [suche, setSuche] = useState("");
  const [nurWenig, setNurWenig] = useState(false);
  const [zeigeForm, setZeigeForm] = useState(false);
  const [form, setForm] = useState(leer);
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);
  const [ladefehler, setLadefehler] = useState("");
  const [treffer, setTreffer] = useState<Treffer[]>([]);

  const laden = useCallback(async () => {
    const [t, k] = await Promise.all([
      supabase.from("teile_mit_bestand").select("*").order("bezeichnung"),
      supabase.from("kategorien").select("id, name").order("name"),
    ]);
    const { data, error } = t;
    if (error || k.error) {
      setLadefehler("Teile konnten nicht geladen werden. Wurde das SQL-Skript für Etappe 6 (etappe6.sql) ausgeführt?");
      return;
    }
    setLadefehler("");
    setTeile((data ?? []) as Teil[]);
    setKategorien((k.data ?? []) as Kategorie[]);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  const gefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return teile.filter((t) => {
      if (nurWenig && t.bestand > t.mindestbestand) return false;
      if (katFilter === "ohne" && t.kategorie_id) return false;
      if (katFilter !== "alle" && katFilter !== "ohne" && t.kategorie_id !== katFilter) return false;
      if (!s) return true;
      return (
        t.bezeichnung.toLowerCase().includes(s) ||
        (t.artikelnummer ?? "").toLowerCase().includes(s) ||
        (t.bezugsquelle_name ?? "").toLowerCase().includes(s)
      );
    });
  }, [teile, suche, nurWenig, katFilter]);

  const anzahlWenig = teile.filter((t) => t.bestand <= t.mindestbestand && t.mindestbestand > 0).length;

  async function anlegen(e: FormEvent, trotzdem = false) {
    e.preventDefault();
    setFehler("");

    if (!form.bezeichnung.trim()) return setFehler("Bitte eine Bezeichnung eintragen.");
    const pr = preisProEinheit(form.einheit, form.einkaufspreis, form.gebinde);
    if (pr.preis === null) return setFehler(pr.fehler ?? "Bitte einen gültigen Einkaufspreis eintragen.");
    const preis = pr.preis;
    const minB = parseMengeOhneNull(form.mindestbestand, form.einheit);
    const anfang = parseMengeOhneNull(form.anfangsbestand, form.einheit);
    const ganz = form.einheit === "Stück" ? "eine ganze Zahl ab 0" : "eine Zahl ab 0 (zum Beispiel 2,5)";
    if (minB === null) return setFehler(`Mindestbestand muss ${ganz} sein.`);
    if (anfang === null) return setFehler(`Anfangsbestand muss ${ganz} sein.`);

    let link: string | null = null;
    if (form.bezugsquelle_link.trim()) {
      link = sichererLink(form.bezugsquelle_link);
      if (!link) return setFehler("Der Link sieht nicht richtig aus. Bitte die Adresse prüfen.");
    }

    if (!trotzdem) {
      const gefunden = findeAehnliche(teile, form.bezeichnung, form.artikelnummer);
      if (gefunden.length > 0) return setTreffer(gefunden);
    }

    setBusy(true);
    const { data, error } = await supabase
      .from("teile")
      .insert({
        bezeichnung: form.bezeichnung.trim(),
        artikelnummer: form.artikelnummer.trim() || null,
        einkaufspreis: preis,
        bezugsquelle_name: form.bezugsquelle_name.trim() || null,
        bezugsquelle_link: link,
        mindestbestand: minB,
        notiz: form.notiz.trim() || null,
        einheit: form.einheit,
        gebindegroesse: pr.gebinde,
        kategorie_id: form.kategorie_id || null,
      })
      .select("id")
      .single();

    if (error || !data) {
      setBusy(false);
      return setFehler("Speichern hat nicht geklappt. Bitte nochmal versuchen.");
    }

    if (anfang > 0) {
      const { error: e2 } = await supabase
        .from("lagerbewegungen")
        .insert({ teil_id: data.id, menge: anfang, grund: "Anfangsbestand" });
      if (e2) setFehler("Das Teil wurde angelegt, der Anfangsbestand aber nicht. Bitte als Zugang nachbuchen.");
    }

    setBusy(false);
    setForm(leer);
    setTreffer([]);
    setZeigeForm(false);
    laden();
  }

  function feld(name: keyof typeof leer) {
    return {
      value: form[name],
      onChange: (e: { target: { value: string } }) => {
        setForm({ ...form, [name]: e.target.value });
        setTreffer([]);
      },
    };
  }

  return (
    <div>
      <div className="topbar">
        <h1>Lager</h1>
        <div className="row">
          <button onClick={() => setZeigeKat(!zeigeKat)}>{zeigeKat ? "Kategorien schließen" : "Kategorien"}</button>
          <button className="primary" onClick={() => setZeigeForm(!zeigeForm)}>
            {zeigeForm ? "Abbrechen" : "Neues Teil"}
          </button>
        </div>
      </div>

      {zeigeKat && (
        <KategorienVerwaltung kategorien={kategorien} teile={teile} onChange={laden} onSchliessen={() => setZeigeKat(false)} />
      )}

      {zeigeForm && (
        <form className="card" onSubmit={anlegen}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>Neues Teil</h2>
          <div className="grid">
            <div>
              <label htmlFor="bez">Bezeichnung *</label>
              <input id="bez" required {...feld("bezeichnung")} />
            </div>
            <div>
              <label htmlFor="art">Artikelnummer</label>
              <input id="art" {...feld("artikelnummer")} />
            </div>
            <div>
              <label htmlFor="einheit">Einheit</label>
              <select
                id="einheit"
                value={form.einheit}
                onChange={(e) => {
                  setForm({ ...form, einheit: e.target.value, gebinde: "" });
                  setTreffer([]);
                }}
              >
                {EINHEITEN.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="kat">Kategorie</label>
              <select id="kat" value={form.kategorie_id} onChange={(e) => setForm({ ...form, kategorie_id: e.target.value })}>
                <option value="">Keine Kategorie</option>
                {kategorien.map((k) => (
                  <option key={k.id} value={k.id}>{k.name}</option>
                ))}
              </select>
            </div>
            <PreisFelder
              id="neu"
              einheit={form.einheit}
              preis={form.einkaufspreis}
              setPreis={(v) => setForm({ ...form, einkaufspreis: v })}
              gebinde={form.gebinde}
              setGebinde={(v) => setForm({ ...form, gebinde: v })}
            />
            <div>
              <label htmlFor="bq">Gekauft bei</label>
              <input id="bq" placeholder="z. B. Autodoc" {...feld("bezugsquelle_name")} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="link">Link zum Teil</label>
              <input id="link" inputMode="url" placeholder="https://…" {...feld("bezugsquelle_link")} />
            </div>
            <div>
              <label htmlFor="min">Mindestbestand{form.einheit !== "Stück" ? ` in ${form.einheit}` : ""}</label>
              <input id="min" inputMode="decimal" {...feld("mindestbestand")} />
            </div>
            <div>
              <label htmlFor="anf">Anfangsbestand{form.einheit !== "Stück" ? ` in ${form.einheit}` : ""} (aktuell vorhanden)</label>
              <input id="anf" inputMode="decimal" {...feld("anfangsbestand")} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="notiz">Notiz</label>
              <textarea id="notiz" rows={2} {...feld("notiz")} />
            </div>
          </div>
          {treffer.length > 0 && (
            <div className="warnbox" style={{ marginTop: 12 }} role="alert">
              <div>
                <strong>Gibt es das Teil schon?</strong> Diese Teile im Lager sehen ähnlich aus:
              </div>
              {treffer.map(({ teil: t, grund }) => (
                <div key={t.id} className="pos">
                  <div>
                    <strong>{t.bezeichnung}</strong>
                    {t.artikelnummer && <span className="muted"> ({t.artikelnummer})</span>}
                    <div className="muted">{grund} · {t.bestand} auf Lager</div>
                  </div>
                </div>
              ))}
              <div className="row" style={{ marginTop: 8 }}>
                <button type="button" disabled={busy} onClick={(e) => anlegen(e, true)}>Trotzdem neu anlegen</button>
                <button type="button" onClick={() => { setTreffer([]); setZeigeForm(false); }}>Abbrechen, Teil gibt es schon</button>
              </div>
            </div>
          )}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="primary" disabled={busy}>{busy ? "Speichert …" : "Speichern"}</button>
          </div>
          {fehler && <p className="error">{fehler}</p>}
        </form>
      )}

      <div className="card">
        <div className="grid">
          <div>
            <label htmlFor="suche">Suchen</label>
            <input
              id="suche"
              placeholder="Bezeichnung, Artikelnummer oder Händler"
              value={suche}
              onChange={(e) => setSuche(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="katfilter">Kategorie</label>
            <select id="katfilter" value={katFilter} onChange={(e) => setKatFilter(e.target.value)}>
              <option value="alle">Alle Kategorien</option>
              <option value="ohne">Ohne Kategorie</option>
              {kategorien.map((k) => (
                <option key={k.id} value={k.id}>{k.name}</option>
              ))}
            </select>
          </div>
          <div style={{ alignSelf: "end" }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--text)", marginBottom: 0 }}>
              <input
                type="checkbox"
                style={{ width: "auto" }}
                checked={nurWenig}
                onChange={(e) => setNurWenig(e.target.checked)}
              />
              Nur Teile mit niedrigem Bestand
              {anzahlWenig > 0 && <span className="badge warn">{anzahlWenig}</span>}
            </label>
          </div>
        </div>
      </div>

      {ladefehler && <p className="error">{ladefehler}</p>}

      {!ladefehler && teile.length === 0 && (
        <div className="card muted">Noch keine Teile. Lege oben das erste Teil an.</div>
      )}

      {gefiltert.map((t) => (
        <TeilKarte key={t.id} teil={t} alleTeile={teile} kategorien={kategorien} onChange={laden} />
      ))}

      {teile.length > 0 && gefiltert.length === 0 && (
        <div className="card muted">Nichts gefunden.</div>
      )}
    </div>
  );
}
