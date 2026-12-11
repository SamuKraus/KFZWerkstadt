import type { Bestellung, Teil, VorschlagIgnoriert } from "@/lib/supabase";

export type Vorschlag = { teil: Teil; menge: number; schonBestellt: number };

// Teile, die den Mindestbestand erreicht oder unterschritten haben.
// Schon bestellte Mengen (offene/bestellte Bestellungen fürs Lager) werden abgezogen.
export function berechneVorschlaege(
  teile: Teil[],
  bestellungen: Bestellung[],
  ignoriert: VorschlagIgnoriert[]
): { aktiv: Vorschlag[]; ignorierte: Vorschlag[] } {
  const bestellt = new Map<string, number>();
  for (const b of bestellungen) {
    if (b.status !== "offen" && b.status !== "bestellt") continue;
    for (const p of b.bestell_positionen) {
      if (p.teil_id && !p.auftrag_id) bestellt.set(p.teil_id, (bestellt.get(p.teil_id) ?? 0) + p.menge);
    }
  }
  const ign = new Map(ignoriert.map((i) => [i.teil_id, i.bestand]));
  const aktiv: Vorschlag[] = [];
  const ignorierte: Vorschlag[] = [];
  for (const t of teile) {
    if (t.mindestbestand <= 0 || t.bestand > t.mindestbestand) continue;
    const schon = bestellt.get(t.id) ?? 0;
    const ziel = t.mindestbestand * 2;
    const menge = Math.round((ziel - t.bestand - schon) * 1000) / 1000;
    if (menge <= 0) continue;
    const v = { teil: t, menge, schonBestellt: schon };
    const merk = ign.get(t.id);
    // ignoriert bleibt es, solange der Bestand nicht weiter gesunken ist
    if (merk !== undefined && t.bestand >= merk) ignorierte.push(v);
    else aktiv.push(v);
  }
  const nachName = (a: Vorschlag, b: Vorschlag) => a.teil.bezeichnung.localeCompare(b.teil.bezeichnung);
  return { aktiv: aktiv.sort(nachName), ignorierte: ignorierte.sort(nachName) };
}
