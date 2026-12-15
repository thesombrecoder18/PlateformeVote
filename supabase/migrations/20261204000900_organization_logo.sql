begin;

alter table public.organization_branding
  add column logo_png text,
  add constraint organization_logo_png_bounded check (
    logo_png is null or (
      char_length(logo_png) between 60 and 174764
      and char_length(logo_png) % 4 = 0
      and logo_png ~ '^iVBORw0KGgoAAAANSUhEUg[A-Za-z0-9+/]*={0,2}$'
    )
  );

-- The identity policies already restrict reads to active members and writes to admins.
grant select (logo_png), insert (logo_png), update (logo_png)
  on public.organization_branding to authenticated;

commit;
