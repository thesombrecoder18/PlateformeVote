begin;

create table public.election_draft_activity (
  id bigint generated always as identity primary key,
  election_id uuid not null references public.elections (id) on delete cascade,
  actor_id uuid,
  occurred_at timestamptz not null default statement_timestamp(),
  event text not null check (event in ('created', 'archived', 'restored', 'settings',
    'contests', 'choices', 'voters', 'messages')),
  affected_count integer not null default 1 check (affected_count > 0)
);
create index election_draft_activity_listing on public.election_draft_activity (election_id, id desc);

alter table public.election_draft_activity enable row level security;
alter table public.election_draft_activity force row level security;
revoke all on public.election_draft_activity from public, anon, authenticated, service_role;
grant select (id, election_id, occurred_at, event, affected_count)
  on public.election_draft_activity to authenticated;
create policy election_draft_activity_member_read on public.election_draft_activity
  for select to authenticated using (exists (
    select 1 from public.elections e where e.id = election_draft_activity.election_id
  ));

create function public.log_election_draft_metadata()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  event_name text;
begin
  if tg_op = 'INSERT' then event_name := 'created';
  elsif old.status <> new.status then
    event_name := case when new.status = 'archived' then 'archived' else 'restored' end;
  elsif to_jsonb(old) - 'updated_at' <> to_jsonb(new) - 'updated_at' then event_name := 'settings';
  else return new;
  end if;
  insert into public.election_draft_activity (election_id, actor_id, event)
    values (new.id, (select auth.uid()), event_name);
  return new;
end;
$$;
revoke all on function public.log_election_draft_metadata() from public;
create trigger elections_log_draft_metadata after insert or update on public.elections
  for each row execute function public.log_election_draft_metadata();

create function public.log_election_draft_children()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'election_choices' then
    insert into public.election_draft_activity (election_id, actor_id, event, affected_count)
      select c.election_id, (select auth.uid()), 'choices', count(*)::integer
      from activity_rows r join public.election_contests c on c.id = r.contest_id
      join public.elections e on e.id = c.election_id
      group by c.election_id;
  else
    insert into public.election_draft_activity (election_id, actor_id, event, affected_count)
      select r.election_id, (select auth.uid()), tg_argv[0], count(*)::integer
      from activity_rows r join public.elections e on e.id = r.election_id
      group by r.election_id;
  end if;
  return null;
end;
$$;
revoke all on function public.log_election_draft_children() from public;

create trigger election_contests_log_insert after insert on public.election_contests
  referencing new table as activity_rows for each statement execute function public.log_election_draft_children('contests');
create trigger election_contests_log_update after update on public.election_contests
  referencing new table as activity_rows for each statement execute function public.log_election_draft_children('contests');
create trigger election_contests_log_delete after delete on public.election_contests
  referencing old table as activity_rows for each statement execute function public.log_election_draft_children('contests');
create trigger election_choices_log_insert after insert on public.election_choices
  referencing new table as activity_rows for each statement execute function public.log_election_draft_children();
create trigger election_choices_log_update after update on public.election_choices
  referencing new table as activity_rows for each statement execute function public.log_election_draft_children();
create trigger election_choices_log_delete after delete on public.election_choices
  referencing old table as activity_rows for each statement execute function public.log_election_draft_children();
create trigger election_voters_log_insert after insert on public.election_voters
  referencing new table as activity_rows for each statement execute function public.log_election_draft_children('voters');
create trigger election_voters_log_update after update on public.election_voters
  referencing new table as activity_rows for each statement execute function public.log_election_draft_children('voters');
create trigger election_messages_log_insert after insert on public.election_messages
  referencing new table as activity_rows for each statement execute function public.log_election_draft_children('messages');
create trigger election_messages_log_update after update on public.election_messages
  referencing new table as activity_rows for each statement execute function public.log_election_draft_children('messages');

commit;
