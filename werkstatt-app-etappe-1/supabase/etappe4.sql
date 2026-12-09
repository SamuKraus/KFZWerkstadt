-- Etappe 4: Bestellungen
-- Im Supabase-Projekt unter "SQL Editor" einfügen und ausführen (nach etappe3.sql).

create table public.bestellungen (
  id uuid primary key default gen_random_uuid(),
  nummer bigint generated always as identity unique,
  haendler text check (haendler is null or char_length(haendler) <= 200),
  haendler_link text check (haendler_link is null or (char_length(haendler_link) <= 2000 and haendler_link ~* '^https?://')),
  extern_nummer text check (extern_nummer is null or char_length(extern_nummer) <= 100),
  status text not null default 'offen' check (status in ('offen', 'bestellt', 'geliefert', 'storniert')),
  bestellt_am date,
  erwartet_am date,
  geliefert_am date,
  notiz text check (notiz is null or char_length(notiz) <= 2000),
  erstellt_am timestamptz not null default now(),
  erstellt_von uuid default auth.uid()
);

create table public.bestell_positionen (
  id uuid primary key default gen_random_uuid(),
  bestellung_id uuid not null references public.bestellungen(id) on delete cascade,
  teil_id uuid references public.teile(id) on delete set null,
  auftrag_id uuid references public.auftraege(id) on delete set null,
  bezeichnung text not null check (char_length(btrim(bezeichnung)) > 0 and char_length(bezeichnung) <= 300),
  artikelnummer text check (artikelnummer is null or char_length(artikelnummer) <= 100),
  menge integer not null check (menge > 0 and menge <= 100000),
  einkaufspreis numeric(10,2) not null default 0 check (einkaufspreis >= 0),
  link text check (link is null or (char_length(link) <= 2000 and link ~* '^https?://')),
  erstellt_am timestamptz not null default now()
);
create index bestell_positionen_bestellung_idx on public.bestell_positionen(bestellung_id);
create index bestell_positionen_teil_idx on public.bestell_positionen(teil_id);
create index bestell_positionen_auftrag_idx on public.bestell_positionen(auftrag_id);

-- Vorschläge, die ignoriert wurden (merkt sich den Bestand zu diesem Zeitpunkt)
create table public.bestellvorschlag_ignoriert (
  teil_id uuid primary key references public.teile(id) on delete cascade,
  bestand integer not null,
  erstellt_am timestamptz not null default now()
);

-- Schutz: Gelieferte Bestellungen bleiben unverändert.
-- "geliefert" lässt sich nur über die Funktion bestellung_liefern setzen.
create or replace function public.bestellungen_schutz() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'geliefert' then
      raise exception 'Gelieferte Bestellungen können nicht gelöscht werden';
    end if;
    return old;
  end if;
  if old.status = 'geliefert' then
    raise exception 'Gelieferte Bestellungen können nicht mehr geändert werden';
  end if;
  if new.status = 'geliefert' and coalesce(current_setting('app.liefern', true), '') <> 'ja' then
    raise exception 'Bitte „Als geliefert markieren“ benutzen';
  end if;
  return new;
end $$;
create trigger bestellungen_schutz before update or delete on public.bestellungen
  for each row execute function public.bestellungen_schutz();

-- Positionen: Daten aus dem Lager übernehmen, nur bei offenen/bestellten Bestellungen änderbar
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
    if new.einkaufspreis = 0 then
      new.einkaufspreis := t.einkaufspreis;
    end if;
    if new.link is null then
      new.link := t.bezugsquelle_link;
    end if;
  end if;
  return new;
end $$;
create trigger bestell_positionen_vorher before insert or update or delete on public.bestell_positionen
  for each row execute function public.bestell_positionen_vorher();

-- Lieferung: bucht alles in einem Schritt (oder gar nichts, wenn etwas schiefgeht)
--  * Positionen ohne Auftrag: ins Lager buchen (unbekannte Teile werden neu im Lager angelegt)
--  * Positionen mit Auftrag: ins Lager buchen und gleich dem Auftrag zuordnen
--    (Fremdteile ohne Lagerteil kommen als "extra gekauft" in den Auftrag)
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
        insert into public.teile (bezeichnung, artikelnummer, einkaufspreis, bezugsquelle_name, bezugsquelle_link, mindestbestand)
        values (pos.bezeichnung, pos.artikelnummer, pos.einkaufspreis, b.haendler, coalesce(pos.link, b.haendler_link), 0)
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

-- Zugriffsschutz und Rechte
alter table public.bestellungen enable row level security;
alter table public.bestell_positionen enable row level security;
alter table public.bestellvorschlag_ignoriert enable row level security;

create policy "bestellungen nur angemeldet" on public.bestellungen
  for all to authenticated using (true) with check (true);
create policy "bestell_positionen nur angemeldet" on public.bestell_positionen
  for all to authenticated using (true) with check (true);
create policy "bestellvorschlag_ignoriert nur angemeldet" on public.bestellvorschlag_ignoriert
  for all to authenticated using (true) with check (true);

revoke all on public.bestellungen, public.bestell_positionen, public.bestellvorschlag_ignoriert from anon, authenticated;
grant select, insert, update, delete on public.bestellungen to authenticated;
grant select, insert, update, delete on public.bestell_positionen to authenticated;
grant select, insert, update, delete on public.bestellvorschlag_ignoriert to authenticated;
