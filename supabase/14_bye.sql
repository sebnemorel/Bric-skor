-- =====================================================================
-- Briç Skor Akdeniz · 14. güncelleme: eksik çift ve geç gelen çift
--
-- 13'ü çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Tek sayıda çiftte hangi tarafın (K-G / D-B) eksik olduğu ve eksik çift sonradan gelirse
-- hangi turdan itibaren oynadığı burada tutulur. Hakem değiştirir; masa telefonları canlı görür.
-- Kayıt yoksa eski davranış: D-B tarafı eksik, kimse gelmedi.
-- =====================================================================

create table if not exists public.byes (
  tournament_id uuid primary key references public.tournaments(id) on delete cascade,
  side          text not null default 'EW' check (side in ('NS', 'EW')),
  arrived       int  check (arrived between 1 and 60),
  updated_at    timestamptz not null default now()
);

alter table public.byes enable row level security;
revoke all on public.byes from anon, authenticated;
grant select on public.byes to anon, authenticated;
drop policy if exists "eksik cift okunur" on public.byes;
create policy "eksik cift okunur" on public.byes for select to anon, authenticated using (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'byes'
  ) then
    alter publication supabase_realtime add table public.byes;
  end if;
end;
$$;

-- Hakem eksik çift bilgisini yazar (turnuvayı kuran bilgisayar ya da hakem şifresi)
create or replace function public.td_set_bye(p_id uuid, p_secret text, p_side text, p_arrived int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
begin
  if p_side not in ('NS', 'EW') then
    return false;
  end if;
  select * into t from public.tournaments where id = p_id for update;
  if not found or t.finished_at is not null or t.created_at <= now() - interval '24 hours' then
    return false;
  end if;
  if not (
    t.admin_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
    or (t.pin_hash is not null and t.pin_failures < 10
        and extensions.crypt(coalesce(p_secret, ''), t.pin_hash) = t.pin_hash)
  ) then
    if t.pin_hash is not null then
      update public.tournaments set pin_failures = pin_failures + 1 where id = t.id;
    end if;
    return false;
  end if;

  insert into public.byes (tournament_id, side, arrived, updated_at)
  values (p_id, p_side, case when p_arrived between 1 and 60 then p_arrived end, now())
  on conflict (tournament_id) do update set
    side = excluded.side,
    arrived = excluded.arrived,
    updated_at = now();
  return true;
end;
$$;
revoke all on function public.td_set_bye(uuid, text, text, int) from public;
grant execute on function public.td_set_bye(uuid, text, text, int) to anon, authenticated;

-- Kodla katılma: eksik çift bilgisini de döner
create or replace function public.join_tournament(p_code text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'id', t.id,
    'code', t.code,
    'name', t.name,
    'date', t.date,
    'pairCount', t.pair_count,
    'boardsPerRound', t.boards_per_round,
    'movement', t.movement,
    'movementData', t.movement_data,
    'bye', (select json_build_object('side', b.side, 'arrived', b.arrived) from public.byes b where b.tournament_id = t.id),
    'createdAt', t.created_at,
    'finishedAt', coalesce(
      t.finished_at,
      case when t.created_at <= now() - interval '24 hours' then t.created_at + interval '24 hours' end
    )
  )
  from public.tournaments t
  where t.code = upper(trim(p_code));
$$;

-- Arşiv: eksik çift bilgisini de döner
create or replace function public.list_archive()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(json_agg(x order by x."createdAt" desc), '[]'::json)
  from (
    select
      t.id,
      t.name,
      t.date,
      t.pair_count as "pairCount",
      t.boards_per_round as "boardsPerRound",
      t.movement,
      t.movement_data as "movementData",
      (select json_build_object('side', b.side, 'arrived', b.arrived) from public.byes b where b.tournament_id = t.id) as bye,
      t.created_at as "createdAt",
      coalesce(
        t.finished_at,
        case when t.created_at <= now() - interval '24 hours' then t.created_at + interval '24 hours' end
      ) as "finishedAt"
    from public.tournaments t
    order by t.created_at desc
    limit 300
  ) x;
$$;
revoke all on function public.list_archive() from public;
grant execute on function public.list_archive() to anon, authenticated;

notify pgrst, 'reload schema';
