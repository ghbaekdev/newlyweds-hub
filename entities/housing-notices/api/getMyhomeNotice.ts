import { cache } from 'react';
import 'server-only';

import { indexHousingRecruitments } from '../lib/indexHousingRecruitments';
import { MyhomePdfStatus } from '../model/myhomeCatalog';
import { samplePdfHashes } from '../model/samplePdfHashes';
import { getMyhomeCatalog } from './getMyhomeCatalog';
import { getMyhomeNoticeDetails } from './getMyhomeNoticeDetails';

export const getMyhomeNotice = cache(async function getMyhomeNotice(slug: string) {
  const catalog = await getMyhomeCatalog(true).catch(() => undefined);
  const indexed = indexHousingRecruitments(catalog?.notices ?? []);
  const item = indexed.get(slug);
  const sample = getMyhomeNoticeDetails().find((notice) => notice.slug === (item?.slug ?? slug));
  const relatedSlugs = item
    ? [...indexed].filter(([, recruitment]) => recruitment === item).map(([key]) => key)
    : [slug];

  const current = catalog?.verificationUnavailable ? undefined : item;

  if (
    sample &&
    (catalog === null ||
      (current?.pdfStatus === MyhomePdfStatus.PARSED &&
        !current.documentRevision &&
        current.pdfHash === samplePdfHashes[current.slug]))
  ) {
    return { source: 'sample', notice: sample, current, relatedSlugs } as const;
  }

  return item ? ({ source: 'catalog', notice: item, current, relatedSlugs } as const) : null;
});
