begin;

create function public.search_election_drafts(p_tenant uuid, p_query text, p_schedule text)
returns setof public.elections
language sql stable security invoker set search_path = ''
as $$
  select e.* from public.elections e
  where e.tenant_id = p_tenant
    and e.status = 'draft'
    and length(p_query) <= 160
    and strpos(lower(e.title), lower(p_query)) > 0
    and case p_schedule
      when 'all' then true
      when 'complete' then e.starts_on is not null and e.ends_on is not null
      when 'incomplete' then e.starts_on is null or e.ends_on is null
      else false
    end;
$$;

revoke all on function public.search_election_drafts(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.search_election_drafts(uuid, text, text) to authenticated;

commit;
