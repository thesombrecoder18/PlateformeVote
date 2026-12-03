begin;

-- A verified factor remains enforced for the caller who enrolled it.
create or replace function public.organization_session_has_required_assurance()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
    or not exists (
      select 1 from auth.mfa_factors
      where user_id = (select auth.uid()) and status = 'verified'
    )
  );
$$;

revoke all on function public.organization_session_has_required_assurance()
  from public, anon, authenticated;
grant execute on function public.organization_session_has_required_assurance()
  to authenticated;

drop policy if exists membership_assurance on public.organization_memberships;
create policy membership_assurance on public.organization_memberships as restrictive
  for select to authenticated
  using ((select public.organization_session_has_required_assurance()));

commit;
