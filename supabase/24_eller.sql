-- =====================================================================
-- Briç Skor Akdeniz · 24. güncelleme: eller (el kayıtları)
--
-- 23'ü çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Hakem dağıtım dosyasını (.dlm) yükler. Eller sunucuda KİLİTLİ durur: bir boardun eli ancak o boardu
-- oynayacak bütün masalar skorunu girince (ya da turnuva bitince) açılır. Hakem her zaman görür.
-- Tablo doğrudan okunamaz; eller sadece aşağıdaki fonksiyonlarla gelir.
-- =====================================================================

create table if not exists public.hands (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  board int not null check (board between 1 and 200),
  -- PBN biçimi: "N:Q83.Q872.AT7.QJ2 KT2.JT965.K.AT93 654.43.J6542.764 AJ97.AK.Q983.K85"
  deal text not null check (length(deal) between 60 and 80),
  -- bu boardu kaç masa oynayacak (hepsi girince el açılır)
  tables_expected int not null check (tables_expected between 0 and 60),
  primary key (tournament_id, board)
);

alter table public.hands enable row level security;
revoke all on public.hands from anon, authenticated;

-- Hakem: ellerin hepsini yükler (öncekilerin yerine)
create or replace function public.td_put_hands(p_id uuid, p_secret text, p_hands jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if jsonb_typeof(p_hands) <> 'array' or jsonb_array_length(p_hands) > 200 then
    return -1;
  end if;
  if not public._td_secret_ok(p_id, p_secret) then
    return -1;
  end if;
  delete from public.hands where tournament_id = p_id;
  insert into public.hands (tournament_id, board, deal, tables_expected)
  select p_id, (h->>'board')::int, h->>'deal', coalesce((h->>'expected')::int, 0)
  from jsonb_array_elements(p_hands) h;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.td_put_hands(uuid, text, jsonb) from public;
grant execute on function public.td_put_hands(uuid, text, jsonb) to anon, authenticated;

-- Hakem: hepsini görür (ve kaç tane yüklü olduğunu)
create or replace function public.td_get_hands(p_id uuid, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public._td_secret_ok(p_id, p_secret) then
    return null;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('board', board, 'deal', deal) order by board)
                   from public.hands where tournament_id = p_id), '[]'::jsonb);
end;
$$;
revoke all on function public.td_get_hands(uuid, text) from public;
grant execute on function public.td_get_hands(uuid, text) to anon, authenticated;

-- Herkes: sadece açılmış eller (bütün masalar girdiyse ya da turnuva bittiyse)
create or replace function public.get_hands(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('board', h.board, 'deal', h.deal) order by h.board), '[]'::jsonb)
  from public.hands h
  join public.tournaments t on t.id = h.tournament_id
  where h.tournament_id = p_id
    and (
      t.finished_at is not null
      or (h.tables_expected > 0
          and (select count(*) from public.results r where r.tournament_id = p_id and r.board = h.board) >= h.tables_expected)
    );
$$;
revoke all on function public.get_hands(uuid) from public;
grant execute on function public.get_hands(uuid) to anon, authenticated;
