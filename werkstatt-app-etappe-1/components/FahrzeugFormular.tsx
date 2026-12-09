"use client";

import { useState, type FormEvent } from "react";
import { supabase, type Fahrzeug } from "@/lib/supabase";
import { datumZuMonat, monatZuDatum, pruefeFahrzeug } from "@/lib/fahrzeug";

export default function FahrzeugFormular({
  kundeId,
  initial,
  onFertig,
  onAbbrechen,
}: {
  kundeId: string;
  initial?: Fahrzeug;
  onFertig: () => void;
  onAbbrechen: () => void;
}) {
  const [f, setF] = useState({
    kennzeichen: initial?.kennzeichen ?? "",
    marke: initial?.marke ?? "",
    modell: initial?.modell ?? "",
    baujahr: initial?.baujahr ? String(initial.baujahr) : "",
    hsn: initial?.hsn ?? "",
    tsn: initial?.tsn ?? "",
    fin: initial?.fin ?? "",
    tuev_monat: datumZuMonat(initial?.tuev_faellig ?? null).slice(5, 7),
    tuev_jahr: datumZuMonat(initial?.tuev_faellig ?? null).slice(0, 4),
    reifen_sommer: initial?.reifen_sommer ?? "",
    reifen_winter: initial?.reifen_winter ?? "",
    notiz: initial?.notiz ?? "",
  });
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  function feld(name: keyof typeof f) {
    return { value: f[name], onChange: (e: { target: { value: string } }) => setF({ ...f, [name]: e.target.value }) };
  }

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    const problem = pruefeFahrzeug(f);
    if (problem) return setFehler(problem);

    const jahr = f.tuev_jahr.trim();
    if (f.tuev_monat || jahr) {
      if (!f.tuev_monat || !jahr) return setFehler("Beim TÜV bitte Monat und Jahr eintragen, oder beides leer lassen.");
      const j = Number(jahr);
      if (!/^\d{4}$/.test(jahr) || j < 2000 || j > 2100) {
        return setFehler("Beim TÜV bitte das Jahr vierstellig eintragen, zum Beispiel 2027.");
      }
    }

    const daten = {
      kunde_id: kundeId,
      kennzeichen: f.kennzeichen.trim().toUpperCase(),
      marke: f.marke.trim() || null,
      modell: f.modell.trim() || null,
      baujahr: f.baujahr ? Number(f.baujahr) : null,
      hsn: f.hsn.trim().toUpperCase() || null,
      tsn: f.tsn.trim().toUpperCase() || null,
      fin: f.fin.trim().toUpperCase() || null,
      tuev_faellig: f.tuev_monat && jahr ? monatZuDatum(`${jahr}-${f.tuev_monat}`) : null,
      reifen_sommer: f.reifen_sommer.trim() || null,
      reifen_winter: f.reifen_winter.trim() || null,
      notiz: f.notiz.trim() || null,
    };

    setBusy(true);
    const { error } = initial
      ? await supabase.from("fahrzeuge").update(daten).eq("id", initial.id)
      : await supabase.from("fahrzeuge").insert(daten);
    setBusy(false);
    if (error) return setFehler("Speichern hat nicht geklappt. Bitte nochmal versuchen.");
    onFertig();
  }

  return (
    <form className="fahrzeug" onSubmit={speichern}>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>{initial ? "Fahrzeug bearbeiten" : "Neues Fahrzeug"}</div>
      <div className="grid">
        <div>
          <label htmlFor={`f-kz-${kundeId}`}>Kennzeichen *</label>
          <input id={`f-kz-${kundeId}`} required autoCapitalize="characters" {...feld("kennzeichen")} />
        </div>
        <div>
          <label htmlFor={`f-bj-${kundeId}`}>Baujahr</label>
          <input id={`f-bj-${kundeId}`} inputMode="numeric" placeholder="z. B. 2012" {...feld("baujahr")} />
        </div>
        <div>
          <label htmlFor={`f-ma-${kundeId}`}>Marke</label>
          <input id={`f-ma-${kundeId}`} {...feld("marke")} />
        </div>
        <div>
          <label htmlFor={`f-mo-${kundeId}`}>Modell</label>
          <input id={`f-mo-${kundeId}`} {...feld("modell")} />
        </div>
        <div>
          <label htmlFor={`f-hsn-${kundeId}`}>HSN (Feld 2.1, 4 Zeichen)</label>
          <input id={`f-hsn-${kundeId}`} maxLength={4} autoCapitalize="characters" {...feld("hsn")} />
        </div>
        <div>
          <label htmlFor={`f-tsn-${kundeId}`}>TSN (Feld 2.2, 3 Zeichen)</label>
          <input id={`f-tsn-${kundeId}`} maxLength={3} autoCapitalize="characters" {...feld("tsn")} />
        </div>
        <div>
          <label htmlFor={`f-fin-${kundeId}`}>Fahrgestellnummer (17 Zeichen)</label>
          <input id={`f-fin-${kundeId}`} maxLength={17} autoCapitalize="characters" {...feld("fin")} />
        </div>
        <div>
          <label htmlFor={`f-tuevm-${kundeId}`}>TÜV fällig (Monat und Jahr)</label>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <select id={`f-tuevm-${kundeId}`} value={f.tuev_monat} onChange={(e) => setF({ ...f, tuev_monat: e.target.value })} style={{ flex: 1 }}>
              <option value="">Monat</option>
              {["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"].map((n, i) => (
                <option key={n} value={String(i + 1).padStart(2, "0")}>{String(i + 1).padStart(2, "0")} {n}</option>
              ))}
            </select>
            <input
              aria-label="TÜV Jahr"
              inputMode="numeric"
              maxLength={4}
              placeholder="Jahr"
              value={f.tuev_jahr}
              onChange={(e) => setF({ ...f, tuev_jahr: e.target.value.replace(/\D/g, "") })}
              style={{ flex: 1 }}
            />
          </div>
        </div>
        <div>
          <label htmlFor={`f-rs-${kundeId}`}>Sommerreifen (Größe)</label>
          <input id={`f-rs-${kundeId}`} maxLength={60} placeholder="z. B. 205/55 R16 91V" {...feld("reifen_sommer")} />
        </div>
        <div>
          <label htmlFor={`f-rw-${kundeId}`}>Winterreifen (Größe)</label>
          <input id={`f-rw-${kundeId}`} maxLength={60} placeholder="z. B. 205/55 R16 91H" {...feld("reifen_winter")} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor={`f-notiz-${kundeId}`}>Notiz</label>
          <textarea id={`f-notiz-${kundeId}`} rows={2} {...feld("notiz")} />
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
