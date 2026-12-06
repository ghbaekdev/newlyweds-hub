import type { PublishedHousingDetail } from '@/entities/housing-notices/lib/getPublishedHousingDetail';
import type { MyhomeCatalogItem } from '@/entities/housing-notices/model/myhomeCatalog';

import type { SavedHousingSnapshot } from '../model/types';

export function housingNoticeSnapshot(
  notice: MyhomeCatalogItem | undefined,
  publication: PublishedHousingDetail | undefined,
  selection?: SavedHousingSnapshot['selection'],
): SavedHousingSnapshot | undefined {
  if (!notice?.pdfHash || notice.pdfAnnexPending || notice.pdfOriginalPending) return undefined;

  const values = Object.values(publication?.sections ?? {}).flatMap(({ rows }) =>
    rows.flatMap(({ comparisons, source }) =>
      source.href && source.label
        ? (comparisons ?? []).flatMap(({ appliesTo, scope, label, value }) =>
            scope && (appliesTo === 'recruitment' || appliesTo === selection?.route)
              ? [{ scope, label, value }]
              : [],
          )
        : [],
    ),
  );
  return {
    recruitment: notice.recruitmentId ?? notice.slug,
    version: JSON.stringify([
      notice.pdfHash,
      [...new Set(notice.pdfAnnexes?.map(({ pdfHash }) => pdfHash))].sort(),
      notice.documentRevision ?? null,
    ]),
    revision: notice.documentRevision,
    ...(selection && { selection }),
    values,
  };
}
