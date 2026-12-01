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
