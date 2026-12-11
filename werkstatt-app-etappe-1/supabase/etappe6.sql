-- Etappe 6: Kategorien, Einheiten (Liter, Gramm, ...) und Mengen mit Nachkommastellen
-- Im Supabase-Projekt unter "SQL Editor" einfügen und ausführen (nach etappe5.sql).
-- Vorhandene Teile, Buchungen, Aufträge und Bestellungen bleiben unverändert (Einheit "Stück").

-- Kategorien
create table public.kategorien (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0 and char_length(name) <= 80),
  erstellt_am timestamptz not null default now()
);
create unique index kategorien_name_eindeutig on public.kategorien (lower(btrim(name)));
alter table public.kategorien enable row level security;
create policy "kategorien nur angemeldet" on public.kategorien for all to authenticated using (true) with check (true);
revoke all on public.kategorien from anon, authenticated;
grant select, insert, update, delete on public.kategorien to authenticated;

insert into public.kategorien (name) values
  ('Öle und Flüssigkeiten'), ('Bremsen'), ('Filter'), ('Reifen und Räder'), ('Verbrauchsmaterial'), ('Sonstiges');

-- Ansicht vorübergehend entfernen, weil sich die Spaltentypen ändern
drop view public.teile_mit_bestand;

-- Teile: Einheit, Gebindegröße, Kategorie
alter table public.teile
  add column kategorie_id uuid references public.kategorien(id) on delete set null,
  add column einheit text not null default 'Stück' check (einheit in ('Stück', 'Liter', 'Gramm', 'Kilogramm', 'Meter')),
  add column gebindegroesse numeric(12,3) check (gebindegroesse is null or gebindegroesse > 0);
create index teile_kategorie_idx on public.teile(kategorie_id);

-- Mengen dürfen Nachkommastellen haben, Preise pro Einheit bis 4 Stellen (z. B. 0,0125 € pro Gramm)
alter table public.teile alter column einkaufspreis type numeric(12,4);
alter table public.teile alter column mindestbestand type numeric(12,3);
alter table public.lagerbewegungen alter column menge type numeric(12,3);
alter table public.auftrag_teile alter column menge type numeric(12,3);
alter table public.auftrag_teile alter column einkaufspreis type numeric(12,4);
alter table public.bestell_positionen alter column menge type numeric(12,3);
alter table public.bestell_positionen alter column einkaufspreis type numeric(12,4);
alter table public.bestell_positionen add column einheit text not null default 'Stück'
  check (einheit in ('Stück', 'Liter', 'Gramm', 'Kilogramm', 'Meter'));
alter table public.bestellvorschlag_ignoriert alter column bestand type numeric(12,3);

create view public.teile_mit_bestand with (security_invoker = true) as
  select t.id, t.artikelnummer, t.bezeichnung, t.bezugsquelle_name, t.bezugsquelle_link,
         t.einkaufspreis, t.mindestbestand, t.notiz, t.erstellt_am,
         coalesce(sum(l.menge), 0)::numeric(12,3) as bestand,
         t.kategorie_id, t.einheit, t.gebindegroesse
    from public.teile t
    left join public.lagerbewegungen l on l.teil_id = t.id
   group by t.id;
revoke all on public.teile_mit_bestand from anon, authenticated;
grant select on public.teile_mit_bestand to authenticated;

create or replace function public.auftrag_teile_vorher() returns trigger
language plpgsql set search_path = public as $$
declare
  t public.teile%rowtype;
  verfuegbar numeric;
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
        raise exception 'Nicht genug im Lager: % von "%" vorhanden, % benötigt', trim_scale(verfuegbar), t.bezeichnung, trim_scale(new.menge);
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
        raise exception 'Nicht genug im Lager: % von "%" vorhanden, % zusätzlich benötigt', trim_scale(verfuegbar), new.bezeichnung, trim_scale(new.menge - old.menge);
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.bestell_positionen_vorher() returns trigger
language plpgsql set search_path = public as $$
declare
  st text;
  t public.teile%rowtype;
begin
  if tg_op = 'UPDATE' then
    -- Verweise werden von der Datenbank selbst auf leer gesetzt, wenn Teil oder Auftrag gelöscht wird
    if new.bestellung_id = old.bestellung_id and new.bezeichnung = old.bezeichnung and new.menge = old.menge
       and new.einkaufspreis = old.einkaufspreis and new.artikelnummer is not distinct from old.artikelnummer
       and new.link is not distinct from old.link
       and (new.teil_id is null or new.teil_id = old.teil_id)
       and (new.auftrag_id is null or new.auftrag_id = old.auftrag_id) then
      return new;
    end if;
  end if;

  select status into st from public.bestellungen
   where id = case when tg_op = 'DELETE' then old.bestellung_id else new.bestellung_id end;
  if st is not null and st not in ('offen', 'bestellt') then
    raise exception 'Die Positionen dieser Bestellung (Status: %) können nicht mehr geändert werden', st;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if tg_op = 'UPDATE' and new.bestellung_id <> old.bestellung_id then
    raise exception 'Eine Position kann nicht in eine andere Bestellung verschoben werden';
  end if;

  if tg_op = 'INSERT' and new.teil_id is not null then
    select * into t from public.teile where id = new.teil_id;
    if not found then
      raise exception 'Teil nicht gefunden';
    end if;
    new.bezeichnung := t.bezeichnung;
    new.artikelnummer := t.artikelnummer;
    new.einheit := t.einheit;
    if new.einkaufspreis = 0 then
      new.einkaufspreis := t.einkaufspreis;
    end if;
    if new.link is null then
      new.link := t.bezugsquelle_link;
    end if;
  end if;
  return new;
end $$;

create or replace function public.bestellung_liefern(p_id uuid) returns jsonb
language plpgsql set search_path = public as $$
declare
  b public.bestellungen%rowtype;
  pos record;
  tid uuid;
  an_lager integer := 0;
  an_auftraege integer := 0;
  neue_teile integer := 0;
  anr bigint;
begin
  select * into b from public.bestellungen where id = p_id for update;
  if not found then
    raise exception 'Bestellung nicht gefunden';
  end if;
  if b.status in ('geliefert', 'storniert') then
    raise exception 'Diese Bestellung ist schon %', b.status;
  end if;
  if not exists (select 1 from public.bestell_positionen where bestellung_id = p_id) then
    raise exception 'Die Bestellung hat keine Positionen';
  end if;

  for pos in select * from public.bestell_positionen where bestellung_id = p_id order by erstellt_am, id loop
    if pos.auftrag_id is null then
      tid := pos.teil_id;
      if tid is null then
        insert into public.teile (bezeichnung, artikelnummer, einkaufspreis, bezugsquelle_name, bezugsquelle_link, mindestbestand, einheit)
        values (pos.bezeichnung, pos.artikelnummer, pos.einkaufspreis, b.haendler, coalesce(pos.link, b.haendler_link), 0, pos.einheit)
        returning id into tid;
        neue_teile := neue_teile + 1;
      elsif pos.einkaufspreis > 0 then
        update public.teile set einkaufspreis = pos.einkaufspreis
         where id = tid and einkaufspreis is distinct from pos.einkaufspreis;
      end if;
      insert into public.lagerbewegungen (teil_id, menge, grund)
      values (tid, pos.menge, 'Lieferung Bestellung ' || b.nummer);
      update public.bestell_positionen set teil_id = tid where id = pos.id;
      an_lager := an_lager + 1;
    else
      select nummer into anr from public.auftraege where id = pos.auftrag_id;
      if pos.teil_id is not null then
        if pos.einkaufspreis > 0 then
          update public.teile set einkaufspreis = pos.einkaufspreis
           where id = pos.teil_id and einkaufspreis is distinct from pos.einkaufspreis;
        end if;
        insert into public.lagerbewegungen (teil_id, menge, grund)
        values (pos.teil_id, pos.menge, 'Lieferung Bestellung ' || b.nummer || ' (für Auftrag ' || anr || ')');
        insert into public.auftrag_teile (auftrag_id, teil_id, menge, bezeichnung)
        values (pos.auftrag_id, pos.teil_id, pos.menge, pos.bezeichnung);
      else
        insert into public.auftrag_teile (auftrag_id, menge, bezeichnung, artikelnummer, einkaufspreis)
        values (pos.auftrag_id, pos.menge, pos.bezeichnung, pos.artikelnummer, pos.einkaufspreis);
      end if;
      an_auftraege := an_auftraege + 1;
    end if;
  end loop;

  perform set_config('app.liefern', 'ja', true);
  update public.bestellungen set status = 'geliefert', geliefert_am = current_date where id = p_id;
  return jsonb_build_object('lager', an_lager, 'auftraege', an_auftraege, 'neue_teile', neue_teile);
end $$;

revoke all on function public.bestellung_liefern(uuid) from public, anon;
grant execute on function public.bestellung_liefern(uuid) to authenticated;
