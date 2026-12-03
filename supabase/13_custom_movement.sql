-- =====================================================================
-- Briç Skor Akdeniz · 13. güncelleme: Magic Contest hareketleri
--
-- 12'yi çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Hakem panelinde Magic Contest'in .bws dosyasından turnuva açılabilir: hareket (hangi turda
-- hangi masada kim, hangi boardlar) dosyadan aynen alınır ve "movement_data" alanında saklanır.
-- Böylece Magic Contest'in bütün hareketleri (Mitchell, Howell, Appendix…) uygulamada çalışır.
-- =====================================================================

alter table public.tournaments add column if not exists movement_data jsonb;

alter table public.tournaments drop constraint if exists tournaments_movement_check;
alter table public.tournaments add constraint tournaments_movement_check check (
  movement is null
  or movement in ('stationary', 'howell', 'mitchell')
  or (movement = 'custom' and movement_data is not null and jsonb_typeof(movement_data) = 'object')
);
alter table public.tournaments drop constraint if exists tournaments_movement_data_size;
alter table public.tournaments add constraint tournaments_movement_data_size
  check (movement_data is null or pg_column_size(movement_data) < 200000);

-- Turnuva kur (hareket verisi isteğe bağlı)
drop function if exists public.create_tournament(text, text, int, int, text, text, text);

create or replace function public.create_tournament(
  p_name text,
  p_date text,
  p_pair_count int,
  p_boards_per_round int,
  p_admin_secret text,
  p_movement text default null,
  p_pin text default null,
  p_movement_data jsonb default null
) returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_id uuid;
begin
  if p_admin_secret is null or char_length(p_admin_secret) < 16 then
    raise exception 'Geçersiz yönetici anahtarı';
  end if;
  if p_pin is not null and p_pin !~ '^[0-9]{4,6}$' then
    raise exception 'Hakem şifresi 4-6 rakam olmalı';
  end if;

  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.tournaments t where t.code = v_code);
  end loop;

  insert into public.tournaments (code, name, date, pair_count, boards_per_round, admin_hash, movement, pin_hash, movement_data)
  values (
    v_code,
    trim(p_name),
    p_date,
    p_pair_count,
    p_boards_per_round,
    encode(extensions.digest(p_admin_secret, 'sha256'), 'hex'),
    p_movement,
    case when p_pin is null then null else extensions.crypt(p_pin, extensions.gen_salt('bf')) end,
    case when p_movement = 'custom' then p_movement_data end
  )
  returning id into v_id;

  return json_build_object('id', v_id, 'code', v_code);
end;
$$;
revoke all on function public.create_tournament(text, text, int, int, text, text, text, jsonb) from public;
grant execute on function public.create_tournament(text, text, int, int, text, text, text, jsonb) to anon, authenticated;

-- Kodla katılma: hareket verisini de döner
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
    'createdAt', t.created_at,
    'finishedAt', coalesce(
      t.finished_at,
      case when t.created_at <= now() - interval '24 hours' then t.created_at + interval '24 hours' end
    )
  )
  from public.tournaments t
  where t.code = upper(trim(p_code));
$$;

-- Arşiv: hareket verisini de döner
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
