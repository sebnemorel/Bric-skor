-- =====================================================================
-- Briç Skor Akdeniz · 22. güncelleme: "Hakemi çağır"
--
-- 21'i çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Masadan "Hakemi çağır"a basılınca hakem panelinde uyarı çıkar. Hakem isterse "Gidiyorum" der (masada
-- "Hakem geliyor" yazar). Çağrıyı masadakiler "Hakem geldi" ile kapatır; hakem de kapatabilir.
-- Kimse kapatmazsa 15 dakika sonra kendiliğinden düşer. Sadece açık (bitmemiş) turnuvada çağrılabilir.
-- =====================================================================

create table if not exists public.td_calls (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  table_no int not null check (table_no between 1 and 60),
  status text not null default 'called' check (status in ('called', 'coming')),
  called_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tournament_id, table_no)
);

alter table public.td_calls enable row level security;
revoke all on public.td_calls from anon, authenticated;
grant select on public.td_calls to anon, authenticated;
drop policy if exists td_calls_read on public.td_calls;
create policy td_calls_read on public.td_calls for select to anon, authenticated using (true);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'td_calls') then
    alter publication supabase_realtime add table public.td_calls;
  end if;
end $$;

-- silinen satır realtime'da tanınsın (masa numarası gelsin)
alter table public.td_calls replica identity full;

-- Masadan: çağır (p_on = true) ya da "hakem geldi" (p_on = false)
create or replace function public.call_td(p_id uuid, p_table int, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tournament_open(p_id) or p_table is null or p_table < 1 or p_table > 60 then
    return false;
  end if;
  delete from public.td_calls where tournament_id = p_id and called_at < now() - interval '15 minutes';
  if p_on then
    insert into public.td_calls (tournament_id, table_no) values (p_id, p_table)
    on conflict (tournament_id, table_no) do nothing; -- zaten çağrıldıysa süre baştan başlamaz
  else
    delete from public.td_calls where tournament_id = p_id and table_no = p_table;
  end if;
  return true;
end;
$$;
revoke all on function public.call_td(uuid, int, boolean) from public;
grant execute on function public.call_td(uuid, int, boolean) to anon, authenticated;

-- Hakemden: 'coming' (gidiyorum) ya da 'done' (kapat)
create or replace function public.td_answer_call(p_id uuid, p_secret text, p_table int, p_status text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status not in ('coming', 'done') or not public._td_secret_ok(p_id, p_secret) then
    return false;
  end if;
  if p_status = 'done' then
    delete from public.td_calls where tournament_id = p_id and table_no = p_table;
  else
    update public.td_calls set status = 'coming', updated_at = now() where tournament_id = p_id and table_no = p_table;
  end if;
  return true;
end;
$$;
revoke all on function public.td_answer_call(uuid, text, int, text) from public;
grant execute on function public.td_answer_call(uuid, text, int, text) to anon, authenticated;
