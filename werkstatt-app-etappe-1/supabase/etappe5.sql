-- Etappe 5: Preisliste (Leistungen), Leistungen im Auftrag, Reifenlager
-- Im Supabase-Projekt unter "SQL Editor" einfügen und ausführen (nach etappe4.sql).
-- Alle Preise sind Brutto-Endpreise (inkl. MwSt.).

create table public.leistungen (
  id uuid primary key default gen_random_uuid(),
  bezeichnung text not null check (char_length(btrim(bezeichnung)) > 0 and char_length(bezeichnung) <= 200),
  art text not null check (art in ('pauschal', 'stunde', 'stueck')),
  preis numeric(10,2) not null check (preis >= 0),
  notiz text check (notiz is null or char_length(notiz) <= 1000),
  aktiv boolean not null default true,
  erstellt_am timestamptz not null default now()
);

-- Leistungen im Auftrag: Name, Art und Preis werden festgehalten (Preisänderungen
-- in der Preisliste ändern bestehende Aufträge nicht). Der Preis ist frei änderbar.
create table public.auftrag_leistungen (
  id uuid primary key default gen_random_uuid(),
  auftrag_id uuid not null references public.auftraege(id) on delete cascade,
  leistung_id uuid references public.leistungen(id) on delete set null,
  bezeichnung text not null check (char_length(btrim(bezeichnung)) > 0 and char_length(bezeichnung) <= 200),
  art text not null check (art in ('pauschal', 'stunde', 'stueck')),
  menge numeric(8,2) not null check (menge > 0 and menge <= 10000),
  preis numeric(10,2) not null check (preis >= 0),
  erstellt_am timestamptz not null default now(),
  erstellt_von uuid default auth.uid()
);
create index auftrag_leistungen_auftrag_idx on public.auftrag_leistungen(auftrag_id);

-- Reifenlager
create table public.reifensaetze (
  id uuid primary key default gen_random_uuid(),
  fahrzeug_id uuid not null references public.fahrzeuge(id) on delete cascade,
  saison text not null check (saison in ('sommer', 'winter', 'ganzjahr')),
  groesse text check (groesse is null or char_length(groesse) <= 60),
  lagerplatz text check (lagerplatz is null or char_length(lagerplatz) <= 100),
  profiltiefe_mm numeric(3,1) check (profiltiefe_mm is null or (profiltiefe_mm >= 0 and profiltiefe_mm <= 15)),
  zustand text check (zustand is null or char_length(zustand) <= 500),
  preis numeric(10,2) not null default 0 check (preis >= 0),
  eingelagert_am date not null default current_date,
  status text not null default 'eingelagert' check (status in ('eingelagert', 'ausgegeben')),
  ausgegeben_am date,
  erstellt_am timestamptz not null default now(),
  erstellt_von uuid default auth.uid(),
  check ((status = 'ausgegeben') = (ausgegeben_am is not null))
);
create index reifensaetze_fahrzeug_idx on public.reifensaetze(fahrzeug_id);

alter table public.leistungen enable row level security;
alter table public.auftrag_leistungen enable row level security;
alter table public.reifensaetze enable row level security;

create policy "leistungen nur angemeldet" on public.leistungen for all to authenticated using (true) with check (true);
create policy "auftrag_leistungen nur angemeldet" on public.auftrag_leistungen for all to authenticated using (true) with check (true);
create policy "reifensaetze nur angemeldet" on public.reifensaetze for all to authenticated using (true) with check (true);

revoke all on public.leistungen, public.auftrag_leistungen, public.reifensaetze from anon, authenticated;
grant select, insert, update, delete on public.leistungen to authenticated;
grant select, insert, update, delete on public.auftrag_leistungen to authenticated;
grant select, insert, update, delete on public.reifensaetze to authenticated;
