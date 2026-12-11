"use client";

import { useMemo, useState, type FormEvent } from "react";
import { supabase, type Teil } from "@/lib/supabase";
import { EINHEITEN, mengeText, parseMengeEinheit, parsePreis4 } from "@/lib/einheit";
import { sichererLink } from "@/lib/link";
import { findeAehnliche, type Treffer } from "@/lib/teil";

export type AuftragOption = { id: string; label: string };

export default function BestellPositionFormular({
  bestellungId,
  teile,
  auftraege,
  onFertig,
  onAbbrechen,
}: {
  bestellungId: string;
  teile: Teil[];
  auftraege: AuftragOption[];
  onFertig: () => void;
  onAbbrechen: () => void;
}) {
  const [modus, setModus] = useState<"lager" | "neu">("lager");
  const [filter, setFilter] = useState("");
  const [teilId, setTeilId] = useState("");
  const [menge, setMenge] = useState("1");
  const [einheit, setEinheit] = useState("Stück");
  const [bezeichnung, setBezeichnung] = useState("");
  const [artikelnr, setArtikelnr] = useState("");
  const [preis, setPreis] = useState("");
  const [link, setLink] = useState("");
  const [auftragId, setAuftragId] = useState("");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);
  const [treffer, setTreffer] = useState<Treffer[]>([]);

  const gefiltert = useMemo(() => {
    const s = filter.trim().toLowerCase();
    return teile
      .filter((t) => !s || t.bezeichnung.toLowerCase().includes(s) || (t.artikelnummer ?? "").toLowerCase().includes(s))
      .sort((a, b) => a.bezeichnung.localeCompare(b.bezeichnung));
  }, [teile, filter]);

  async function speichern(e: FormEvent, trotzdem = false) {
    e.preventDefault();
    setFehler("");
    const gewaehlt = modus === "lager" ? teile.find((x) => x.id === teilId) : undefined;
    const eh = modus === "lager" ? gewaehlt?.einheit ?? "Stück" : einheit;
    const m = parseMengeEinheit(menge, eh);
    if (m === null) return setFehler(eh === "Stück" ? "Bitte eine ganze Zahl größer als 0 als Menge eintragen." : "Bitte eine Menge größer als 0 eintragen, zum Beispiel 2,5.");
    const basis = { bestellung_id: bestellungId, menge: m, auftrag_id: auftragId || null };
    let zeile: Record<string, unknown>;
    if (modus === "lager") {
      const t = gewaehlt;
      if (!t) return setFehler("Bitte ein Teil aus dem Lager auswählen.");
      zeile = { ...basis, teil_id: t.id, bezeichnung: t.bezeichnung };
    } else {
      if (!bezeichnung.trim()) return setFehler("Bitte eine Bezeichnung eintragen.");
      let p = 0;
      if (preis.trim()) {
        const x = parsePreis4(preis);
        if (x === null) return setFehler("Bitte den Preis so eintragen: 39,90");
        p = x;
      }
      const l = link.trim();
      if (l && !sichererLink(l)) return setFehler("Der Link muss mit https:// oder http:// beginnen.");
      if (!trotzdem) {
        const gefunden = findeAehnliche(teile, bezeichnung, artikelnr);
        if (gefunden.length > 0) return setTreffer(gefunden);
      }
      zeile = { ...basis, bezeichnung: bezeichnung.trim(), artikelnummer: artikelnr.trim() || null, einkaufspreis: p, link: l || null, einheit };
    }
    setBusy(true);
    const { error } = await supabase.from("bestell_positionen").insert(zeile);
    setBusy(false);
    if (error) return setFehler("Hinzufügen hat nicht geklappt. Bitte nochmal versuchen.");
    onFertig();
  }

  const k = bestellungId;
  return (
    <form onSubmit={speichern} style={{ marginTop: 12 }} className="fahrzeug">
      <div style={{ fontWeight: 600, marginBottom: 8 }}>Position hinzufügen</div>
      <div className="row">
        <button type="button" className={modus === "lager" ? "primary" : ""} onClick={() => { setModus("lager"); setTreffer([]); }}>
          Teil aus dem Lager nachbestellen
        </button>
        <button type="button" className={modus === "neu" ? "primary" : ""} onClick={() => setModus("neu")}>
          Neues Teil (noch nicht im Lager)
        </button>
      </div>

      {modus === "lager" ? (
        <div className="grid" style={{ marginTop: 8 }}>
          <div>
            <label htmlFor={`bp-f-${k}`}>Teil suchen</label>
            <input id={`bp-f-${k}`} placeholder="Name oder Artikelnummer" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <label htmlFor={`bp-t-${k}`} style={{ marginTop: 8 }}>Teil</label>
            <select id={`bp-t-${k}`} value={teilId} onChange={(e) => setTeilId(e.target.value)}>
              <option value="">Bitte auswählen …</option>
              {gefiltert.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.bezeichnung}{t.artikelnummer ? ` (${t.artikelnummer})` : ""} – {mengeText(t.bestand, t.einheit)} auf Lager
                </option>
              ))}
            </select>
            {teile.length === 0 && <div className="muted" style={{ marginTop: 4 }}>Im Lager gibt es noch keine Teile. Wähle „Neues Teil“.</div>}
          </div>
          <div>
            <label htmlFor={`bp-m-${k}`}>Menge{teile.find((x) => x.id === teilId) && teile.find((x) => x.id === teilId)?.einheit !== "Stück" ? ` in ${teile.find((x) => x.id === teilId)?.einheit}` : ""}</label>
            <input id={`bp-m-${k}`} inputMode="decimal" value={menge} onChange={(e) => setMenge(e.target.value)} />
          </div>
        </div>
      ) : (
        <div className="grid" style={{ marginTop: 8 }}>
          <div style={{ gridColumn: "1 / -1" }}>
            <label htmlFor={`bn-b-${k}`}>Bezeichnung *</label>
            <input id={`bn-b-${k}`} value={bezeichnung} onChange={(e) => { setBezeichnung(e.target.value); setTreffer([]); }} />
          </div>
          <div>
            <label htmlFor={`bn-e-${k}`}>Einheit</label>
            <select id={`bn-e-${k}`} value={einheit} onChange={(e) => setEinheit(e.target.value)}>
              {EINHEITEN.map((x) => (
                <option key={x} value={x}>{x}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`bn-m-${k}`}>Menge{einheit !== "Stück" ? ` in ${einheit}` : ""}</label>
            <input id={`bn-m-${k}`} inputMode="decimal" value={menge} onChange={(e) => setMenge(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`bn-p-${k}`}>Einkaufspreis pro {einheit} (optional)</label>
            <input id={`bn-p-${k}`} inputMode="decimal" placeholder="z. B. 39,90" value={preis} onChange={(e) => setPreis(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`bn-a-${k}`}>Artikelnummer (optional)</label>
            <input id={`bn-a-${k}`} value={artikelnr} onChange={(e) => { setArtikelnr(e.target.value); setTreffer([]); }} />
          </div>
          <div>
            <label htmlFor={`bn-l-${k}`}>Link zum Teil (optional)</label>
            <input id={`bn-l-${k}`} placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
          </div>
        </div>
      )}

      {modus === "neu" && treffer.length > 0 && (
        <div className="warnbox" style={{ marginTop: 12 }} role="alert">
          <div>
            <strong>Gibt es das Teil schon im Lager?</strong> Diese Teile sehen ähnlich aus:
          </div>
          {treffer.map(({ teil: t, grund }) => (
            <div key={t.id} className="pos">
              <div style={{ flex: "1 1 200px" }}>
                <div>
                  <strong>{t.bezeichnung}</strong>
                  {t.artikelnummer && <span className="muted"> ({t.artikelnummer})</span>}
                </div>
                <div className="muted">{grund} · {t.bestand} auf Lager</div>
              </div>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setTeilId(t.id);
                  setFilter("");
                  setModus("lager");
                  setTreffer([]);
                }}
              >
                Dieses Teil nehmen
              </button>
            </div>
          ))}
          <div className="row" style={{ marginTop: 8 }}>
            <button type="button" disabled={busy} onClick={(e) => speichern(e, true)}>Trotzdem als neues Teil anlegen</button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 8 }}>
        <label htmlFor={`bp-a-${k}`}>Wofür?</label>
        <select id={`bp-a-${k}`} value={auftragId} onChange={(e) => setAuftragId(e.target.value)}>
          <option value="">Fürs Lager</option>
          {auftraege.map((a) => (
            <option key={a.id} value={a.id}>Für {a.label}</option>
          ))}
        </select>
        <div className="muted" style={{ marginTop: 4 }}>
          {auftragId
            ? "Bei Lieferung kommt das Teil gleich in diesen Auftrag."
            : modus === "neu"
              ? "Bei Lieferung wird das Teil neu im Lager angelegt."
              : "Bei Lieferung wird die Menge im Lager aufgestockt."}
        </div>
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button className="primary" disabled={busy}>{busy ? "Fügt hinzu …" : "Hinzufügen"}</button>
        <button type="button" onClick={onAbbrechen}>Abbrechen</button>
      </div>
      {fehler && <p className="error">{fehler}</p>}
    </form>
  );
}
