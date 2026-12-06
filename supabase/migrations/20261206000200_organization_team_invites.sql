begin;

alter table public.workspace_invitations add column team_invited_by uuid;

create index workspace_team_invitation_rate
  on public.workspace_invitations (tenant_id, created_at)
  where team_invited_by is not null;

create function public.invite_organization_manager(p_tenant uuid, p_email text, p_hash text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare recipient text := lower(btrim(p_email));
begin
  if recipient is null or char_length(recipient) not between 3 and 254
    or recipient !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or p_hash is null or p_hash !~ '^[0-9a-f]{64}$'
    or not public.can_manage_organization_team(p_tenant)
  then return false; end if;

  perform 1 from public.organizations where tenant_id = p_tenant for update;
  if not public.can_manage_organization_team(p_tenant) then return false; end if;
  if exists (
    select 1 from public.organization_memberships m join auth.users u on u.id = m.user_id
    where m.tenant_id = p_tenant and lower(u.email) = recipient
  ) or (
    select count(*) from public.workspace_invitations
    where tenant_id = p_tenant and team_invited_by is not null and created_at > now() - interval '1 day'
  ) >= 20 then return false; end if;

  -- Renew only invitations created through the team workflow. The original workspace
  -- administrator invitation and central administration invitations remain separate.
  update public.workspace_invitations set revoked_at = now()
    where tenant_id = p_tenant and email = recipient and team_invited_by is not null
      and consumed_at is null and revoked_at is null;
  insert into public.workspace_invitations (tenant_id, email, code_hash, team_invited_by)
    values (p_tenant, recipient, p_hash, (select auth.uid()));
  return true;
end;
$$;
revoke all on function public.invite_organization_manager(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.invite_organization_manager(uuid, text, text) to authenticated;

create or replace function public.accept_workspace_invitation(p_hash text)
returns text language plpgsql security definer set search_path = ''
as $$
declare target public.workspace_invitations;
declare account_email text;
declare destination text;
begin
  if auth.uid() is null then return null; end if;
  select * into target from public.workspace_invitations where code_hash = p_hash;
  if not found then return null; end if;
  if target.team_invited_by is not null then
    -- Use the same locking order as issuance and role changes.
    perform 1 from public.organizations where tenant_id = target.tenant_id for update;
  end if;
  select * into target from public.workspace_invitations where code_hash = p_hash for update;
  if not found or target.revoked_at is not null or target.consumed_at is not null
      or target.expires_at <= now() then return null; end if;
  select lower(email) into account_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if account_email is distinct from target.email then return null; end if;
  if target.tenant_id is null then
    insert into public.platform_administrators (user_id) values (auth.uid())
      on conflict (user_id) do update set active = true;
    destination := 'administration';
  else
    select slug into destination from public.organizations where tenant_id = target.tenant_id and status = 'active';
    if destination is null then return null; end if;
    if target.team_invited_by is not null then
      if not exists (select 1 from public.organization_memberships m
        where m.tenant_id = target.tenant_id and m.user_id = target.team_invited_by
          and m.role = 'organization_admin') then return null; end if;
      insert into public.organization_memberships (tenant_id, user_id, role)
        values (target.tenant_id, auth.uid(), 'election_manager')
        on conflict (tenant_id, user_id) do nothing;
    else
      insert into public.organization_memberships (tenant_id, user_id, role)
        values (target.tenant_id, auth.uid(), 'organization_admin')
        on conflict (tenant_id, user_id) do update set role = excluded.role;
    end if;
  end if;
  update public.workspace_invitations set consumed_at = now() where id = target.id;
  insert into public.onboarding_audit (actor_id, event, reason)
    values (auth.uid(), 'invitation_accepted', target.id::text);
  return destination;
end;
$$;

commit;
