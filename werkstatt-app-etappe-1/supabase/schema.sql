-- Etappe 1: Lager
-- Dieses Skript im Supabase-Dashboard unter "SQL Editor" einfügen und ausführen.

create table if not exists public.teile (
  id uuid primary key default gen_random_uuid(),
  artikelnummer text,
  bezeichnung text not null,
  bezugsquelle_name text,
  bezugsquelle_link text,
  einkaufspreis numeric(10,2) not null default 0,
  mindestbestand integer not null default 0,
  notiz text,
  erstellt_am timestamptz not null default now()
);

create table if not exists public.lagerbewegungen (
  id uuid primary key default gen_random_uuid(),
  teil_id uuid not null references public.teile(id) on delete cascade,
  -- positiv = Zugang, negativ = Abgang
  menge integer not null check (menge <> 0),
  grund text,
  auftrag_id uuid,
  erstellt_von uuid default auth.uid(),
  erstellt_am timestamptz not null default now()
);

create index if not exists lagerbewegungen_teil_idx on public.lagerbewegungen(teil_id);

-- Bestand wird immer aus den Bewegungen berechnet
create or replace view public.teile_mit_bestand
with (security_invoker = true) as
select
  t.*,
  coalesce(sum(l.menge), 0)::integer as bestand
from public.teile t
left join public.lagerbewegungen l on l.teil_id = t.id
group by t.id;

-- Zugriffsschutz: nur angemeldete Personen
alter table public.teile enable row level security;
alter table public.lagerbewegungen enable row level security;

drop policy if exists "teile nur angemeldet" on public.teile;
create policy "teile nur angemeldet" on public.teile
  for all to authenticated using (true) with check (true);

drop policy if exists "lagerbewegungen lesen" on public.lagerbewegungen;
create policy "lagerbewegungen lesen" on public.lagerbewegungen
  for select to authenticated using (true);

drop policy if exists "lagerbewegungen anlegen" on public.lagerbewegungen;
create policy "lagerbewegungen anlegen" on public.lagerbewegungen
  for insert to authenticated with check (true);

-- Einzelne Bewegungen werden nicht verändert oder gelöscht (Nachvollziehbarkeit).
-- Fehler korrigiert man mit einer Gegenbuchung. Nur beim Löschen eines ganzen Teils
-- werden seine Bewegungen mitgelöscht.

-- Zugriffsrechte: Ohne diese Zeilen bekommt die App den Fehler 403.
-- Nicht angemeldete Besucher bekommen nichts, angemeldete nur das Nötige (kein Löschen).
revoke all on public.teile, public.lagerbewegungen, public.teile_mit_bestand from anon, authenticated;
grant select, insert, update, delete on public.teile to authenticated;
grant select, insert on public.lagerbewegungen to authenticated;
grant select on public.teile_mit_bestand to authenticated;
