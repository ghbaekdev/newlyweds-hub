import { connection } from 'next/server';
import { Suspense } from 'react';

import SaleNoticesView from '@/views/sale-notices/ui/SaleNoticesView';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';
import { listSales } from '@/entities/sale-notices/lib/listSales';

import PageLoading from '@/shared/ui/PageLoading';

import { pageMetadata } from '../../_lib/seo';

export const metadata = pageMetadata(
  '/housing/sales',
  '신혼부부 분양 공고',
  '전국 민영·공공분양·신혼희망타운 공고의 신혼부부 특별공급 물량과 청약 일정, 경쟁률을 확인하세요.',
);

export default function Page() {
  return (
    <Suspense
      fallback={<PageLoading title="주택 공고" label="분양 공고를 불러오는 중이에요." catalog />}
    >
      <Sales />
    </Suspense>
  );
}

async function Sales() {
  // 청약홈과 공급기관 공고 가운데 한쪽만 불러와도 목록을 보여준다.
  const [now, snapshot, catalog, household] = await Promise.all([
    requestTime(),
    getSaleSnapshot().catch(() => null),
    getMyhomeCatalog(true).catch(() => null),
    currentHousehold(),
  ]);
  const fetchedAt = snapshot?.fetchedAt ?? catalog?.fetchedAt;
  if (!fetchedAt) throw new Error('분양 공고 목록이 없어요.');

  return (
    <SaleNoticesView
      sales={listSales({ snapshot, catalog: catalog?.notices ?? [], household, now })}
      fetchedAt={fetchedAt}
      applyhomeMissing={!snapshot}
    />
  );
}

/** 지역 표시에만 쓴다. 조건을 불러오지 못하면 표시하지 않는다. */
async function currentHousehold() {
  const account = await getCurrentAccount();
  return account ? getHouseholdProfile(account.id).catch(() => null) : null;
}

async function requestTime() {
  await connection();
  return Date.now();
}
