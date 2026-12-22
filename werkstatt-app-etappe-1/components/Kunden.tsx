"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase, type Kunde } from "@/lib/supabase";
import { tuevStatus } from "@/lib/fahrzeug";
import KundeFormular from "@/components/KundeFormular";
import KundeKarte from "@/components/KundeKarte";

export default function Kunden({ zumAuftrag }: { zumAuftrag: (id: string) => void }) {
  const [kunden, setKunden] = useState<Kunde[]>([]);
  const [suche, setSuche] = useState("");
  const [nurTuev, setNurTuev] = useState(false);
  const [zeigeForm, setZeigeForm] = useState(false);
  const [ladefehler, setLadefehler] = useState("");
  const [geladen, setGeladen] = useState(false);

  const laden = useCallback(async () => {
    const { data, error } = await supabase
      .from("kunden")
      .select("*, fahrzeuge(*)")
      .order("name");
    setGeladen(true);
    if (error) {
      setLadefehler("Kunden konnten nicht geladen werden. Wurde das SQL-Skript für Etappe 2 (etappe2.sql) ausgeführt?");
      return;
    }
    setLadefehler("");
    setKunden((data ?? []) as Kunde[]);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  const gefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return kunden.filter((k) => {
      if (nurTuev && !k.fahrzeuge.some((f) => ["bald", "ueberfaellig"].includes(tuevStatus(f.tuev_faellig)))) {
        return false;
      }
      if (!s) return true;
      const text = [
        k.name, k.firma, k.telefon, k.email, k.adresse,
        ...k.fahrzeuge.flatMap((f) => [f.kennzeichen, f.marke, f.modell, f.fin, f.reifen_sommer, f.reifen_winter]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(s);
    });
  }, [kunden, suche, nurTuev]);

  const anzahlTuev = kunden.reduce(
    (n, k) => n + k.fahrzeuge.filter((f) => ["bald", "ueberfaellig"].includes(tuevStatus(f.tuev_faellig))).length,
    0
  );

  return (
    <div>
      <div className="topbar">
        <h1>Kunden und Fahrzeuge</h1>
        <button className="primary" onClick={() => setZeigeForm(!zeigeForm)}>
          {zeigeForm ? "Abbrechen" : "Neuer Kunde"}
        </button>
      </div>

      {zeigeForm && (
        <KundeFormular
          onAbbrechen={() => setZeigeForm(false)}
          onFertig={() => {
            setZeigeForm(false);
            laden();
          }}
        />
      )}

      <div className="card">
        <div className="grid">
          <div>
            <label htmlFor="k-suche">Suchen</label>
            <input
              id="k-suche"
              placeholder="Name, Kennzeichen, Telefon, Marke, Reifengröße …"
              value={suche}
              onChange={(e) => setSuche(e.target.value)}
            />
          </div>
          <div style={{ alignSelf: "end" }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--text)", marginBottom: 0 }}>
              <input
                type="checkbox"
                style={{ width: "auto" }}
                checked={nurTuev}
                onChange={(e) => setNurTuev(e.target.checked)}
              />
              TÜV bald fällig oder überfällig
              {anzahlTuev > 0 && <span className="badge warn">{anzahlTuev}</span>}
            </label>
          </div>
        </div>
      </div>

      {ladefehler && <p className="error">{ladefehler}</p>}

      {geladen && !ladefehler && kunden.length === 0 && (
        <div className="card muted">Noch keine Kunden. Lege oben den ersten Kunden an.</div>
      )}

      {gefiltert.map((k) => (
        <KundeKarte key={k.id} kunde={k} onChange={laden} zumAuftrag={zumAuftrag} />
      ))}

      {kunden.length > 0 && gefiltert.length === 0 && <div className="card muted">Nichts gefunden.</div>}
    </div>
  );
}
