alter table public.saved_housing_notices
  drop constraint saved_housing_notices_notice_slug_check,
  add constraint saved_housing_notices_notice_slug_check
    check (notice_slug ~ '^(rent|sale|sh|gh|lh|gh-apply-[0-9]+)-[0-9]+$');
