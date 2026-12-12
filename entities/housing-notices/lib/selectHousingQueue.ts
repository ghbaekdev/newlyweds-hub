import type { MyhomeCatalogItem } from '../model/myhomeCatalog';
import { currentHousingDetail } from './currentHousingDetail.ts';
import { housingApplicationPeriod } from './housingApplicationPeriod.ts';
import { housingDocumentVersion } from './housingDocuments.ts';
import { isHousingDetailTarget } from './isHousingDetailTarget.ts';

export const HOUSING_DAILY_LIMIT = 10;
export const HOUSING_MAX_REJECTIONS = 3;

export const SubmissionOutcome = {
  ACCEPT: 'accept',
  PUBLISHED: 'published',
  CLOSED: 'closed',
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
  ...input
}: QueueInput & { publishedToday: number }) {
  const deadline = (notice: MyhomeCatalogItem) =>
    housingApplicationPeriod(notice).closesAt ?? Number.MAX_SAFE_INTEGER;
  return pendingHousingNotices(input)
    .sort((a, b) => deadline(a) - deadline(b))
    .slice(0, Math.max(0, HOUSING_DAILY_LIMIT - publishedToday));
}

export function submissionOutcome(input: QueueInput, slug: string): SubmissionOutcome {
  const notice = input.notices.find((item) => item.slug === slug);
  if (notice && findCurrent(notice, input.details)) return SubmissionOutcome.PUBLISHED;
  return pendingHousingNotices(input).some((item) => item.slug === slug)
    ? SubmissionOutcome.ACCEPT
    : SubmissionOutcome.CLOSED;
}
