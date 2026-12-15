begin;

create table public.election_messages (
  election_id uuid not null references public.elections (id) on delete cascade,
  locale text not null check (locale in ('fr', 'en')),
  kind text not null check (kind in ('invitation', 'reminder', 'results')),
  subject text not null check (char_length(btrim(subject)) between 1 and 160 and subject !~ '[\r\n]'),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  revision integer not null default 0,
  primary key (election_id, locale, kind)
);

create trigger election_messages_advance_revision before update on public.election_messages
  for each row execute function public.advance_election_contest_revision();

alter table public.election_messages enable row level security;
alter table public.election_messages force row level security;
revoke all on public.election_messages from public, anon, authenticated, service_role;
grant select on public.election_messages to authenticated;
grant insert (election_id, locale, kind, subject, body) on public.election_messages to authenticated;
grant update (subject, body) on public.election_messages to authenticated;

create policy election_messages_read on public.election_messages
  for select to authenticated using (exists (
    select 1 from public.elections e where e.id = election_messages.election_id
  ));

create policy election_messages_edit_draft on public.election_messages
  for all to authenticated using (exists (
    select 1 from public.elections e
    where e.id = election_messages.election_id and e.status = 'draft'
  )) with check (exists (
    select 1 from public.elections e
    where e.id = election_messages.election_id and e.status = 'draft'
  ));

commit;
