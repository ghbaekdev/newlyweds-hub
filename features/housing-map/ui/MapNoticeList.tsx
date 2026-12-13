'use client';

import { cn } from '@/shared/lib/cn';

import { describeMapNotice, noticeTiming } from '../lib/describeMapNotice';
import { nearestStation } from '../lib/stationLabel';
import type { MapNotice } from '../model/types';
import StationLine from './StationLine';

type Props = {
  entries: { notice: MapNotice }[];
  /** 한국 날짜 YYYY-MM-DD */
  today: string;
  /** 핀에 마우스를 올린 공고. 그 줄도 강조한다. */
  hovered: string | null;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
};

/** 지도 화면 왼쪽(모바일은 시트)의 공고 목록. 줄 전체가 버튼이다. */
export default function MapNoticeList({ entries, today, hovered, onHover, onSelect }: Props) {
  return (
    <ul className="divide-hub-line border-hub-line divide-y border-t">
      {entries.map(({ notice }) => {
        const timing = noticeTiming(notice, today);
        const [first, second] = describeMapNotice(notice);
        const station = nearestStation(notice.places);
        return (
          <li key={notice.key}>
            <button
              type="button"
              data-notice={notice.key}
              onClick={() => onSelect(notice.key)}
              onPointerEnter={() => onHover(notice.key)}
              onPointerLeave={() => onHover(null)}
              onFocus={() => onHover(notice.key)}
              onBlur={() => onHover(null)}
              className={cn(
                'hover:bg-hub-row-hover focus-visible:bg-hub-row-hover block w-full cursor-pointer px-5 py-3.5 text-left focus-visible:-outline-offset-2',
                hovered === notice.key && 'bg-hub-row-hover',
              )}
            >
              <span className="text-hub-filter-blue mb-1 flex gap-2 text-[13px] font-bold tabular-nums">
                <span>
                  {notice.kind} · {notice.status}
                </span>
                {timing && (
                  <span className={timing.urgent ? 'text-hub-urgent' : undefined}>
                    {timing.text}
                  </span>
                )}
              </span>
              <span className="mb-1 block text-base leading-snug font-bold tracking-[-0.01em]">
                {notice.title}
              </span>
              {first && (
                <span className="text-hub-muted block text-sm leading-relaxed">{first}</span>
              )}
              {second && (
                <span className="text-hub-muted block text-sm leading-relaxed">{second}</span>
              )}
              {station && <StationLine station={station} compact className="mt-1.5" />}
              {notice.conditionLabel && (
                <span className="bg-hub-filter-blue-surface text-hub-filter-blue mt-1.5 inline-block rounded px-1.5 py-0.5 text-xs font-bold">
                  {notice.conditionLabel}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
