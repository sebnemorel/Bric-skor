-- =====================================================================
-- Briç Skor Akdeniz · 20. güncelleme: Magic Contest → uygulama (köprünün ters yönü, aşama 1)
--
-- 19'u çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Köprü, Magic Contest'in "Current standing" board sayfalarını (Outbox\magiccontest-N.htm) okur ve
-- her board'un MC sonuç tablosunu buraya yazar. MC'den kurulan turnuvada uygulama sıralamayı bu
-- MC puanlarından gösterir (resmî olan MC). Yazmak için turnuvanın hakem anahtarı / PIN'i gerekir;
-- okumak herkese açıktır (skorlar zaten herkese açık).
-- =====================================================================

create table if not exists public.mc_boards (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  board int not null check (board between 1 and 500),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tournament_id, board)
);

alter table public.mc_boards enable row level security;
revoke all on public.mc_boards from anon, authenticated;
grant select on public.mc_boards to anon, authenticated;
drop policy if exists mc_boards_read on public.mc_boards;
create policy mc_boards_read on public.mc_boards for select to anon, authenticated using (true);

-- canlı güncelleme (telefonlar ve büyük ekran)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mc_boards') then
    alter publication supabase_realtime add table public.mc_boards;
  end if;
end $$;

-- hakem anahtarı / PIN kontrolü (turnuva kurulduktan sonra 7 gün)
create or replace function public._td_secret_ok(p_id uuid, p_secret text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
begin
  select * into t from public.tournaments where id = p_id;
  if not found or t.created_at <= now() - interval '7 days' then
    return false;
  end if;
  if t.admin_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
     or (t.pin_hash is not null and t.pin_failures < 10
         and extensions.crypt(coalesce(p_secret, ''), t.pin_hash) = t.pin_hash) then
    return true;
  end if;
  if t.pin_hash is not null then
    update public.tournaments set pin_failures = pin_failures + 1 where id = t.id;
  end if;
  return false;
end;
$$;
revoke all on function public._td_secret_ok(uuid, text) from public, anon, authenticated;

create or replace function public.td_put_mc_board(p_id uuid, p_secret text, p_board int, p_data jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_board is null or p_board < 1 or p_board > 500 or p_data is null
     or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 60000 then
    return false;
  end if;
  if not public._td_secret_ok(p_id, p_secret) then
    return false;
  end if;
  insert into public.mc_boards (tournament_id, board, data, updated_at)
  values (p_id, p_board, p_data, now())
  on conflict (tournament_id, board) do update set data = excluded.data, updated_at = now();
  return true;
end;
$$;
revoke all on function public.td_put_mc_board(uuid, text, int, jsonb) from public;
grant execute on function public.td_put_mc_board(uuid, text, int, jsonb) to anon, authenticated;

-- hakem MC verisini silebilir (uygulama yine kendi hesabını gösterir)
create or replace function public.td_clear_mc(p_id uuid, p_secret text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public._td_secret_ok(p_id, p_secret) then
    return false;
  end if;
  delete from public.mc_boards where tournament_id = p_id;
  return true;
end;
$$;
revoke all on function public.td_clear_mc(uuid, text) from public;
grant execute on function public.td_clear_mc(uuid, text) to anon, authenticated;
