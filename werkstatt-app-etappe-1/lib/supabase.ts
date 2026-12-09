import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const konfiguriert = Boolean(url && key);

export const supabase = createClient(
  url || "https://platzhalter.supabase.co",
  key || "platzhalter"
);

export type Teil = {
  id: string;
  artikelnummer: string | null;
  bezeichnung: string;
  bezugsquelle_name: string | null;
  bezugsquelle_link: string | null;
  einkaufspreis: number;
  mindestbestand: number;
  notiz: string | null;
  bestand: number;
};

export type Fahrzeug = {
  id: string;
  kunde_id: string;
  kennzeichen: string;
  marke: string | null;
  modell: string | null;
  baujahr: number | null;
  hsn: string | null;
  tsn: string | null;
  fin: string | null;
  tuev_faellig: string | null;
  reifen_sommer: string | null;
  reifen_winter: string | null;
  notiz: string | null;
};

export type Kunde = {
  id: string;
  name: string;
  firma: string | null;
  adresse: string | null;
  telefon: string | null;
  email: string | null;
  notiz: string | null;
  fahrzeuge: Fahrzeug[];
};

export type Bewegung = {
  id: string;
  menge: number;
  grund: string | null;
  erstellt_am: string;
};
