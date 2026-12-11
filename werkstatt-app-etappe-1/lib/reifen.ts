import type { Reifensatz } from "@/lib/supabase";

export const SAISONS = [
  { wert: "sommer", label: "Sommerreifen" },
  { wert: "winter", label: "Winterreifen" },
  { wert: "ganzjahr", label: "Ganzjahresreifen" },
] as const;

export function saisonLabel(wert: string) {
  return SAISONS.find((s) => s.wert === wert)?.label ?? wert;
}

// Eingelagerte Sommerreifen: im Frühjahr (März bis Mai) sollen sie wieder aufs Auto.
// Eingelagerte Winterreifen: im Herbst (Oktober bis Dezember).
export function wechselFaellig(satz: Reifensatz, jetzt: Date = new Date()): string | null {
  if (satz.status !== "eingelagert") return null;
  const m = jetzt.getMonth();
  if (satz.saison === "sommer" && m >= 2 && m <= 4) return "Sommerreifen jetzt aufziehen";
  if (satz.saison === "winter" && m >= 9 && m <= 11) return "Winterreifen jetzt aufziehen";
  return null;
}

// Nummer so, dass tel: funktioniert (nur Ziffern und führendes +)
export function telefonLink(t: string | null): string | null {
  if (!t) return null;
  const n = t.trim().replace(/(?!^\+)[^\d]/g, "");
  return n.length >= 5 ? `tel:${n}` : null;
}

export function mailLink(m: string | null): string | null {
  if (!m) return null;
  const x = m.trim();
  return /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(x) ? `mailto:${x}` : null;
}
