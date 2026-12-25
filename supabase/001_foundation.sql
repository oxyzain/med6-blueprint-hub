create schema med6;
revoke all on schema med6 from public,anon,authenticated;
create table med6.config(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into med6.config values(true,false);
create table med6.catalog(id text primary key,subject text not null check(subject in ('med','sur','ped','ob')));
create table med6.members(
 uid uuid primary key references auth.users(id) on delete cascade,
 handle uuid unique not null default gen_random_uuid(),invite uuid unique not null default gen_random_uuid(),
 alias text not null default 'Student' check(length(trim(alias)) between 2 and 32 and alias !~ '[<>[:cntrl:]]'),
 avatar smallint not null default 0 check(avatar between 0 and 5),
 campus text not null default '' check(length(campus)<=48 and campus !~ '[<>[:cntrl:]]'),
 visibility text not null default 'private' check(visibility in ('friends','private','public')),
 goal text not null default 'study' check(goal in ('study','review')),
 badges text[] not null default '{}', scores jsonb not null default '{"med":0,"sur":0,"ob":0,"ped":0}',
 hits int not null default 0, bucket timestamptz not null default now()
);
create index public_members on med6.members(visibility,handle);
create table med6.work(
 uid uuid not null references med6.members on delete cascade,
 topic text not null references med6.catalog,rev int not null check(rev>0),body jsonb not null,
 touched timestamptz not null default now(),primary key(uid,topic)
);
create index work_topic on med6.work(topic);
create table med6.receipts(
 uid uuid references med6.members on delete cascade,event uuid,rev int not null,topic text not null,
 created timestamptz not null default now(),primary key(uid,event)
);
create index receipts_age on med6.receipts(created);
create table med6.credit(
 uid uuid references med6.members on delete cascade,topic text references med6.catalog,
 kind text check(kind in('study','review','import')),week date not null,earned date not null,
 points smallint check(points in(0,2,10)),primary key(uid,topic,kind,week)
);
create unique index once_ever on med6.credit(uid,topic) where kind in('study','import');
create index weekly_activity on med6.credit(week,uid,kind);
create index credit_topic on med6.credit(topic);
create table med6.friends(
 requester uuid references med6.members on delete cascade,other uuid references med6.members on delete cascade,
 accepted boolean not null default false,check(requester<>other),primary key(requester,other)
);
create unique index one_pair on med6.friends(least(requester,other),greatest(requester,other));
create index friend_other on med6.friends(other,accepted);
create table med6.blocks(
 uid uuid references med6.members on delete cascade,other uuid references med6.members on delete cascade,
 check(uid<>other),primary key(uid,other)
);
create index blocked_by on med6.blocks(other);
create table med6.rooms(
 id uuid primary key default gen_random_uuid(),owner uuid not null references med6.members on delete cascade,
 title text not null check(length(trim(title)) between 2 and 40 and title !~ '[<>[:cntrl:]]'),
 invite uuid not null unique default gen_random_uuid()
);
create index room_owner on med6.rooms(owner);
create table med6.roster(
 room uuid references med6.rooms on delete cascade,uid uuid references med6.members on delete cascade,
 primary key(room,uid)
);
create index room_member on med6.roster(uid,room);
create table med6.reactions(
 sender uuid references med6.members on delete cascade,recipient uuid references med6.members on delete cascade,
 sent date,icon smallint not null check(icon in (1,2,3)),primary key(sender,recipient,sent),check(sender<>recipient)
);
create index reactions_to on med6.reactions(recipient,sent);
do $$
declare tbl text;
begin
 foreach tbl in array array['members','work','receipts','credit','friends','blocks','rooms','roster','reactions','catalog','config'] loop
 execute format('alter table med6.%I enable row level security',tbl);
 execute format('revoke all on med6.%I from public,anon,authenticated',tbl);
 execute format('create policy no_direct_writes on med6.%I as restrictive for all to anon,authenticated using(false) with check(false)',tbl);
 end loop;
end $$;
-- Direct reads are intentionally denied. Approved projections are returned by the authenticated gateway only.
create function med6.denied(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from med6.blocks where (uid=a and other=b) or (uid=b and other=a));
$$;
create function med6.linked(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from med6.friends where accepted and ((requester=a and other=b) or (requester=b and other=a)));
$$;
create function med6.recount(u uuid) returns void language plpgsql set search_path='' as $$
declare sc jsonb; earned text[];
begin
 select jsonb_object_agg(subject,pct) into sc from (
 select c.subject,100.0*count(*) filter(where w.body->>'status'='2')/count(*) pct from med6.catalog c
 left join med6.work w on w.topic=c.id and w.uid=u group by c.subject) as a;
 select array_agg(distinct b) into earned from (
 select unnest(badges) as b from med6.members where uid=u
 union select key||n from jsonb_each_text(sc) cross join unnest(array[25,50,75,100]) n where value::numeric>=n) v;
 update med6.members set scores=sc,badges=coalesce(earned,'{}') where uid=u;
end $$;
create function med6.apply_item(u uuid,op jsonb,dd date) returns jsonb language plpgsql set search_path='' as $$
declare w med6.work; previous med6.receipts; body_in jsonb=op->'value'; k text=op->>'kind';item text=op->>'id';
 ev uuid=(op->>'event')::uuid; v int; monday date=date_trunc('week',dd::timestamp)::date;
begin
 if not exists(select 1 from med6.catalog where id=item) or ev is null or
 k is null or k not in ('edit','import','study','review') or jsonb_typeof(body_in) is distinct from 'object'
 or octet_length(body_in::text)>45000 or (body_in-array['status','reviews','due','note','updated','estimate','star','confidence'])<>'{}'::jsonb
 or length(body_in->>'note')>3000 or coalesce(body_in->>'status','0') !~ '^[012]$'
 or coalesce(body_in->>'confidence','0') !~ '^[0123]$'
 or coalesce(body_in->>'due','') !~ '^(20[0-9]{2}-[0-9]{2}-[0-9]{2})?$'
 or (body_in?'reviews' and jsonb_typeof(body_in->'reviews')<>'array')
 or (body_in?'status' and jsonb_typeof(body_in->'status')<>'number')
 or (body_in?'note' and jsonb_typeof(body_in->'note')<>'string')
 then raise exception 'invalid record';end if;
 select * into previous from med6.receipts where uid=u and event=ev;
 if found then
  if previous.topic<>item then raise exception 'mismatched key';end if;
  return jsonb_build_object('event',ev,'rev',previous.rev);
 end if;
 select * into w from med6.work where uid=u and topic=item;
 if coalesce(w.rev,0) is distinct from (op->>'base')::int then
 return jsonb_build_object('conflict',true,'id',item,'rev',coalesce(w.rev,0),'value',coalesce(w.body,'{}'));
 end if;
 if w.body?'note' and not(body_in?'note') then body_in=body_in||jsonb_build_object('note',w.body->'note');end if;
 v=coalesce(w.rev,0)+1;
 insert into med6.work(uid,topic,rev,body) values(u,item,v,body_in)
 on conflict(uid,topic) do update set rev=v,body=body_in,touched=now();
 insert into med6.receipts(uid,event,rev,topic) values(u,ev,v,item);
 if body_in->>'status'='2' and coalesce(w.body->>'status','0')<>'2' then
  if k='study' and (select count(*) from med6.credit where uid=u and earned=dd and kind='study')<30 then
   insert into med6.credit values(u,item,'study',monday,dd,10) on conflict do nothing;
  else
   insert into med6.credit values(u,item,'import',monday,dd,0) on conflict do nothing;
  end if;
 end if;
 if k='review' and jsonb_array_length(body_in->'reviews')>coalesce(jsonb_array_length(w.body->'reviews'),0)
 and (select count(*) from med6.credit where uid=u and week=monday and kind='review')<20 then
 insert into med6.credit values(u,item,'review',monday,dd,2) on conflict do nothing;
 end if;
 return jsonb_build_object('event',ev,'rev',v);
end $$;
revoke all on all functions in schema med6 from public,anon,authenticated;

