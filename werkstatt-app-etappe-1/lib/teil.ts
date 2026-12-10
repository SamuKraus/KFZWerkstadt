import type { Teil } from "@/lib/supabase";

export type Treffer = { teil: Teil; grund: string };

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const nurZeichen = (s: string) => norm(s).replace(/ /g, "");

// Sucht Lagerteile, die dem eingegebenen Teil gleichen könnten:
//  - gleiche Artikelnummer (Leerzeichen, Striche und Groß-/Kleinschreibung egal)
//  - gleiche oder sehr ähnliche Bezeichnung (eine enthält die andere, oder alle Wörter der kürzeren stecken in der längeren)
export function findeAehnliche(teile: Teil[], bezeichnung: string, artikelnummer: string, ausser?: string): Treffer[] {
  const nr = nurZeichen(artikelnummer);
  const bez = norm(bezeichnung);
  const bezWorte = bez.split(" ").filter((w) => w.length > 1);
  const treffer: Treffer[] = [];
  for (const t of teile) {
    if (t.id === ausser) continue;
    if (nr.length >= 3 && t.artikelnummer && nurZeichen(t.artikelnummer) === nr) {
      treffer.push({ teil: t, grund: "gleiche Artikelnummer" });
      continue;
    }
    const tb = norm(t.bezeichnung);
    if (bez.length < 3 || !tb) continue;
    if (tb === bez) {
      treffer.push({ teil: t, grund: "gleiche Bezeichnung" });
      continue;
    }
    const tWorte = tb.split(" ").filter((w) => w.length > 1);
    const [kurz, lang] = bezWorte.length <= tWorte.length ? [bezWorte, tWorte] : [tWorte, bezWorte];
    const enthalten = (tb.includes(bez) || bez.includes(tb)) && Math.min(bez.length, tb.length) >= 4;
    const alleWorte = kurz.length >= 2 && kurz.every((w) => lang.includes(w));
    if (enthalten || alleWorte) treffer.push({ teil: t, grund: "ähnliche Bezeichnung" });
  }
  // Artikelnummer-Treffer zuerst
  return treffer.sort((a, b) => Number(b.grund === "gleiche Artikelnummer") - Number(a.grund === "gleiche Artikelnummer")).slice(0, 5);
}
