-- A manual nonzero observation outranks all automatic readings. A zero
-- placeholder may be completed by a positive sonar observation.
create or replace view public.releves_bief_partages
with (security_invoker = true) as
with manual as (
 select date,hauteur,created_at,0 as priorite from public.releves_bief
 union all select date,hauteur,created_at,1 as priorite from public.releves_bief_saisies where source='manual'
), latest_manual as (
 select distinct on (date) date,hauteur from manual order by date,priorite desc,created_at desc
), sonar as (
 select date,hauteur from public.releves_bief_saisies where source='sondeur' and hauteur>0
), days as (
 select date from latest_manual union select date from sonar
)
select d.date,
 case when m.hauteur is null or m.hauteur=0 then coalesce(s.hauteur,m.hauteur) else m.hauteur end as hauteur,
 case when (m.hauteur is null or m.hauteur=0) and s.hauteur is not null then 'sondeur'::text else 'manual'::text end as source
from days d left join latest_manual m using(date) left join sonar s using(date);

create or replace function public.completer_hauteur_sondeur(p_date date,p_hauteur numeric)
returns text language plpgsql security invoker set search_path = '' as $$
declare observed numeric; origin text;
begin
 if p_date is null or p_date < date '2020-01-01' or p_date > (now() at time zone 'Europe/Paris')::date
   or p_hauteur is null or p_hauteur <= 0 or p_hauteur > 5 then
   return 'invalid';
 end if;
 -- Existing column-level insert privileges and RLS still apply.
 -- If a manual reading arrives concurrently, the view always preserves it.
 insert into public.releves_bief_saisies(date,hauteur,source)
 select p_date,p_hauteur,'sondeur'
 where not exists (select 1 from public.releves_bief_partages v where v.date=p_date and v.hauteur<>0)
 on conflict (date) where source='sondeur' do nothing;
 select v.hauteur,v.source into observed,origin from public.releves_bief_partages v where v.date=p_date;
 if origin='sondeur' and observed=p_hauteur then return 'confirmed'; end if;
 if observed is not null and observed<>0 then return 'already_filled'; end if;
 return 'unconfirmed';
end;
$$;
revoke all on function public.completer_hauteur_sondeur(date,numeric) from public;
grant execute on function public.completer_hauteur_sondeur(date,numeric) to anon,authenticated;
