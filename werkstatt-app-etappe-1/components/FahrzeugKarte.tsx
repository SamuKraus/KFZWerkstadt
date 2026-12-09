"use client";

import { useState } from "react";
import { supabase, type Fahrzeug } from "@/lib/supabase";
import { tuevAnzeige, tuevStatus } from "@/lib/fahrzeug";
import FahrzeugFormular from "@/components/FahrzeugFormular";

function Zeile({ label, wert }: { label: string; wert: string | number | null }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{wert === null || wert === "" ? "–" : wert}</dd>
    </>
  );
}

export default function FahrzeugKarte({
  fz,
  kundeId,
  onChange,
}: {
  fz: Fahrzeug;
  kundeId: string;
  onChange: () => void;
}) {
  const [offen, setOffen] = useState(false);
  const [bearbeiten, setBearbeiten] = useState(false);
  const [loeschen, setLoeschen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  if (bearbeiten) {
    return (
      <FahrzeugFormular
        kundeId={kundeId}
        initial={fz}
        onAbbrechen={() => setBearbeiten(false)}
        onFertig={() => {
          setBearbeiten(false);
          onChange();
        }}
      />
    );
  }

  async function endgueltigLoeschen() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("fahrzeuge").delete().eq("id", fz.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) {
      return setFehler(
        "Löschen hat nicht geklappt. Vielleicht hängen schon Aufträge an diesem Fahrzeug."
      );
    }
    onChange();
  }

  const s = tuevStatus(fz.tuev_faellig);
  const text = `TÜV ${tuevAnzeige(fz.tuev_faellig)}`;

  return (
    <div className="fahrzeug">
      <div className="spread">
        <div>
          <span className="kennzeichen">{fz.kennzeichen}</span>
          <span className="muted">
            {" "}
            {[fz.marke, fz.modell].filter(Boolean).join(" ")}
            {fz.baujahr ? ` (${fz.baujahr})` : ""}
          </span>
        </div>
        <div className="row">
          {s === "keiner" && <span className="muted">TÜV nicht eingetragen</span>}
          {s === "ueberfaellig" && <span className="badge rot">{text} überfällig</span>}
          {s === "bald" && <span className="badge warn">{text} bald fällig</span>}
          {s === "ok" && <span className="badge ok">{text}</span>}
          <button onClick={() => setOffen(!offen)} aria-expanded={offen}>
            {offen ? "Schließen" : "Ansehen"}
          </button>
        </div>
      </div>

      {offen && (
        <div style={{ marginTop: 12 }}>
          <dl className="details">
            <Zeile label="Kennzeichen" wert={fz.kennzeichen} />
            <Zeile label="Marke" wert={fz.marke} />
            <Zeile label="Modell" wert={fz.modell} />
            <Zeile label="Baujahr" wert={fz.baujahr} />
            <Zeile label="HSN (Feld 2.1)" wert={fz.hsn} />
            <Zeile label="TSN (Feld 2.2)" wert={fz.tsn} />
            <Zeile label="Fahrgestellnummer" wert={fz.fin} />
            <Zeile label="TÜV fällig" wert={fz.tuev_faellig ? tuevAnzeige(fz.tuev_faellig) : null} />
            <Zeile label="Sommerreifen" wert={fz.reifen_sommer} />
            <Zeile label="Winterreifen" wert={fz.reifen_winter} />
            <Zeile label="Notiz" wert={fz.notiz} />
          </dl>

          {!loeschen ? (
            <div className="row" style={{ marginTop: 12 }}>
              <button onClick={() => setBearbeiten(true)}>Bearbeiten</button>
              <button className="danger" onClick={() => setLoeschen(true)}>Löschen</button>
            </div>
          ) : (
            <div className="warnbox" style={{ marginTop: 12 }}>
              <div>
                Fahrzeug <strong>{fz.kennzeichen}</strong> wirklich löschen? Das lässt sich nicht rückgängig machen.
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
      )}
    </div>
  );
}
