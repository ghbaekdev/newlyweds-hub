'use client';

import { ArrowLeft, Share } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import {
  formatKrw,
  formatNoticePeriod,
  noticeTiming,
  placeUnitCount,
} from '@/features/housing-map/lib/describeMapNotice';
import { splitStationName } from '@/features/housing-map/lib/stationLabel';
import type { MapNotice, MapUnit } from '@/features/housing-map/model/types';
import StationLine from '@/features/housing-map/ui/StationLine';
import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import { MyhomeKind } from '@/entities/housing-notices/model/types';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/ToastProvider';

type Props = {
  notice: MapNotice;
  /** `notice.places`의 순번 */
  place: number;
  onPlaceChange: (place: number) => void;
  onBack: () => void;
  signedIn: boolean;
  /** 내 조건이 신혼부부면 임대의 공급 유형을 '신혼'이 든 유형으로 먼저 고른다. */
  preferNewlywed: boolean;
  /** 한국 날짜 YYYY-MM-DD */
  today: string;
};

export const MAP_NOTICE_TITLE_ID = 'map-notice-title';

const ALL_TYPES = '전체';
/** 이보다 주소가 많으면 칩 대신 스크롤되는 목록으로 보여준다. */
const MAX_PLACE_CHIPS = 8;

const chipClass =
  'focus-visible:outline-ring inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full px-3.5 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-colors';
const chipTone = (on: boolean) =>
  on
    ? 'bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover'
    : 'bg-hub-filter-surface hover:bg-hub-filter-hover text-hub-ink';

const number = (value: number) => value.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
const squareMeters = (value: number | null) => (value === null ? '-' : `${number(value)}㎡`);
const won = (value: number | null) => (value === null ? '-' : formatKrw(value));
const order = (index: number) => String(index + 1).padStart(2, '0');
/** 카카오맵 링크 주소에서 쉼표는 값 구분자라 이름에서 뺀다. */
const linkName = (name: string) => encodeURIComponent(name.replaceAll(',', ' '));

/** 지도 화면에서 고른 공고 한 건. 주소 → 공급 유형 → 주택형 표 순서로 좁혀 본다. */
export default function MapNoticePanel({
  notice,
  place,
  onPlaceChange,
  onBack,
  signedIn,
  preferNewlywed,
  today,
}: Props) {
  const toast = useToast();
  const [typeChoice, setTypeChoice] = useState<{ place: number; type: string } | null>(null);

  const current = notice.places[place];
  const rent = notice.kind === MyhomeKind.RENT;
  const types = [...new Set(current.units.map(({ supplyType }) => supplyType))];
  const preferred =
    rent && preferNewlywed ? types.find((type) => type.includes('신혼')) : undefined;
  const supplyType =
    typeChoice?.place === place &&
    (typeChoice.type === ALL_TYPES || types.includes(typeChoice.type))
      ? typeChoice.type
      : (preferred ?? ALL_TYPES);
  const shownTypes = supplyType === ALL_TYPES ? types : [supplyType];
  const timing = noticeTiming(notice, today);
  const period = formatNoticePeriod(notice.opensOn, notice.closesOn);
  const facts = [
    period,
    notice.recruitUnits !== null && `모집 ${notice.recruitUnits}${rent ? '호' : '세대'}`,
    notice.supplier,
  ].filter(Boolean);

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ tone: 'success', message: '이 공고의 지도 주소를 복사했어요.' });
    } catch {
      toast({ tone: 'error', message: '주소를 복사하지 못했어요. 주소창에서 복사해 주세요.' });
    }
  }

  return (
    <article aria-labelledby={MAP_NOTICE_TITLE_ID} className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between px-3 pt-2 md:pt-3">
        <button
          type="button"
          onClick={onBack}
          className="text-hub-accent hover:bg-hub-row-hover focus-visible:outline-ring inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-md px-2 text-sm font-bold focus-visible:outline-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          목록으로
        </button>
        <div className="flex items-center gap-1">
          {notice.savable && (
            <SaveNoticeButton slug={notice.key} saved={notice.saved} signedIn={signedIn} compact />
          )}
          <button
            type="button"
            onClick={share}
            aria-label="이 공고의 지도 주소 복사"
            title="공유"
            className="text-hub-muted hover:bg-hub-soft hover:text-hub-accent focus-visible:outline-ring inline-flex size-11 cursor-pointer items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Share aria-hidden="true" size={18} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <header className="px-5 pt-1 pb-4">
          <p className="text-hub-filter-blue flex gap-2 text-[13px] font-bold tabular-nums">
            <span>
              {notice.kind} · {notice.status}
            </span>
            {timing && (
              <span className={timing.urgent ? 'text-hub-urgent' : undefined}>{timing.text}</span>
            )}
          </p>
          <h2
            id={MAP_NOTICE_TITLE_ID}
            tabIndex={-1}
            className="mt-1 mb-1.5 text-[19px] leading-snug font-bold tracking-[-0.02em] focus:outline-none"
          >
            {notice.title}
          </h2>
          {facts.length > 0 && (
            <p className="text-hub-muted text-sm tabular-nums">{facts.join(' · ')}</p>
          )}
          {notice.conditionLabel && (
            <span className="bg-hub-filter-blue-surface text-hub-filter-blue mt-2 inline-block rounded px-1.5 py-0.5 text-xs font-bold">
              {notice.conditionLabel}
            </span>
          )}
        </header>

        <section aria-labelledby="map-notice-places" className="border-hub-line border-t px-5 py-4">
          <h3 id="map-notice-places" className="text-hub-muted mb-2 text-[13px] font-semibold">
            이 공고의 주소 {notice.places.length}곳
          </h3>
          {notice.places.length > MAX_PLACE_CHIPS ? (
            <ul className="border-hub-line divide-hub-line max-h-60 divide-y overflow-y-auto rounded-lg border">
              {notice.places.map((item, index) => {
                const count = rent ? placeUnitCount(item) : null;
                return (
                  <li key={`${item.address}-${index}`}>
                    <button
                      type="button"
                      aria-pressed={index === place}
                      onClick={() => onPlaceChange(index)}
                      className={cn(
                        'flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 text-left text-sm focus-visible:-outline-offset-2',
                        index === place
                          ? 'bg-hub-filter-blue-surface text-hub-filter-blue font-semibold'
                          : 'hover:bg-hub-row-hover',
                      )}
                    >
                      <span className="w-6 shrink-0 tabular-nums">{order(index)}</span>
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      {count !== null && <span className="shrink-0 tabular-nums">{count}호</span>}
                      {!item.position && (
                        <span className="text-hub-muted shrink-0 text-xs">위치 없음</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            notice.places.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {notice.places.map((item, index) => {
                  const count = rent ? placeUnitCount(item) : null;
                  return (
                    <button
                      key={`${item.address}-${index}`}
                      type="button"
                      aria-pressed={index === place}
                      onClick={() => onPlaceChange(index)}
                      className={cn(chipClass, chipTone(index === place), 'tabular-nums')}
                    >
                      {order(index)} {item.name}
                      {count !== null && ` · ${count}호`}
                    </button>
                  );
                })}
              </div>
            )
          )}
          <p className="mt-3 mb-0.5 text-base font-bold">
            {notice.places.length === 1 && <span className="sr-only">{current.name}, </span>}
            {current.address}
          </p>
          {!current.position ? (
            <p className="text-hub-muted text-sm">지도에서 위치를 찾지 못했어요</p>
          ) : current.approximate ? (
            <p className="text-hub-muted text-sm">
              대략적인 위치예요. 정확한 위치는 공고문에서 확인하세요.
            </p>
          ) : (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {current.station && (
                <StationLine
                  station={{
                    ...splitStationName(current.station.name),
                    distanceM: current.station.distanceM,
                  }}
                />
              )}
              <a
                href={`https://map.kakao.com/link/to/${linkName(current.name)},${current.position.lat},${current.position.lng}`}
                target="_blank"
                rel="noreferrer"
                className="text-hub-accent inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-3"
              >
                길찾기<span className="sr-only">(카카오맵, 새 탭)</span>
              </a>
            </div>
          )}
        </section>

        {current.units.length > 0 && (
          <section
            aria-labelledby="map-notice-units"
            className="border-hub-line border-t px-5 py-4"
          >
            <h3 id="map-notice-units" className="text-hub-muted mb-2 text-[13px] font-semibold">
              공급 유형
            </h3>
            {types.length > 1 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {[ALL_TYPES, ...types].map((type) => (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={type === supplyType}
                    onClick={() => setTypeChoice({ place, type })}
                    className={cn(chipClass, chipTone(type === supplyType))}
                  >
                    {type}
                  </button>
                ))}
              </div>
            )}
            <UnitTable
              rent={rent}
              groups={shownTypes.map((type) => ({
                type,
                units: current.units.filter(({ supplyType: own }) => own === type),
              }))}
              showGroupNames={shownTypes.length > 1}
            />
            {current.sourcePage !== null && (
              <p className="text-hub-muted mt-2 text-[13px]">공고문 {current.sourcePage}쪽</p>
            )}
          </section>
        )}
      </div>

      <div className="border-hub-line flex shrink-0 gap-2 border-t px-5 py-3">
        {current.position && (
          <Button
            asChild
            variant="secondary"
            className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-[15px] font-bold"
          >
            <a
              href={`https://map.kakao.com/link/roadview/${current.position.lat},${current.position.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              로드뷰<span className="sr-only">(카카오맵, 새 탭)</span>
            </a>
          </Button>
        )}
        <Button
          asChild
          variant="primary"
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg px-4 text-[15px] font-bold"
        >
          <Link href={notice.href}>공고 상세 보기</Link>
        </Button>
      </div>
    </article>
  );
}

type UnitTableProps = {
  rent: boolean;
  groups: { type: string; units: MapUnit[] }[];
  showGroupNames: boolean;
};

function UnitTable({ rent, groups, showGroupNames }: UnitTableProps) {
  const columns = rent
    ? ['주택형', '전용면적', '호수', '보증금', '월세']
    : ['주택형', '공급면적', '세대수', '분양가'];
  const cell = 'border-hub-line border-b py-2.5 text-right first:text-left';
  return (
    <table className="w-full border-collapse text-sm tabular-nums">
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column}
              scope="col"
              className="text-hub-muted border-hub-line border-b py-1.5 text-right text-[13px] font-semibold first:text-left"
            >
              {column}
            </th>
          ))}
        </tr>
      </thead>
      {groups.map(({ type, units }) => (
        <tbody key={type}>
          {showGroupNames && (
            <tr>
              <th
                scope="colgroup"
                colSpan={columns.length}
                className="text-hub-ink border-hub-line border-b pt-3 pb-1.5 text-left text-[13px] font-bold"
              >
                {type}
              </th>
            </tr>
          )}
          {units.map((unit, index) => (
            <tr key={`${unit.houseType}-${index}`}>
              <td className={cell}>{unit.houseType}</td>
              <td className={cell}>
                {squareMeters(rent ? unit.exclusiveAreaM2 : unit.supplyAreaM2)}
              </td>
              <td className={cell}>{unit.count ?? '-'}</td>
              {rent ? (
                <>
                  <td className={cell}>{won(unit.depositKrw)}</td>
                  <td className={cell}>{won(unit.monthlyRentKrw)}</td>
                </>
              ) : (
                <td className={cell}>{won(unit.salePriceKrw)}</td>
              )}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}
