-- Run after schema deployment, within one transaction. No synthetic data commit.
begin;
do $$
declare
 test_id text := repeat('f',64);
 b jsonb := jsonb_build_object('name','isolated test','lat',0,'lon',0);
begin
 if exists(select 1 from public.cheersboat_community_live where id=test_id) then raise exception 'test id already in use'; end if;
 if has_table_privilege('anon','public.cheersboat_community_live','select')
    or has_table_privilege('authenticated','public.cheersboat_community_live','insert')
    or has_function_privilege('anon','public.cheersboat_community_write(text,jsonb)','execute')
    or has_function_privilege('anon','public.cheersboat_community_nearby(double precision,double precision)','execute')
    or has_function_privilege('authenticated','public.cheersboat_community_stop(text)','execute') then
    raise exception 'unexpected public privilege';
 end if;
 if not public.cheersboat_community_write(test_id,b) then raise exception 'write failed'; end if;
 if public.cheersboat_community_write(test_id,b) then raise exception 'rate limiter failed'; end if;
 if not exists(select 1 from public.cheersboat_community_nearby(0,0) where id=test_id) then raise exception 'nearby retrieval failed'; end if;
 if exists(select 1 from public.cheersboat_community_nearby(1,1) where id=test_id) then raise exception 'radius failed'; end if;
 update public.cheersboat_community_live set updated_at=statement_timestamp()-interval '91 seconds' where id=test_id;
 if exists(select 1 from public.cheersboat_community_nearby(0,0) where id=test_id) then raise exception 'expiry failed'; end if;
 if not public.cheersboat_community_stop(test_id) then raise exception 'stop failed'; end if;
 if public.cheersboat_community_write(test_id,b) then raise exception 'late write not blocked'; end if;
 if exists(select 1 from public.cheersboat_community_live where id=test_id and (active or boat is not null)) then raise exception 'position not cleared'; end if;
end $$;
rollback;
