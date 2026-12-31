-- Disable all synthetic daily writes, including calls by older clients and the visit trigger.
-- Keep earlier synthetic rows for audit only; neither the RPC nor the new page exposes them as readings.
create or replace function nautic_daily.refresh(consulted boolean default false)
returns void language plpgsql security invoker set search_path = pg_catalog as $$
begin
 return;
end
$$;
create or replace function public.actualiser_niveau_bateau()
returns setof public.nautic_water_daily language sql stable security invoker set search_path = pg_catalog as $$
 select * from public.nautic_water_daily where source='sondeur' and average>0 order by date;
$$;
update nautic_daily.settings set test_enabled=false where singleton;
select cron.alter_job(job_id := jobid, active := false)
from cron.job where jobname='nautic-water-20h-paris' and command='select nautic_daily.refresh(false)' and active;
