-- CheersBoat community pilot. Apply only at release; no existing tables are modified.
-- Raw session capability never leaves the Edge Function. Only its SHA-256 id is stored.
begin;
create table if not exists public.cheersboat_community_live (
 id text primary key check (id ~ '^[0-9a-f]{64}$'),
 active boolean not null default true,
 boat jsonb,
 updated_at timestamptz not null default statement_timestamp(),
 check ((active and boat is not null) or (not active and boat is null))
);
alter table public.cheersboat_community_live enable row level security;
revoke all on public.cheersboat_community_live from public, anon, authenticated;
grant select,insert,update,delete on public.cheersboat_community_live to service_role;
create index if not exists cheersboat_community_expiry on public.cheersboat_community_live(updated_at);

create or replace function public.cheersboat_community_write(p_id text, p_boat jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 -- Bounded pilot; serialize new sessions so arbitrary new capability keys cannot
 -- grow storage without limit. Existing sessions remain writable at capacity.
 perform pg_catalog.pg_advisory_xact_lock(734092518);
 if not exists(select 1 from public.cheersboat_community_live where id=p_id)
    and (select count(*) from public.cheersboat_community_live)>=1000 then return false; end if;
 insert into public.cheersboat_community_live as t (id, active, boat, updated_at)
 values (p_id,true,p_boat,statement_timestamp())
 on conflict (id) do update set boat=excluded.boat, updated_at=excluded.updated_at
 where t.active and t.updated_at < statement_timestamp() - interval '10 seconds';
 return found;
end;
$$;
-- A tombstone prevents delayed publication requests from reactivating a stopped session.
create or replace function public.cheersboat_community_stop(p_id text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(734092518);
 if not exists(select 1 from public.cheersboat_community_live where id=p_id)
    and (select count(*) from public.cheersboat_community_live)>=1000 then return false; end if;
 insert into public.cheersboat_community_live (id,active,boat,updated_at)
 values (p_id,false,null,statement_timestamp())
 on conflict (id) do update set active=false,boat=null,updated_at=statement_timestamp();
 return true;
end;
$$;
create or replace function public.cheersboat_community_nearby(p_lat double precision,p_lon double precision)
returns table(id text,boat jsonb,updated_at timestamptz)
language sql stable security invoker set search_path = '' as $$
 select t.id,t.boat,t.updated_at
 from public.cheersboat_community_live t
 where t.active and t.updated_at > statement_timestamp() - interval '90 seconds'
 and abs((t.boat->>'lat')::double precision-p_lat) <= 0.19
 and 6371000 * acos(least(1.0,greatest(-1.0,
   sin(radians(p_lat))*sin(radians((t.boat->>'lat')::double precision))
   +cos(radians(p_lat))*cos(radians((t.boat->>'lat')::double precision))
    *cos(radians((t.boat->>'lon')::double precision-p_lon))))) <= 20000
 order by t.updated_at desc limit 120;
$$;
revoke all on function public.cheersboat_community_write(text,jsonb) from public,anon,authenticated;
revoke all on function public.cheersboat_community_stop(text) from public,anon,authenticated;
revoke all on function public.cheersboat_community_nearby(double precision,double precision) from public,anon,authenticated;
grant execute on function public.cheersboat_community_write(text,jsonb) to service_role;
grant execute on function public.cheersboat_community_stop(text) to service_role;
grant execute on function public.cheersboat_community_nearby(double precision,double precision) to service_role;
-- Do not retain track history. Physical removal after a short safety window.
create extension if not exists pg_cron;
select cron.schedule('cheersboat-community-expiry','* * * * *',
  $$delete from public.cheersboat_community_live where updated_at < statement_timestamp() - interval '3 minutes'$$);
commit;
