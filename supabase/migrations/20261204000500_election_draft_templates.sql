begin;

-- Manual additions and template additions serialize on the parent draft.
create function public.lock_election_for_contest_insert()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform id from public.elections where id = new.election_id and status = 'draft' for update;
  return new;
end;
$$;
revoke all on function public.lock_election_for_contest_insert() from public;
create trigger election_contests_lock_parent before insert on public.election_contests
  for each row execute function public.lock_election_for_contest_insert();

create function public.apply_election_template(p_election uuid, p_template text, p_locale text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  first_question uuid;
  english boolean := p_locale = 'en';
begin
  if p_template is null or p_template not in ('office', 'board', 'yes_no')
     or p_locale is null or p_locale not in ('en', 'fr') then
    raise exception 'Invalid draft template' using errcode = '22023';
  end if;

  perform id from public.elections where id = p_election and status = 'draft' for update;
  if not found then return false; end if;
  if exists (select 1 from public.election_contests where election_id = p_election) then
    return false;
  end if;

  if p_template = 'yes_no' then
    insert into public.election_contests
      (election_id, title, kind, position, max_selections)
      values (p_election, case when english then 'Do you approve the proposal?'
        else 'Approuvez-vous la proposition ?' end, 'question', 1, 1)
      returning id into first_question;
    insert into public.election_choices (contest_id, title, position) values
      (first_question, case when english then 'Yes' else 'Oui' end, 1),
      (first_question, case when english then 'No' else 'Non' end, 2);
  else
    insert into public.election_contests
      (election_id, title, kind, position, seats, max_selections) values
      (p_election, case when english then 'Chair' else 'Présidence' end, 'office', 1, 1, 1);
    if p_template = 'board' then
      insert into public.election_contests
        (election_id, title, kind, position, seats, max_selections) values
        (p_election, case when english then 'Vice chair' else 'Vice-présidence' end, 'office', 2, 1, 1),
        (p_election, case when english then 'Secretary' else 'Secrétariat' end, 'office', 3, 1, 1),
        (p_election, case when english then 'Treasurer' else 'Trésorerie' end, 'office', 4, 1, 1);
    end if;
  end if;
  return true;
end;
$$;

revoke all on function public.apply_election_template(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.apply_election_template(uuid, text, text) to authenticated;

commit;
