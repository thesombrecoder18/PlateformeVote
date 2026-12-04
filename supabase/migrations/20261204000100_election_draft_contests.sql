begin;

-- A contest represents one office or one consultation question within a draft.
create table public.election_contests (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections (id) on delete cascade,
  title text not null check (title = btrim(title) and char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  kind text not null check (kind in ('office', 'question')),
  position integer not null check (position between 1 and 100),
  seats integer check (seats between 1 and 100),
  max_selections integer not null check (max_selections between 1 and 100),
  revision integer not null default 0,
  constraint election_contest_seats_match_kind check (
    (kind = 'office' and seats is not null) or (kind = 'question' and seats is null)
  ),
  constraint election_contest_position_unique unique (election_id, position)
    deferrable initially immediate
);

create function public.advance_election_contest_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke all on function public.advance_election_contest_revision() from public;
create trigger election_contests_advance_revision before update on public.election_contests
  for each row execute function public.advance_election_contest_revision();

alter table public.election_contests enable row level security;
alter table public.election_contests force row level security;
revoke all on public.election_contests from public, anon, authenticated, service_role;
grant select, delete on public.election_contests to authenticated;
grant insert (id, election_id, title, description, kind, position, seats, max_selections)
  on public.election_contests to authenticated;
grant update (title, description, kind, position, seats, max_selections)
  on public.election_contests to authenticated;

-- This invoker query inherits the election's current tenant and assurance policies.
create policy election_contests_read on public.election_contests
  for select to authenticated using (exists (
    select 1 from public.elections e where e.id = election_contests.election_id
  ));

create policy election_contests_edit_draft on public.election_contests
  for all to authenticated using (exists (
    select 1 from public.elections e
    where e.id = election_contests.election_id and e.status = 'draft'
  )) with check (exists (
    select 1 from public.elections e
    where e.id = election_contests.election_id and e.status = 'draft'
  ));

commit;
