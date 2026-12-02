-- Migration unique du schema PlateformeVote.
begin;

do $backoffice$
begin
  if to_regclass('public.platform_settings') is null then
    execute $baseline$
-- Table plateforme globale, exception ADR-0003 : aucune colonne d organisation.
-- Aucune donnee electorale. Le marqueur ci-dessous est synthetique.

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.touch_updated_at() from public;
revoke all on function public.touch_updated_at() from anon;
revoke all on function public.touch_updated_at() from authenticated;

create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  constraint platform_settings_key_format check (key ~ '^[a-z][a-z0-9_]{1,63}$')
);

insert into public.platform_settings (key, value)
values ('runtime_mode', '{"mode":"sandbox_non_production"}'::jsonb);

create trigger platform_settings_touch_updated_at
  before update on public.platform_settings
  for each row
  execute function public.touch_updated_at();

alter table public.platform_settings enable row level security;
alter table public.platform_settings force row level security;

revoke all on table public.platform_settings from public;
revoke all on table public.platform_settings from anon;
revoke all on table public.platform_settings from authenticated;
grant select, insert, update, delete on table public.platform_settings to service_role;

create policy platform_settings_select_deny
  on public.platform_settings
  for select
  to anon, authenticated
  using (false);

create policy platform_settings_insert_deny
  on public.platform_settings
  for insert
  to anon, authenticated
  with check (false);

create policy platform_settings_update_deny
  on public.platform_settings
  for update
  to anon, authenticated
  using (false)
  with check (false);

create policy platform_settings_delete_deny
  on public.platform_settings
  for delete
  to anon, authenticated
  using (false);
    $baseline$;
  elsif to_regprocedure('public.touch_updated_at()') is null then
    raise exception 'S04 incomplet : la fonction touch_updated_at est absente';
  end if;

  if to_regclass('public.organizations') is null then
    execute $tenants$
create type public.organization_status as enum ('pending', 'needs_information', 'approved', 'active', 'suspended', 'disabled', 'archived', 'rejected');

create table public.organizations (
  tenant_id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$'),
  name text not null check (length(btrim(name)) > 0),
  status public.organization_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.domains (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organizations (tenant_id),
  hostname text not null unique check (
    length(hostname) <= 253 and
    hostname ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
  ),
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index domains_tenant_id_idx on public.domains (tenant_id);
create index organizations_status_idx on public.organizations (status);

create table public.organization_preferences (
  tenant_id uuid primary key references public.organizations (tenant_id),
  default_locale text not null default 'fr' check (default_locale in ('fr', 'en')),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_branding (
  tenant_id uuid primary key references public.organizations (tenant_id),
  logo_path text,
  cover_path text,
  colors jsonb not null default '{}'::jsonb check (jsonb_typeof(colors) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger organizations_touch_updated_at
  before update on public.organizations
  for each row execute function public.touch_updated_at();

alter table public.organizations enable row level security;
alter table public.organizations force row level security;

revoke all on table public.organizations from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.organizations to service_role;
create policy organizations_select_deny on public.organizations
  for select to anon, authenticated using (false);
create policy organizations_insert_deny on public.organizations
  for insert to anon, authenticated with check (false);
create policy organizations_update_deny on public.organizations
  for update to anon, authenticated using (false) with check (false);
create policy organizations_delete_deny on public.organizations
  for delete to anon, authenticated using (false);

create trigger domains_touch_updated_at
  before update on public.domains
  for each row execute function public.touch_updated_at();

alter table public.domains enable row level security;
alter table public.domains force row level security;

revoke all on table public.domains from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.domains to service_role;
create policy domains_select_deny on public.domains
  for select to anon, authenticated using (false);
create policy domains_insert_deny on public.domains
  for insert to anon, authenticated with check (false);
create policy domains_update_deny on public.domains
  for update to anon, authenticated using (false) with check (false);
create policy domains_delete_deny on public.domains
  for delete to anon, authenticated using (false);

create trigger organization_preferences_touch_updated_at
  before update on public.organization_preferences
  for each row execute function public.touch_updated_at();

alter table public.organization_preferences enable row level security;
alter table public.organization_preferences force row level security;

revoke all on table public.organization_preferences from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.organization_preferences to service_role;
create policy organization_preferences_select_deny on public.organization_preferences
  for select to anon, authenticated using (false);
create policy organization_preferences_insert_deny on public.organization_preferences
  for insert to anon, authenticated with check (false);
create policy organization_preferences_update_deny on public.organization_preferences
  for update to anon, authenticated using (false) with check (false);
create policy organization_preferences_delete_deny on public.organization_preferences
  for delete to anon, authenticated using (false);

create trigger organization_branding_touch_updated_at
  before update on public.organization_branding
  for each row execute function public.touch_updated_at();

alter table public.organization_branding enable row level security;
alter table public.organization_branding force row level security;

revoke all on table public.organization_branding from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.organization_branding to service_role;
create policy organization_branding_select_deny on public.organization_branding
  for select to anon, authenticated using (false);
create policy organization_branding_insert_deny on public.organization_branding
  for insert to anon, authenticated with check (false);
create policy organization_branding_update_deny on public.organization_branding
  for update to anon, authenticated using (false) with check (false);
create policy organization_branding_delete_deny on public.organization_branding
  for delete to anon, authenticated using (false);
create function public.prevent_tenant_id_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'tenant_id is immutable' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_tenant_id_change() from public, anon, authenticated, service_role;

create trigger organizations_prevent_tenant_id_change
  before update on public.organizations
  for each row execute function public.prevent_tenant_id_change();
    $tenants$;
  elsif to_regclass('public.domains') is null
     or to_regclass('public.organization_preferences') is null
     or to_regclass('public.organization_branding') is null then
    raise exception 'S05 incomplet : verifier les tables de l organisation';
  end if;
end;
$backoffice$;

do $backoffice_drafts$
begin
  if to_regclass('public.organization_memberships') is null
     and to_regclass('public.elections') is null then
    execute $drafts$
create table public.organization_memberships (
  tenant_id uuid not null references public.organizations (tenant_id),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('organization_admin', 'election_manager')),
  primary key (tenant_id, user_id)
);

create index organization_memberships_user_idx on public.organization_memberships (user_id);

alter table public.organization_memberships enable row level security;
alter table public.organization_memberships force row level security;
revoke all on public.organization_memberships from public, anon, authenticated, service_role;
grant select on public.organization_memberships to authenticated;
grant select, insert, update, delete on public.organization_memberships to service_role;

create policy membership_self_select on public.organization_memberships
  for select to authenticated using (user_id = (select auth.uid()));

-- Replace the default SELECT denial from S05 with an active membership check.
drop policy organizations_select_deny on public.organizations;
grant select (tenant_id, slug, name, status) on public.organizations to authenticated;

create policy organizations_member_select on public.organizations
  for select to authenticated using (
    status = 'active' and exists (
      select 1 from public.organization_memberships m
      where m.tenant_id = organizations.tenant_id and m.user_id = (select auth.uid())
    )
  );

create table public.elections (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organizations (tenant_id),
  title text not null check (char_length(btrim(title)) between 1 and 160 and title = btrim(title)),
  starts_on date,
  ends_on date,
  status text not null default 'draft' check (status = 'draft'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint election_dates_ordered check (starts_on is null or ends_on is null or starts_on <= ends_on)
);

create index elections_tenant_updated_idx on public.elections (tenant_id, updated_at desc, id);

create trigger elections_touch_updated_at before update on public.elections
  for each row execute function public.touch_updated_at();

alter table public.elections enable row level security;
alter table public.elections force row level security;
revoke all on public.elections from public, anon, authenticated, service_role;
grant select on public.elections to authenticated;
grant insert (id, tenant_id, title, starts_on, ends_on) on public.elections to authenticated;
grant update (title, starts_on, ends_on) on public.elections to authenticated;

-- Seeing the organization already implies active membership for the current user.
create policy elections_member_select on public.elections for select to authenticated
  using (exists (select 1 from public.organizations o where o.tenant_id = elections.tenant_id));

create policy elections_member_insert on public.elections for insert to authenticated
  with check (status = 'draft' and exists (
    select 1 from public.organizations o where o.tenant_id = elections.tenant_id
  ));

create policy elections_member_update on public.elections for update to authenticated
  using (status = 'draft' and exists (
    select 1 from public.organizations o where o.tenant_id = elections.tenant_id
  ))
  with check (status = 'draft' and exists (
    select 1 from public.organizations o where o.tenant_id = elections.tenant_id
  ));
    $drafts$;
  elsif to_regclass('public.organization_memberships') is null
     or to_regclass('public.elections') is null
     or not exists (
       select 1 from pg_policies
       where schemaname = 'public' and tablename = 'elections' and policyname = 'elections_member_update'
     ) then
    raise exception 'Schema des scrutins incomplet : verifier la migration precedente';
  end if;
end;
$backoffice_drafts$;

commit;
