-- Only run on a disposable local instance.
begin;
insert into auth.users(id) select gen_random_uuid() from generate_series(1,600);
insert into med6.members(uid,visibility) select id,'public' from auth.users;
do $$
declare u uuid; first_page jsonb;second_page jsonb;
begin
 select uid into u from med6.members limit 1;
 first_page=med6.board(u,'{"scope":"public","page":0}',current_date);
 second_page=med6.board(u,'{"scope":"public","page":1}',current_date);
 if jsonb_array_length(first_page)<>25 or jsonb_array_length(second_page)<>25 then raise exception 'pagination';end if;
 if first_page->0->>'place'<>'1' or second_page->0->>'place'<>'1' then raise exception 'tie rank';end if;
 if exists(select 1 from jsonb_array_elements(first_page) a cross join jsonb_array_elements(second_page) b where a->>'handle'=b->>'handle') then raise exception 'overlap';end if;
end $$;
rollback;
