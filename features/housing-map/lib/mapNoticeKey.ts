import { applyhomeLinks } from '../../../entities/sale-notices/lib/applyhomeLinks.ts';
import { APPLYHOME_KEY_PREFIX } from '../model/types.ts';
import { toMapNotices } from './toMapNotices.ts';

/** 지도에 올릴지 정하는 값만. 조건 표시·관심 공고는 올리는 데 영향이 없다. */
type Input = Omit<Parameters<typeof toMapNotices>[0], 'household' | 'savedSlugs'>;

/** 상세 화면의 공고. 카탈로그 공고는 대표 공고 slug, 청약홈 분양은 공고 id */
type Target = { slug: string } | { applyhomeId: string };

/**
 * 지도 화면이 이 공고를 보여준다면 그 `notice` 키, 아니면 null.
 * 지도와 같은 `toMapNotices`로 판단하므로 마감·상태 모름·좌표 없음·청약홈과 묶인 공고가 같은 규칙을 따른다.
 */
export function mapNoticeKey(input: Input, target: Target): string | null {
  const keys = new Set(
    toMapNotices({ ...input, household: null, savedSlugs: [] }).map(({ key }) => key),
  );
  const has = (key: string) => (keys.has(key) ? key : null);
  if ('applyhomeId' in target) return has(`${APPLYHOME_KEY_PREFIX}${target.applyhomeId}`);
  if (keys.has(target.slug)) return target.slug;
  // 청약홈 공고와 묶인 카탈로그 분양은 지도에 청약홈 공고로만 나온다.
  const linked = applyhomeLinks(input.snapshot?.notices ?? [], input.catalog).get(target.slug);
  return linked === undefined ? null : has(`${APPLYHOME_KEY_PREFIX}${linked}`);
}
