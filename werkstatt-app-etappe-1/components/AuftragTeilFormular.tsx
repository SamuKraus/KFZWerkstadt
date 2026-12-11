"use client";

import { useMemo, useState, type FormEvent } from "react";
import { supabase, type Teil } from "@/lib/supabase";
import { parseBetrag } from "@/lib/auftrag";
import { mengeText, parseMengeEinheit } from "@/lib/einheit";

export default function AuftragTeilFormular({
  auftragId,
  teile,
  onFertig,
  onAbbrechen,
}: {
  auftragId: string;
  teile: Teil[];
  onFertig: () => void;
  onAbbrechen: () => void;
}) {
  const [modus, setModus] = useState<"lager" | "frei">("lager");
  const [filter, setFilter] = useState("");
  const [teilId, setTeilId] = useState("");
  const [menge, setMenge] = useState("1");
  const [bezeichnung, setBezeichnung] = useState("");
  const [preis, setPreis] = useState("");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  const gefiltert = useMemo(() => {
    const s = filter.trim().toLowerCase();
    return teile
      .filter((t) => !s || t.bezeichnung.toLowerCase().includes(s) || (t.artikelnummer ?? "").toLowerCase().includes(s))
      .sort((a, b) => a.bezeichnung.localeCompare(b.bezeichnung));
  }, [teile, filter]);

  async function speichern(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    const gewaehlt = modus === "lager" ? teile.find((x) => x.id === teilId) : undefined;
    const einheit = gewaehlt?.einheit ?? "Stück";
    const m = parseMengeEinheit(menge, modus === "lager" ? einheit : "Liter");
    if (m === null) {
      return setFehler(
        einheit === "Stück" && modus === "lager"
          ? "Bitte eine ganze Zahl größer als 0 als Menge eintragen."
          : "Bitte eine Menge größer als 0 eintragen, zum Beispiel 2,5."
      );
    }

    let zeile: Record<string, unknown>;
    if (modus === "lager") {
      const t = gewaehlt;
      if (!t) return setFehler("Bitte ein Teil aus dem Lager auswählen.");
      if (m > t.bestand) return setFehler(`Im Lager sind nur ${mengeText(t.bestand, t.einheit)} von „${t.bezeichnung}“.`);
      zeile = { auftrag_id: auftragId, teil_id: t.id, menge: m, bezeichnung: t.bezeichnung };
    } else {
      if (!bezeichnung.trim()) return setFehler("Bitte eine Bezeichnung eintragen.");
      const p = parseBetrag(preis);
      if (p === null) return setFehler("Bitte einen Einkaufspreis eintragen, zum Beispiel 39,90.");
      zeile = { auftrag_id: auftragId, menge: m, bezeichnung: bezeichnung.trim(), einkaufspreis: p };
    }

    setBusy(true);
    const { error } = await supabase.from("auftrag_teile").insert(zeile);
    setBusy(false);
    if (error) {
      return setFehler(
        error.message.includes("Nicht genug im Lager")
          ? error.message
          : "Hinzufügen hat nicht geklappt. Bitte nochmal versuchen."
      );
    }
    onFertig();
  }

  return (
    <form className="fahrzeug" onSubmit={speichern}>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>Teil hinzufügen</div>
      <div className="row" style={{ marginBottom: 12 }}>
        <button type="button" className={modus === "lager" ? "primary" : ""} onClick={() => setModus("lager")}>
          Aus dem Lager
        </button>
        <button type="button" className={modus === "frei" ? "primary" : ""} onClick={() => setModus("frei")}>
          Anderes Teil (nicht im Lager)
        </button>
      </div>

      {modus === "lager" ? (
        <div className="grid">
          <div style={{ gridColumn: "1 / -1" }}>
            <label htmlFor={`pt-f-${auftragId}`}>Teil suchen</label>
            <input
              id={`pt-f-${auftragId}`}
              placeholder="Bezeichnung oder Artikelnummer"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label htmlFor={`pt-t-${auftragId}`}>Teil *</label>
            <select id={`pt-t-${auftragId}`} value={teilId} onChange={(e) => setTeilId(e.target.value)} size={Math.min(6, Math.max(2, gefiltert.length + 1))}>
              <option value="">Bitte auswählen …</option>
              {gefiltert.map((t) => (
                <option key={t.id} value={t.id} disabled={t.bestand <= 0}>
                  {t.bezeichnung}
                  {t.artikelnummer ? ` (${t.artikelnummer})` : ""} – {mengeText(t.bestand, t.einheit)} auf Lager
                </option>
              ))}
            </select>
            {teile.length === 0 && (
              <div className="muted" style={{ marginTop: 4 }}>Im Lager gibt es noch keine Teile. Lege sie im Reiter „Lager“ an.</div>
            )}
          </div>
          <div>
            <label htmlFor={`pt-m-${auftragId}`}>Menge{teile.find((x) => x.id === teilId) && teile.find((x) => x.id === teilId)?.einheit !== "Stück" ? ` in ${teile.find((x) => x.id === teilId)?.einheit}` : ""}</label>
            <input id={`pt-m-${auftragId}`} inputMode="decimal" value={menge} onChange={(e) => setMenge(e.target.value)} />
          </div>
        </div>
      ) : (
        <div className="grid">
          <div style={{ gridColumn: "1 / -1" }}>
            <label htmlFor={`pf-b-${auftragId}`}>Bezeichnung *</label>
            <input id={`pf-b-${auftragId}`} value={bezeichnung} onChange={(e) => setBezeichnung(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`pf-m-${auftragId}`}>Menge</label>
            <input id={`pf-m-${auftragId}`} inputMode="decimal" value={menge} onChange={(e) => setMenge(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`pf-p-${auftragId}`}>Einkaufspreis pro Einheit (Stück, Liter …) in Euro *</label>
            <input id={`pf-p-${auftragId}`} inputMode="decimal" placeholder="z. B. 39,90" value={preis} onChange={(e) => setPreis(e.target.value)} />
          </div>
        </div>
      )}

      <div className="row" style={{ marginTop: 12 }}>
        <button className="primary" disabled={busy}>{busy ? "Fügt hinzu …" : "Hinzufügen"}</button>
        <button type="button" onClick={onAbbrechen}>Abbrechen</button>
      </div>
      {modus === "lager" && <div className="muted" style={{ marginTop: 8 }}>Die Menge wird sofort aus dem Lager abgezogen.</div>}
      {fehler && <p className="error">{fehler}</p>}
    </form>
  );
}
