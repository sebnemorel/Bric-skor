-- =====================================================================
-- Briç Skor Akdeniz · 16. güncelleme: bir oyuncu = bir telefon
--
-- 15'i çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Oyuncu "Kimsiniz?" ekranında kendini seçince telefon o oyuncuya bağlanır:
--   - aynı oyuncuyu başka bir telefon seçemez,
--   - bir telefon aynı turnuvada ikinci bir oyuncuyu seçemez.
-- Yanlış seçim ya da telefon değişikliğinde bağlantıyı hakem serbest bırakır.
-- Tablo doğrudan okunamaz/yazılamaz; sadece aşağıdaki fonksiyonlarla.
-- =====================================================================

create table if not exists public.player_claims (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  slot          text not null check (slot ~ '^(NS|EW)-[0-9]{1,3}-[12]$'),
  device_id     text not null check (length(device_id) between 8 and 64),
  claimed_at    timestamptz not null default now(),
  primary key (tournament_id, slot)
);
create unique index if not exists player_claims_device on public.player_claims (tournament_id, device_id);

alter table public.player_claims enable row level security;
revoke all on public.player_claims from anon, authenticated;

-- Oyuncu kendini seçer. Döner: 'ok' | 'taken' | 'device:<slot>' (bu telefon başka oyuncuya bağlı) | 'closed'
create or replace function public.claim_player(p_code text, p_slot text, p_device text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_other text;
begin
  if p_slot !~ '^(NS|EW)-[0-9]{1,3}-[12]$' or length(coalesce(p_device, '')) not between 8 and 64 then
    return 'closed';
  end if;
  select id into v_id from public.tournaments
   where code = upper(p_code) and finished_at is null and created_at > now() - interval '24 hours';
  if not found then
    return 'closed';
  end if;

  select slot into v_other from public.player_claims where tournament_id = v_id and device_id = p_device;
  if found then
    return case when v_other = p_slot then 'ok' else 'device:' || v_other end;
  end if;

  if exists (select 1 from public.player_claims where tournament_id = v_id and slot = p_slot) then
    return 'taken';
  end if;

  insert into public.player_claims (tournament_id, slot, device_id) values (v_id, p_slot, p_device)
  on conflict do nothing;
  -- aynı anda iki telefon seçtiyse kazananı kontrol et
  return case
    when exists (select 1 from public.player_claims where tournament_id = v_id and slot = p_slot and device_id = p_device) then 'ok'
    else 'taken'
  end;
end;
$$;
revoke all on function public.claim_player(text, text, text) from public;
grant execute on function public.claim_player(text, text, text) to anon, authenticated;

-- Bu telefon bu turnuvada hangi oyuncuya bağlı? (uygulama sıfırlanıp tekrar girilince geri yüklemek için)
create or replace function public.my_claim(p_code text, p_device text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.slot from public.player_claims c
  join public.tournaments t on t.id = c.tournament_id
  where t.code = upper(p_code) and c.device_id = p_device
$$;
revoke all on function public.my_claim(text, text) from public;
grant execute on function public.my_claim(text, text) to anon, authenticated;

-- Hakem şifresi / kurucu anahtarı kontrolü (diğer td_ fonksiyonlarıyla aynı kural)
create or replace function public._td_ok(p_id uuid, p_secret text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
begin
  select * into t from public.tournaments where id = p_id for update;
  if not found then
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
revoke all on function public._td_ok(uuid, text) from public, anon, authenticated;

-- Hakem: hangi oyuncular bir telefona bağlı?
create or replace function public.td_list_claims(p_id uuid, p_secret text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public._td_ok(p_id, p_secret) then
    return null;
  end if;
  return coalesce(
    (select json_agg(json_build_object('slot', slot, 'claimedAt', claimed_at) order by slot)
       from public.player_claims where tournament_id = p_id),
    '[]'::json);
end;
$$;
revoke all on function public.td_list_claims(uuid, text) from public;
grant execute on function public.td_list_claims(uuid, text) to anon, authenticated;

-- Hakem: bir oyuncunun telefon bağlantısını serbest bırakır (yanlış seçim, telefon değişti…)
create or replace function public.td_release_claim(p_id uuid, p_secret text, p_slot text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public._td_ok(p_id, p_secret) then
    return false;
  end if;
  delete from public.player_claims where tournament_id = p_id and slot = p_slot;
  return true;
end;
$$;
revoke all on function public.td_release_claim(uuid, text, text) from public;
grant execute on function public.td_release_claim(uuid, text, text) to anon, authenticated;
