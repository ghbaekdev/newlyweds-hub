import { useState } from 'react';

import type { BenefitAudience, BenefitCategory } from '@/entities/benefits/model/types';

import { type BenefitFilters, MarriageFilter } from './types';

export function useBenefitFilters() {
  const [audience, setAudience] = useState<BenefitAudience | null>(null);
  const [sido, setSido] = useState('');
  const [sigungu, setSigungu] = useState('');
  const [status, setStatus] = useState<MarriageFilter>(MarriageFilter.ANY);
  const [years, setYears] = useState('');
  const [age, setAge] = useState('');
  const [ownsHome, setOwnsHome] = useState(false);
  const [includeBroad, setIncludeBroad] = useState(true);
  const [hideStale, setHideStale] = useState(true);
  const [categories, setCategories] = useState<Set<BenefitCategory>>(new Set());

  const filters: BenefitFilters = {
    audience,
    sido,
    sigungu,
    status,
    years,
    age,
    ownsHome,
    includeBroad,
    hideStale,
    categories,
  };

  /** 시도를 바꾸면 시군구는 비운다. */
  function changeSido(value: string) {
    setSido(value);
    setSigungu('');
  }

  function toggleCategory(category: BenefitCategory, checked: boolean) {
    const next = new Set(categories);
    if (checked) next.add(category);
    else next.delete(category);
    setCategories(next);
  }

  function reset() {
    setAudience(null);
    setSido('');
    setSigungu('');
    setStatus(MarriageFilter.ANY);
    setYears('');
    setAge('');
    setOwnsHome(false);
    setIncludeBroad(true);
    setHideStale(true);
    setCategories(new Set());
  }

  return {
    filters,
    setAudience,
    changeSido,
    setSigungu,
    setStatus,
    setYears,
    setAge,
    setOwnsHome,
    setIncludeBroad,
    setHideStale,
    toggleCategory,
    reset,
  };
}

export type BenefitFiltersState = ReturnType<typeof useBenefitFilters>;
