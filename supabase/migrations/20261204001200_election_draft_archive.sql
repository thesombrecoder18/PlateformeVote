begin;

alter table public.elections drop constraint elections_status_check;
alter table public.elections add constraint elections_status_check check (status in ('draft', 'archived'));

create function public.set_election_draft_archive(
  p_election uuid, p_tenant uuid, p_version timestamptz, p_archive boolean
) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if p_archive is null or not exists (
    select 1 from public.organization_memberships m
    join public.organizations o on o.tenant_id = m.tenant_id
    where m.user_id = (select auth.uid()) and m.tenant_id = p_tenant and o.status = 'active'
      and m.role in ('organization_admin', 'election_manager')
      and (select public.organization_session_has_required_assurance())
  ) then
    return false;
  end if;
  update public.elections e
    set status = case when p_archive then 'archived' else 'draft' end
    where e.id = p_election and e.tenant_id = p_tenant and e.updated_at = p_version
      and e.status = case when p_archive then 'draft' else 'archived' end;
  return found;
end;
$$;
revoke all on function public.set_election_draft_archive(uuid, uuid, timestamptz, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.set_election_draft_archive(uuid, uuid, timestamptz, boolean)
  to authenticated;

-- A child edit and an archive transition cannot commit past one another.
create function public.require_active_draft_for_child_edit()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  election uuid;
  election_status text;
begin
  if tg_table_name = 'election_choices' then
    select c.election_id into election from public.election_contests c
      where c.id = coalesce(new.contest_id, old.contest_id);
  else
    election := coalesce(new.election_id, old.election_id);
  end if;

  select e.status into election_status from public.elections e where e.id = election for share;
  if tg_op = 'DELETE' and election_status is null then
    return old; -- a parent removed by a cascading delete is already absent in this transaction
  end if;
  if election_status is distinct from 'draft' then
    raise exception 'Election draft is unavailable' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.require_active_draft_for_child_edit() from public;

create trigger election_contests_require_draft before insert or update or delete on public.election_contests
  for each row execute function public.require_active_draft_for_child_edit();
create trigger election_choices_require_draft before insert or update or delete on public.election_choices
  for each row execute function public.require_active_draft_for_child_edit();
create trigger election_voters_require_draft before insert or update or delete on public.election_voters
  for each row execute function public.require_active_draft_for_child_edit();
create trigger election_messages_require_draft before insert or update or delete on public.election_messages
  for each row execute function public.require_active_draft_for_child_edit();

drop function public.search_election_drafts(uuid, text, text);
create function public.search_election_drafts(p_tenant uuid, p_query text, p_schedule text, p_status text default 'draft')
returns setof public.elections
language sql stable security invoker set search_path = ''
as $$
  select e.* from public.elections e
  where e.tenant_id = p_tenant and e.status = p_status and p_status in ('draft', 'archived')
    and length(p_query) <= 160 and strpos(lower(e.title), lower(p_query)) > 0
    and case p_schedule
      when 'all' then true
      when 'complete' then e.starts_on is not null and e.ends_on is not null
      when 'incomplete' then e.starts_on is null or e.ends_on is null
      else false
    end;
$$;
revoke all on function public.search_election_drafts(uuid, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.search_election_drafts(uuid, text, text, text) to authenticated;

commit;
