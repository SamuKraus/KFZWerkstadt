-- Etappe 2: Kunden und Fahrzeuge
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und mit "Run" ausführen.
-- Das Skript aus Etappe 1 (schema.sql) muss schon gelaufen sein.

create table if not exists public.kunden (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  firma text,
  adresse text,
  telefon text,
  email text,
  notiz text,
  erstellt_am timestamptz not null default now()
);

create table if not exists public.fahrzeuge (
  id uuid primary key default gen_random_uuid(),
  kunde_id uuid not null references public.kunden(id) on delete cascade,
  kennzeichen text not null,
  marke text,
  modell text,
  baujahr integer check (baujahr is null or (baujahr between 1900 and 2100)),
  hsn text check (hsn is null or char_length(hsn) = 4),
  tsn text check (tsn is null or char_length(tsn) = 3),
  fin text check (fin is null or char_length(fin) = 17),
  -- TÜV-Termin: es zählt nur Monat und Jahr, gespeichert wird der 1. des Monats
  tuev_faellig date,
  notiz text,
  erstellt_am timestamptz not null default now()
);

create index if not exists fahrzeuge_kunde_idx on public.fahrzeuge(kunde_id);
create index if not exists fahrzeuge_kennzeichen_idx on public.fahrzeuge(kennzeichen);

alter table public.kunden enable row level security;
alter table public.fahrzeuge enable row level security;

drop policy if exists "kunden nur angemeldet" on public.kunden;
create policy "kunden nur angemeldet" on public.kunden
  for all to authenticated using (true) with check (true);

drop policy if exists "fahrzeuge nur angemeldet" on public.fahrzeuge;
create policy "fahrzeuge nur angemeldet" on public.fahrzeuge
  for all to authenticated using (true) with check (true);

-- Löschen: Beim Löschen eines Kunden werden seine Fahrzeuge mitgelöscht (siehe unten).
-- Sobald es Aufträge und Rechnungen gibt, verhindern diese das Löschen von Kunden/Fahrzeugen.

-- Zugriffsrechte: Ohne diese Zeilen bekommt die App den Fehler 403.
revoke all on public.kunden, public.fahrzeuge from anon, authenticated;
grant select, insert, update, delete on public.kunden to authenticated;
grant select, insert, update, delete on public.fahrzeuge to authenticated;

-- Reifengrößen (Sommer und Winter) pro Fahrzeug
alter table public.fahrzeuge add column if not exists reifen_sommer text check (reifen_sommer is null or char_length(reifen_sommer) <= 60);
alter table public.fahrzeuge add column if not exists reifen_winter text check (reifen_winter is null or char_length(reifen_winter) <= 60);
