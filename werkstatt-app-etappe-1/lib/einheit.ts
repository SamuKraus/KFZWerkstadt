// Einheiten im Lager: Stück muss ganzzahlig sein, alle anderen dürfen Nachkommastellen haben.
export const EINHEITEN = ["Stück", "Liter", "Gramm", "Kilogramm", "Meter"] as const;

const KURZ: Record<string, string> = { Stück: "Stk.", Liter: "l", Gramm: "g", Kilogramm: "kg", Meter: "m" };

export const kurzEinheit = (e: string) => KURZ[e] ?? e;

const mf = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 3 });
export const euroPreis = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const zahlText = (n: number) => mf.format(n);

// 12 Stk. · 2,5 l · 1.500 g
export function mengeText(n: number, einheit: string = "Stück") {
  return `${mf.format(n)} ${kurzEinheit(einheit)}`;
}

// "1,5" oder "1.5" → 1.5. Stück nur ganze Zahlen, sonst bis 3 Nachkommastellen. Muss größer als 0 sein.
export function parseMengeEinheit(roh: string, einheit: string = "Stück"): number | null {
  const t = roh.trim().replace(",", ".");
  const regel = einheit === "Stück" ? /^\d+$/ : /^\d+(\.\d{1,3})?$/;
  if (!regel.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= 1000000 ? n : null;
}

// Mindestbestand: wie eine Menge, aber 0 ist erlaubt
export function parseMengeOhneNull(roh: string, einheit: string = "Stück"): number | null {
  const t = roh.trim() === "" ? "0" : roh;
  if (/^0([.,]0+)?$/.test(t.trim())) return 0;
  return parseMengeEinheit(t, einheit);
}

// Preis bis 4 Nachkommastellen: "39,90", "0,0125", "1.234,5"
export function parsePreis4(roh: string): number | null {
  const t = roh.trim().replace(/\s/g, "").replace(/€/g, "");
  if (/^\d+([.,]\d{1,4})?$/.test(t)) return Number(t.replace(",", "."));
  if (/^\d{1,3}(\.\d{3})+(,\d{1,4})?$/.test(t)) return Number(t.replace(/\./g, "").replace(",", "."));
  return null;
}

// Aus Gebindepreis und Gebindegröße den Preis pro Einheit berechnen.
// gebinde leer = Preis gilt schon pro Einheit.
export function preisProEinheit(einheit: string, preisRoh: string, gebindeRoh: string): { preis: number | null; gebinde: number | null; fehler?: string } {
  const p = parsePreis4(preisRoh);
  if (p === null) return { preis: null, gebinde: null, fehler: "Bitte einen Preis wie 39,90 eintragen." };
  if (einheit === "Stück" || !gebindeRoh.trim()) return { preis: p, gebinde: null };
  const g = parseMengeEinheit(gebindeRoh, einheit);
  if (g === null) return { preis: null, gebinde: null, fehler: "Bitte die Gebindegröße als Zahl größer als 0 eintragen, zum Beispiel 5." };
  return { preis: Math.round((p / g) * 10000) / 10000, gebinde: g };
}

// Für das Bearbeiten: Preis des Gebindes (oder pro Einheit, wenn es kein Gebinde gibt) als Text
export function preisFeldText(einkaufspreis: number, gebinde: number | null): string {
  const v = gebinde ? Math.round(einkaufspreis * gebinde * 100) / 100 : einkaufspreis;
  return String(v).replace(".", ",");
}
