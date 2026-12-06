begin;

select plan(95);

insert into auth.users (id, email) values
  ('b1000000-0000-4000-8000-000000000001', 'rls-a@example.com'),
  ('b1000000-0000-4000-8000-000000000002', 'rls-b@example.com'),
  ('b1000000-0000-4000-8000-000000000003', 'rls-team@example.com');
insert into auth.users (id, email, email_confirmed_at) values
  ('b1000000-0000-4000-8000-000000000004', 'rls-invite@example.com', now());
insert into public.organizations (tenant_id, slug, name, status) values
  ('a1000000-0000-4000-8000-000000000001', 'rls-a', 'Organisation fictive A', 'active'),
  ('a1000000-0000-4000-8000-000000000002', 'rls-b', 'Organisation fictive B', 'active');
insert into public.organization_memberships values
  ('a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'organization_admin'),
  ('a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', 'election_manager'),
  ('a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000003', 'election_manager');

set local role authenticated;
set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000001';
select is((select count(*) from public.organizations), 1::bigint, 'A voit son organisation');
select is((select count(*) from public.organization_memberships), 1::bigint, 'A voit son adhesion');
select is((select count(*) from public.list_organization_team('a1000000-0000-4000-8000-000000000001', 0)),
  2::bigint, 'A voit sa propre équipe');
select is(public.invite_organization_manager('a1000000-0000-4000-8000-000000000001',
  'rls-invite@example.com', repeat('d', 64)), true, 'A invite un nouveau gestionnaire');
select is(public.change_organization_member_role('a1000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000003', 'election_manager', 'organization_admin'),
  true, 'A peut promouvoir son gestionnaire');
select is(public.change_organization_member_role('a1000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000001', 'organization_admin', 'election_manager'),
  false, 'A ne peut pas changer son propre rôle');
select lives_ok($$insert into public.organization_branding (tenant_id, display_name, accent_color)
  values ('a1000000-0000-4000-8000-000000000001', 'Identité fictive A', '#15392b')$$,
  'Le responsable de A peut configurer son identité');
select throws_ok($$update public.organization_branding set accent_color = 'red'$$,
  '23514', null, 'La couleur doit être hexadécimale');
select lives_ok($$update public.organization_branding set logo_png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII='$$,
  'Le responsable de A peut enregistrer un logo PNG');
select throws_ok($$update public.organization_branding set logo_png = '<svg />'$$,
  '23514', null, 'Un logo hors format est refusé');
select lives_ok($$insert into public.elections (id, tenant_id, title) values
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Premier brouillon')$$,
  'A peut creer son brouillon');
select is((select status from public.elections where id = 'c1000000-0000-4000-8000-000000000001'), 'draft', 'Brouillon par defaut');
select throws_ok($$update public.elections set status = 'open'
  where id = 'c1000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'Un organisateur ne peut pas ouvrir un scrutin');
select lives_ok($$update public.elections set brand_name = 'Présentation fictive', brand_accent_color = '#fbf5e8'
  where id = 'c1000000-0000-4000-8000-000000000001'$$, 'A personnalise la présentation du scrutin');
select throws_ok($$update public.elections set brand_accent_color = 'url(example)'
  where id = 'c1000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'Une couleur de scrutin hors format est refusée');
select lives_ok($$update public.elections set title = 'Brouillon modifie' where id = 'c1000000-0000-4000-8000-000000000001'$$,
  'A peut modifier son brouillon');
select is((select title from public.elections where id = 'c1000000-0000-4000-8000-000000000001'), 'Brouillon modifie', 'Modification persistee');
select throws_ok($$update public.elections set starts_on = '2026-12-08', ends_on = '2026-12-04'
  where id = 'c1000000-0000-4000-8000-000000000001'$$, '23514', null, 'Dates refusees par la base');

select lives_ok($$insert into public.election_contests
  (election_id, title, kind, position, seats, max_selections)
  values ('c1000000-0000-4000-8000-000000000001', 'Présidence', 'office', 1, 1, 1),
         ('c1000000-0000-4000-8000-000000000001', 'Personnes déléguées', 'office', 2, 2, 2)$$,
  'A peut configurer plusieurs postes');
with changed as (
  update public.election_contests set title = 'Présidence du bureau'
  where election_id = 'c1000000-0000-4000-8000-000000000001' and position = 1 and revision = 0
  returning revision
)
select is((select revision from changed), 1, 'Une édition avance la révision du poste');
select lives_ok($$insert into public.election_choices (contest_id, title, position)
  select id, 'Candidature fictive', 1 from public.election_contests where position = 1$$,
  'A ajoute une candidature à son poste');
select throws_ok($$insert into public.election_choices (contest_id, title, position)
  select id, 'CANDIDATURE FICTIVE', 2 from public.election_contests where position = 1$$,
  '23505', null, 'Le nom doit être unique dans le poste');
select lives_ok($$insert into public.election_voters (election_id, email) values
  ('c1000000-0000-4000-8000-000000000001', 'voter@example.com')
  on conflict (election_id, email) do nothing$$, 'A importe un électeur');
select lives_ok($$insert into public.election_voters (election_id, email) values
  ('c1000000-0000-4000-8000-000000000001', 'voter@example.com')
  on conflict (election_id, email) do nothing$$, 'Relancer l’import ignore les doublons');
select is((select count(*) from public.election_voters where email = 'voter@example.com'),
  1::bigint, 'Une adresse ne figure qu’une fois sur la liste');
select lives_ok($$update public.elections set quorum_percent = 60, allow_blank_ballot = true,
  blank_counts_toward_quorum = true, tie_policy = 'runoff'
  where id = 'c1000000-0000-4000-8000-000000000001'$$, 'A peut enregistrer ses règles');
select throws_ok($$update public.elections set allow_blank_ballot = false
  where id = 'c1000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'Un blanc interdit ne compte pas dans le quorum');
select throws_ok($$update public.elections set tie_policy = 'documented'
  where id = 'c1000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'Une règle documentée exige des instructions');
insert into public.elections (id, tenant_id, title) values
  ('c1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001', 'Consultation fictive'),
  ('c1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000001', 'Bureau fictif'),
  ('c1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000001', 'Brouillon vide');
select is(public.apply_election_template('c1000000-0000-4000-8000-000000000002', 'yes_no', 'fr'),
  true, 'Le modèle Oui/Non est appliqué');
select is((
  select array_agg(choice.title order by choice.position) from public.election_choices choice
  join public.election_contests contest on contest.id = choice.contest_id
  where contest.election_id = 'c1000000-0000-4000-8000-000000000002'
), array['Oui', 'Non'], 'Les deux réponses sont ordonnées');
select is(public.apply_election_template('c1000000-0000-4000-8000-000000000002', 'board', 'en'),
  false, 'Un modèle ne remplace pas un bulletin existant');
select is(public.apply_election_template('c1000000-0000-4000-8000-000000000003', 'board', 'en'),
  true, 'Le modèle bureau est appliqué');
select is((select count(*) from public.election_contests
  where election_id = 'c1000000-0000-4000-8000-000000000003' and kind = 'office'),
  4::bigint, 'Le bureau contient les quatre postes prévus');
select lives_ok($$insert into public.election_messages (election_id, locale, kind, subject, body) values
  ('c1000000-0000-4000-8000-000000000001', 'fr', 'invitation', 'Invitation', 'Message fictif')$$,
  'A enregistre un message dans son scrutin');
select throws_ok($$update public.election_messages set subject = 'Objet' || chr(10) || 'Suite'$$,
  '23514', null, 'Un objet multi-ligne est refusé');
select throws_ok($$insert into public.election_contests
  (election_id, title, kind, position, seats, max_selections)
  values ('c1000000-0000-4000-8000-000000000001', 'Question', 'question', 3, 1, 1)$$,
  '23514', null, 'Une question ne comporte pas de sièges');

update public.elections set starts_on = '2030-06-01', ends_on = '2030-06-02'
  where id = 'c1000000-0000-4000-8000-000000000001';
select is(public.duplicate_election_draft('c1000000-0000-4000-8000-000000000001',
  'c1000000-0000-4000-8000-000000000005', 'Copie fictive'), true, 'A peut dupliquer son brouillon');
select is(public.duplicate_election_draft('c1000000-0000-4000-8000-000000000001',
  'c1000000-0000-4000-8000-000000000005', 'Copie fictive'), false, 'Une relance ne crée pas de seconde copie');
select is((select title = 'Copie fictive' and status = 'draft' and starts_on is null and ends_on is null
  and quorum_percent = 60 and tie_policy = 'runoff' and brand_name = 'Présentation fictive'
  from public.elections where id = 'c1000000-0000-4000-8000-000000000005'),
  true, 'La copie garde les règles et la présentation et repart sans dates');
select is((select count(*) from public.election_choices choice join public.election_contests contest
  on contest.id = choice.contest_id where contest.election_id = 'c1000000-0000-4000-8000-000000000005'
  and choice.title = 'Candidature fictive'), 1::bigint, 'La copie garde les options dans les nouveaux postes');
select is((select body from public.election_messages where election_id = 'c1000000-0000-4000-8000-000000000005'),
  'Message fictif', 'La copie conserve les messages');
select is((select count(*) from public.election_voters where election_id = 'c1000000-0000-4000-8000-000000000005'),
  0::bigint, 'La copie ne transfère aucune donnée électeur');
select is((select not missing_dates and not missing_tie_policy and contest_count = 2
  and incomplete_contests = 2 and eligible_count = 1 and custom_messages = 1
  from public.inspect_election_draft('c1000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001')),
  true, 'Le rapport distingue les éléments complets et ceux à compléter');
select is((select incomplete_contests from public.inspect_election_draft(
  'c1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001')),
  0, 'Une question Oui/Non configurée passe le contrôle du nombre de choix');
select is((select count(id) from public.search_election_drafts(
  'a1000000-0000-4000-8000-000000000001', 'BROUILLON', 'complete')),
  1::bigint, 'Recherche par titre sans distinction de casse et avec calendrier complet');
select is((select count(id) from public.search_election_drafts(
  'a1000000-0000-4000-8000-000000000001', 'Copie', 'incomplete')),
  1::bigint, 'Le filtre trouve la copie sans dates');
select is((select count(id) from public.search_election_drafts(
  'a1000000-0000-4000-8000-000000000001', '%_*', 'all')),
  0::bigint, 'Les caractères de motif sont recherchés littéralement');
select is((select public.set_election_draft_archive(id, tenant_id, updated_at, true)
  from public.elections where id = 'c1000000-0000-4000-8000-000000000005'),
  true, 'A archive son brouillon');
select is((select count(id) from public.search_election_drafts(
  'a1000000-0000-4000-8000-000000000001', 'Copie', 'all', 'archived')),
  1::bigint, 'Le brouillon apparaît dans les archives');
select is((select count(id) from public.search_election_drafts(
  'a1000000-0000-4000-8000-000000000001', 'Copie', 'all')),
  0::bigint, 'Le brouillon disparaît de la liste active');
select throws_ok($$insert into public.election_voters (election_id, email)
  values ('c1000000-0000-4000-8000-000000000005', 'blocked@example.com')$$,
  '42501', null, 'Une archive refuse les ajouts à la liste électorale');
with changed_archive as (
  update public.elections set title = 'Modification interdite'
  where id = 'c1000000-0000-4000-8000-000000000005' returning id
)
select is((select count(*) from changed_archive), 0::bigint, 'L’archive est en lecture seule');
select is((select public.set_election_draft_archive(id, tenant_id, updated_at, false)
  from public.elections where id = 'c1000000-0000-4000-8000-000000000005'),
  true, 'A restaure son brouillon dans la liste active');
select is((select count(id) from public.election_draft_activity
  where election_id = 'c1000000-0000-4000-8000-000000000005' and event in ('archived', 'restored')),
  2::bigint, 'Archiver et restaurer écrit deux événements');
select is((select sum(affected_count) from public.election_draft_activity
  where election_id = 'c1000000-0000-4000-8000-000000000001' and event = 'voters'),
  1::bigint, 'Un doublon ignoré n’ajoute pas une entrée de journal');
select throws_ok('select actor_id from public.election_draft_activity', '42501', null,
  'Les identifiants des auteurs restent internes');
select throws_ok($$insert into public.election_draft_activity (election_id, event)
  values ('c1000000-0000-4000-8000-000000000001', 'created')$$,
  '42501', null, 'Le gestionnaire ne peut pas fabriquer un événement');
select is((select page from public.find_election_draft_voters(
  'c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'VOTER@')),
  1, 'La recherche trouve l’électeur et sa page');
with corrected as (
  update public.election_voters set email = 'updated@example.com'
  where election_id = 'c1000000-0000-4000-8000-000000000001' and email = 'voter@example.com'
  returning eligible, revision
)
select is((select eligible and revision = 1 from corrected), true, 'Corriger une adresse conserve l’éligibilité');
select is((select count(*) from public.find_election_draft_voters(
  'c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'voter@')),
  0::bigint, 'L’ancienne adresse disparaît des résultats');

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000002';
select is(public.invite_organization_manager('a1000000-0000-4000-8000-000000000002',
  'rls-invite@example.com', repeat('a', 64)), false, 'Un gestionnaire ne peut pas inviter');
select is(public.accept_workspace_invitation(repeat('d', 64)), null::text,
  'Un compte qui ne possède pas l’adresse invitée ne peut pas accepter');
select is((select count(*) from public.list_organization_team('a1000000-0000-4000-8000-000000000001', 0)),
  0::bigint, 'B ne voit pas l’équipe de A');
select is(public.change_organization_member_role('a1000000-0000-4000-8000-000000000002',
  'b1000000-0000-4000-8000-000000000003', 'election_manager', 'organization_admin'),
  false, 'Le gestionnaire B ne distribue pas les droits');
select is((select count(*) from public.find_election_draft_voters(
  'c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'updated@')),
  0::bigint, 'B ne retrouve pas l’adresse de A par la recherche');
select is((select count(id) from public.election_draft_activity), 0::bigint, 'B ne lit pas le journal de A');
select is((select count(*) from public.inspect_election_draft(
  'c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001')),
  0::bigint, 'Le rapport ne révèle même pas les compteurs à une autre organisation');
select is(public.set_election_draft_archive('c1000000-0000-4000-8000-000000000005',
  'a1000000-0000-4000-8000-000000000001', now(), true),
  false, 'B ne peut pas archiver un scrutin de A');
select is((select count(id) from public.search_election_drafts(
  'a1000000-0000-4000-8000-000000000001', '', 'all')),
  0::bigint, 'La recherche ne révèle aucun brouillon de A à B');
select is(public.duplicate_election_draft('c1000000-0000-4000-8000-000000000001',
  'c1000000-0000-4000-8000-000000000006', 'Copie interdite'), false, 'B ne duplique pas A');
select is((select count(tenant_id) from public.organization_branding), 0::bigint, 'B ne voit pas l’identité de A');
select is((select count(logo_png) from public.organization_branding), 0::bigint, 'B ne voit pas le logo de A');
select throws_ok($$insert into public.organization_branding (tenant_id, display_name)
  values ('a1000000-0000-4000-8000-000000000002', 'Identité fictive B')$$,
  '42501', null, 'Un gestionnaire ne change pas l’identité de son organisation');
select is((select count(*) from public.elections where id = 'c1000000-0000-4000-8000-000000000001'), 0::bigint, 'B ne lit pas A par UUID');
with changed as (
  update public.elections set title = 'Ecriture interdite'
  where id = 'c1000000-0000-4000-8000-000000000001' returning id
)
select is((select count(*) from changed), 0::bigint, 'B ne modifie pas A');
with changed_rule as (
  update public.elections set quorum_percent = 20 where id = 'c1000000-0000-4000-8000-000000000001'
  returning id
)
select is((select count(*) from changed_rule), 0::bigint, 'B ne change pas le quorum de A');
with changed_brand as (
  update public.elections set brand_name = 'Présentation interdite'
  where id = 'c1000000-0000-4000-8000-000000000001' returning id
)
select is((select count(*) from changed_brand), 0::bigint, 'B ne personnalise pas le scrutin de A');
select is((select count(*) from public.election_messages), 0::bigint, 'B ne lit pas les messages de A');
with changed_message as (
  update public.election_messages set body = 'Modification interdite' returning revision
)
select is((select count(*) from changed_message), 0::bigint, 'B ne modifie pas les messages de A');
select is(public.apply_election_template('c1000000-0000-4000-8000-000000000004', 'office', 'fr'),
  false, 'B ne modifie pas le brouillon vide de A avec un modèle');
select throws_ok($$insert into public.elections (tenant_id, title)
  values ('a1000000-0000-4000-8000-000000000001', 'Creation interdite')$$,
  '42501', null, 'B ne cree pas pour A');
select is((select count(*) from public.election_contests), 0::bigint, 'B ne lit pas les postes de A');
select is((select count(*) from public.election_choices), 0::bigint, 'B ne lit pas les candidatures de A');
select is((select count(*) from public.election_voters), 0::bigint, 'B ne lit pas la liste de A');
with changed_voter as (update public.election_voters set eligible = false returning id)
select is((select count(*) from changed_voter), 0::bigint, 'B ne peut pas changer l’éligibilité chez A');
with changed_choice as (
  update public.election_choices set title = 'Interdit' returning id
)
select is((select count(*) from changed_choice), 0::bigint, 'B ne modifie pas les candidatures de A');
with removed as (
  delete from public.election_contests returning id
)
select is((select count(*) from removed), 0::bigint, 'B ne supprime pas les postes de A');
select throws_ok($$insert into public.election_contests
  (election_id, title, kind, position, max_selections)
  values ('c1000000-0000-4000-8000-000000000001', 'Question', 'question', 3, 1)$$,
  '42501', null, 'B ne crée pas de question pour A');

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000004';
select is(public.accept_workspace_invitation(repeat('d', 64)), 'rls-a', 'Le compte invité rejoint A');
select is((select role from public.organization_memberships), 'election_manager',
  'Une invitation d’équipe attribue seulement le rôle gestionnaire');
select is(public.accept_workspace_invitation(repeat('d', 64)), null::text, 'Le code ne peut pas être réutilisé');

reset role;
set local role anon;
select throws_ok('select id from public.elections', '42501', null, 'Anonyme sans droit de lecture');
select throws_ok('select id from public.election_contests', '42501', null, 'Anonyme sans accès aux postes');

reset role;
select throws_ok($$update public.elections set status = 'open'
  where id = 'c1000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'Le modèle de données ne permet pas encore l’ouverture');
select is((select count(*) from public.organization_role_activity
  where tenant_id = 'a1000000-0000-4000-8000-000000000001'),
  1::bigint, 'Le changement réellement appliqué est journalisé');
select * from finish();
rollback;
