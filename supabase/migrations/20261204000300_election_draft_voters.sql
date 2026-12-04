begin;

create table public.election_voters (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections (id) on delete cascade,
  email text not null check (
    email = lower(btrim(email)) and char_length(email) between 3 and 254
    and email ~ '^[^[:space:]@,"]+@[^[:space:]@,"]+[.][^[:space:]@,"]+$'
  ),
  eligible boolean not null default true,
  revision integer not null default 0,
  unique (election_id, email)
);

create trigger election_voters_advance_revision before update on public.election_voters
  for each row execute function public.advance_election_contest_revision();

alter table public.election_voters enable row level security;
alter table public.election_voters force row level security;
revoke all on public.election_voters from public, anon, authenticated, service_role;
grant select on public.election_voters to authenticated;
grant insert (election_id, email) on public.election_voters to authenticated;
grant update (email, eligible) on public.election_voters to authenticated;

create policy election_voters_read on public.election_voters
  for select to authenticated using (exists (
    select 1 from public.elections e where e.id = election_voters.election_id
  ));

create policy election_voters_insert on public.election_voters
  for insert to authenticated with check (exists (
    select 1 from public.elections e
    where e.id = election_voters.election_id and e.status = 'draft'
  ));

create policy election_voters_update on public.election_voters
  for update to authenticated using (exists (
    select 1 from public.elections e
    where e.id = election_voters.election_id and e.status = 'draft'
  )) with check (exists (
    select 1 from public.elections e
    where e.id = election_voters.election_id and e.status = 'draft'
  ));

commit;
