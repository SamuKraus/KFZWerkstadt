"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase, type Leistung, type Auftrag, type Kunde, type Teil } from "@/lib/supabase";
import { STATUS } from "@/lib/auftrag";
import AuftragFormular from "@/components/AuftragFormular";
import AuftragKarte from "@/components/AuftragKarte";

export default function Auftraege({ fokusId, onFokusErledigt }: { fokusId?: string | null; onFokusErledigt?: () => void }) {
  const [auftraege, setAuftraege] = useState<Auftrag[]>([]);
  const [kunden, setKunden] = useState<Kunde[]>([]);
  const [lagerTeile, setLagerTeile] = useState<Teil[]>([]);
  const [leistungen, setLeistungen] = useState<Leistung[]>([]);
  const [suche, setSuche] = useState("");
  const [filter, setFilter] = useState("aktiv");
  const [zeigeForm, setZeigeForm] = useState(false);
  const [neuId, setNeuId] = useState<string | null>(null);
  const [ladefehler, setLadefehler] = useState("");
  const [geladen, setGeladen] = useState(false);
  const [hervor, setHervor] = useState<string | null>(null);

  const laden = useCallback(async () => {
    const [a, k, t, l] = await Promise.all([
      supabase.from("auftraege").select("*, auftrag_teile(*), auftrag_leistungen(*)").order("nummer", { ascending: false }),
      supabase.from("kunden").select("*, fahrzeuge(*)").order("name"),
      supabase.from("teile_mit_bestand").select("*").order("bezeichnung"),
      supabase.from("leistungen").select("*").eq("aktiv", true).order("bezeichnung"),
    ]);
    setGeladen(true);
    if (a.error || k.error || t.error || l.error) {
      setLadefehler("Aufträge konnten nicht geladen werden. Wurde das SQL-Skript für Etappe 5 (etappe5.sql) ausgeführt?");
      return;
    }
    setLadefehler("");
    setAuftraege((a.data ?? []) as Auftrag[]);
    setLeistungen((l.data ?? []) as Leistung[]);
    setKunden((k.data ?? []) as Kunde[]);
    setLagerTeile((t.data ?? []) as Teil[]);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  // Sprung aus der Fahrzeug-Historie: Filter zurücksetzen, zum Auftrag scrollen und kurz hervorheben
  useEffect(() => {
    if (!fokusId || !geladen) return;
    setFilter("alle");
    setSuche("");
    setZeigeForm(false);
    setHervor(fokusId);
    onFokusErledigt?.();
  }, [fokusId, geladen, onFokusErledigt]);

  useEffect(() => {
    if (!hervor) return;
    const a = auftraege.find((x) => x.id === hervor);
    if (!a) return;
    const t1 = setTimeout(() => document.getElementById(`auftrag-${a.nummer}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    const t2 = setTimeout(() => setHervor(null), 4000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [hervor, auftraege]);

  const kundeById = useMemo(() => new Map(kunden.map((k) => [k.id, k])), [kunden]);
  const fahrzeugById = useMemo(
    () => new Map(kunden.flatMap((k) => k.fahrzeuge).map((f) => [f.id, f])),
    [kunden]
  );

  const gefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return auftraege.filter((a) => {
      if (filter === "aktiv" && !["offen", "in_arbeit"].includes(a.status)) return false;
      if (filter !== "aktiv" && filter !== "alle" && a.status !== filter) return false;
      if (!s) return true;
      const k = kundeById.get(a.kunde_id);
      const f = a.fahrzeug_id ? fahrzeugById.get(a.fahrzeug_id) : undefined;
      const text = [
        String(a.nummer), a.beschreibung, k?.name, k?.firma, f?.kennzeichen, f?.marke, f?.modell,
        ...a.auftrag_teile.map((p) => p.bezeichnung),
        ...(a.auftrag_leistungen ?? []).map((p) => p.bezeichnung),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(s);
    });
  }, [auftraege, suche, filter, kundeById, fahrzeugById]);

  return (
    <div>
      <div className="topbar">
        <h1>Aufträge</h1>
        <button className="primary" onClick={() => setZeigeForm(!zeigeForm)}>
          {zeigeForm ? "Abbrechen" : "Neuer Auftrag"}
        </button>
      </div>

      {zeigeForm && (
        <AuftragFormular
          kunden={kunden}
          onAbbrechen={() => setZeigeForm(false)}
          onFertig={async (id) => {
            setZeigeForm(false);
            setNeuId(id);
            setFilter((f) => (f === "aktiv" || f === "alle" || f === "offen" ? f : "aktiv"));
            await laden();
          }}
        />
      )}

      <div className="card">
        <div className="grid">
          <div>
            <label htmlFor="au-suche">Suchen</label>
            <input
              id="au-suche"
              placeholder="Nummer, Kunde, Kennzeichen, Text, Teil …"
              value={suche}
              onChange={(e) => setSuche(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="au-filter">Anzeigen</label>
            <select id="au-filter" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="aktiv">Offene und laufende Aufträge</option>
              <option value="alle">Alle Aufträge</option>
              {STATUS.map((s) => (
                <option key={s.wert} value={s.wert}>Nur: {s.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {ladefehler && <p className="error">{ladefehler}</p>}

      {geladen && !ladefehler && auftraege.length === 0 && (
        <div className="card muted">
          Noch keine Aufträge. {kunden.length === 0 ? "Lege zuerst im Reiter „Kunden und Fahrzeuge“ einen Kunden an." : "Lege oben den ersten Auftrag an."}
        </div>
      )}

      {gefiltert.map((a) => (
        <AuftragKarte
          key={a.id}
          auftrag={a}
          kunde={kundeById.get(a.kunde_id)}
          fahrzeug={a.fahrzeug_id ? fahrzeugById.get(a.fahrzeug_id) : undefined}
          kunden={kunden}
          lagerTeile={lagerTeile}
          leistungen={leistungen}
          startMitTeil={a.id === neuId}
          hervorgehoben={a.id === hervor}
          onChange={laden}
        />
      ))}

      {auftraege.length > 0 && gefiltert.length === 0 && <div className="card muted">Nichts gefunden.</div>}
    </div>
  );
}
