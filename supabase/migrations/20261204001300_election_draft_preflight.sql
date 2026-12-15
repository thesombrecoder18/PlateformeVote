begin;

create function public.inspect_election_draft(p_election uuid, p_tenant uuid)
returns table (
  missing_dates boolean,
  contest_count integer,
  incomplete_contests integer,
  eligible_count integer,
  missing_tie_policy boolean,
  custom_messages integer
)
language sql stable security invoker set search_path = ''
as $$
  select
    e.starts_on is null or e.ends_on is null,
    contests.total,
    contests.incomplete,
    (select count(*)::integer from public.election_voters v where v.election_id = e.id and v.eligible),
    e.tie_policy is null,
    (select count(*)::integer from public.election_messages m where m.election_id = e.id)
  from public.elections e
  cross join lateral (
    select count(*)::integer as total,
      count(*) filter (where choices.total < greatest(2, c.max_selections, coalesce(c.seats, 0)))::integer
        as incomplete
    from public.election_contests c
    cross join lateral (
      select count(*) as total from public.election_choices choice where choice.contest_id = c.id
    ) choices
    where c.election_id = e.id
  ) contests
  where e.id = p_election and e.tenant_id = p_tenant and e.status = 'draft';
$$;

revoke all on function public.inspect_election_draft(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.inspect_election_draft(uuid, uuid) to authenticated;

commit;
