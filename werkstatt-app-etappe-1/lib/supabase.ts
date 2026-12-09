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

export type Bewegung = {
  id: string;
  menge: number;
  grund: string | null;
  erstellt_am: string;
};
