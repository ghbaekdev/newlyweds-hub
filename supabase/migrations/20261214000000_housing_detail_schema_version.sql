-- 상세 규격 버전. 규격이 오르면 옛 규격으로 게시된 상세를 다시 정리 대기열에 넣는다.
alter table public.housing_notice_details add column schema_version int not null default 1;
alter table public.housing_detail_submissions add column schema_version int not null default 1;
