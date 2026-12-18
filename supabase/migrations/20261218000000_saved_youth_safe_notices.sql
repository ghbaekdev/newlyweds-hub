-- 청년안심주택 누리집 공고(`soco-<id>`)도 관심 공고로 저장할 수 있게 허용한다.
alter table public.saved_housing_notices
  drop constraint saved_housing_notices_notice_slug_check,
  add constraint saved_housing_notices_notice_slug_check
    check (notice_slug ~ '^((rent|sale|sh|gh|lh|soco|gh-apply-[0-9]+)-[0-9]+|applyhome-[0-9]+)$');
