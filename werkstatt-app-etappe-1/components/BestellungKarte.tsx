"use client";

import { useState } from "react";
import { supabase, type Bestellung, type BestellPosition, type Teil } from "@/lib/supabase";
import { bestellStatusInfo, datumKurz, euro } from "@/lib/auftrag";
import { sichererLink } from "@/lib/link";
import { euroPreis, mengeText } from "@/lib/einheit";
import BestellungFormular from "@/components/BestellungFormular";
import BestellPositionFormular, { type AuftragOption } from "@/components/BestellPositionFormular";

const tag = (d: string) => datumKurz.format(new Date(`${d}T12:00:00`));

function Position({
  p,
  auftragNr,
  aenderbar,
  onChange,
}: {
  p: BestellPosition;
  auftragNr?: number;
  aenderbar: boolean;
  onChange: () => void;
}) {
  const [entfernen, setEntfernen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");
  const link = p.link ? sichererLink(p.link) : null;

  async function weg() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("bestell_positionen").delete().eq("id", p.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Entfernen hat nicht geklappt.");
    onChange();
  }

  return (
    <div className="pos">
      <div style={{ flex: "1 1 220px" }}>
        <div>
          <strong>{mengeText(p.menge, p.einheit)}</strong> {p.bezeichnung}
          {p.artikelnummer && <span className="muted"> ({p.artikelnummer})</span>}{" "}
          <span className="badge">
            {p.auftrag_id || auftragNr ? `für Auftrag ${auftragNr ?? "?"}` : p.teil_id ? "fürs Lager" : "neues Teil fürs Lager"}
          </span>
          {p.auftrag_id && !p.teil_id && <> <span className="badge">Extra-Teil</span></>}
        </div>
        <div className="muted">
          {p.einkaufspreis > 0 ? `je ${euroPreis.format(p.einkaufspreis)}${p.einheit !== "Stück" ? ` pro ${p.einheit}` : ""} · zusammen ${euro.format(Math.round(p.menge * p.einkaufspreis * 100) / 100)}` : "Preis noch offen"}
          {link && (
            <>
              {" · "}
              <a href={link} target="_blank" rel="noopener noreferrer">Link öffnen</a>
            </>
          )}
        </div>
        {entfernen && (
          <div className="warnbox" style={{ marginTop: 8 }}>
            <div>Position aus der Bestellung entfernen?</div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="danger" disabled={busy} onClick={weg}>Ja, entfernen</button>
              <button onClick={() => setEntfernen(false)}>Abbrechen</button>
            </div>
          </div>
        )}
        {fehler && <p className="error">{fehler}</p>}
      </div>
      {aenderbar && !entfernen && (
        <button className="danger" onClick={() => setEntfernen(true)}>Entfernen</button>
      )}
    </div>
  );
}

export default function BestellungKarte({
  bestellung,
  teile,
  auftraege,
  auftragNr,
  onChange,
  onMeldung,
}: {
  bestellung: Bestellung;
  teile: Teil[];
  auftraege: AuftragOption[];
  auftragNr: Map<string, number>;
  onChange: () => void;
  onMeldung: (text: string) => void;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [posForm, setPosForm] = useState(false);
  const [aktion, setAktion] = useState<"" | "bestellt" | "liefern" | "storno" | "loeschen">("");
  const [erwartet, setErwartet] = useState("");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  const b = bestellung;
  const st = bestellStatusInfo(b.status);
  const aenderbar = b.status === "offen" || b.status === "bestellt";
  const positionen = [...b.bestell_positionen].sort((x, y) => x.erstellt_am.localeCompare(y.erstellt_am));
  const summe = Math.round(positionen.reduce((s, p) => s + p.menge * p.einkaufspreis, 0) * 100) / 100;
  const nAuftrag = positionen.filter((p) => p.auftrag_id).length;
  const nNeu = positionen.filter((p) => !p.auftrag_id && !p.teil_id).length;
  const hLink = b.haendler_link ? sichererLink(b.haendler_link) : null;

  if (bearbeiten) {
    return (
      <BestellungFormular
        initial={b}
        onAbbrechen={() => setBearbeiten(false)}
        onFertig={() => {
          setBearbeiten(false);
          onChange();
        }}
      />
    );
  }

  async function update(werte: Record<string, unknown>, text: string) {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("bestellungen").update(werte).eq("id", b.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler(`${text} hat nicht geklappt.`);
    setAktion("");
    onChange();
  }

  async function alsBestellt() {
    const heute = new Date();
    const d = `${heute.getFullYear()}-${String(heute.getMonth() + 1).padStart(2, "0")}-${String(heute.getDate()).padStart(2, "0")}`;
    if (erwartet && !/^\d{4}-\d{2}-\d{2}$/.test(erwartet)) return setFehler("Bitte ein gültiges Datum wählen.");
    await update({ status: "bestellt", bestellt_am: d, erwartet_am: erwartet || null }, "Speichern");
  }

  async function liefern() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.rpc("bestellung_liefern", { p_id: b.id });
    setBusy(false);
    if (error) {
      return setFehler(
        error.message.includes("Nicht genug im Lager")
          ? error.message
          : "Die Lieferung konnte nicht gebucht werden. Es wurde nichts verändert."
      );
    }
    const r = (data ?? {}) as { lager?: number; auftraege?: number; neue_teile?: number };
    const teile = [
      r.lager ? `${r.lager} Position${r.lager === 1 ? "" : "en"} ins Lager gebucht` : "",
      r.neue_teile ? `${r.neue_teile} neues Teil im Lager angelegt` : "",
      r.auftraege ? `${r.auftraege} Position${r.auftraege === 1 ? "" : "en"} den Aufträgen zugeordnet` : "",
    ].filter(Boolean);
    onMeldung(`Bestellung ${b.nummer} ist geliefert. Gebucht: ${teile.join(", ")}.`);
    setAktion("");
    onChange();
  }

  async function loeschen() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("bestellungen").delete().eq("id", b.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Löschen hat nicht geklappt.");
    onChange();
  }

  return (
    <div className="card" id={`bestellung-${b.nummer}`}>
      <div className="spread">
        <div>
          <div style={{ fontWeight: 600 }}>
            Bestellung {b.nummer} <span className={`badge ${st.klasse}`}>{st.label}</span>
          </div>
          <div className="muted">
            angelegt am {datumKurz.format(new Date(b.erstellt_am))}
            {b.bestellt_am ? ` · bestellt am ${tag(b.bestellt_am)}` : ""}
            {b.erwartet_am && b.status === "bestellt" ? ` · erwartet bis ${tag(b.erwartet_am)}` : ""}
            {b.geliefert_am ? ` · geliefert am ${tag(b.geliefert_am)}` : ""}
          </div>
          <div style={{ marginTop: 8 }}>
            {b.haendler ? <strong>{b.haendler}</strong> : <span className="muted">Kein Händler eingetragen</span>}
            {hLink && (
              <>
                {" · "}
                <a href={hLink} target="_blank" rel="noopener noreferrer">Shop öffnen</a>
              </>
            )}
          </div>
          {b.extern_nummer && <div className="muted">Bestellnummer des Händlers: {b.extern_nummer}</div>}
        </div>
      </div>
      {b.notiz && <div style={{ whiteSpace: "pre-line", marginTop: 8 }}>{b.notiz}</div>}

      <div style={{ marginTop: 16 }}>
        <div style={{ fontWeight: 600 }}>Positionen</div>
        {positionen.length === 0 && !posForm && <div className="muted">Noch nichts in dieser Bestellung.</div>}
        {positionen.map((p) => (
          <Position key={p.id} p={p} auftragNr={p.auftrag_id ? auftragNr.get(p.auftrag_id) : undefined} aenderbar={aenderbar} onChange={onChange} />
        ))}
        {positionen.length > 0 && (
          <div className="summe">
            <span>Summe (Einkauf, soweit Preis bekannt)</span>
            <span>{euro.format(summe)}</span>
          </div>
        )}
        {aenderbar &&
          (posForm ? (
            <BestellPositionFormular
              bestellungId={b.id}
              teile={teile}
              auftraege={auftraege}
              onAbbrechen={() => setPosForm(false)}
              onFertig={() => {
                setPosForm(false);
                onChange();
              }}
            />
          ) : (
            <div style={{ marginTop: 12 }}>
              <button onClick={() => setPosForm(true)}>+ Position hinzufügen</button>
            </div>
          ))}
      </div>

      {aktion === "" && b.status !== "geliefert" && (
        <div className="row" style={{ marginTop: 16 }}>
          {b.status === "offen" && <button className="primary" disabled={positionen.length === 0} onClick={() => setAktion("bestellt")}>Als bestellt markieren</button>}
          {aenderbar && <button className="primary" disabled={positionen.length === 0} onClick={() => setAktion("liefern")}>Als geliefert markieren</button>}
          {aenderbar && <button onClick={() => setBearbeiten(true)}>Bearbeiten</button>}
          {aenderbar && <button onClick={() => setAktion("storno")}>Stornieren</button>}
          {b.status === "storniert" && <button onClick={() => update({ status: "offen" }, "Wieder öffnen")}>Wieder öffnen</button>}
          <button className="danger" onClick={() => setAktion("loeschen")}>Löschen</button>
        </div>
      )}

      {aktion === "bestellt" && (
        <div className="warnbox" style={{ marginTop: 16 }}>
          <label htmlFor={`b-e-${b.id}`}>Wann wird die Lieferung erwartet? (optional)</label>
          <input id={`b-e-${b.id}`} type="date" style={{ maxWidth: 220 }} value={erwartet} onChange={(e) => setErwartet(e.target.value)} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" disabled={busy} onClick={alsBestellt}>Speichern</button>
            <button onClick={() => setAktion("")}>Abbrechen</button>
          </div>
        </div>
      )}
      {aktion === "liefern" && (
        <div className="warnbox" style={{ marginTop: 16 }}>
          <div>
            Ist alles angekommen? Dann wird jetzt gebucht: Teile fürs Lager werden aufgestockt
            {nNeu > 0 ? ` (${nNeu} neue${nNeu === 1 ? "s Teil wird" : " Teile werden"} im Lager angelegt)` : ""}
            {nAuftrag > 0 ? `, ${nAuftrag} Position${nAuftrag === 1 ? " kommt" : "en kommen"} direkt in den jeweiligen Auftrag` : ""}.
            Danach lässt sich die Bestellung nicht mehr ändern.
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" disabled={busy} onClick={liefern}>{busy ? "Bucht …" : "Ja, Lieferung buchen"}</button>
            <button onClick={() => setAktion("")}>Abbrechen</button>
          </div>
        </div>
      )}
      {aktion === "storno" && (
        <div className="warnbox" style={{ marginTop: 16 }}>
          <div>Bestellung {b.nummer} stornieren? Es wird nichts gebucht.</div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="danger" disabled={busy} onClick={() => update({ status: "storniert" }, "Stornieren")}>Ja, stornieren</button>
            <button onClick={() => setAktion("")}>Abbrechen</button>
          </div>
        </div>
      )}
      {aktion === "loeschen" && (
        <div className="warnbox" style={{ marginTop: 16 }}>
          <div>Bestellung <strong>{b.nummer}</strong> wirklich löschen? Das lässt sich nicht rückgängig machen.</div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="danger" disabled={busy} onClick={loeschen}>Ja, endgültig löschen</button>
            <button onClick={() => setAktion("")}>Abbrechen</button>
          </div>
        </div>
      )}
      {b.status === "geliefert" && <div className="muted" style={{ marginTop: 12 }}>Gelieferte Bestellungen bleiben zur Nachvollziehbarkeit unverändert.</div>}
      {fehler && <p className="error">{fehler}</p>}
    </div>
  );
}
