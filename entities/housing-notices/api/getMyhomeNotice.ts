import { cache } from 'react';
import 'server-only';

import { indexHousingRecruitments } from '../lib/indexHousingRecruitments';
import { getMyhomeCatalog } from './getMyhomeCatalog';

/** 주소의 공고 한 건. 정정·중복 공고 주소로 들어와도 최신 공고를 돌려준다. */
export const getMyhomeNotice = cache(async function getMyhomeNotice(slug: string) {
  const catalog = await getMyhomeCatalog(true);
  const indexed = indexHousingRecruitments(catalog?.notices ?? []);
  const notice = indexed.get(slug);
  if (!notice) return null;
  return {
    notice,
    relatedSlugs: [...indexed].filter(([, item]) => item === notice).map(([key]) => key),
    /** 공식 목록에 닿지 못해 로컬 사본을 보여주는 중이면 false */
    verified: !catalog?.verificationUnavailable,
  };
});
