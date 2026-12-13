import type { MyhomeCatalogItem } from '../model/myhomeCatalog';
import { currentHousingDetail } from './currentHousingDetail.ts';
import { housingApplicationPeriod } from './housingApplicationPeriod.ts';
import { housingDocumentVersion } from './housingDocuments.ts';
import { isCapitalArea, isHousingDetailTarget } from './isHousingDetailTarget.ts';

export const HOUSING_DAILY_LIMIT = 10;
export const HOUSING_MAX_REJECTIONS = 3;

export const SubmissionOutcome = {
  ACCEPT: 'accept',
  PUBLISHED: 'published',
  CLOSED: 'closed',
  STALE: 'stale',
} as const;
export type SubmissionOutcome = (typeof SubmissionOutcome)[keyof typeof SubmissionOutcome];

export type DocumentRow = { notice_slug: string; document_version: string };
type QueueInput = {
  notices: MyhomeCatalogItem[];
  details: DocumentRow[];
  rejections: DocumentRow[];
  now: number;
};

export function countRejections(notice: MyhomeCatalogItem, rejections: DocumentRow[]) {
  const version = housingDocumentVersion(notice);
  return rejections.filter(
    (row) => row.notice_slug === notice.slug && row.document_version === version,
  ).length;
}

function findCurrent(notice: MyhomeCatalogItem, details: DocumentRow[]) {
  return currentHousingDetail(
    notice,
    details.find((row) => row.notice_slug === notice.slug),
  );
}

export function pendingHousingNotices({ notices, details, rejections, now }: QueueInput) {
  return notices.filter(
    (notice) =>
      housingDocumentVersion(notice) !== null &&
      isHousingDetailTarget(notice, null, now) &&
      !findCurrent(notice, details) &&
      countRejections(notice, rejections) < HOUSING_MAX_REJECTIONS,
  );
}

export function selectHousingQueue({
  publishedToday,
  limit = HOUSING_DAILY_LIMIT - publishedToday,
  ...input
}: QueueInput & { publishedToday: number; limit?: number }) {
  const deadline = (notice: MyhomeCatalogItem) =>
    housingApplicationPeriod(notice).closesAt ?? Number.MAX_SAFE_INTEGER;
  return pendingHousingNotices(input)
    .sort(
      // 수도권 밖 분양은 임대가 밀리지 않도록 뒤에 세운다.
      (a, b) => Number(isCapitalArea(b)) - Number(isCapitalArea(a)) || deadline(a) - deadline(b),
    )
    .slice(0, Math.max(0, limit));
}

/** documentVersion은 결과를 쓸 때 읽은 원문 버전이다. 그 사이 원문이 바뀌었으면 받지 않는다. */
export function submissionOutcome(
  input: QueueInput,
  slug: string,
  documentVersion: unknown,
): SubmissionOutcome {
  const notice = input.notices.find((item) => item.slug === slug);
  const version = notice && housingDocumentVersion(notice);
  if (!notice || !version) return SubmissionOutcome.CLOSED;
  if (documentVersion !== version) return SubmissionOutcome.STALE;
  if (findCurrent(notice, input.details)) return SubmissionOutcome.PUBLISHED;
  return pendingHousingNotices(input).some((item) => item.slug === slug)
    ? SubmissionOutcome.ACCEPT
    : SubmissionOutcome.CLOSED;
}
