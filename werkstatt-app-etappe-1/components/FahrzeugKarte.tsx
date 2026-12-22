"use client";

import { useEffect, useState } from "react";
import { supabase, type Fahrzeug } from "@/lib/supabase";
import { tuevAnzeige, tuevStatus } from "@/lib/fahrzeug";
import { datumKurz, statusInfo } from "@/lib/auftrag";
import FahrzeugFormular from "@/components/FahrzeugFormular";

type HistorieAuftrag = {
  id: string;
  nummer: number;
  status: string;
  beschreibung: string;
  km_stand: number | null;
  erstellt_am: string;
  auftrag_teile: { id: string }[];
  auftrag_leistungen: { id: string }[];
};

function Historie({ fahrzeugId, zumAuftrag }: { fahrzeugId: string; zumAuftrag: (id: string) => void }) {
  const [liste, setListe] = useState<HistorieAuftrag[] | null>(null);
  const [fehler, setFehler] = useState("");
  const [auf, setAuf] = useState<Set<string>>(new Set());

  useEffect(() => {
    let aktiv = true;
    supabase
      .from("auftraege")
      .select("id, nummer, status, beschreibung, km_stand, erstellt_am, auftrag_teile(id), auftrag_leistungen(id)")
      .eq("fahrzeug_id", fahrzeugId)
      .order("erstellt_am", { ascending: false })
      .then(({ data, error }) => {
        if (!aktiv) return;
        if (error) return setFehler("Die Historie konnte nicht geladen werden.");
        setListe((data ?? []) as HistorieAuftrag[]);
      });
    return () => {
      aktiv = false;
    };
  }, [fahrzeugId]);

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontWeight: 600 }}>Historie{liste ? ` (${liste.length})` : ""}</div>
      {fehler && <p className="error">{fehler}</p>}
      {!fehler && liste === null && <div className="muted">Lädt …</div>}
      {liste && liste.length === 0 && <div className="muted">Für dieses Fahrzeug gibt es noch keine Aufträge.</div>}
      {liste?.map((a) => {
        const st = statusInfo(a.status);
        const lang = a.beschreibung.length > 160 || a.beschreibung.split("\n").length > 3;
        const offen = auf.has(a.id);
        return (
          <div key={a.id} className="pos">
            <div style={{ flex: "1 1 240px" }}>
              <div>
                <strong>Auftrag {a.nummer}</strong> <span className={`badge ${st.klasse}`}>{st.label}</span>
              </div>
              <div className="muted">
                {datumKurz.format(new Date(a.erstellt_am))}
                {a.km_stand != null ? ` · ${a.km_stand.toLocaleString("de-DE")} km` : ""}
                {` · ${a.auftrag_teile.length} ${a.auftrag_teile.length === 1 ? "Teil" : "Teile"}, ${a.auftrag_leistungen.length} ${a.auftrag_leistungen.length === 1 ? "Leistung" : "Leistungen"}`}
              </div>
              <div className="notiz-text" style={{ whiteSpace: "pre-line", marginTop: 4, ...(lang && !offen ? { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>
                {a.beschreibung}
              </div>
              {lang && (
                <button
                  type="button"
                  className="link-knopf"
                  onClick={() => {
                    const n = new Set(auf);
                    if (offen) n.delete(a.id);
                    else n.add(a.id);
                    setAuf(n);
                  }}
                >
                  {offen ? "weniger anzeigen" : "mehr anzeigen"}
                </button>
              )}
            </div>
            <button onClick={() => zumAuftrag(a.id)}>Zum Auftrag</button>
          </div>
        );
      })}
    </div>
  );
}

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
  zumAuftrag,
}: {
  fz: Fahrzeug;
  kundeId: string;
  onChange: () => void;
  zumAuftrag: (id: string) => void;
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

          <Historie fahrzeugId={fz.id} zumAuftrag={zumAuftrag} />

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
