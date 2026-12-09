import type { AuftragTeil } from "@/lib/supabase";

export const STATUS = [
  { wert: "offen", label: "Offen", klasse: "" },
  { wert: "in_arbeit", label: "In Arbeit", klasse: "blau" },
  { wert: "abgeschlossen", label: "Abgeschlossen", klasse: "ok" },
  { wert: "bezahlt", label: "Bezahlt", klasse: "ok" },
] as const;

export type StatusWert = (typeof STATUS)[number]["wert"];

export function statusInfo(wert: string) {
  return STATUS.find((s) => s.wert === wert) ?? STATUS[0];
}

export const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
export const datumKurz = new Intl.DateTimeFormat("de-DE", { dateStyle: "short" });

// "39,90", "39.9", "40" und "1.234,50" werden verstanden, alles andere ergibt null
export function parseBetrag(roh: string): number | null {
  const t = roh.trim().replace(/\s/g, "").replace(/€/g, "");
  if (/^\d+([.,]\d{1,2})?$/.test(t)) return Number(t.replace(",", "."));
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) return Number(t.replace(/\./g, "").replace(",", "."));
  return null;
}

export function summeMaterial(teile: AuftragTeil[]): number {
  return Math.round(teile.reduce((s, t) => s + t.menge * t.einkaufspreis, 0) * 100) / 100;
}
