-- =====================================================================
-- Briç Skor Akdeniz · 23. güncelleme: ilk atak kartı
--
-- 22'yi çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Skorla birlikte ilk atak kartı da kaydedilir. Biçim Bridgemate'teki gibi: renk + kart, ör. "SA" (pik as),
-- "H10" (kupa 10), "C2" (trefl 2). Köprü bunu Magic Contest'e (ReceivedData.LeadCard) de yazar.
-- =====================================================================

alter table public.results add column if not exists lead text;
alter table public.results drop constraint if exists results_lead_check;
alter table public.results add constraint results_lead_check check (lead is null or lead ~ '^[SHDC](A|K|Q|J|10|[2-9])$');

-- Hakem düzeltmesi (admin_write_result) ilk atağı da yazsın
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
    (tournament_id, board, ns, ew, round, table_no, passed, contract, declarer, tricks, ns_score, vul, confirmed, entered_at, device_id, adj, lead)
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
    case when jsonb_typeof(p_row->'adj') = 'object' then p_row->'adj' end,
    nullif(p_row->>'lead', '')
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
    adj = excluded.adj,
    lead = excluded.lead;
end;
$$;
revoke all on function public._write_result(uuid, int, int, jsonb) from public, anon, authenticated;
