-- =====================================================================
-- Briç Skor Akdeniz · 21. güncelleme: bitmiş turnuvada hakem çift isimlerini düzeltebilir
--
-- 20'yi çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Turnuva bitince telefonlar isim değiştiremez (06_archive). Hakem ise masterpoint için isimleri ve
-- lisans numaralarını turnuva kurulduktan sonra 7 gün boyunca, turnuvanın hakem anahtarı / PIN'iyle düzeltebilir.
-- =====================================================================

create or replace function public.td_write_pair(p_id uuid, p_secret text, p_row jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_side text := p_row->>'side';
  v_num int := (p_row->>'number')::int;
  v_cats text[];
begin
  if v_side not in ('NS', 'EW') or v_num is null then
    return false;
  end if;
  if not public._td_secret_ok(p_id, p_secret) then
    return false;
  end if;
  if jsonb_typeof(p_row->'categories') = 'array' then
    select coalesce(array_agg(x), '{}') into v_cats from jsonb_array_elements_text(p_row->'categories') x;
  end if;
  insert into public.pairs (tournament_id, side, number, player1, player2, category, categories, mp1, mp2, updated_at)
  values (
    p_id, v_side, v_num,
    left(coalesce(p_row->>'player1', ''), 60),
    left(coalesce(p_row->>'player2', ''), 60),
    nullif(p_row->>'category', ''),
    coalesce(v_cats, '{}'),
    nullif(p_row->>'mp1', ''),
    nullif(p_row->>'mp2', ''),
    now()
  )
  on conflict (tournament_id, side, number) do update set
    player1 = excluded.player1,
    player2 = excluded.player2,
    category = excluded.category,
    categories = excluded.categories,
    mp1 = excluded.mp1,
    mp2 = excluded.mp2,
    updated_at = now();
  return true;
end;
$$;
revoke all on function public.td_write_pair(uuid, text, jsonb) from public;
grant execute on function public.td_write_pair(uuid, text, jsonb) to anon, authenticated;
