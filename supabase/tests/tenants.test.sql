begin;

select plan(14);

insert into public.organizations (slug, name, status)
values ('demo-a', 'Organisation fictive A', 'active'),
       ('demo-b', 'Organisation fictive B', 'suspended');

insert into public.domains (tenant_id, hostname)
select tenant_id, 'a.example.test' from public.organizations where slug = 'demo-a';

select is(
  (select verified from public.domains where hostname = 'a.example.test'),
  false,
  'un domaine est non verifie par defaut'
);

select throws_ok(
  $$insert into public.organizations (slug, name) values ('demo-a', 'Doublon')$$,
  '23505', null, 'slug unique'
);

select throws_ok(
  $$insert into public.organizations (slug, name) values ('Demo_A', 'Invalide')$$,
  '23514', null, 'slug canonique'
);

select throws_ok(
  $$update public.organizations set tenant_id = gen_random_uuid() where slug = 'demo-b'$$,
  '23514', null, 'UUID stable'
);

select throws_ok(
  $$insert into public.domains (tenant_id, hostname) select tenant_id, 'a.example.test' from public.organizations where slug = 'demo-b'$$,
  '23505', null, 'domaine unique'
);

select throws_ok(
  $$insert into public.domains (tenant_id, hostname) select tenant_id, 'A.example.test' from public.organizations where slug = 'demo-a'$$,
  '23514', null, 'domaine canonique'
);

select throws_ok(
  $$insert into public.organization_preferences (tenant_id, default_locale) select tenant_id, 'es' from public.organizations where slug = 'demo-a'$$,
  '23514', null, 'langue valide'
);

select throws_ok(
  $$insert into public.domains (tenant_id, hostname) values ('00000000-0000-0000-0000-000000000000', 'orphan.example.test')$$,
  '23503', null, 'tenant obligatoire dans domains'
);

select throws_ok(
  $$insert into public.organization_preferences (tenant_id) values ('00000000-0000-0000-0000-000000000000')$$,
  '23503', null, 'tenant obligatoire dans organization_preferences'
);

select throws_ok(
  $$insert into public.organization_branding (tenant_id) values ('00000000-0000-0000-0000-000000000000')$$,
  '23503', null, 'tenant obligatoire dans organization_branding'
);

select ok(
  (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.organizations'::regclass)
  and not has_table_privilege('anon', 'public.organizations', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  and not has_table_privilege('authenticated', 'public.organizations', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
  'organizations : RLS forcee et aucun privilege client'
);

select ok(
  (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.domains'::regclass)
  and not has_table_privilege('anon', 'public.domains', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  and not has_table_privilege('authenticated', 'public.domains', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
  'domains : RLS forcee et aucun privilege client'
);

select ok(
  (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.organization_preferences'::regclass)
  and not has_table_privilege('anon', 'public.organization_preferences', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  and not has_table_privilege('authenticated', 'public.organization_preferences', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
  'organization_preferences : RLS forcee et aucun privilege client'
);

select ok(
  (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.organization_branding'::regclass)
  and not has_table_privilege('anon', 'public.organization_branding', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  and not has_table_privilege('authenticated', 'public.organization_branding', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
  'organization_branding : RLS forcee et aucun privilege client'
);

select * from finish();
rollback;
