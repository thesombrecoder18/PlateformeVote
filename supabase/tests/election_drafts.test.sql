begin;

select plan(11);

insert into auth.users (id, email) values
  ('b1000000-0000-4000-8000-000000000001', 'rls-a@example.com'),
  ('b1000000-0000-4000-8000-000000000002', 'rls-b@example.com');
insert into public.organizations (tenant_id, slug, name, status) values
  ('a1000000-0000-4000-8000-000000000001', 'rls-a', 'Organisation fictive A', 'active'),
  ('a1000000-0000-4000-8000-000000000002', 'rls-b', 'Organisation fictive B', 'active');
insert into public.organization_memberships values
  ('a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'election_manager'),
  ('a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', 'election_manager');

set local role authenticated;
set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000001';
select is((select count(*) from public.organizations), 1::bigint, 'A voit son organisation');
select is((select count(*) from public.organization_memberships), 1::bigint, 'A voit son adhesion');
select lives_ok($$insert into public.elections (id, tenant_id, title) values
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Premier brouillon')$$,
  'A peut creer son brouillon');
select is((select status from public.elections where id = 'c1000000-0000-4000-8000-000000000001'), 'draft', 'Brouillon par defaut');
select lives_ok($$update public.elections set title = 'Brouillon modifie' where id = 'c1000000-0000-4000-8000-000000000001'$$,
  'A peut modifier son brouillon');
select is((select title from public.elections where id = 'c1000000-0000-4000-8000-000000000001'), 'Brouillon modifie', 'Modification persistee');
select throws_ok($$update public.elections set starts_on = '2026-12-08', ends_on = '2026-12-04'
  where id = 'c1000000-0000-4000-8000-000000000001'$$, '23514', null, 'Dates refusees par la base');

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000002';
select is((select count(*) from public.elections where id = 'c1000000-0000-4000-8000-000000000001'), 0::bigint, 'B ne lit pas A par UUID');
with changed as (
  update public.elections set title = 'Ecriture interdite'
  where id = 'c1000000-0000-4000-8000-000000000001' returning id
)
select is((select count(*) from changed), 0::bigint, 'B ne modifie pas A');
select throws_ok($$insert into public.elections (tenant_id, title)
  values ('a1000000-0000-4000-8000-000000000001', 'Creation interdite')$$,
  '42501', null, 'B ne cree pas pour A');

reset role;
set local role anon;
select throws_ok('select id from public.elections', '42501', null, 'Anonyme sans droit de lecture');

reset role;
select * from finish();
rollback;
