begin;

select plan(32);

insert into auth.users (id, email, email_confirmed_at) values
  ('380d266f-a580-43b6-b7c7-14e38e861a01', 'central@example.com', now()),
  ('380d266f-a580-43b6-b7c7-14e38e861a02', 'representative@example.com', now()),
  ('380d266f-a580-43b6-b7c7-14e38e861a03', 'other@example.com', now());

select ok(not has_table_privilege('anon', 'public.workspace_invitations', 'select'), 'anonymous clients cannot read invitations');
select ok(not has_column_privilege('authenticated', 'public.workspace_requests', 'verification_hash', 'select'), 'authenticated clients cannot read confirmation hashes');
select ok(not has_function_privilege('authenticated', 'public.bootstrap_platform_admin(text,text)', 'execute'), 'bootstrap is service-only');

set local role service_role;
select ok(public.bootstrap_platform_admin('central@example.com', 'bootstrap-hash'), 'first admin invitation is persisted');
insert into public.workspace_requests (id, email, contact, organization, locale, verification_hash) values
  ('b43d864d-65ef-4a48-bfb1-1fb7340a7ec3', 'representative@example.com', 'Representative A', 'Organization A', 'fr', 'verification-hash');
select ok(public.confirm_workspace_request('verification-hash'), 'verified request enters the queue');
select ok(not public.confirm_workspace_request('verification-hash'), 'confirmation cannot be replayed');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '380d266f-a580-43b6-b7c7-14e38e861a01', true);
select set_config('request.jwt.claims', '{"aal":"aal1"}', true);
select is(public.accept_workspace_invitation('bootstrap-hash'), 'administration'::text, 'verified nominee accepts bootstrap invitation');
select ok(not public.is_platform_admin(), 'MFA is required by the central database guard');
select is((select count(id) from public.workspace_requests), 0::bigint, 'central queue is hidden without MFA');
select set_config('request.jwt.claims', '{"aal":"aal2"}', true);
select ok(public.is_platform_admin(), 'activated central account with MFA is authorized');
select is((select count(id) from public.workspace_requests), 1::bigint, 'central queue shows the verified request');
select is(public.review_workspace_request('b43d864d-65ef-4a48-bfb1-1fb7340a7ec3','approve','Verified','first-code'), null::text, 'approval requires review');
select is(public.review_workspace_request('b43d864d-65ef-4a48-bfb1-1fb7340a7ec3','under_review','','unused'), 'ok'::text, 'review starts');
select is(public.review_workspace_request('b43d864d-65ef-4a48-bfb1-1fb7340a7ec3','needs_information','Please clarify','supplement-code'), 'representative@example.com'::text, 'review requests a supplement');
select is(public.review_workspace_request('b43d864d-65ef-4a48-bfb1-1fb7340a7ec3','approve','Verified','first-code'), null::text, 'cannot approve while awaiting a supplement');
reset role;
set local role service_role;
select ok(public.supplement_workspace_request('supplement-code', 'Additional information'), 'the representative can add the requested supplement');
select ok(not public.supplement_workspace_request('supplement-code', 'Duplicate information'), 'supplement code cannot be replayed');
reset role;
set local role authenticated;
select is(public.review_workspace_request('b43d864d-65ef-4a48-bfb1-1fb7340a7ec3','approve','Verified','first-code'), 'representative@example.com'::text, 'approval provisions the workspace');
select is(public.review_workspace_request('b43d864d-65ef-4a48-bfb1-1fb7340a7ec3','resend','','second-code'), 'representative@example.com'::text, 'resend rotates the invitation');
select ok(not public.change_platform_admin(null, auth.uid(), null), 'the final active admin cannot be revoked');

select set_config('request.jwt.claim.sub', '380d266f-a580-43b6-b7c7-14e38e861a03', true);
select is(public.accept_workspace_invitation('second-code'), null::text, 'another verified account cannot redeem the invitation');
select set_config('request.jwt.claim.sub', '380d266f-a580-43b6-b7c7-14e38e861a02', true);
select is(public.accept_workspace_invitation('first-code'), null::text, 'resend revokes the previous code');
select is(public.accept_workspace_invitation('second-code'), 'espace-b43d864d-65ef-4a48-bfb1-1fb7340a7ec3'::text, 'the representative joins the correct organization');
select is(public.accept_workspace_invitation('second-code'), null::text, 'the invitation cannot be consumed twice');
select is((select count(slug) from public.organizations), 1::bigint, 'a representative sees their workspace after MFA');
select is((select count(id) from public.workspace_requests), 0::bigint, 'organization administrators cannot see the central queue');
select set_config('request.jwt.claims', '{"aal":"aal1"}', true);
select is((select count(slug) from public.organizations), 1::bigint, 'a representative without an enrolled factor sees their workspace at AAL1');
select is((select count(id) from public.workspace_requests), 0::bigint, 'the organization role still cannot see the central queue at AAL1');
reset role;
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
values ('4f68f1ed-fa66-41a6-9199-9d1828c2f099', '380d266f-a580-43b6-b7c7-14e38e861a02', 'totp', 'unverified', now(), now());
set local role authenticated;
select is((select count(slug) from public.organizations), 1::bigint, 'an unverified factor does not block organization access');
reset role;
update auth.mfa_factors set status = 'verified' where id = '4f68f1ed-fa66-41a6-9199-9d1828c2f099';
set local role authenticated;
select is((select count(slug) from public.organizations), 0::bigint, 'an enrolled factor blocks workspace access at AAL1');
select set_config('request.jwt.claims', '{"aal":"aal2"}', true);
select is((select count(slug) from public.organizations), 1::bigint, 'a representative with an enrolled factor can access their workspace at AAL2');
select set_config('request.jwt.claim.sub', '380d266f-a580-43b6-b7c7-14e38e861a03', true);
select is((select count(slug) from public.organizations), 0::bigint, 'removing mandatory enrollment does not expose other organizations');

reset role;
select * from finish();
rollback;
