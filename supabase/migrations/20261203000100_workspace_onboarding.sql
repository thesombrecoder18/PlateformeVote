begin;

create table public.platform_administrators (
  user_id uuid primary key references auth.users(id),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.workspace_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null check (length(email) between 3 and 254),
  contact text not null check (length(btrim(contact)) between 2 and 120),
  organization text not null check (length(btrim(organization)) between 2 and 160),
  details text not null default '' check (length(details) <= 4000),
  supplement text check (length(supplement) <= 4000),
  locale text not null check (locale in ('fr', 'en')),
  status text not null default 'draft' check (status in (
    'draft', 'submitted', 'under_review', 'needs_information', 'approved', 'rejected', 'active'
  )),
  verification_hash text not null unique,
  verification_expires_at timestamptz not null default (now() + interval '24 hours'),
  tenant_id uuid unique references public.organizations(tenant_id),
  document_path text,
  created_at timestamptz not null default now()
);

create table public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  tenant_id uuid references public.organizations(tenant_id),
  code_hash text not null unique,
  expires_at timestamptz not null default (now() + interval '7 days'),
  delivery text not null default 'pending' check (delivery in ('pending', 'accepted', 'failed')),
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index workspace_invitations_target on public.workspace_invitations(email, tenant_id);

create table public.onboarding_audit (
  id bigint generated always as identity primary key,
  request_id uuid references public.workspace_requests(id),
  actor_id uuid references auth.users(id),
  event text not null,
  reason text,
  created_at timestamptz not null default now()
);

create table public.onboarding_limits (
  scope text not null,
  subject text not null,
  window_start timestamptz not null,
  attempts integer not null,
  primary key (scope, subject, window_start)
);
create index onboarding_limits_window_start on public.onboarding_limits(window_start);

alter table public.platform_administrators enable row level security;
alter table public.workspace_requests enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.onboarding_audit enable row level security;
alter table public.onboarding_limits enable row level security;
revoke all on public.platform_administrators, public.workspace_requests, public.workspace_invitations,
  public.onboarding_audit, public.onboarding_limits from public, anon, authenticated;
grant select, insert, update on public.platform_administrators, public.workspace_requests,
  public.workspace_invitations to service_role;

create function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2', false) and exists (
    select 1 from public.platform_administrators where user_id = auth.uid() and active
  );
$$;
revoke all on function public.is_platform_admin() from public, anon, authenticated;
grant execute on function public.is_platform_admin() to authenticated;

create function public.list_platform_administrators()
returns table (user_id uuid, email text, active boolean)
language sql stable security definer set search_path = ''
as $$
  select a.user_id, u.email::text, a.active
  from public.platform_administrators a join auth.users u on u.id = a.user_id
  where public.is_platform_admin()
  order by a.active desc, u.email;
$$;
revoke all on function public.list_platform_administrators() from public, anon, authenticated;
grant execute on function public.list_platform_administrators() to authenticated;

create function public.workspace_invitation_delivery(p_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case when i.consumed_at is not null then 'used' else i.delivery end
  from public.workspace_requests r
  join public.workspace_invitations i on i.tenant_id = r.tenant_id
  where r.id = p_id and public.is_platform_admin()
  order by i.created_at desc limit 1;
$$;
revoke all on function public.workspace_invitation_delivery(uuid) from public, anon, authenticated;
grant execute on function public.workspace_invitation_delivery(uuid) to authenticated;

create function public.access_workspace_document(p_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare object_path text;
begin
  if not public.is_platform_admin() then raise insufficient_privilege; end if;
  select document_path into object_path from public.workspace_requests where id = p_id and status <> 'draft';
  if object_path is not null then
    insert into public.onboarding_audit (request_id, actor_id, event)
      values (p_id, auth.uid(), 'document_access');
  end if;
  return object_path;
end;
$$;
revoke all on function public.access_workspace_document(uuid) from public, anon, authenticated;
grant execute on function public.access_workspace_document(uuid) to authenticated;

create policy central_administrators on public.platform_administrators for select to authenticated
  using (public.is_platform_admin());
create policy central_requests on public.workspace_requests for select to authenticated
  using (status <> 'draft' and public.is_platform_admin());
create policy central_audit on public.onboarding_audit for select to authenticated
  using (public.is_platform_admin());
grant select on public.platform_administrators, public.onboarding_audit to authenticated;
grant select (id, email, contact, organization, details, supplement, locale, status, tenant_id, document_path, created_at)
  on public.workspace_requests to authenticated;

create function public.onboarding_allow(p_scope text, p_subject text, p_limit integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  bucket timestamptz := date_trunc('hour', now());
  allowed boolean;
begin
  delete from public.onboarding_limits where window_start < bucket - interval '48 hours';
  insert into public.onboarding_limits as counters (scope, subject, window_start, attempts)
    values (p_scope, p_subject, bucket, 1)
    on conflict (scope, subject, window_start) do update set attempts = counters.attempts + 1
    where counters.attempts < p_limit returning true into allowed;
  return coalesce(allowed, false);
end;
$$;
revoke all on function public.onboarding_allow(text, text, integer) from public, anon, authenticated;
grant execute on function public.onboarding_allow(text, text, integer) to service_role;

create function public.confirm_workspace_request(p_hash text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare request_id uuid;
begin
  update public.workspace_requests set status = 'submitted'
    where verification_hash = p_hash and status = 'draft' and verification_expires_at > now()
    returning id into request_id;
  if request_id is null then return false; end if;
  insert into public.onboarding_audit (request_id, event) values (request_id, 'submitted');
  return true;
end;
$$;
revoke all on function public.confirm_workspace_request(text) from public, anon, authenticated;
grant execute on function public.confirm_workspace_request(text) to service_role;

create function public.supplement_workspace_request(p_hash text, p_details text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare target uuid;
begin
  if length(btrim(p_details)) not between 2 and 4000 then return false; end if;
  update public.workspace_requests set status = 'under_review', supplement = btrim(p_details)
    where verification_hash = p_hash and status = 'needs_information' and verification_expires_at > now()
    returning id into target;
  if target is null then return false; end if;
  insert into public.onboarding_audit (request_id, event) values (target, 'supplement_received');
  return true;
end;
$$;
revoke all on function public.supplement_workspace_request(text, text) from public, anon, authenticated;
grant execute on function public.supplement_workspace_request(text, text) to service_role;

create function public.review_workspace_request(p_id uuid, p_action text, p_reason text, p_hash text)
returns text language plpgsql security definer set search_path = ''
as $$
declare item public.workspace_requests;
declare next_status text;
declare result text;
begin
  if not public.is_platform_admin() then raise insufficient_privilege; end if;
  select * into item from public.workspace_requests where id = p_id for update;
  if not found then return null; end if;
  if item.tenant_id is not null then
    perform 1 from public.workspace_invitations where tenant_id = item.tenant_id for update;
  end if;
  if p_action = 'under_review' and item.status in ('submitted', 'needs_information') then
    next_status := 'under_review';
  elsif ((p_action in ('needs_information', 'rejected') and item.status = 'under_review')
      or (p_action = 'needs_information' and item.status = 'needs_information'))
      and length(btrim(p_reason)) between 1 and 2000 then
    next_status := p_action;
  elsif p_action = 'approve' and item.status = 'under_review'
      and length(btrim(p_reason)) between 1 and 2000 then
    insert into public.organizations (slug, name, status)
      values ('espace-' || item.id::text, item.organization, 'active')
      returning tenant_id into item.tenant_id;
    insert into public.organization_preferences (tenant_id, default_locale)
      values (item.tenant_id, item.locale);
    insert into public.organization_branding (tenant_id) values (item.tenant_id);
    insert into public.onboarding_audit (request_id, actor_id, event, reason)
      values (p_id, auth.uid(), 'approved', p_reason);
    next_status := 'active';
  elsif p_action = 'resend' and item.status = 'active' and item.tenant_id is not null
      and not exists (select 1 from public.workspace_invitations
        where tenant_id = item.tenant_id and consumed_at is not null) then
    next_status := 'active';
  else
    return null;
  end if;
  if p_action in ('approve', 'resend') then
    update public.workspace_invitations set revoked_at = now()
      where tenant_id = item.tenant_id and consumed_at is null and revoked_at is null;
    insert into public.workspace_invitations (email, tenant_id, code_hash)
      values (item.email, item.tenant_id, p_hash);
    result := item.email;
  elsif p_action in ('needs_information', 'rejected') then
    result := item.email;
  else
    result := 'ok';
  end if;
  update public.workspace_requests set status = next_status, tenant_id = item.tenant_id where id = p_id;
  if p_action = 'needs_information' then
    update public.workspace_requests set verification_hash = p_hash,
      verification_expires_at = now() + interval '7 days' where id = p_id;
  end if;
  insert into public.onboarding_audit (request_id, actor_id, event, reason)
    values (p_id, auth.uid(), p_action, nullif(btrim(p_reason), ''));
  return result;
end;
$$;
revoke all on function public.review_workspace_request(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.review_workspace_request(uuid, text, text, text) to authenticated;

create function public.change_platform_admin(p_email text, p_user uuid, p_hash text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  lock table public.platform_administrators in share row exclusive mode;
  if not public.is_platform_admin() then raise insufficient_privilege; end if;
  if p_user is not null then
    if (select count(*) from public.platform_administrators where active) <= 1 then return false; end if;
    update public.platform_administrators set active = false where user_id = p_user and active;
    if not found then return false; end if;
    update public.workspace_invitations set revoked_at = now()
      where tenant_id is null and email = (select lower(email) from auth.users where id = p_user)
        and consumed_at is null and revoked_at is null;
    insert into public.onboarding_audit (actor_id, event, reason)
      values (auth.uid(), 'administrator_revoked', p_user::text);
  else
    update public.workspace_invitations set revoked_at = now()
      where lower(email) = lower(p_email) and tenant_id is null and consumed_at is null and revoked_at is null;
    insert into public.workspace_invitations (email, code_hash) values (lower(p_email), p_hash);
    insert into public.onboarding_audit (actor_id, event, reason)
      values (auth.uid(), 'administrator_invited', lower(p_email));
  end if;
  return true;
end;
$$;
revoke all on function public.change_platform_admin(text, uuid, text) from public, anon, authenticated;
grant execute on function public.change_platform_admin(text, uuid, text) to authenticated;

create function public.bootstrap_platform_admin(p_email text, p_hash text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not pg_try_advisory_xact_lock(2026120301) then return false; end if;
  perform 1 from public.workspace_invitations where tenant_id is null for update;
  if exists (select 1 from public.platform_administrators) then return false; end if;
  update public.workspace_invitations set revoked_at = now()
    where tenant_id is null and consumed_at is null and revoked_at is null;
  insert into public.workspace_invitations (email, code_hash) values (lower(p_email), p_hash);
  insert into public.onboarding_audit (event, reason) values ('bootstrap_invited', lower(p_email));
  return true;
end;
$$;
revoke all on function public.bootstrap_platform_admin(text, text) from public, anon, authenticated;
grant execute on function public.bootstrap_platform_admin(text, text) to service_role;

create function public.accept_workspace_invitation(p_hash text)
returns text language plpgsql security definer set search_path = ''
as $$
declare target public.workspace_invitations;
declare account_email text;
declare destination text;
begin
  if auth.uid() is null then return null; end if;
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
    insert into public.organization_memberships (tenant_id, user_id, role)
      values (target.tenant_id, auth.uid(), 'organization_admin')
      on conflict (tenant_id, user_id) do update set role = excluded.role;
  end if;
  update public.workspace_invitations set consumed_at = now() where id = target.id;
  insert into public.onboarding_audit (actor_id, event, reason)
    values (auth.uid(), 'invitation_accepted', target.id::text);
  return destination;
end;
$$;
revoke all on function public.accept_workspace_invitation(text) from public, anon, authenticated;
grant execute on function public.accept_workspace_invitation(text) to authenticated;

-- Legacy sandbox managers retain their existing role. Real organization administrators require MFA.
create policy membership_assurance on public.organization_memberships as restrictive
  for select to authenticated using (role <> 'organization_admin' or (select auth.jwt()->>'aal') = 'aal2');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('workspace-documents', 'workspace-documents', false, 1048576, array['application/pdf']);

commit;
