"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase, type Teil } from "@/lib/supabase";
import TeilKarte from "@/components/TeilKarte";
import { sichererLink } from "@/lib/link";
import { findeAehnliche, type Treffer } from "@/lib/teil";

const leer = {
  bezeichnung: "",
  artikelnummer: "",
  einkaufspreis: "",
  bezugsquelle_name: "",
  bezugsquelle_link: "",
  mindestbestand: "0",
  anfangsbestand: "0",
  notiz: "",
};

export default function Lager() {
  const [teile, setTeile] = useState<Teil[]>([]);
  const [suche, setSuche] = useState("");
  const [nurWenig, setNurWenig] = useState(false);
  const [zeigeForm, setZeigeForm] = useState(false);
  const [form, setForm] = useState(leer);
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);
  const [ladefehler, setLadefehler] = useState("");
  const [treffer, setTreffer] = useState<Treffer[]>([]);

  const laden = useCallback(async () => {
    const { data, error } = await supabase
      .from("teile_mit_bestand")
      .select("*")
      .order("bezeichnung");
    if (error) {
      setLadefehler("Teile konnten nicht geladen werden. Wurde das SQL-Skript schon ausgeführt?");
      return;
    }
    setLadefehler("");
    setTeile((data ?? []) as Teil[]);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  const gefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return teile.filter((t) => {
      if (nurWenig && t.bestand > t.mindestbestand) return false;
      if (!s) return true;
      return (
        t.bezeichnung.toLowerCase().includes(s) ||
        (t.artikelnummer ?? "").toLowerCase().includes(s) ||
        (t.bezugsquelle_name ?? "").toLowerCase().includes(s)
      );
    });
  }, [teile, suche, nurWenig]);

  const anzahlWenig = teile.filter((t) => t.bestand <= t.mindestbestand && t.mindestbestand > 0).length;

  async function anlegen(e: FormEvent, trotzdem = false) {
    e.preventDefault();
    setFehler("");

    const preis = Number(form.einkaufspreis.replace(",", "."));
    const minB = parseInt(form.mindestbestand || "0", 10);
    const anfang = parseInt(form.anfangsbestand || "0", 10);
    if (!form.bezeichnung.trim()) return setFehler("Bitte eine Bezeichnung eintragen.");
    if (!Number.isFinite(preis) || preis < 0) return setFehler("Bitte einen gültigen Einkaufspreis eintragen.");
    if (!Number.isInteger(minB) || minB < 0) return setFehler("Mindestbestand muss eine ganze Zahl ab 0 sein.");
    if (!Number.isInteger(anfang) || anfang < 0) return setFehler("Anfangsbestand muss eine ganze Zahl ab 0 sein.");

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
        <button className="primary" onClick={() => setZeigeForm(!zeigeForm)}>
          {zeigeForm ? "Abbrechen" : "Neues Teil"}
        </button>
      </div>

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
              <label htmlFor="ek">Einkaufspreis in Euro *</label>
              <input id="ek" inputMode="decimal" required placeholder="z. B. 39,90" {...feld("einkaufspreis")} />
            </div>
            <div>
              <label htmlFor="bq">Gekauft bei</label>
              <input id="bq" placeholder="z. B. Autodoc" {...feld("bezugsquelle_name")} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="link">Link zum Teil</label>
              <input id="link" inputMode="url" placeholder="https://…" {...feld("bezugsquelle_link")} />
            </div>
            <div>
              <label htmlFor="min">Mindestbestand</label>
              <input id="min" inputMode="numeric" {...feld("mindestbestand")} />
            </div>
            <div>
              <label htmlFor="anf">Anfangsbestand (aktuell vorhanden)</label>
              <input id="anf" inputMode="numeric" {...feld("anfangsbestand")} />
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
        <TeilKarte key={t.id} teil={t} alleTeile={teile} onChange={laden} />
      ))}

      {teile.length > 0 && gefiltert.length === 0 && (
        <div className="card muted">Nichts gefunden.</div>
      )}
    </div>
  );
}
