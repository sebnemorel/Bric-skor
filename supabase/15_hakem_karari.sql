-- =====================================================================
-- Briç Skor Akdeniz · 15. güncelleme: hakem kararları
--
-- 14'ü çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Bir sonuca hakem kararı eklenebilir: yapay skor (ortalama artı / ortalama / ortalama eksi),
-- bölünmüş skor (D-B için ayrı skor) ve ceza. Karar sadece hakem/yönetici yazma yoluyla
-- (admin_write_result / master_write_result → _write_result) kaydedilir.
-- =====================================================================

alter table public.results add column if not exists adj jsonb;

alter table public.results drop constraint if exists results_adj_check;
alter table public.results add constraint results_adj_check
  check (adj is null or (jsonb_typeof(adj) = 'object' and pg_column_size(adj) < 400));

create or replace function public._write_result(p_id uuid, p_board int, p_ns int, p_row jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_row is null or jsonb_typeof(p_row) <> 'object' then
    delete from public.results where tournament_id = p_id and board = p_board and ns = p_ns;
    return;
  end if;

  insert into public.results
    (tournament_id, board, ns, ew, round, table_no, passed, contract, declarer, tricks, ns_score, vul, confirmed, entered_at, device_id, adj)
  values (
    p_id, p_board, p_ns,
    (p_row->>'ew')::int,
    (p_row->>'round')::int,
    (p_row->>'table_no')::int,
    coalesce((p_row->>'passed')::boolean, false),
    case when jsonb_typeof(p_row->'contract') = 'object' then p_row->'contract' end,
    p_row->>'declarer',
    (p_row->>'tricks')::int,
    (p_row->>'ns_score')::int,
    (p_row->>'vul')::boolean,
    true,
    now(),
    left(p_row->>'device_id', 64),
    case when jsonb_typeof(p_row->'adj') = 'object' then p_row->'adj' end
  )
  on conflict (tournament_id, board, ns) do update set
    ew = excluded.ew,
    round = excluded.round,
    table_no = excluded.table_no,
    passed = excluded.passed,
    contract = excluded.contract,
    declarer = excluded.declarer,
    tricks = excluded.tricks,
    ns_score = excluded.ns_score,
    vul = excluded.vul,
    confirmed = true,
    entered_at = excluded.entered_at,
    device_id = excluded.device_id,
    adj = excluded.adj;
end;
$$;
revoke all on function public._write_result(uuid, int, int, jsonb) from public, anon, authenticated;

-- Masa telefonları (anon) hakem kararı yazamasın: doğrudan eklenen/güncellenen satırda adj boş olmalı.
create or replace function public._results_no_anon_adj()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.adj is not null and current_user in ('anon', 'authenticated') then
    if tg_op = 'UPDATE' and old.adj is not distinct from new.adj then
      return new;
    end if;
    raise exception 'Hakem kararı sadece hakem panelinden girilir';
  end if;
  return new;
end;
$$;
drop trigger if exists results_no_anon_adj on public.results;
create trigger results_no_anon_adj before insert or update on public.results
  for each row execute function public._results_no_anon_adj();
