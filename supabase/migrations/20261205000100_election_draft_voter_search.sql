begin;

create function public.find_election_draft_voters(p_election uuid, p_tenant uuid, p_query text)
returns table (id uuid, email text, eligible boolean, page integer)
language sql stable security invoker set search_path = ''
as $$
  with ordered as (
    select v.id, v.email, v.eligible, row_number() over (order by v.email) as row_number
    from public.election_voters v
    join public.elections e on e.id = v.election_id
    where e.id = p_election and e.tenant_id = p_tenant and e.status = 'draft'
  )
  select ordered.id, ordered.email, ordered.eligible, ((ordered.row_number - 1) / 25 + 1)::integer
  from ordered
  where length(btrim(p_query)) between 2 and 254
    and strpos(ordered.email, lower(btrim(p_query))) > 0
  order by ordered.row_number
  limit 10;
$$;

revoke all on function public.find_election_draft_voters(uuid, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.find_election_draft_voters(uuid, uuid, text) to authenticated;

commit;
