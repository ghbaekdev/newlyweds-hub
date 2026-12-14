'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { HousingTenure } from '@/entities/housing-notices/model/housingDetail';

import { cn } from '@/shared/lib/cn';

import { filterMapNotices } from '../lib/filterMapNotices';
import {
  AREA_PRESETS,
  areaLabel,
  areaValue,
  MapFilterSection,
  PRICE_PRESETS,
  priceLabel,
  priceValue,
  shortRegion,
} from '../lib/mapFilterOptions';
import { emptyMapFilters } from '../lib/mapSearchParams';
import type { MapFilters } from '../lib/mapSearchParams';
import { toggleRegion } from '../lib/toggleRegion';
import { MapNoticeStatus } from '../model/types';
import type { MapNotice } from '../model/types';

type Props = {
  notices: MapNotice[];
  filters: MapFilters;
  /** null이면 닫혀 있다. */
  openAt: MapFilterSection | null;
  onOpenChange: (section: MapFilterSection | null) => void;
  onApply: (next: MapFilters) => void;
};

const SECTIONS = [
  { id: MapFilterSection.REGION, label: '지역' },
  { id: MapFilterSection.TENURE, label: '거래 유형' },
  { id: MapFilterSection.STATUS, label: '접수 상태' },
  { id: MapFilterSection.AREA, label: '면적' },
  { id: MapFilterSection.PRICE, label: '분양가' },
];
const sectionId = (section: MapFilterSection) => `map-filter-${section}`;

/** 모든 필터를 한 번에 고르는 창. 넓은 화면은 왼쪽 창, 좁은 화면은 아래 시트다. */
export default function MapFilterSheet({ notices, filters, openAt, onOpenChange, onApply }: Props) {
  return (
    <Dialog.Root open={openAt !== null} onOpenChange={(open) => !open && onOpenChange(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[rgb(25_31_40/0.32)]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="text-hub-ink fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl bg-white shadow-[0_-8px_32px_rgb(25_31_40/0.16)] outline-none md:inset-y-0 md:right-auto md:left-0 md:max-h-none md:w-[min(40rem,100vw)] md:rounded-none md:shadow-[8px_0_32px_rgb(25_31_40/0.16)]"
        >
          {openAt && (
            <SheetBody
              notices={notices}
              filters={filters}
              initialSection={openAt}
              onApply={(next) => {
                onApply(next);
                onOpenChange(null);
              }}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type SheetBodyProps = {
  notices: MapNotice[];
  filters: MapFilters;
  initialSection: MapFilterSection;
  onApply: (next: MapFilters) => void;
};

/** 창을 열 때마다 새로 그려서, 적용하지 않고 닫으면 고르던 값은 버린다. */
function SheetBody({ notices, filters, initialSection, onApply }: SheetBodyProps) {
  const [draft, setDraft] = useState(filters);
  const [current, setCurrent] = useState<MapFilterSection>(initialSection);
  const scroller = useRef<HTMLDivElement>(null);
  /** 탭이나 칩으로 옮긴 뒤에는 손으로 스크롤하기 전까지 그 탭을 켜 둔다. 마지막 구역은 끝까지 올라오지 않기 때문이다. */
  const pinned = useRef(true);
  const count = filterMapNotices(notices, draft, null).length;

  useEffect(() => {
    scrollToSection(scroller.current, initialSection, 'instant');
  }, [initialSection]);

  function update(values: Partial<MapFilters>) {
    setDraft((previous) => ({ ...previous, ...values }));
  }

  function goTo(section: MapFilterSection) {
    setCurrent(section);
    pinned.current = true;
    scrollToSection(scroller.current, section, 'smooth');
  }

  function trackSection() {
    const box = scroller.current;
    if (!box || pinned.current) return;
    const top = box.getBoundingClientRect().top + 48;
    const passed = SECTIONS.filter(
      ({ id }) => (document.getElementById(sectionId(id))?.getBoundingClientRect().top ?? 0) <= top,
    );
    setCurrent((passed.at(-1) ?? SECTIONS[0]).id);
  }

  return (
    <>
      <div className="flex items-center justify-between px-5 pt-4 md:px-6 md:pt-5">
        <Dialog.Title className="text-xl font-extrabold tracking-[-0.02em]">필터</Dialog.Title>
        <Dialog.Close
          aria-label="필터 닫기"
          className="text-hub-muted hover:bg-hub-filter-surface focus-visible:outline-ring -mr-2 grid size-11 cursor-pointer place-items-center rounded-md focus-visible:outline-2"
        >
          <X aria-hidden="true" className="size-5" />
        </Dialog.Close>
      </div>
      <nav
        aria-label="필터 구역"
        className="border-hub-line flex shrink-0 [scrollbar-width:none] gap-1 overflow-x-auto border-b px-3 pt-1 md:px-4"
      >
        {SECTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-current={current === id ? 'true' : undefined}
            onClick={() => goTo(id)}
            className="text-hub-muted hover:text-hub-ink aria-[current]:border-hub-accent aria-[current]:text-hub-accent focus-visible:outline-ring -mb-px min-h-12 shrink-0 cursor-pointer border-b-2 border-transparent px-3 text-[15px] font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            {label}
          </button>
        ))}
      </nav>

      <div
        ref={scroller}
        onScroll={trackSection}
        onWheel={() => (pinned.current = false)}
        onTouchMove={() => (pinned.current = false)}
        onKeyDown={() => (pinned.current = false)}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <RegionSection
          notices={notices}
          draft={draft}
          onChange={(regions) => update({ regions })}
        />
        <Section
          id={MapFilterSection.TENURE}
          title="거래 유형"
          hint="전세·월세는 임대, 분양은 분양 공고예요"
        >
          <ChoiceGrid
            columns="grid-cols-4"
            separated
            options={[
              { value: '', label: '전체' },
              { value: HousingTenure.JEONSE, label: '전세' },
              { value: HousingTenure.MONTHLY, label: '월세' },
              { value: HousingTenure.SALE, label: '분양' },
            ]}
            isPressed={(value) =>
              value ? draft.tenures.includes(value as HousingTenure) : !draft.tenures.length
            }
            onPress={(value) =>
              update({
                tenures: value
                  ? toggle(draft.tenures, value as HousingTenure)
                  : emptyMapFilters.tenures,
              })
            }
          />
        </Section>
        <Section
          id={MapFilterSection.STATUS}
          title="접수 상태"
          hint="고르지 않으면 접수 종료 공고는 빼요"
        >
          <ChoiceGrid
            columns="grid-cols-3"
            separated
            options={Object.values(MapNoticeStatus).map((value) => ({ value, label: value }))}
            isPressed={(value) => draft.statuses.includes(value as MapNoticeStatus)}
            onPress={(value) =>
              update({ statuses: toggle(draft.statuses, value as MapNoticeStatus) })
            }
          />
        </Section>
        <AreaSection draft={draft} onChange={update} />
        <Section
          id={MapFilterSection.PRICE}
          title="분양가"
          hint="고르면 분양 공고만 보여요 · 주택형 하나라도 맞으면 남아요"
        >
          <ChoiceGrid
            columns="grid-cols-3 sm:grid-cols-5"
            options={rangeOptions(PRICE_PRESETS, priceValue(draft), priceLabel)}
            isPressed={(value) => value === priceValue(draft)}
            onPress={(value) => {
              const [min, max] = value.split('-');
              update({
                priceMin: min ? Number(min) : null,
                priceMax: max ? Number(max) : null,
              });
            }}
          />
        </Section>
      </div>

      <div className="border-hub-line grid shrink-0 grid-cols-[1fr_2.2fr] gap-2 border-t px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6">
        <button
          type="button"
          // 내 조건 칩은 창 밖에 있으니 그대로 둔다.
          onClick={() => setDraft({ ...emptyMapFilters, conditions: draft.conditions })}
          className="border-hub-control/40 hover:bg-hub-row-hover focus-visible:outline-ring min-h-13 cursor-pointer rounded-[10px] border text-base font-bold focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          초기화
        </button>
        <button
          type="button"
          disabled={count === 0}
          onClick={() => onApply(draft)}
          className="bg-hub-accent focus-visible:outline-ring disabled:bg-hub-soft disabled:text-hub-muted min-h-13 cursor-pointer rounded-[10px] text-base font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default"
        >
          <span aria-live="polite">
            {count ? (
              <>
                공고 <span className="tabular-nums">{count}</span>건 보기
              </>
            ) : (
              '조건에 맞는 공고가 없어요'
            )}
          </span>
        </button>
      </div>
    </>
  );
}

function scrollToSection(
  box: HTMLElement | null,
  section: MapFilterSection,
  behavior: ScrollBehavior,
) {
  const target = document.getElementById(sectionId(section));
  if (!box || !target) return;
  const top = target.getBoundingClientRect().top - box.getBoundingClientRect().top;
  box.scrollTo({ top: box.scrollTop + top, behavior });
}

/** 수도권을 먼저, 나머지는 가나다순 */
const PROVINCE_ORDER = ['서울특별시', '경기도', '인천광역시'];
function compareProvince(a: string, b: string) {
  const rank = (value: string) => {
    const index = PROVINCE_ORDER.indexOf(value);
    return index === -1 ? PROVINCE_ORDER.length : index;
  };
  return rank(a) - rank(b) || a.localeCompare(b, 'ko');
}

function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** '전체' + 구간들. 주소로 들어온 다른 구간도 무엇으로 걸렀는지 보이게 앞에 넣는다. */
function rangeOptions(
  presets: { value: string; label: string }[],
  current: string,
  label: (value: string) => string,
) {
  const known = !current || presets.some(({ value }) => value === current);
  return [
    { value: '', label: '전체' },
    ...(known ? [] : [{ value: current, label: label(current) }]),
    ...presets,
  ];
}

type SectionProps = { id: MapFilterSection; title: string; hint?: string; children: ReactNode };

function Section({ id, title, hint, children }: SectionProps) {
  return (
    <section
      id={sectionId(id)}
      aria-labelledby={`${sectionId(id)}-title`}
      className="border-hub-soft px-5 pt-6 pb-2 not-first:border-t-8 md:px-6"
    >
      <h3
        id={`${sectionId(id)}-title`}
        className="mb-3 flex flex-wrap items-baseline gap-x-2 text-base font-bold"
      >
        {title}
        {hint && <span className="text-hub-muted text-xs font-medium">{hint}</span>}
      </h3>
      {children}
    </section>
  );
}

type RegionSectionProps = {
  notices: MapNotice[];
  draft: MapFilters;
  onChange: (regions: string[]) => void;
};

function RegionSection({ notices, draft, onChange }: RegionSectionProps) {
  const byProvince = new Map<string, Set<string>>();
  for (const notice of notices) {
    for (const region of notice.regions) {
      const [province, district] = region.split('|');
      const districts = byProvince.get(province) ?? new Set<string>();
      if (district) districts.add(district);
      byProvince.set(province, districts);
    }
  }
  // 고른 값이 지금 공고에 없어도 무엇으로 걸렀는지 보이게 한다.
  for (const region of draft.regions) {
    const [province, district] = region.split('|');
    const districts = byProvince.get(province) ?? new Set<string>();
    if (district) districts.add(district);
    byProvince.set(province, districts);
  }
  const provinces = [...byProvince.keys()].sort(compareProvince);
  const [active, setActive] = useState(() => draft.regions[0]?.split('|')[0] ?? provinces[0] ?? '');
  // 지역 말고 다른 조건에 맞는 공고 수
  const others = filterMapNotices(notices, { ...draft, regions: [] }, null);
  const countIn = (province: string) =>
    others.filter(({ notice }) =>
      notice.regions.some((region) => region.split('|')[0] === province),
    ).length;
  const districts = [...(byProvince.get(active) ?? [])].sort((a, b) => a.localeCompare(b, 'ko'));

  return (
    <Section id={MapFilterSection.REGION} title="지역" hint="여러 곳을 고를 수 있어요">
      {provinces.length ? (
        <div className="border-hub-line grid h-64 grid-cols-[8.5rem_1fr] overflow-hidden rounded-[10px] border">
          <div className="bg-hub-row-hover overflow-y-auto overscroll-contain">
            {provinces.map((province) => {
              const picked = draft.regions.some((region) => region.split('|')[0] === province);
              return (
                <button
                  key={province}
                  type="button"
                  aria-pressed={province === active}
                  onClick={() => setActive(province)}
                  className="text-hub-muted aria-pressed:text-hub-ink focus-visible:outline-ring flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-4 text-left text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:bg-white aria-pressed:font-bold"
                >
                  <span className="flex items-center gap-1.5">
                    {shortRegion(province)}
                    {picked && (
                      <>
                        <span aria-hidden="true" className="bg-hub-accent size-1.5 rounded-full" />
                        <span className="sr-only">고른 지역 있음</span>
                      </>
                    )}
                  </span>
                  <span className="text-hub-muted text-xs font-medium tabular-nums">
                    {countIn(province)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="overflow-y-auto overscroll-contain">
            <ChoiceGrid
              columns="grid-cols-2 sm:grid-cols-3"
              flush
              options={[
                { value: active, label: `${shortRegion(active)} 전체` },
                ...districts.map((district) => ({
                  value: `${active}|${district}`,
                  label: district,
                })),
              ]}
              isPressed={(value) => draft.regions.includes(value)}
              onPress={(value) => onChange(toggleRegion(draft.regions, value))}
            />
          </div>
        </div>
      ) : (
        <p className="text-hub-muted text-sm">고를 수 있는 지역이 없어요.</p>
      )}
      {draft.regions.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="고른 지역">
          {draft.regions.map((region) => (
            <li key={region}>
              <button
                type="button"
                aria-label={`${shortRegion(region)} 빼기`}
                onClick={() => onChange(toggleRegion(draft.regions, region))}
                className="bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover focus-visible:outline-ring inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full px-3 text-sm font-semibold focus-visible:outline-2"
              >
                {shortRegion(region)}
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

type AreaSectionProps = { draft: MapFilters; onChange: (values: Partial<MapFilters>) => void };

function AreaSection({ draft, onChange }: AreaSectionProps) {
  const area = areaValue(draft);
  const presets: { value: string; label: string; sub?: string }[] = AREA_PRESETS.map(
    ({ value, label, pyeong }) => ({ value, label, sub: pyeong }),
  );
  const options = [
    { value: '', label: '전체' },
    ...(!area || AREA_PRESETS.some(({ value }) => value === area)
      ? []
      : [{ value: area, label: areaLabel(area) }]),
    ...presets,
  ];

  return (
    <Section id={MapFilterSection.AREA} title="전용면적" hint="주택형 하나라도 맞으면 보여요">
      <ChoiceGrid
        columns={options.length > 5 ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-5'}
        options={options}
        isPressed={(value) => value === area}
        onPress={(value) => {
          const [min, max] = value.split('-');
          onChange({
            areaMin: min ? Number(min) : null,
            areaMax: max ? Number(max) : null,
          });
        }}
      />
    </Section>
  );
}

type ChoiceGridProps = {
  options: { value: string; label: string; sub?: string }[];
  isPressed: (value: string) => boolean;
  onPress: (value: string) => void;
  /** grid-cols-* 클래스 */
  columns: string;
  /** 칸을 떨어뜨린 버튼으로 둔다. */
  separated?: boolean;
  /** 바깥 테두리 없이 다른 상자 안에 들어간다. */
  flush?: boolean;
};

/** 칸을 붙인 선택 격자. 고른 칸은 진한 테두리다. */
function ChoiceGrid({ options, isPressed, onPress, columns, separated, flush }: ChoiceGridProps) {
  return (
    <div
      className={cn(
        'grid',
        columns,
        separated ? 'gap-2' : !flush && 'border-hub-line overflow-hidden rounded-[10px] border',
      )}
    >
      {options.map(({ value, label, sub }) => {
        const pressed = isPressed(value);
        // 고른 게 없다는 뜻인 '전체'는 굵게만 두고, 파란색은 실제로 고른 값에만 쓴다.
        const picked = pressed && value !== '';
        return (
          <button
            key={value || 'all'}
            type="button"
            aria-pressed={pressed}
            data-picked={picked || undefined}
            onClick={() => onPress(value)}
            className={cn(
              'group focus-visible:outline-ring hover:bg-hub-row-hover grid min-h-12 cursor-pointer place-content-center gap-px px-1 py-1.5 text-center text-sm leading-tight font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:font-bold',
              'data-picked:bg-hub-filter-blue-surface data-picked:text-hub-filter-blue',
              separated
                ? 'border-hub-line data-picked:border-hub-accent rounded-[10px] border data-picked:shadow-[inset_0_0_0_1px_var(--color-hub-accent)]'
                : 'relative shadow-[inset_-1px_-1px_0_var(--color-hub-line)] data-picked:z-10 data-picked:rounded-[9px] data-picked:shadow-[inset_0_0_0_2px_var(--color-hub-accent)]',
            )}
          >
            <span className="break-keep">{label}</span>
            {sub && (
              <span className="text-hub-muted group-data-picked:text-hub-filter-blue text-[11px] font-medium">
                {sub}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
