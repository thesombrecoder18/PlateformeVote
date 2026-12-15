begin;

alter table public.elections
  add column quorum_percent smallint check (quorum_percent between 1 and 100),
  add column allow_blank_ballot boolean not null default false,
  add column blank_counts_toward_quorum boolean not null default false,
  add column tie_policy text check (tie_policy in ('runoff', 'shared', 'documented')),
  add column tie_instructions text,
  add constraint election_blank_quorum_valid check (
    not blank_counts_toward_quorum or (allow_blank_ballot and quorum_percent is not null)
  ),
  add constraint election_tie_instructions_valid check (
    case when tie_policy = 'documented' then
      tie_instructions is not null and char_length(btrim(tie_instructions)) between 1 and 2000
    else tie_instructions is null end
  );

-- The existing election update policy limits these columns to authorized drafts.
grant update (quorum_percent, allow_blank_ballot, blank_counts_toward_quorum,
  tie_policy, tie_instructions) on public.elections to authenticated;

commit;
