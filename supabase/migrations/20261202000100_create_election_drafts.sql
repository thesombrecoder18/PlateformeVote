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
