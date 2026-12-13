-- =====================================================================
-- Briç Skor Akdeniz · 17. güncelleme: otomatik tur geçişi ve ara
--
-- 16'yı çalıştırdıysan SADECE bu dosyayı çalıştır. Tekrar çalıştırılması zararsızdır.
--
-- Tur süresi bitince sonraki tur kendiliğinden başlar (son tura kadar).
-- Hakem önceden "X. turdan sonra Y dakika ara" girebilir ya da o an "Ara ver" diyebilir.
-- Hesabı telefonlar/ekranlar yapar; sunucu sadece hakemin son ayarını saklar.
-- =====================================================================

alter table public.timers add column if not exists phase text not null default 'round';
alter table public.timers drop constraint if exists timers_phase_check;
alter table public.timers add constraint timers_phase_check check (phase in ('round', 'break'));
-- [{"after": 3, "minutes": 15}, ...]  = 3. turdan sonra 15 dk ara
alter table public.timers add column if not exists breaks jsonb not null default '[]'::jsonb;
alter table public.timers add column if not exists last_round int check (last_round between 1 and 60);

create or replace function public.td_set_timer_v2(
  p_id uuid, p_secret text, p_round int, p_minutes int, p_running boolean, p_seconds int,
  p_phase text, p_breaks jsonb, p_last_round int
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
  secs int := greatest(0, least(coalesce(p_seconds, 0), 86400));
  brk jsonb := coalesce(p_breaks, '[]'::jsonb);
begin
  if jsonb_typeof(brk) <> 'array' or jsonb_array_length(brk) > 30 then
    brk := '[]'::jsonb;
  end if;
  select * into t from public.tournaments where id = p_id for update;
  if not found or t.finished_at is not null or t.created_at <= now() - interval '24 hours' then
    return false;
  end if;
  if not (
    t.admin_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
    or (t.pin_hash is not null and t.pin_failures < 10
        and extensions.crypt(coalesce(p_secret, ''), t.pin_hash) = t.pin_hash)
  ) then
    if t.pin_hash is not null then
      update public.tournaments set pin_failures = pin_failures + 1 where id = t.id;
    end if;
    return false;
  end if;

  insert into public.timers (tournament_id, round, round_minutes, ends_at, remaining_sec, phase, breaks, last_round, updated_at)
  values (
    p_id,
    greatest(1, least(coalesce(p_round, 1), 60)),
    greatest(1, least(coalesce(p_minutes, 20), 240)),
    case when p_running then now() + make_interval(secs => secs) end,
    case when p_running then null else secs end,
    case when p_phase = 'break' then 'break' else 'round' end,
    brk,
    case when p_last_round between 1 and 60 then p_last_round end,
    now()
  )
  on conflict (tournament_id) do update set
    round = excluded.round,
    round_minutes = excluded.round_minutes,
    ends_at = excluded.ends_at,
    remaining_sec = excluded.remaining_sec,
    phase = excluded.phase,
    breaks = excluded.breaks,
    last_round = excluded.last_round,
    updated_at = now();
  return true;
end;
$$;

create or replace function public.get_timer(p_id uuid)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'timer', (
      select json_build_object(
        'round', x.round,
        'roundMinutes', x.round_minutes,
        'endsAt', x.ends_at,
        'remainingSec', x.remaining_sec,
        'phase', x.phase,
        'breaks', x.breaks,
        'lastRound', x.last_round
      )
      from public.timers x where x.tournament_id = p_id
    ),
    'now', now()
  );
$$;

revoke all on function public.td_set_timer_v2(uuid, text, int, int, boolean, int, text, jsonb, int) from public;
grant execute on function public.td_set_timer_v2(uuid, text, int, int, boolean, int, text, jsonb, int) to anon, authenticated;
revoke all on function public.get_timer(uuid) from public;
grant execute on function public.get_timer(uuid) to anon, authenticated;
