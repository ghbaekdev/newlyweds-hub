'use client';

import { useEffect } from 'react';

import BenefitRow from '@/widgets/benefit-results/ui/BenefitRow';

import { countLocalBenefits, filterBenefits } from '@/features/benefit-filters/lib/filterBenefits';
import { useBenefitFilters } from '@/features/benefit-filters/model/useBenefitFilters';
import BenefitFilterPanel from '@/features/benefit-filters/ui/BenefitFilterPanel';

import type { Benefit } from '@/entities/benefits/model/types';

import SearchForm from '@/shared/ui/SearchForm';

type Props = {
  query?: string;
  benefits: Benefit[];
  regions: Record<string, string[]>;
};

/** `/benefits`의 검색·필터·결과 목록 */
export default function BenefitsCatalog({ benefits, regions, query = '' }: Props) {
  const state = useBenefitFilters();

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id.startsWith('benefit-')) document.getElementById(id)?.scrollIntoView();
  }, []);

  const { sido, sigungu } = state.filters;
  const localCount = countLocalBenefits(benefits);
  const selectedLocal = sigungu ? (localCount[`${sido}|${sigungu}`] ?? 0) : null;
  const { shown, counts, categoryOptions } = filterBenefits(benefits, state.filters, query);

  return (
    <div className="grid min-w-0 gap-3">
      <SearchForm
        appearance="soft"
        destinations={[
          { href: '/benefits', title: '혜택명 또는 지역 검색', label: '혜택명 또는 지역 검색' },
        ]}
        query={query}
        className="hub-catalog-search"
      />
      <BenefitFilterPanel
        {...state}
        regions={regions}
        localCount={localCount}
        counts={counts}
        categoryOptions={categoryOptions}
      />
      <section className="hub-catalog-results" aria-labelledby="benefits-results">
        <h2 id="benefits-results" className="hub-list-heading">
          혜택 목록{' '}
          <span className="text-hub-muted text-sm font-medium tabular-nums" aria-live="polite">
            {shown.length}건
          </span>
        </h2>
        {selectedLocal === 0 && (
          <p className="mb-3 text-sm text-amber-900">
            {sigungu}가 보조금24에 등록한 청년·신혼부부 대상 자체 사업이 없습니다. 전국·{sido} 단위
            혜택만 보여 드려요. 시·구청 홈페이지에 따로 공고된 사업이 있을 수 있습니다.
          </p>
        )}
        <ul className="hub-results empty:hidden">
          {shown.map((benefit) => (
            <BenefitRow
              key={benefit.service_id}
              benefit={benefit}
              audience={state.filters.audience}
            />
          ))}
        </ul>
        {shown.length === 0 && (
          <div
            className="border-hub-line text-hub-muted grid justify-items-center gap-2 border-t px-4 py-12 text-center text-sm"
            role="status"
          >
            <p className="text-hub-ink font-semibold">조건에 맞는 혜택이 없습니다.</p>
            <p>검색어를 줄이거나 지역과 지원 분야를 바꿔보세요.</p>
          </div>
        )}
      </section>
    </div>
  );
}
