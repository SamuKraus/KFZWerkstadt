"use client";

import { useState } from "react";
import { supabase, type Kunde } from "@/lib/supabase";
import KundeFormular from "@/components/KundeFormular";
import FahrzeugFormular from "@/components/FahrzeugFormular";
import FahrzeugKarte from "@/components/FahrzeugKarte";

export default function KundeKarte({ kunde, onChange, zumAuftrag }: { kunde: Kunde; onChange: () => void; zumAuftrag: (id: string) => void }) {
  const [bearbeiteKunde, setBearbeiteKunde] = useState(false);
  const [neuesFahrzeug, setNeuesFahrzeug] = useState(false);
  const [loeschen, setLoeschen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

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

  async function endgueltigLoeschen() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("kunden").delete().eq("id", kunde.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) {
      return setFehler("Löschen hat nicht geklappt. Vielleicht hängen schon Aufträge an diesem Kunden.");
    }
    onChange();
  }

  const tel = kunde.telefon ? kunde.telefon.replace(/[^\d+]/g, "") : "";
  const anzahl = kunde.fahrzeuge.length;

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
        <div className="row">
          <button onClick={() => setBearbeiteKunde(true)}>Bearbeiten</button>
          {!loeschen && <button className="danger" onClick={() => setLoeschen(true)}>Löschen</button>}
        </div>
      </div>

      {loeschen && (
        <div className="warnbox" style={{ marginTop: 12 }}>
          <div>
            Kunde <strong>{kunde.name}</strong> wirklich löschen?
            {anzahl > 0 && ` ${anzahl === 1 ? "Das 1 Fahrzeug" : `Die ${anzahl} Fahrzeuge`} dieses Kunden ${anzahl === 1 ? "wird" : "werden"} mit gelöscht.`}{" "}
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

      {anzahl === 0 && !neuesFahrzeug && (
        <div className="muted" style={{ marginTop: 12 }}>Noch kein Fahrzeug.</div>
      )}

      {[...kunde.fahrzeuge]
        .sort((a, b) => a.kennzeichen.localeCompare(b.kennzeichen))
        .map((fz) => (
          <FahrzeugKarte key={fz.id} fz={fz} kundeId={kunde.id} onChange={onChange} zumAuftrag={zumAuftrag} />
        ))}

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
