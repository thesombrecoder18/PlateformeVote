begin;

create function public.duplicate_election_draft(p_source uuid, p_destination uuid, p_title text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  source public.elections%rowtype;
  contest_snapshot jsonb;
  message_snapshot jsonb;
begin
  if p_destination is null or p_destination = p_source or p_title is null
     or char_length(btrim(p_title)) not between 1 and 160 then
    raise exception 'Invalid draft copy' using errcode = '22023';
  end if;

  select * into source from public.elections where id = p_source and status = 'draft' for update;
  if not found then return false; end if;

  select
    (select coalesce(jsonb_agg(jsonb_build_object(
      'id', gen_random_uuid(), 'title', c.title, 'description', c.description, 'kind', c.kind,
      'position', c.position, 'seats', c.seats, 'max_selections', c.max_selections, 'choices',
      (select coalesce(jsonb_agg(jsonb_build_object('title', v.title, 'description', v.description,
        'position', v.position)), '[]'::jsonb) from public.election_choices v where v.contest_id = c.id)
    )), '[]'::jsonb) from public.election_contests c where c.election_id = p_source),
    (select coalesce(jsonb_agg(jsonb_build_object('locale', m.locale, 'kind', m.kind,
      'subject', m.subject, 'body', m.body)), '[]'::jsonb) from public.election_messages m
      where m.election_id = p_source)
    into contest_snapshot, message_snapshot;

  insert into public.elections (id, tenant_id, title)
    values (p_destination, source.tenant_id, btrim(p_title))
    on conflict (id) do nothing;
  if not found then return false; end if;

  update public.elections set
    quorum_percent = source.quorum_percent,
    allow_blank_ballot = source.allow_blank_ballot,
    blank_counts_toward_quorum = source.blank_counts_toward_quorum,
    tie_policy = source.tie_policy,
    tie_instructions = source.tie_instructions,
    brand_name = source.brand_name,
    brand_accent_color = source.brand_accent_color,
    brand_support_email = source.brand_support_email
    where id = p_destination;

  insert into public.election_contests (id, election_id, title, description, kind, position, seats, max_selections)
    select id, p_destination, title, description, kind, position, seats, max_selections
    from jsonb_to_recordset(contest_snapshot) as c(
      id uuid, title text, description text, kind text, position integer, seats integer, max_selections integer);

  insert into public.election_choices (contest_id, title, description, position)
    select c.id, v.title, v.description, v.position
    from jsonb_to_recordset(contest_snapshot) as c(id uuid, choices jsonb)
    cross join lateral jsonb_to_recordset(c.choices) as v(title text, description text, position integer);

  insert into public.election_messages (election_id, locale, kind, subject, body)
    select p_destination, locale, kind, subject, body
    from jsonb_to_recordset(message_snapshot) as m(locale text, kind text, subject text, body text);

  return true;
end;
$$;

revoke all on function public.duplicate_election_draft(uuid, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.duplicate_election_draft(uuid, uuid, text) to authenticated;

commit;
