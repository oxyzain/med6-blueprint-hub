alter function public.med6_api(text,jsonb) set schema med6;
grant usage on schema med6 to authenticated;
revoke all on function med6.med6_api(text,jsonb) from public,anon;
grant execute on function med6.med6_api(text,jsonb) to authenticated;
create function public.med6_api(cmd text,p jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$
 select med6.med6_api(cmd,p)
$$;
revoke all on function public.med6_api(text,jsonb) from public,anon;
grant execute on function public.med6_api(text,jsonb) to authenticated;

