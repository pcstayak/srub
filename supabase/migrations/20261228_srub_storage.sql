-- Dedicated Srub tables. No browser read/write access: the existing Vercel
-- API owns room authorization, rules, and profile reward settlement.
begin;
create table if not exists public.srub_rooms (
  code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  body jsonb not null,
  etag text not null,
  expires_at timestamptz not null
);
create index if not exists srub_rooms_expiry_idx on public.srub_rooms (expires_at);
create table if not exists public.srub_profiles (
  id text primary key check (id ~ '^[a-f0-9]{64}$'),
  body jsonb not null,
  etag text not null
);
alter table public.srub_rooms enable row level security;
alter table public.srub_profiles enable row level security;
revoke all on table public.srub_rooms, public.srub_profiles from public, anon, authenticated;
grant select, insert, update, delete on table public.srub_rooms, public.srub_profiles to service_role;

-- Prune expired rooms opportunistically on creation. Profiles never expire.
create or replace function public.srub_prune_expired_rooms()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.srub_rooms where expires_at <= now();
  return null;
end;
$$;
revoke all on function public.srub_prune_expired_rooms() from public, anon, authenticated;
drop trigger if exists srub_prune_expired_rooms on public.srub_rooms;
create trigger srub_prune_expired_rooms before insert on public.srub_rooms
for each statement execute function public.srub_prune_expired_rooms();

-- Broadcast an invalidation only: never send the room body, player names,
-- seat secrets, nickname IDs, or a publicly guessable join code. The random
-- room identity is a capability topic, given only to authorized participants.
-- State always comes from /api/game after checking the seat secret.
create or replace function public.srub_notify_room_revision()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.body->>'revision' is distinct from old.body->>'revision' then
    begin
      perform realtime.send(
        jsonb_build_object('revision', (new.body->>'revision')::bigint),
        'srub_revision',
        'srub:' || (new.body->>'identity'),
        false
      );
    exception when others then
      -- An unavailable realtime worker must not roll back a valid game move.
      -- The client reconciles via the authoritative API when it reconnects.
      raise warning 'Srub realtime notification failed (SQLSTATE %)', sqlstate;
    end;
  end if;
  return new;
end;
$$;
revoke all on function public.srub_notify_room_revision() from public, anon, authenticated;
drop trigger if exists srub_notify_room_revision on public.srub_rooms;
create trigger srub_notify_room_revision after update on public.srub_rooms
for each row execute function public.srub_notify_room_revision();
commit;
