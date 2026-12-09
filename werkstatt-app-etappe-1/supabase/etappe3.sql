-- Etappe 3: Aufträge mit Teilen
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und mit "Run" ausführen.
-- Etappe 1 (schema.sql) und Etappe 2 (etappe2.sql) müssen schon gelaufen sein.
-- Einmal ausführen: Das Skript ist nicht für mehrfaches Ausführen gedacht.

-- Das Fahrzeug eines Auftrags muss zum Kunden des Auftrags gehören
alter table public.fahrzeuge add constraint fahrzeuge_id_kunde_unique unique (id, kunde_id);

create table public.auftraege (
  id uuid primary key default gen_random_uuid(),
  nummer bigint generated always as identity unique,
  kunde_id uuid not null references public.kunden(id) on delete restrict,
  fahrzeug_id uuid,
  beschreibung text not null check (char_length(btrim(beschreibung)) > 0 and char_length(beschreibung) <= 5000),
  km_stand integer check (km_stand is null or km_stand >= 0),
  status text not null default 'offen' check (status in ('offen', 'in_arbeit', 'abgeschlossen', 'bezahlt')),
  erstellt_am timestamptz not null default now(),
  erstellt_von uuid default auth.uid(),
  constraint auftraege_fahrzeug_gehoert_kunde
    foreign key (fahrzeug_id, kunde_id) references public.fahrzeuge(id, kunde_id) on delete restrict
);
create index auftraege_kunde_idx on public.auftraege(kunde_id);
create index auftraege_fahrzeug_idx on public.auftraege(fahrzeug_id);

create table public.auftrag_teile (
  id uuid primary key default gen_random_uuid(),
  auftrag_id uuid not null references public.auftraege(id) on delete cascade,
  teil_id uuid references public.teile(id) on delete set null,
  aus_lager boolean not null default false,
  bezeichnung text not null check (char_length(btrim(bezeichnung)) > 0),
  artikelnummer text,
  menge integer not null check (menge > 0),
  einkaufspreis numeric(10,2) not null default 0 check (einkaufspreis >= 0),
  erstellt_am timestamptz not null default now()
);
create index auftrag_teile_auftrag_idx on public.auftrag_teile(auftrag_id);

-- Vor dem Speichern: Daten aus dem Lager übernehmen und den Bestand prüfen
create or replace function public.auftrag_teile_vorher() returns trigger
language plpgsql set search_path = public as $$
declare
  t public.teile%rowtype;
  verfuegbar integer;
begin
  if tg_op = 'INSERT' then
    if new.teil_id is not null then
      select * into t from public.teile where id = new.teil_id for update;
      if not found then
        raise exception 'Teil nicht gefunden';
      end if;
      new.bezeichnung := t.bezeichnung;
      new.artikelnummer := t.artikelnummer;
      new.einkaufspreis := t.einkaufspreis;
      new.aus_lager := true;
      select coalesce(sum(menge), 0) into verfuegbar from public.lagerbewegungen where teil_id = new.teil_id;
      if verfuegbar < new.menge then
        raise exception 'Nicht genug im Lager: % von "%" vorhanden, % benötigt', verfuegbar, t.bezeichnung, new.menge;
      end if;
    else
      new.aus_lager := false;
    end if;
  elsif tg_op = 'UPDATE' then
    if new.auftrag_id <> old.auftrag_id then
      raise exception 'Eine Position kann nicht in einen anderen Auftrag verschoben werden';
    end if;
    if new.teil_id is not null and new.teil_id is distinct from old.teil_id then
      raise exception 'Das Teil einer Position kann nicht geändert werden';
    end if;
    if old.aus_lager then
      new.bezeichnung := old.bezeichnung;
      new.artikelnummer := old.artikelnummer;
      new.einkaufspreis := old.einkaufspreis;
      new.aus_lager := true;
    end if;
    if new.teil_id is not null and new.menge > old.menge then
      perform 1 from public.teile where id = new.teil_id for update;
      select coalesce(sum(menge), 0) into verfuegbar from public.lagerbewegungen where teil_id = new.teil_id;
      if verfuegbar < new.menge - old.menge then
        raise exception 'Nicht genug im Lager: % von "%" vorhanden, % zusätzlich benötigt', verfuegbar, new.bezeichnung, new.menge - old.menge;
      end if;
    end if;
  end if;
  return new;
end $$;

-- Nach dem Speichern: Lager automatisch ab- bzw. zurückbuchen
create or replace function public.auftrag_teile_nachher() returns trigger
language plpgsql set search_path = public as $$
declare
  nr bigint;
begin
  if tg_op = 'INSERT' then
    if new.teil_id is not null then
      select nummer into nr from public.auftraege where id = new.auftrag_id;
      insert into public.lagerbewegungen (teil_id, menge, grund, auftrag_id)
      values (new.teil_id, -new.menge, 'Auftrag ' || nr, new.auftrag_id);
    end if;
  elsif tg_op = 'UPDATE' then
    if new.teil_id is not null and new.menge <> old.menge then
      select nummer into nr from public.auftraege where id = new.auftrag_id;
      insert into public.lagerbewegungen (teil_id, menge, grund, auftrag_id)
      values (new.teil_id, old.menge - new.menge, 'Auftrag ' || nr || ' (Menge geändert)', new.auftrag_id);
    end if;
  elsif tg_op = 'DELETE' then
    if old.teil_id is not null then
      select nummer into nr from public.auftraege where id = old.auftrag_id;
      insert into public.lagerbewegungen (teil_id, menge, grund, auftrag_id)
      values (old.teil_id, old.menge,
              case when nr is null then 'Auftrag gelöscht' else 'Aus Auftrag ' || nr || ' entfernt' end,
              old.auftrag_id);
    end if;
  end if;
  return null;
end $$;

create trigger auftrag_teile_vorher before insert or update on public.auftrag_teile
  for each row execute function public.auftrag_teile_vorher();
create trigger auftrag_teile_nachher after insert or update or delete on public.auftrag_teile
  for each row execute function public.auftrag_teile_nachher();

-- Zugriffsschutz und Rechte
alter table public.auftraege enable row level security;
alter table public.auftrag_teile enable row level security;

create policy "auftraege nur angemeldet" on public.auftraege
  for all to authenticated using (true) with check (true);
create policy "auftrag_teile nur angemeldet" on public.auftrag_teile
  for all to authenticated using (true) with check (true);

revoke all on public.auftraege, public.auftrag_teile from anon, authenticated;
grant select, insert, update, delete on public.auftraege to authenticated;
grant select, insert, update, delete on public.auftrag_teile to authenticated;
