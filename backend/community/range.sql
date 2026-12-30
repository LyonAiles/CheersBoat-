-- Additive, backwards-compatible: the former fixed-radius RPC remains unchanged.
begin;
create or replace function public.cheersboat_community_range(p_lat double precision,p_lon double precision,p_radius_km double precision)
returns table(id text,boat jsonb,updated_at timestamptz)
language sql stable security invoker set search_path = '' as $$
 select t.id,t.boat,t.updated_at
 from public.cheersboat_community_live t
 cross join lateral (select 6371 * acos(least(1.0,greatest(-1.0,
   sin(radians(p_lat))*sin(radians((t.boat->>'lat')::double precision))
   +cos(radians(p_lat))*cos(radians((t.boat->>'lat')::double precision))
    *cos(radians((t.boat->>'lon')::double precision-p_lon))))) as km) d
 where t.active and t.updated_at > statement_timestamp() - interval '90 seconds'
 and p_lat between -85 and 85 and p_lon between -180 and 180
 and p_radius_km between 10 and 10000
 -- Reader only sends its coarse cell; +/- 5 km margin, clipped on device.
 and d.km <= p_radius_km+5
 order by d.km asc,t.updated_at desc limit 120;
$$;
revoke all on function public.cheersboat_community_range(double precision,double precision,double precision) from public,anon,authenticated;
grant execute on function public.cheersboat_community_range(double precision,double precision,double precision) to service_role;
commit;
