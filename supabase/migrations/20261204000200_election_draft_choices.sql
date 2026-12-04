begin;

create table public.election_choices (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.election_contests (id) on delete cascade,
  title text not null check (title = btrim(title) and char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  position integer not null check (position between 1 and 100),
  revision integer not null default 0,
  unique (contest_id, position)
);

create unique index election_choices_title_per_contest
  on public.election_choices (contest_id, lower(title));

create trigger election_choices_advance_revision before update on public.election_choices
  for each row execute function public.advance_election_contest_revision();

alter table public.election_choices enable row level security;
alter table public.election_choices force row level security;
revoke all on public.election_choices from public, anon, authenticated, service_role;
grant select, delete on public.election_choices to authenticated;
grant insert (id, contest_id, title, description, position) on public.election_choices to authenticated;
grant update (title, description, position) on public.election_choices to authenticated;

create policy election_choices_read on public.election_choices
  for select to authenticated using (exists (
    select 1 from public.election_contests c where c.id = election_choices.contest_id
  ));

create policy election_choices_edit_draft on public.election_choices
  for all to authenticated using (exists (
    select 1 from public.election_contests c join public.elections e on e.id = c.election_id
    where c.id = election_choices.contest_id and e.status = 'draft'
  )) with check (exists (
    select 1 from public.election_contests c join public.elections e on e.id = c.election_id
    where c.id = election_choices.contest_id and e.status = 'draft'
  ));

commit;
