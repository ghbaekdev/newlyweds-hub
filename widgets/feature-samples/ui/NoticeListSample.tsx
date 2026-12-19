import { ApplicationStatus } from '@/entities/housing-notices/model/applicationStatus';

import Badge from '@/shared/ui/Badge';

import SampleFigure from './SampleFigure';

const filters = ['지역', '거래 형태', '대상', '접수 상태'] as const;

const notices = [
  {
    title: '신혼·신생아 매입임대주택 예비입주자 모집',
    facts: 'SH · 서울 동작구 · 매입임대 · 월세',
    status: ApplicationStatus.OPEN,
    date: '12. 17 마감',
  },
  {
    title: '장기전세주택 입주자 모집공고',
    facts: 'GH · 경기 하남시 · 장기전세 · 전세',
    status: ApplicationStatus.OPEN,
    date: '12. 21 마감',
  },
  {
    title: '행복주택 입주자 추가 모집',
    facts: 'LH · 경기 수원시 · 행복주택 · 월세',
    status: ApplicationStatus.UPCOMING,
    date: '12. 24 시작',
  },
] as const;

export default function NoticeListSample() {
  return (
    <SampleFigure caption="주택 공고 목록의 예시예요. 실제 공고가 아니에요.">
      <ul aria-label="고를 수 있는 필터" className="mb-3 flex flex-wrap gap-1.5">
        {filters.map((filter) => (
          <li
            key={filter}
            className="rounded-[0.625rem] bg-white px-3 py-1.5 text-sm font-semibold"
          >
            {filter}
          </li>
        ))}
      </ul>
      <ul className="divide-hub-canvas divide-y rounded-xl bg-white px-4">
        {notices.map(({ title, facts, status, date }) => (
          <li key={title} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3.5">
            <div className="min-w-0">
              <p className="leading-snug font-semibold">{title}</p>
              <p className="text-hub-muted mt-1 text-sm">{facts}</p>
            </div>
            <p className="text-hub-muted flex items-center gap-x-2 text-sm tabular-nums sm:grid sm:justify-items-end sm:gap-1">
              <Badge tone={status === ApplicationStatus.OPEN ? 'blue' : 'neutral'}>{status}</Badge>
              {date}
            </p>
          </li>
        ))}
      </ul>
    </SampleFigure>
  );
}
