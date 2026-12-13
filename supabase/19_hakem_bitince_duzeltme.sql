-- =====================================================================
-- Briç Skor Akdeniz · 19. güncelleme: turnuva bittikten sonra hakem düzeltmesi
--
-- 18'i çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Turnuva bitince masa telefonları kilitli kalır, ama hakem (kuran cihaz, hakem PIN'i ya da
-- hakem kodu) turnuva kurulduktan sonraki 7 gün boyunca skorları düzeltebilir.
-- (Örn. ertesi gün "skoru yanlış yazmışız" diye arayan olursa.)
-- 7 günden sonra düzeltme yine Arşiv'den kulüp yöneticisi parolasıyla yapılır.
-- Bitmiş turnuva da bu 7 gün içinde başka bir bilgisayarda hakem olarak açılabilir.
-- =====================================================================

create or replace function public.admin_write_result(p_id uuid, p_secret text, p_board int, p_ns int, p_row jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
begin
  select * into t from public.tournaments where id = p_id for update;
  if not found or t.created_at <= now() - interval '7 days' then
    return false;
  end if;

  if t.admin_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
     or (t.pin_hash is not null and t.pin_failures < 10
         and extensions.crypt(coalesce(p_secret, ''), t.pin_hash) = t.pin_hash) then
    perform public._write_result(p_id, p_board, p_ns, p_row);
    return true;
  end if;

  if t.pin_hash is not null then
    update public.tournaments set pin_failures = pin_failures + 1 where id = t.id;
  end if;
  return false;
end;
$$;
revoke all on function public.admin_write_result(uuid, text, int, int, jsonb) from public;
grant execute on function public.admin_write_result(uuid, text, int, int, jsonb) to anon, authenticated;

create or replace function public.td_open_tournament(p_id uuid, p_password text, p_new_secret text, p_pin text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  r text := public._check_td(p_password);
  t public.tournaments%rowtype;
  used text;
begin
  if r <> 'ok' then
    return json_build_object('status', r);
  end if;
  select * into t from public.tournaments where id = p_id for update;
  -- bitmiş turnuva da 7 gün içinde açılabilir (sadece düzeltme için)
  if not found or t.created_at <= now() - interval '7 days' then
    return json_build_object('status', 'closed');
  end if;

  if t.pin_hash is null then
    if p_new_secret is null or length(p_new_secret) < 8 then
      return json_build_object('status', 'bad_secret');
    end if;
    update public.tournaments
      set pin_hash = extensions.crypt(p_new_secret, extensions.gen_salt('bf')), pin_failures = 0
      where id = t.id;
    used := 'new';
  else
    if p_pin is null or p_pin = '' then
      return json_build_object('status', 'need_pin');
    end if;
    if t.pin_failures >= 10 then
      return json_build_object('status', 'pin_locked');
    end if;
    if extensions.crypt(p_pin, t.pin_hash) <> t.pin_hash then
      update public.tournaments set pin_failures = pin_failures + 1 where id = t.id;
      return json_build_object('status', 'wrong_pin');
    end if;
    update public.tournaments set pin_failures = 0 where id = t.id;
    used := 'pin';
  end if;

  return json_build_object(
    'status', 'ok',
    'secret', used,
    'tournament', json_build_object(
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
  );
end;
$$;

revoke all on function public.td_open_tournament(uuid, text, text, text) from public;
grant execute on function public.td_open_tournament(uuid, text, text, text) to anon, authenticated;
