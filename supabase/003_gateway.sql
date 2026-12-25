create function med6.board(u uuid,p jsonb,monday date) returns jsonb language plpgsql set search_path='' as $$
declare scope_name text=coalesce(p->>'scope','public');subj text=coalesce(p->>'subject','all');weekly boolean=coalesce(p->>'period','')='week'; rid uuid;result jsonb;
begin
 if scope_name not in ('public','friends','room') or subj not in ('med','sur','ped','ob','all') then raise exception 'invalid board';end if;
 if scope_name='room' then
  rid=(p->>'room')::uuid;
  if not exists(select 1 from med6.roster where uid=u and room=rid) then raise exception 'not a member';end if;
 end if;
 with eligible as (
 select m.uid,m.handle,m.alias,m.avatar,m.scores,m.badges,m.goal
 from med6.members m
 where not med6.denied(u,m.uid) and (
  (scope_name='public' and m.visibility='public') or
  (scope_name='friends' and m.visibility<>'private' and (m.uid=u or med6.linked(u,m.uid))) or
  (scope_name='room' and m.visibility<>'private' and exists(select 1 from med6.roster r where r.uid=m.uid and r.room=rid)))
 ), points as (
 select c.uid, sum(c.points) as xp, count(*) filter(where c.kind='study') as studied,count(*) filter(where c.kind='review') as reviewed
 from med6.credit c join med6.catalog t on t.id=c.topic where c.week=monday and (subj='all' or t.subject=subj) group by c.uid
 ), scores as (
 select m.handle,m.alias,m.avatar,m.badges,case when weekly then coalesce(w.xp,0)
 when subj='all' then round((select avg(value::numeric) from jsonb_each_text(m.scores)),2)
 else round((m.scores->>subj)::numeric,2) end score,
 case when scope_name<>'public' and subj='all' then case when m.goal='study' then coalesce(w.studied,0)>=5 else coalesce(w.reviewed,0)>=3 end end as challenge
 from eligible m left join points w on w.uid=m.uid
 ), ranked as (
 select handle,alias,avatar,score,challenge,rank() over(order by score desc) as place from scores
 order by score desc,handle limit 25 offset least(50000,greatest(0,(p->>'page')::int))*25
 )
 select coalesce(jsonb_agg(to_jsonb(ranked) order by place,handle),'[]') into result from ranked;
 return result;
end $$;
create function med6.summary(u uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'me',(select jsonb_build_object('alias',m.alias,'handle',m.handle,'avatar',m.avatar,'campus',m.campus,'visibility',m.visibility,'invite',m.invite,'goal',m.goal,'badges',m.badges) from med6.members m where uid=u),
 'friends',coalesce((select jsonb_agg(jsonb_build_object('handle',m.handle,'alias',m.alias,'avatar',m.avatar,'state',case when f.accepted then 'accepted' when f.requester=u then 'sent' else 'received' end,
 'scores',case when f.accepted and m.visibility<>'private' then m.scores end,
 'badges',case when f.accepted and m.visibility<>'private' then m.badges end,
 'campus',case when f.accepted and m.visibility<>'private' then m.campus end,
 'reaction',case when f.accepted then (select icon from med6.reactions where recipient=u and sender=m.uid order by sent desc limit 1) end))
 from med6.friends f join med6.members m on m.uid=case when f.requester=u then f.other else f.requester end
 where (u=f.requester or u=f.other) and not med6.denied(u,m.uid)),'[]'::jsonb),
 'blocked',coalesce((select jsonb_agg(jsonb_build_object('handle',m.handle,'alias',m.alias)) from med6.blocks b join med6.members m on b.other=m.uid where b.uid=u),'[]'::jsonb),
 'rooms',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'owner',u=r.owner,'title',r.title,'invite',case when u=r.owner then r.invite end)) from med6.rooms r join med6.roster a on a.room=r.id where a.uid=u),'[]'::jsonb))
$$;
create function public.med6_api(cmd text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid=auth.uid();other_id uuid;rid uuid;dd date=(now() at time zone 'Asia/Baghdad')::date;data jsonb;result jsonb;elem jsonb;member med6.members;hit_count int;
begin
 if u is null or not exists(select 1 from auth.users where id=u and coalesce(is_anonymous,false)=false and deleted_at is null)
 or not exists(select 1 from auth.sessions where user_id=u and id=(auth.jwt()->>'session_id')::uuid)
 then raise exception 'authentication required';end if;
 if not (select enabled from med6.config) and cmd not in ('delete','export','private') then raise exception 'paused';end if;
 if octet_length(p::text)>160000 then raise exception 'too large';end if;
 if cmd='delete' then
  delete from auth.sessions where user_id=u;
  delete from auth.users where id=u;
  return '{"deleted":true}';
 end if;
 insert into med6.members(uid) values(u) on conflict do nothing;
 update med6.members set hits=case when bucket<now()-interval '1 minute' then 1 else hits+1 end,
 bucket=case when bucket<now()-interval '1 minute' then now() else bucket end where uid=u returning * into member;
 hit_count=member.hits;
 if hit_count>90 and cmd not in ('private','export') then return '{"limited":true}';end if;
 if cmd='profile' then
 update med6.members set alias=trim(p->>'alias'),visibility=p->>'visibility',avatar=(p->>'avatar')::smallint,
 campus=trim(coalesce(p->>'campus','')),goal=coalesce(p->>'goal','study') where uid=u;
 elsif cmd='private' then update med6.members set visibility='private' where uid=u;
 elsif cmd='sync' then
  if jsonb_array_length(p->'ops')>20 then raise exception 'batch limit';end if;
  result='[]'::jsonb;
  for elem in select value from jsonb_array_elements(p->'ops') loop
   data=med6.apply_item(u,elem,dd);
   result=result||jsonb_build_array(data);
   exit when data?'conflict';
  end loop;
  perform med6.recount(u);return result;
 elsif cmd='pull' or cmd='export' then
  select coalesce(jsonb_agg(jsonb_build_object('id',topic,'value',body,'rev',rev)),'[]') into data from med6.work where uid=u;
  if cmd='pull' then return data;end if;
  return jsonb_build_object('profile',med6.summary(u),'records',data,'credit',(select jsonb_agg(to_jsonb(c)-'uid') from med6.credit c where uid=u));
 elsif cmd='board' then return med6.board(u,p,date_trunc('week',dd::timestamp)::date);
 elsif cmd='request' then
  select uid into other_id from med6.members where invite=(p->>'invite')::uuid;
  if other_id is null or other_id=u or med6.denied(u,other_id) then raise exception 'invalid invitation';end if;
  insert into med6.friends values (u,other_id,false) on conflict do nothing;
 elsif cmd in ('accept','unfriend','block','unblock','react','remove') then
  select uid into other_id from med6.members where handle=(p->>'handle')::uuid;
  if other_id is null or other_id=u then raise exception 'invalid member';end if;
  if cmd='block' then
    insert into med6.blocks values(u,other_id) on conflict do nothing;
    delete from med6.friends where (requester=u and other=other_id) or (requester=other_id and other=u);
    delete from med6.reactions where (sender=u and recipient=other_id) or (sender=other_id and recipient=u);
  elsif cmd='unblock' then delete from med6.blocks where uid=u and other=other_id;
  elsif cmd='accept' and not med6.denied(u,other_id) then update med6.friends set accepted=true where requester=other_id and other=u;
  elsif cmd='unfriend' then delete from med6.friends where (requester=u and other=other_id) or (requester=other_id and other=u);
  elsif cmd='react' and med6.linked(u,other_id) and not med6.denied(u,other_id) then
   insert into med6.reactions values(u,other_id,dd,(p->>'icon')::smallint) on conflict do nothing;
  elsif cmd='remove' then
   update med6.rooms set invite=gen_random_uuid() where id=(p->>'room')::uuid and owner=u returning id into rid;
   if rid is null then raise exception 'owner required';end if;
   delete from med6.roster where room=rid and uid=other_id;
  else raise exception 'not allowed';end if;
 elsif cmd='create' then
  if (select count(*) from med6.rooms where owner=u)>=10 then raise exception 'room limit';end if;
  insert into med6.rooms(owner,title) values(u,trim(p->>'title')) returning id into rid;
  insert into med6.roster values(rid,u);
 elsif cmd='join' then
  select id into rid from med6.rooms where invite=(p->>'invite')::uuid and not med6.denied(u,owner);
  if rid is null or (select count(*) from med6.roster where uid=u)>=25 then raise exception 'invitation unavailable';end if;
  insert into med6.roster values(rid,u) on conflict do nothing;
 elsif cmd='roster' then
  rid=(p->>'room')::uuid;
  if not exists(select 1 from med6.roster where room=rid and uid=u) then raise exception 'not a member';end if;
  select coalesce(jsonb_agg(jsonb_build_object('handle',handle,'alias',alias,'avatar',avatar)),'[]') into result
   from med6.members m join med6.roster r on m.uid=r.uid where r.room=rid and not med6.denied(u,m.uid);
  return result;
 elsif cmd='leave' then
  rid=(p->>'room')::uuid;
  delete from med6.rooms where id=rid and owner=u;
  delete from med6.roster where uid=u and room=rid;
 elsif cmd='rotate' then update med6.members set invite=gen_random_uuid() where uid=u;
 elsif cmd<>'summary' then raise exception 'invalid operation';
 end if;
 return med6.summary(u);
end $$;
revoke all on all functions in schema med6 from public,anon,authenticated;
revoke all on function public.med6_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.med6_api(text,jsonb) to authenticated;

