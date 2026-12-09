"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase, type Bestellung, type Kunde, type Teil, type VorschlagIgnoriert } from "@/lib/supabase";
import { BESTELL_STATUS } from "@/lib/auftrag";
import { berechneVorschlaege } from "@/lib/bestellung";
import BestellungFormular from "@/components/BestellungFormular";
import BestellungKarte from "@/components/BestellungKarte";
import Bestellvorschlaege from "@/components/Bestellvorschlaege";
import type { AuftragOption } from "@/components/BestellPositionFormular";

type AuftragKurz = { id: string; nummer: number; kunde_id: string; fahrzeug_id: string | null; status: string; beschreibung: string };

export default function Bestellungen() {
  const [bestellungen, setBestellungen] = useState<Bestellung[]>([]);
  const [teile, setTeile] = useState<Teil[]>([]);
  const [auftraege, setAuftraege] = useState<AuftragKurz[]>([]);
  const [kunden, setKunden] = useState<Kunde[]>([]);
  const [ignoriert, setIgnoriert] = useState<VorschlagIgnoriert[]>([]);
  const [suche, setSuche] = useState("");
  const [filter, setFilter] = useState("aktiv");
  const [zeigeForm, setZeigeForm] = useState(false);
  const [ladefehler, setLadefehler] = useState("");
  const [geladen, setGeladen] = useState(false);
  const [meldung, setMeldung] = useState("");

  const laden = useCallback(async () => {
    const [b, t, a, k, i] = await Promise.all([
      supabase.from("bestellungen").select("*, bestell_positionen(*)").order("nummer", { ascending: false }),
      supabase.from("teile_mit_bestand").select("*").order("bezeichnung"),
      supabase.from("auftraege").select("id, nummer, kunde_id, fahrzeug_id, status, beschreibung").order("nummer", { ascending: false }),
      supabase.from("kunden").select("*, fahrzeuge(*)").order("name"),
      supabase.from("bestellvorschlag_ignoriert").select("teil_id, bestand"),
    ]);
    setGeladen(true);
    if (b.error || t.error || a.error || k.error || i.error) {
      setLadefehler("Bestellungen konnten nicht geladen werden. Wurde das SQL-Skript für Etappe 4 (etappe4.sql) ausgeführt?");
      return;
    }
    setLadefehler("");
    setBestellungen((b.data ?? []) as Bestellung[]);
    setTeile((t.data ?? []) as Teil[]);
    setAuftraege((a.data ?? []) as AuftragKurz[]);
    setKunden((k.data ?? []) as Kunde[]);
    setIgnoriert((i.data ?? []) as VorschlagIgnoriert[]);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  const auftragNr = useMemo(() => new Map(auftraege.map((a) => [a.id, a.nummer])), [auftraege]);

  const auftragOptionen: AuftragOption[] = useMemo(() => {
    const kundeById = new Map(kunden.map((k) => [k.id, k]));
    const fz = new Map(kunden.flatMap((k) => k.fahrzeuge).map((f) => [f.id, f]));
    return auftraege
      .filter((a) => a.status === "offen" || a.status === "in_arbeit")
      .map((a) => {
        const k = kundeById.get(a.kunde_id);
        const f = a.fahrzeug_id ? fz.get(a.fahrzeug_id) : undefined;
        return { id: a.id, label: `Auftrag ${a.nummer}${k ? ` – ${k.name}` : ""}${f ? ` – ${f.kennzeichen}` : ""}` };
      });
  }, [auftraege, kunden]);

  const { aktiv, ignorierte } = useMemo(() => berechneVorschlaege(teile, bestellungen, ignoriert), [teile, bestellungen, ignoriert]);

  const gefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return bestellungen.filter((b) => {
      if (filter === "aktiv" && !["offen", "bestellt"].includes(b.status)) return false;
      if (filter !== "aktiv" && filter !== "alle" && b.status !== filter) return false;
      if (!s) return true;
      const text = [String(b.nummer), b.haendler, b.extern_nummer, b.notiz, ...b.bestell_positionen.map((p) => p.bezeichnung)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(s);
    });
  }, [bestellungen, suche, filter]);

  return (
    <div>
      <div className="topbar">
        <h1>Bestellungen</h1>
        <button className="primary" onClick={() => setZeigeForm(!zeigeForm)}>
          {zeigeForm ? "Abbrechen" : "Neue Bestellung"}
        </button>
      </div>

      {zeigeForm && (
        <BestellungFormular
          onAbbrechen={() => setZeigeForm(false)}
          onFertig={async () => {
            setZeigeForm(false);
            setFilter((f) => (f === "aktiv" || f === "alle" || f === "offen" ? f : "aktiv"));
            await laden();
          }}
        />
      )}

      {meldung && (
        <div className="card spread" role="status">
          <span>{meldung}</span>
          <button onClick={() => setMeldung("")}>OK</button>
        </div>
      )}

      {!ladefehler && <Bestellvorschlaege aktiv={aktiv} ignorierte={ignorierte} bestellungen={bestellungen} onChange={laden} />}

      <div className="card">
        <div className="grid">
          <div>
            <label htmlFor="be-suche">Suchen</label>
            <input id="be-suche" placeholder="Nummer, Händler, Teil …" value={suche} onChange={(e) => setSuche(e.target.value)} />
          </div>
          <div>
            <label htmlFor="be-filter">Anzeigen</label>
            <select id="be-filter" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="aktiv">Offene und bestellte</option>
              <option value="alle">Alle Bestellungen</option>
              {BESTELL_STATUS.map((s) => (
                <option key={s.wert} value={s.wert}>Nur: {s.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {ladefehler && <p className="error">{ladefehler}</p>}

      {geladen && !ladefehler && bestellungen.length === 0 && (
        <div className="card muted">Noch keine Bestellungen. Lege oben die erste an oder nimm einen Vorschlag.</div>
      )}

      {gefiltert.map((b) => (
        <BestellungKarte key={b.id} bestellung={b} teile={teile} auftraege={auftragOptionen} auftragNr={auftragNr} onChange={laden} onMeldung={setMeldung} />
      ))}

      {bestellungen.length > 0 && gefiltert.length === 0 && <div className="card muted">Nichts gefunden.</div>}
    </div>
  );
}
