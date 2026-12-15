begin;

create table public.organization_role_activity (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.organizations (tenant_id),
  actor_id uuid not null,
  member_id uuid not null,
  previous_role text not null,
  next_role text not null,
  occurred_at timestamptz not null default now()
);
alter table public.organization_role_activity enable row level security;
alter table public.organization_role_activity force row level security;
revoke all on public.organization_role_activity from public, anon, authenticated, service_role;

create function public.can_manage_organization_team(p_tenant uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select public.organization_session_has_required_assurance()) and exists (
    select 1 from public.organization_memberships m
    join public.organizations o on o.tenant_id = m.tenant_id
    where m.tenant_id = p_tenant and m.user_id = (select auth.uid())
      and m.role = 'organization_admin' and o.status = 'active'
  );
$$;
revoke all on function public.can_manage_organization_team(uuid)
  from public, anon, authenticated, service_role;

create function public.list_organization_team(p_tenant uuid, p_offset integer)
returns table (user_id uuid, email text, role text)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, u.email::text, m.role
  from public.organization_memberships m join auth.users u on u.id = m.user_id
  where m.tenant_id = p_tenant and (select public.can_manage_organization_team(p_tenant))
  order by lower(u.email) nulls last, m.user_id
  limit 26 offset greatest(0, p_offset);
$$;
revoke all on function public.list_organization_team(uuid, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.list_organization_team(uuid, integer) to authenticated;

create function public.change_organization_member_role(
  p_tenant uuid, p_member uuid, p_expected text, p_role text
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare caller uuid := (select auth.uid());
begin
  if caller is null or p_member = caller
    or p_expected is null or p_role is null or p_expected = p_role
    or p_expected not in ('organization_admin', 'election_manager')
    or p_role not in ('organization_admin', 'election_manager')
    or not public.can_manage_organization_team(p_tenant) then
    return false;
  end if;
  -- Serialize role changes and verify the caller again after taking the lock.
  perform 1 from public.organizations where tenant_id = p_tenant for update;
  if not public.can_manage_organization_team(p_tenant) then return false; end if;
  update public.organization_memberships set role = p_role
    where tenant_id = p_tenant and user_id = p_member and role = p_expected;
  if not found then return false; end if;
  insert into public.organization_role_activity (tenant_id, actor_id, member_id, previous_role, next_role)
    values (p_tenant, caller, p_member, p_expected, p_role);
  return true;
end;
$$;
revoke all on function public.change_organization_member_role(uuid, uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.change_organization_member_role(uuid, uuid, text, text) to authenticated;

commit;
