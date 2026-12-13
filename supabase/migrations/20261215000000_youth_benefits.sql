-- 새 코드 배포 전에 적용해도 된다. 청년 데이터 적재는 새 코드 배포 뒤에.
-- 청년 대상 혜택: 신혼 관련도를 비울 수 있게 하고 청년 관련도·새 카테고리를 더한다.

alter table public.benefits alter column relevance drop not null;

alter table public.benefits
  add column if not exists youth_relevance text
  check (youth_relevance in ('core','includes','incidental'));

alter table public.benefits drop constraint if exists benefits_has_audience;
alter table public.benefits
  add constraint benefits_has_audience check (relevance is not null or youth_relevance is not null);

alter table public.benefits drop constraint if exists benefits_category_check;
alter table public.benefits
  add constraint benefits_category_check check (category in (
    'housing_loan','housing_rent','housing_purchase','housing_supply','marriage_grant','wedding',
    'health_checkup','fertility','childbirth_parenting','tax','other',
    'living_cost','asset_building','employment'
  ));

create index if not exists benefits_youth_relevance_idx on public.benefits (youth_relevance);
