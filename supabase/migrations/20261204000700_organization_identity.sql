begin;

alter table public.organization_branding
  add column display_name text check (char_length(btrim(display_name)) between 1 and 120),
  add column accent_color text check (accent_color ~ '^#[0-9a-f]{6}$'),
  add column support_email text check (
    char_length(support_email) between 3 and 254
    and support_email !~ '[[:space:]]'
    and support_email ~ '^[^@]+@[^@]+[.][^@]+$'
  );

grant select (tenant_id, display_name, accent_color, support_email, updated_at)
  on public.organization_branding to authenticated;
grant insert (tenant_id, display_name, accent_color, support_email)
  on public.organization_branding to authenticated;
grant update (display_name, accent_color, support_email)
  on public.organization_branding to authenticated;

create policy organization_branding_member_read on public.organization_branding
  for select to authenticated using (exists (
    select 1 from public.organizations o where o.tenant_id = organization_branding.tenant_id
  ));

create policy organization_branding_admin_write on public.organization_branding
  for all to authenticated using (exists (
    select 1 from public.organizations o
    join public.organization_memberships m on m.tenant_id = o.tenant_id
    where o.tenant_id = organization_branding.tenant_id
      and m.user_id = (select auth.uid()) and m.role = 'organization_admin'
  )) with check (exists (
    select 1 from public.organizations o
    join public.organization_memberships m on m.tenant_id = o.tenant_id
    where o.tenant_id = organization_branding.tenant_id
      and m.user_id = (select auth.uid()) and m.role = 'organization_admin'
  ));

commit;
