-- =====================================================================
-- Briç Skor Akdeniz · 18. güncelleme: turnuvayı başka cihazdan hakem olarak açmak
--
-- 17'yi çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Telefondan kurulan turnuva, kulüp hakem şifresiyle bilgisayardaki hakem panelinde de açılabilir.
--   - Turnuvanın hakem PIN'i yoksa: bu cihaz yeni bir "hakem kodu" üretir (PIN olarak saklanır,
--     kuran cihaz da çalışmaya devam eder). Kod hakem panelinde görünür; üçüncü bir cihaz
--     bu kodla açabilir.
--   - Turnuvanın hakem PIN'i varsa: o PIN de sorulur (telefonlarda kullanılan PIN bozulmasın diye).
-- Sadece açık (bitmemiş, 24 saati dolmamış) turnuvalar açılabilir.
-- =====================================================================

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
  if not found or t.finished_at is not null or t.created_at <= now() - interval '24 hours' then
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
      'createdAt', t.created_at
    )
  );
end;
$$;

revoke all on function public.td_open_tournament(uuid, text, text, text) from public;
grant execute on function public.td_open_tournament(uuid, text, text, text) to anon, authenticated;
