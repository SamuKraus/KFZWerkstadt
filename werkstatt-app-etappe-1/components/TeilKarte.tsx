"use client";

import { useState, type FormEvent } from "react";
import { supabase, type Teil, type Bewegung, type Kategorie } from "@/lib/supabase";
import { sichererLink } from "@/lib/link";
import { findeAehnliche, type Treffer } from "@/lib/teil";
import { EINHEITEN, euroPreis, mengeText, parseMengeEinheit, parseMengeOhneNull, preisFeldText, preisProEinheit, zahlText } from "@/lib/einheit";
import PreisFelder from "@/components/PreisFelder";

const datum = new Intl.DateTimeFormat("de-DE", { dateStyle: "short", timeStyle: "short" });

function TeilBearbeiten({
  teil,
  alleTeile,
  kategorien,
  onFertig,
  onAbbrechen,
}: {
  teil: Teil;
  alleTeile: Teil[];
  kategorien: Kategorie[];
  onFertig: () => void;
  onAbbrechen: () => void;
}) {
  const [bez, setBez] = useState(teil.bezeichnung);
  const [art, setArt] = useState(teil.artikelnummer ?? "");
  const [einheit, setEinheit] = useState(teil.einheit);
  const [gebinde, setGebinde] = useState(teil.gebindegroesse ? String(teil.gebindegroesse).replace(".", ",") : "");
  const [kategorieId, setKategorieId] = useState(teil.kategorie_id ?? "");
  const [preis, setPreis] = useState(preisFeldText(teil.einkaufspreis, teil.gebindegroesse));
  const [quelle, setQuelle] = useState(teil.bezugsquelle_name ?? "");
  const [link, setLink] = useState(teil.bezugsquelle_link ?? "");
  const [minB, setMinB] = useState(String(teil.mindestbestand).replace(".", ","));
  const [notiz, setNotiz] = useState(teil.notiz ?? "");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);
  const [treffer, setTreffer] = useState<Treffer[]>([]);

  async function speichern(e: FormEvent, trotzdem = false) {
    e.preventDefault();
    setFehler("");
    if (!bez.trim()) return setFehler("Bitte eine Bezeichnung eintragen.");
    const pr = preisProEinheit(einheit, preis, gebinde);
    if (pr.preis === null) return setFehler(pr.fehler ?? "Bitte einen gültigen Einkaufspreis eintragen, zum Beispiel 39,90.");
    const p = pr.preis;
    const m = parseMengeOhneNull(minB, einheit);
    if (m === null) return setFehler(einheit === "Stück" ? "Mindestbestand muss eine ganze Zahl ab 0 sein." : "Mindestbestand muss eine Zahl ab 0 sein, zum Beispiel 2,5.");
    let l: string | null = null;
    if (link.trim()) {
      l = sichererLink(link);
      if (!l) return setFehler("Der Link sieht nicht richtig aus. Bitte die Adresse prüfen.");
    }
    if (!trotzdem) {
      // nur bei gleicher Artikelnummer oder gleicher Bezeichnung warnen, wenn sich etwas geändert hat
      const geaendert = bez.trim() !== teil.bezeichnung || art.trim() !== (teil.artikelnummer ?? "");
      if (geaendert) {
        const gefunden = findeAehnliche(alleTeile, bez, art, teil.id).filter((x) => x.grund !== "ähnliche Bezeichnung");
        if (gefunden.length > 0) return setTreffer(gefunden);
      }
    }
    setBusy(true);
    const { data, error } = await supabase
      .from("teile")
      .update({
        bezeichnung: bez.trim(),
        artikelnummer: art.trim() || null,
        einkaufspreis: p,
        bezugsquelle_name: quelle.trim() || null,
        bezugsquelle_link: l,
        mindestbestand: m,
        notiz: notiz.trim() || null,
        einheit,
        gebindegroesse: pr.gebinde,
        kategorie_id: kategorieId || null,
      })
      .eq("id", teil.id)
      .select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Speichern hat nicht geklappt. Bitte nochmal versuchen.");
    onFertig();
  }

  const reset = () => setTreffer([]);
  const k = teil.id;
  return (
    <form className="card" onSubmit={speichern}>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>Teil bearbeiten</h2>
      <div className="grid">
        <div>
          <label htmlFor={`e-b-${k}`}>Bezeichnung *</label>
          <input id={`e-b-${k}`} value={bez} onChange={(e) => { setBez(e.target.value); reset(); }} />
        </div>
        <div>
          <label htmlFor={`e-a-${k}`}>Artikelnummer</label>
          <input id={`e-a-${k}`} value={art} onChange={(e) => { setArt(e.target.value); reset(); }} />
        </div>
        <div>
          <label htmlFor={`e-e-${k}`}>Einheit</label>
          <select id={`e-e-${k}`} value={einheit} disabled={teil.bestand !== 0} onChange={(e) => { setEinheit(e.target.value); setGebinde(""); }}>
            {EINHEITEN.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
          </select>
          {teil.bestand !== 0 && <div className="muted" style={{ marginTop: 4 }}>Die Einheit lässt sich nur ändern, wenn der Bestand 0 ist.</div>}
        </div>
        <div>
          <label htmlFor={`e-k-${k}`}>Kategorie</label>
          <select id={`e-k-${k}`} value={kategorieId} onChange={(e) => setKategorieId(e.target.value)}>
            <option value="">Keine Kategorie</option>
            {kategorien.map((x) => (
              <option key={x.id} value={x.id}>{x.name}</option>
            ))}
          </select>
        </div>
        <PreisFelder id={`e-${k}`} einheit={einheit} preis={preis} setPreis={setPreis} gebinde={gebinde} setGebinde={setGebinde} />
        <div>
          <label htmlFor={`e-q-${k}`}>Gekauft bei</label>
          <input id={`e-q-${k}`} value={quelle} onChange={(e) => setQuelle(e.target.value)} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor={`e-l-${k}`}>Link zum Teil</label>
          <input id={`e-l-${k}`} inputMode="url" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`e-m-${k}`}>Mindestbestand{einheit !== "Stück" ? ` in ${einheit}` : ""}</label>
          <input id={`e-m-${k}`} inputMode="decimal" value={minB} onChange={(e) => setMinB(e.target.value)} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor={`e-n-${k}`}>Notiz</label>
          <textarea id={`e-n-${k}`} rows={2} value={notiz} onChange={(e) => setNotiz(e.target.value)} />
        </div>
      </div>
      <div className="muted" style={{ marginTop: 8 }}>
        Der Bestand ({mengeText(teil.bestand, teil.einheit)}) ändert sich hier nicht, dafür gibt es „Zugang“ und „Abgang“. Bereits angelegte Aufträge behalten ihre alten Angaben und Preise.
      </div>
      {treffer.length > 0 && (
        <div className="warnbox" style={{ marginTop: 12 }} role="alert">
          <div><strong>Das gibt es schon:</strong></div>
          {treffer.map(({ teil: t, grund }) => (
            <div key={t.id} className="muted">
              {t.bezeichnung}{t.artikelnummer ? ` (${t.artikelnummer})` : ""} – {grund}
            </div>
          ))}
          <div className="row" style={{ marginTop: 8 }}>
            <button type="button" disabled={busy} onClick={(e) => speichern(e, true)}>Trotzdem speichern</button>
            <button type="button" onClick={reset}>Zurück zum Ändern</button>
          </div>
        </div>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="primary" disabled={busy}>{busy ? "Speichert …" : "Speichern"}</button>
        <button type="button" onClick={onAbbrechen}>Abbrechen</button>
      </div>
      {fehler && <p className="error">{fehler}</p>}
    </form>
  );
}

export default function TeilKarte({ teil, alleTeile, kategorien, onChange }: { teil: Teil; alleTeile: Teil[]; kategorien: Kategorie[]; onChange: () => void }) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [modus, setModus] = useState<null | "zugang" | "abgang">(null);
  const [menge, setMenge] = useState("1");
  const [inGebinden, setInGebinden] = useState(false);
  const [grund, setGrund] = useState("");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);
  const [verlauf, setVerlauf] = useState<Bewegung[] | null>(null);
  const [loeschInfo, setLoeschInfo] = useState<null | { buchungen: number }>(null);
  const [loeschFehler, setLoeschFehler] = useState("");

  const niedrig = teil.mindestbestand > 0 && teil.bestand <= teil.mindestbestand;
  const link = teil.bezugsquelle_link ? sichererLink(teil.bezugsquelle_link) : null;

  async function buchen(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    const gebindeAktiv = inGebinden && modus === "zugang" && teil.gebindegroesse != null;
    const eingabe = parseMengeEinheit(menge, gebindeAktiv ? "Stück" : teil.einheit);
    if (eingabe === null) {
      return setFehler(
        gebindeAktiv || teil.einheit === "Stück"
          ? "Bitte eine ganze Zahl größer als 0 eintragen."
          : "Bitte eine Zahl größer als 0 eintragen, zum Beispiel 2,5."
      );
    }
    const m = gebindeAktiv ? Math.round(eingabe * (teil.gebindegroesse as number) * 1000) / 1000 : eingabe;
    if (modus === "abgang" && m > teil.bestand) {
      return setFehler(`Es sind nur ${mengeText(teil.bestand, teil.einheit)} auf Lager.`);
    }
    setBusy(true);
    const { error } = await supabase.from("lagerbewegungen").insert({
      teil_id: teil.id,
      menge: modus === "abgang" ? -m : m,
      grund: grund.trim() || (modus === "abgang" ? "Abgang" : "Zugang"),
    });
    setBusy(false);
    if (error) return setFehler("Buchen hat nicht geklappt. Bitte nochmal versuchen.");
    setModus(null);
    setMenge("1");
    setInGebinden(false);
    setGrund("");
    if (verlauf) ladeVerlauf();
    onChange();
  }

  async function loeschenFragen() {
    setLoeschFehler("");
    const { count } = await supabase
      .from("lagerbewegungen")
      .select("id", { count: "exact", head: true })
      .eq("teil_id", teil.id);
    setLoeschInfo({ buchungen: count ?? 0 });
  }

  async function endgueltigLoeschen() {
    setBusy(true);
    setLoeschFehler("");
    const { data, error } = await supabase.from("teile").delete().eq("id", teil.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) {
      return setLoeschFehler("Löschen hat nicht geklappt. Bitte nochmal versuchen.");
    }
    onChange();
  }

  async function ladeVerlauf() {
    const { data } = await supabase
      .from("lagerbewegungen")
      .select("id, menge, grund, erstellt_am")
      .eq("teil_id", teil.id)
      .order("erstellt_am", { ascending: false })
      .limit(20);
    setVerlauf((data ?? []) as Bewegung[]);
  }

  async function verlaufUmschalten() {
    if (verlauf) return setVerlauf(null);
    await ladeVerlauf();
  }

  if (bearbeiten) {
    return (
      <TeilBearbeiten
        teil={teil}
        alleTeile={alleTeile}
        kategorien={kategorien}
        onAbbrechen={() => setBearbeiten(false)}
        onFertig={() => {
          setBearbeiten(false);
          onChange();
        }}
      />
    );
  }

  return (
    <div className="card">
      <div className="spread">
        <div>
          <div style={{ fontWeight: 600 }}>{teil.bezeichnung}</div>
          <div className="muted">
            {teil.artikelnummer ? `Art.-Nr. ${teil.artikelnummer} · ` : ""}
            Einkauf {euroPreis.format(teil.einkaufspreis)}{teil.einheit !== "Stück" ? ` pro ${teil.einheit}` : ""}
          </div>
          {teil.gebindegroesse != null && teil.einheit !== "Stück" && (
            <div className="muted">
              Gebinde: {zahlText(teil.gebindegroesse)} {teil.einheit} · {euroPreis.format(Math.round(teil.einkaufspreis * teil.gebindegroesse * 100) / 100)} je Gebinde
            </div>
          )}
          {teil.kategorie_id && kategorien.find((x) => x.id === teil.kategorie_id) && (
            <div style={{ marginTop: 4 }}><span className="badge">{kategorien.find((x) => x.id === teil.kategorie_id)?.name}</span></div>
          )}
          {(teil.bezugsquelle_name || link) && (
            <div className="muted">
              Gekauft bei:{" "}
              {link ? (
                <a href={link} target="_blank" rel="noopener noreferrer">
                  {teil.bezugsquelle_name || "Link öffnen"}
                </a>
              ) : (
                teil.bezugsquelle_name
              )}
            </div>
          )}
          {teil.notiz && <div className="muted">{teil.notiz}</div>}
        </div>
        <div style={{ textAlign: "right" }}>
          <div className={`bestand ${niedrig ? "low" : ""}`}>{mengeText(teil.bestand, teil.einheit)}</div>
          <div className="muted">Mindestens {mengeText(teil.mindestbestand, teil.einheit)}</div>
          {niedrig && <span className="badge warn">Bestand niedrig</span>}
        </div>
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button onClick={() => setModus(modus === "zugang" ? null : "zugang")}>+ Zugang</button>
        <button onClick={() => setModus(modus === "abgang" ? null : "abgang")}>− Abgang</button>
        <button onClick={verlaufUmschalten}>{verlauf ? "Verlauf zu" : "Verlauf"}</button>
        <button onClick={() => setBearbeiten(true)}>Bearbeiten</button>
        {!loeschInfo && <button className="danger" onClick={loeschenFragen}>Löschen</button>}
      </div>

      {loeschInfo && (
        <div className="warnbox" style={{ marginTop: 12 }}>
          <div>
            Teil <strong>{teil.bezeichnung}</strong> wirklich löschen? Der Bestand ({mengeText(teil.bestand, teil.einheit)}) und{" "}
            {loeschInfo.buchungen === 1 ? "die 1 Buchung" : `alle ${loeschInfo.buchungen} Buchungen`} dieses Teils
            werden mit gelöscht. Das lässt sich nicht rückgängig machen.
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="danger" disabled={busy} onClick={endgueltigLoeschen}>
              {busy ? "Löscht …" : "Ja, endgültig löschen"}
            </button>
            <button onClick={() => setLoeschInfo(null)}>Abbrechen</button>
          </div>
          {loeschFehler && <p className="error">{loeschFehler}</p>}
        </div>
      )}

      {modus && (
        <form onSubmit={buchen} style={{ marginTop: 12 }}>
          <div className="grid">
            <div>
              <label htmlFor={`m-${teil.id}`}>
                Menge{teil.einheit !== "Stück" ? ` in ${inGebinden && modus === "zugang" && teil.gebindegroesse != null ? "Gebinden" : teil.einheit}` : ""}
              </label>
              <input
                id={`m-${teil.id}`}
                inputMode="decimal"
                value={menge}
                onChange={(e) => setMenge(e.target.value)}
              />
              {modus === "zugang" && teil.gebindegroesse != null && teil.einheit !== "Stück" && (
                <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--text)", marginTop: 6 }}>
                  <input type="checkbox" style={{ width: "auto" }} checked={inGebinden} onChange={(e) => setInGebinden(e.target.checked)} />
                  in Gebinden eintragen ({zahlText(teil.gebindegroesse)} {teil.einheit} je Gebinde)
                </label>
              )}
            </div>
            <div>
              <label htmlFor={`g-${teil.id}`}>Grund (optional)</label>
              <input
                id={`g-${teil.id}`}
                placeholder={modus === "zugang" ? "z. B. Lieferung" : "z. B. Einbau, Korrektur"}
                value={grund}
                onChange={(e) => setGrund(e.target.value)}
              />
            </div>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" disabled={busy}>
              {busy ? "Bucht …" : modus === "zugang" ? "Zugang buchen" : "Abgang buchen"}
            </button>
          </div>
          {fehler && <p className="error">{fehler}</p>}
        </form>
      )}

      {verlauf && (
        <table className="hist">
          <thead>
            <tr><th>Datum</th><th>Menge</th><th>Grund</th></tr>
          </thead>
          <tbody>
            {verlauf.length === 0 && (
              <tr><td colSpan={3} className="muted">Noch keine Buchungen.</td></tr>
            )}
            {verlauf.map((b) => (
              <tr key={b.id}>
                <td>{datum.format(new Date(b.erstellt_am))}</td>
                <td className={b.menge > 0 ? "plus" : "minus"}>{b.menge > 0 ? "+" : ""}{zahlText(b.menge)}</td>
                <td>{b.grund}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
