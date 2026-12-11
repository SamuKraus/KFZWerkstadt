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
  kategorie_id: string | null;
  einheit: string;
  gebindegroesse: number | null;
};

export type Kategorie = { id: string; name: string };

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

export type AuftragTeil = {
  id: string;
  auftrag_id: string;
  teil_id: string | null;
  aus_lager: boolean;
  bezeichnung: string;
  artikelnummer: string | null;
  menge: number;
  einkaufspreis: number;
};

export type Leistung = {
  id: string;
  bezeichnung: string;
  art: string;
  preis: number;
  notiz: string | null;
  aktiv: boolean;
};

export type AuftragLeistung = {
  id: string;
  auftrag_id: string;
  leistung_id: string | null;
  bezeichnung: string;
  art: string;
  menge: number;
  preis: number;
  erstellt_am: string;
};

export type Reifensatz = {
  id: string;
  fahrzeug_id: string;
  saison: string;
  groesse: string | null;
  lagerplatz: string | null;
  profiltiefe_mm: number | null;
  zustand: string | null;
  preis: number;
  eingelagert_am: string;
  status: string;
  ausgegeben_am: string | null;
};

export type Auftrag = {
  id: string;
  nummer: number;
  kunde_id: string;
  fahrzeug_id: string | null;
  beschreibung: string;
  km_stand: number | null;
  status: string;
  erstellt_am: string;
  auftrag_teile: AuftragTeil[];
  auftrag_leistungen: AuftragLeistung[];
};

export type Bewegung = {
  id: string;
  menge: number;
  grund: string | null;
  erstellt_am: string;
};

export type BestellPosition = {
  id: string;
  bestellung_id: string;
  teil_id: string | null;
  auftrag_id: string | null;
  bezeichnung: string;
  artikelnummer: string | null;
  menge: number;
  einheit: string;
  einkaufspreis: number;
  link: string | null;
  erstellt_am: string;
};

export type Bestellung = {
  id: string;
  nummer: number;
  haendler: string | null;
  haendler_link: string | null;
  extern_nummer: string | null;
  status: string;
  bestellt_am: string | null;
  erwartet_am: string | null;
  geliefert_am: string | null;
  notiz: string | null;
  erstellt_am: string;
  bestell_positionen: BestellPosition[];
};

export type VorschlagIgnoriert = { teil_id: string; bestand: number };
