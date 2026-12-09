export type TuevStatus = "ueberfaellig" | "bald" | "ok" | "keiner";

// tuev: "YYYY-MM-DD" (1. des Monats). Der TÜV gilt bis Ende des angegebenen Monats.
export function tuevStatus(tuev: string | null, jetzt: Date = new Date()): TuevStatus {
  if (!tuev) return "keiner";
  const [j, m] = tuev.split("-").map(Number);
  if (!j || !m) return "keiner";
  const diff = j * 12 + m - (jetzt.getFullYear() * 12 + jetzt.getMonth() + 1);
  if (diff < 0) return "ueberfaellig";
  if (diff <= 2) return "bald";
  return "ok";
}

export function tuevAnzeige(tuev: string | null): string {
  if (!tuev) return "";
  const [j, m] = tuev.split("-");
  return `${m}/${j}`;
}

// <input type="month"> liefert "2027-03", die Datenbank erwartet "2027-03-01"
export function monatZuDatum(monat: string): string | null {
  return /^\d{4}-\d{2}$/.test(monat) ? `${monat}-01` : null;
}

export function datumZuMonat(datum: string | null): string {
  return datum ? datum.slice(0, 7) : "";
}

export function pruefeFahrzeug(f: {
  kennzeichen: string;
  hsn: string;
  tsn: string;
  fin: string;
  baujahr: string;
}): string | null {
  if (!f.kennzeichen.trim()) return "Bitte ein Kennzeichen eintragen.";
  if (f.hsn && !/^[0-9A-Za-z]{4}$/.test(f.hsn)) return "Die HSN hat 4 Zeichen (Feld 2.1 im Fahrzeugschein).";
  if (f.tsn && !/^[0-9A-Za-z]{3}$/.test(f.tsn)) return "Die TSN hat 3 Zeichen (Feld 2.2 im Fahrzeugschein).";
  if (f.fin && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(f.fin)) {
    return "Die Fahrgestellnummer hat 17 Zeichen und enthält kein I, O oder Q.";
  }
  if (f.baujahr) {
    const b = Number(f.baujahr);
    if (!Number.isInteger(b) || b < 1900 || b > 2100) return "Bitte ein gültiges Baujahr eintragen.";
  }
  return null;
}
