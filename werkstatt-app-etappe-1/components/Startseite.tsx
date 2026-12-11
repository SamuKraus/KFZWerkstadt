"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase, type Kunde, type Reifensatz, type Teil } from "@/lib/supabase";
import { datumKurz, statusInfo } from "@/lib/auftrag";
import { mengeText } from "@/lib/einheit";
import { tuevAnzeige, tuevStatus } from "@/lib/fahrzeug";
import { mailLink, saisonLabel, telefonLink, wechselFaellig } from "@/lib/reifen";

export type Seite = "start" | "auftraege" | "bestellungen" | "lager" | "kunden" | "reifen" | "preise";

type AuftragKurz = { id: string; nummer: number; kunde_id: string; fahrzeug_id: string | null; status: string; beschreibung: string; erstellt_am: string };
type BestellKurz = { id: string; nummer: number; haendler: string | null; status: string; erwartet_am: string | null; bestell_positionen: { id: string }[] };

const MAX = 6;

function Kontakt({ kunde }: { kunde?: Kunde }) {
  if (!kunde) return null;
  const tel = telefonLink(kunde.telefon);
  const mail = mailLink(kunde.email);
  if (!tel && !mail) return <span className="muted">Keine Telefonnummer oder E-Mail hinterlegt</span>;
  return (
    <span className="muted">
      {tel && <a href={tel}>{kunde.telefon}</a>}
      {tel && mail && " · "}
      {mail && <a href={mail}>{kunde.email}</a>}
    </span>
  );
}

function Block({
  titel,
  anzahl,
  warn,
  zeilen,
  leer,
  mehr,
  linkText,
  onLink,
}: {
  titel: string;
  anzahl: number;
  warn?: boolean;
  zeilen: ReactNode[];
  leer: string;
  mehr?: number;
  linkText: string;
  onLink: () => void;
}) {
  return (
    <section className="card" aria-label={titel}>
      <div className="spread">
        <h2 style={{ margin: 0, fontSize: 17 }}>{titel}</h2>
        <span className={`badge ${anzahl > 0 && warn ? "warn" : ""}`}>{anzahl}</span>
      </div>
      {zeilen.length === 0 && <div className="muted" style={{ marginTop: 8 }}>{leer}</div>}
      {zeilen.map((z, i) => (
        <div key={i} className="pos">{z}</div>
      ))}
      {mehr ? <div className="muted">… und {mehr} weitere</div> : null}
      <div style={{ marginTop: 8 }}>
        <button onClick={onLink}>{linkText}</button>
      </div>
    </section>
  );
}

export default function Startseite({ gehe }: { gehe: (s: Seite) => void }) {
  const [auftraege, setAuftraege] = useState<AuftragKurz[]>([]);
  const [teile, setTeile] = useState<Teil[]>([]);
  const [bestellungen, setBestellungen] = useState<BestellKurz[]>([]);
  const [kunden, setKunden] = useState<Kunde[]>([]);
  const [reifen, setReifen] = useState<Reifensatz[]>([]);
  const [ladefehler, setLadefehler] = useState("");
  const [geladen, setGeladen] = useState(false);

  const laden = useCallback(async () => {
    const [a, t, b, k, r] = await Promise.all([
      supabase.from("auftraege").select("id, nummer, kunde_id, fahrzeug_id, status, beschreibung, erstellt_am").in("status", ["offen", "in_arbeit"]).order("nummer", { ascending: false }),
      supabase.from("teile_mit_bestand").select("*").order("bezeichnung"),
      supabase.from("bestellungen").select("id, nummer, haendler, status, erwartet_am, bestell_positionen(id)").in("status", ["offen", "bestellt"]).order("nummer", { ascending: false }),
      supabase.from("kunden").select("*, fahrzeuge(*)").order("name"),
      supabase.from("reifensaetze").select("*").eq("status", "eingelagert"),
    ]);
    setGeladen(true);
    if (a.error || t.error || b.error || k.error || r.error) {
      setLadefehler("Die Startseite konnte nicht komplett geladen werden. Wurde das SQL-Skript für Etappe 5 (etappe5.sql) ausgeführt?");
    } else setLadefehler("");
    setAuftraege((a.data ?? []) as AuftragKurz[]);
    setTeile((t.data ?? []) as Teil[]);
    setBestellungen((b.data ?? []) as BestellKurz[]);
    setKunden((k.data ?? []) as Kunde[]);
    setReifen((r.data ?? []) as Reifensatz[]);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  const kundeById = useMemo(() => new Map(kunden.map((k) => [k.id, k])), [kunden]);
  const fzById = useMemo(() => new Map(kunden.flatMap((k) => k.fahrzeuge).map((f) => [f.id, f])), [kunden]);
  const kundeVonFz = useMemo(() => new Map(kunden.flatMap((k) => k.fahrzeuge.map((f) => [f.id, k] as const))), [kunden]);

  const heute = new Date();
  const heuteIso = `${heute.getFullYear()}-${String(heute.getMonth() + 1).padStart(2, "0")}-${String(heute.getDate()).padStart(2, "0")}`;

  const niedrig = teile.filter((t) => t.mindestbestand > 0 && t.bestand <= t.mindestbestand);
  const tuev = kunden
    .flatMap((k) => k.fahrzeuge.map((f) => ({ k, f, st: tuevStatus(f.tuev_faellig) })))
    .filter((x) => x.st === "ueberfaellig" || x.st === "bald")
    .sort((a, b) => (a.f.tuev_faellig ?? "").localeCompare(b.f.tuev_faellig ?? ""));
  const wechsel = reifen.filter((r) => wechselFaellig(r));
  const ueberfaellig = bestellungen.filter((b) => b.status === "bestellt" && b.erwartet_am && b.erwartet_am < heuteIso);

  const kacheln: { zahl: number; text: string; warn?: boolean; ziel: Seite }[] = [
    { zahl: auftraege.length, text: "Offene Aufträge", ziel: "auftraege" },
    { zahl: niedrig.length, text: "Teile fast leer", warn: true, ziel: "lager" },
    { zahl: bestellungen.length, text: "Bestellungen unterwegs", ziel: "bestellungen" },
    { zahl: tuev.length, text: "TÜV fällig", warn: true, ziel: "kunden" },
    { zahl: wechsel.length, text: "Reifenwechsel fällig", warn: true, ziel: "reifen" },
    { zahl: reifen.length, text: "Reifensätze im Lager", ziel: "reifen" },
  ];

  const mehr = (n: number) => Math.max(0, n - MAX);

  return (
    <div>
      <div className="topbar">
        <h1>Überblick</h1>
        <button onClick={laden}>Aktualisieren</button>
      </div>
      {ladefehler && <p className="error">{ladefehler}</p>}

      <div className="kacheln">
        {kacheln.map((x) => (
          <button key={x.text} className={`kachel ${x.warn && x.zahl > 0 ? "warn" : ""}`} onClick={() => gehe(x.ziel)}>
            <span className="kachel-zahl">{geladen ? x.zahl : "–"}</span>
            <span className="kachel-text">{x.text}</span>
          </button>
        ))}
      </div>

      <div className="grid" style={{ alignItems: "start" }}>
        <Block
          titel="Offene Aufträge"
          anzahl={auftraege.length}
          zeilen={auftraege.slice(0, MAX).map((a) => {
            const k = kundeById.get(a.kunde_id);
            const f = a.fahrzeug_id ? fzById.get(a.fahrzeug_id) : undefined;
            const st = statusInfo(a.status);
            return (
              <div key={a.id} style={{ flex: "1 1 200px" }}>
                <div>
                  <strong>Auftrag {a.nummer}</strong> <span className={`badge ${st.klasse}`}>{st.label}</span>
                </div>
                <div className="muted">{[k?.name, f?.kennzeichen].filter(Boolean).join(" · ")}</div>
                <div className="muted">{a.beschreibung.length > 70 ? `${a.beschreibung.slice(0, 70)} …` : a.beschreibung}</div>
              </div>
            );
          })}
          mehr={mehr(auftraege.length)}
          leer="Keine offenen Aufträge."
          linkText="Zu den Aufträgen"
          onLink={() => gehe("auftraege")}
        />

        <Block
          titel="Teile fast leer"
          anzahl={niedrig.length}
          warn
          zeilen={niedrig.slice(0, MAX).map((t) => (
            <div key={t.id} style={{ flex: "1 1 200px" }}>
              <strong>{t.bezeichnung}</strong>
              <div className="muted">{mengeText(t.bestand, t.einheit)} auf Lager, Mindestbestand {mengeText(t.mindestbestand, t.einheit)}</div>
            </div>
          ))}
          mehr={mehr(niedrig.length)}
          leer="Alle Teile sind ausreichend da."
          linkText="Zu den Bestellungen"
          onLink={() => gehe("bestellungen")}
        />

        <Block
          titel="Bestellungen unterwegs"
          anzahl={bestellungen.length}
          warn={ueberfaellig.length > 0}
          zeilen={bestellungen.slice(0, MAX).map((b) => {
            const spaet = b.status === "bestellt" && b.erwartet_am != null && b.erwartet_am < heuteIso;
            return (
              <div key={b.id} style={{ flex: "1 1 200px" }}>
                <div>
                  <strong>Bestellung {b.nummer}</strong> <span className={`badge ${b.status === "bestellt" ? "blau" : ""}`}>{b.status === "bestellt" ? "Bestellt" : "Wird gesammelt"}</span>
                  {spaet && <> <span className="badge rot">überfällig</span></>}
                </div>
                <div className="muted">
                  {[b.haendler, `${b.bestell_positionen.length} Position${b.bestell_positionen.length === 1 ? "" : "en"}`, b.erwartet_am && b.status === "bestellt" ? `erwartet bis ${datumKurz.format(new Date(`${b.erwartet_am}T12:00:00`))}` : ""].filter(Boolean).join(" · ")}
                </div>
              </div>
            );
          })}
          mehr={mehr(bestellungen.length)}
          leer="Keine offenen Bestellungen."
          linkText="Zu den Bestellungen"
          onLink={() => gehe("bestellungen")}
        />

        <Block
          titel="TÜV bald oder überfällig"
          anzahl={tuev.length}
          warn
          zeilen={tuev.slice(0, MAX).map(({ k, f, st }) => (
            <div key={f.id} style={{ flex: "1 1 200px" }}>
              <div>
                <strong>{f.kennzeichen}</strong> <span className={`badge ${st === "ueberfaellig" ? "rot" : "warn"}`}>{st === "ueberfaellig" ? "überfällig" : "bald"} · {tuevAnzeige(f.tuev_faellig)}</span>
              </div>
              <div className="muted">{[f.marke, f.modell].filter(Boolean).join(" ")} · {k.name}</div>
              <Kontakt kunde={k} />
            </div>
          ))}
          mehr={mehr(tuev.length)}
          leer="Kein TÜV in den nächsten 2 Monaten fällig."
          linkText="Zu Kunden und Fahrzeugen"
          onLink={() => gehe("kunden")}
        />

        <Block
          titel="Reifenwechsel fällig"
          anzahl={wechsel.length}
          warn
          zeilen={wechsel.slice(0, MAX).map((r) => {
            const k = kundeVonFz.get(r.fahrzeug_id);
            const f = fzById.get(r.fahrzeug_id);
            return (
              <div key={r.id} style={{ flex: "1 1 200px" }}>
                <div>
                  <strong>{f?.kennzeichen ?? "Fahrzeug"}</strong> <span className="badge warn">{wechselFaellig(r)}</span>
                </div>
                <div className="muted">{[k?.name, saisonLabel(r.saison), r.lagerplatz ? `Platz ${r.lagerplatz}` : ""].filter(Boolean).join(" · ")}</div>
                <Kontakt kunde={k} />
              </div>
            );
          })}
          mehr={mehr(wechsel.length)}
          leer="Aktuell steht kein Reifenwechsel an. Erinnerungen kommen im Frühjahr (März bis Mai) und im Herbst (Oktober bis Dezember)."
          linkText="Zum Reifenlager"
          onLink={() => gehe("reifen")}
        />
      </div>
    </div>
  );
}
