"use client";

import { useState } from "react";
import type { Kunde } from "@/lib/supabase";
import { tuevAnzeige, tuevStatus } from "@/lib/fahrzeug";
import KundeFormular from "@/components/KundeFormular";
import FahrzeugFormular from "@/components/FahrzeugFormular";

export default function KundeKarte({ kunde, onChange }: { kunde: Kunde; onChange: () => void }) {
  const [bearbeiteKunde, setBearbeiteKunde] = useState(false);
  const [neuesFahrzeug, setNeuesFahrzeug] = useState(false);
  const [bearbeiteFahrzeug, setBearbeiteFahrzeug] = useState<string | null>(null);

  if (bearbeiteKunde) {
    return (
      <KundeFormular
        initial={kunde}
        onAbbrechen={() => setBearbeiteKunde(false)}
        onFertig={() => {
          setBearbeiteKunde(false);
          onChange();
        }}
      />
    );
  }

  const tel = kunde.telefon ? kunde.telefon.replace(/[^\d+]/g, "") : "";

  return (
    <div className="card">
      <div className="spread">
        <div>
          <div style={{ fontWeight: 600 }}>{kunde.name}</div>
          {kunde.firma && <div className="muted">{kunde.firma}</div>}
          {kunde.adresse && <div className="muted" style={{ whiteSpace: "pre-line" }}>{kunde.adresse}</div>}
          <div className="muted">
            {kunde.telefon && (tel ? <a href={`tel:${tel}`}>{kunde.telefon}</a> : kunde.telefon)}
            {kunde.telefon && kunde.email && " · "}
            {kunde.email && <a href={`mailto:${encodeURI(kunde.email)}`}>{kunde.email}</a>}
          </div>
          {kunde.notiz && <div className="muted">{kunde.notiz}</div>}
        </div>
        <button onClick={() => setBearbeiteKunde(true)}>Bearbeiten</button>
      </div>

      {kunde.fahrzeuge.length === 0 && !neuesFahrzeug && (
        <div className="muted" style={{ marginTop: 12 }}>Noch kein Fahrzeug.</div>
      )}

      {[...kunde.fahrzeuge]
        .sort((a, b) => a.kennzeichen.localeCompare(b.kennzeichen))
        .map((fz) =>
          bearbeiteFahrzeug === fz.id ? (
            <FahrzeugFormular
              key={fz.id}
              kundeId={kunde.id}
              initial={fz}
              onAbbrechen={() => setBearbeiteFahrzeug(null)}
              onFertig={() => {
                setBearbeiteFahrzeug(null);
                onChange();
              }}
            />
          ) : (
            <div className="fahrzeug" key={fz.id}>
              <div className="spread">
                <div>
                  <span className="kennzeichen">{fz.kennzeichen}</span>
                  <span className="muted">
                    {" "}
                    {[fz.marke, fz.modell].filter(Boolean).join(" ")}
                    {fz.baujahr ? ` (${fz.baujahr})` : ""}
                  </span>
                  <div className="muted">
                    {fz.hsn || fz.tsn ? `HSN/TSN ${fz.hsn ?? "–"}/${fz.tsn ?? "–"}` : ""}
                    {(fz.hsn || fz.tsn) && fz.fin ? " · " : ""}
                    {fz.fin ? `FIN ${fz.fin}` : ""}
                  </div>
                  {(fz.reifen_sommer || fz.reifen_winter) && (
                    <div className="muted">
                      {fz.reifen_sommer ? `Sommer: ${fz.reifen_sommer}` : ""}
                      {fz.reifen_sommer && fz.reifen_winter ? " · " : ""}
                      {fz.reifen_winter ? `Winter: ${fz.reifen_winter}` : ""}
                    </div>
                  )}
                  {fz.notiz && <div className="muted">{fz.notiz}</div>}
                </div>
                <div style={{ textAlign: "right" }}>
                  {(() => {
                    const s = tuevStatus(fz.tuev_faellig);
                    if (s === "keiner") return <span className="muted">TÜV nicht eingetragen</span>;
                    const text = `TÜV ${tuevAnzeige(fz.tuev_faellig)}`;
                    if (s === "ueberfaellig") return <span className="badge rot">{text} überfällig</span>;
                    if (s === "bald") return <span className="badge warn">{text} bald fällig</span>;
                    return <span className="badge ok">{text}</span>;
                  })()}
                  <div style={{ marginTop: 8 }}>
                    <button onClick={() => setBearbeiteFahrzeug(fz.id)}>Bearbeiten</button>
                  </div>
                </div>
              </div>
            </div>
          )
        )}

      {neuesFahrzeug ? (
        <FahrzeugFormular
          kundeId={kunde.id}
          onAbbrechen={() => setNeuesFahrzeug(false)}
          onFertig={() => {
            setNeuesFahrzeug(false);
            onChange();
          }}
        />
      ) : (
        <div style={{ marginTop: 12 }}>
          <button onClick={() => setNeuesFahrzeug(true)}>+ Fahrzeug hinzufügen</button>
        </div>
      )}
    </div>
  );
}
