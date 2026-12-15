begin;

alter table public.elections
  add column brand_name text check (char_length(btrim(brand_name)) between 1 and 120),
  add column brand_accent_color text check (brand_accent_color ~ '^#[0-9a-f]{6}$'),
  add column brand_support_email text check (
    char_length(brand_support_email) between 3 and 254
    and brand_support_email !~ '[[:space:]]'
    and brand_support_email ~ '^[^@]+@[^@]+[.][^@]+$'
  );

grant update (brand_name, brand_accent_color, brand_support_email)
  on public.elections to authenticated;

commit;
