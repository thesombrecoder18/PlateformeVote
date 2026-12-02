drop table public.elections;
drop policy organizations_member_select on public.organizations;
revoke select (tenant_id, slug, name, status) on public.organizations from authenticated;
create policy organizations_select_deny on public.organizations
  for select to anon, authenticated using (false);
drop table public.organization_memberships;
