alter table public.releves_bief_saisies add column if not exists source text not null default 'manual' check (source in ('manual','sondeur'));
grant insert(source) on public.releves_bief_saisies to anon,authenticated;
create unique index if not exists releves_bief_sondeur_unique_day on public.releves_bief_saisies(date) where source='sondeur';
create or replace view public.releves_bief_partages as
with ensemble as (
 select date,hauteur,created_at,0 as priorite,'manual'::text as source from public.releves_bief
 union all select date,hauteur,created_at,case when source='manual' then 2 else 1 end,source from public.releves_bief_saisies
), classement as (
 select date,hauteur,source,row_number() over(partition by date order by priorite desc,created_at desc) rang from ensemble
) select date,hauteur,source from classement where rang=1;
update nautic_daily.settings set test_enabled=false where singleton=true;
