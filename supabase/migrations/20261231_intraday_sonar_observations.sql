-- Every verified measurement is immutable and timestamped. Existing daily
-- manual entries, previously published sonar rows and the legacy RPC survive.
create table if not exists public.releves_bief_sondeur (
  mesure_at timestamptz primary key,
  date date not null,
  hauteur numeric not null check (hauteur > 0 and hauteur <= 5),
  check (date = (mesure_at at time zone 'Europe/Paris')::date)
);
create index if not exists releves_bief_sondeur_date_time_idx
  on public.releves_bief_sondeur(date, mesure_at desc);
alter table public.releves_bief_sondeur enable row level security;
revoke all on public.releves_bief_sondeur from public, anon, authenticated;
grant select on public.releves_bief_sondeur to anon, authenticated;
grant insert (mesure_at,date,hauteur) on public.releves_bief_sondeur to anon, authenticated;
create policy "Lecture publique des relevés sondeur horodatés"
  on public.releves_bief_sondeur for select to anon,authenticated using (true);
create policy "Ajout borné des relevés sondeur horodatés"
  on public.releves_bief_sondeur for insert to anon,authenticated
  with check (date >= date '2020-01-01' and date <= (now() at time zone 'Europe/Paris')::date
    and mesure_at <= now() + interval '5 minutes' and hauteur > 0 and hauteur <= 5);

-- Keep exactly one point per calendar day for every existing display.
-- A later genuine sonar observation supersedes an earlier manual correction;
-- a later manual correction supersedes the last observation. Untimed legacy
-- readings retain their original selection rules.
create or replace view public.releves_bief_partages
with (security_invoker = true) as
with manual as (
 select date,hauteur,created_at,0 as priorite from public.releves_bief
 union all select date,hauteur,created_at,1 as priorite from public.releves_bief_saisies where source='manual'
), latest_manual as (
 select distinct on (date) date,hauteur,created_at from manual
 order by date,priorite desc,created_at desc
), legacy_sonar as (
 select date,hauteur from public.releves_bief_saisies where source='sondeur' and hauteur>0
), timed_sonar as (
 select distinct on (date) date,hauteur,mesure_at from public.releves_bief_sondeur
 order by date,mesure_at desc
), days as (
 select date from latest_manual union select date from legacy_sonar union select date from timed_sonar
), ranked as (
 select d.date,m.hauteur as manual_height,l.hauteur as legacy_height,t.hauteur as timed_height,t.mesure_at,
  (t.mesure_at is not null and (m.hauteur is null or m.hauteur=0 or t.mesure_at>m.created_at)) as use_timed,
  ((m.hauteur is null or m.hauteur=0) and l.hauteur is not null) as use_legacy
 from days d left join latest_manual m using(date) left join legacy_sonar l using(date) left join timed_sonar t using(date)
)
select date,
 case when use_timed then timed_height when use_legacy then legacy_height else manual_height end as hauteur,
 case when use_timed or use_legacy then 'sondeur'::text else 'manual'::text end as source,
 case when use_timed then mesure_at else null::timestamptz end as mesure_at
from ranked;

create or replace function public.enregistrer_hauteur_sondeur(p_mesure_at timestamptz,p_hauteur numeric)
returns text language plpgsql security invoker set search_path = '' as $$
declare d date; stored numeric; visible_at timestamptz; visible_height numeric;
begin
 if p_mesure_at is null or p_hauteur is null or p_hauteur<=0 or p_hauteur>5
   or p_mesure_at > now() + interval '5 minutes' then return 'invalid'; end if;
 d := (p_mesure_at at time zone 'Europe/Paris')::date;
 if d < date '2020-01-01' or d > (now() at time zone 'Europe/Paris')::date then return 'invalid'; end if;
 insert into public.releves_bief_sondeur(mesure_at,date,hauteur)
 values(p_mesure_at,d,p_hauteur) on conflict (mesure_at) do nothing;
 select hauteur into stored from public.releves_bief_sondeur where mesure_at=p_mesure_at;
 if stored is distinct from p_hauteur then return 'unconfirmed'; end if;
 select v.mesure_at,v.hauteur into visible_at,visible_height from public.releves_bief_partages v where v.date=d;
 if visible_at=p_mesure_at and visible_height=p_hauteur then return 'confirmed'; end if;
 return 'archived';
end;
$$;
revoke all on function public.enregistrer_hauteur_sondeur(timestamptz,numeric) from public;
grant execute on function public.enregistrer_hauteur_sondeur(timestamptz,numeric) to anon,authenticated;
