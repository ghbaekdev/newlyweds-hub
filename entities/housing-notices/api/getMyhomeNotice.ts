import 'server-only';

import { MyhomePdfStatus } from '../model/myhomeCatalog';
import { samplePdfHashes } from '../model/samplePdfHashes';
import { getMyhomeCatalog } from './getMyhomeCatalog';
import { getMyhomeNoticeDetails } from './getMyhomeNoticeDetails';

export async function getMyhomeNotice(slug: string) {
  const catalog = await getMyhomeCatalog().catch(() => null);
  const item = catalog?.notices.find((notice) => notice.slug === slug);
  const sample = getMyhomeNoticeDetails().find((notice) => notice.slug === slug);

  const current = catalog?.verificationUnavailable ? undefined : item;

  if (
    sample &&
    (!catalog ||
      (item?.pdfStatus === MyhomePdfStatus.PARSED && item.pdfHash === samplePdfHashes[slug]))
  ) {
    return { source: 'sample', notice: sample, current } as const;
  }

  return item ? ({ source: 'catalog', notice: item, current } as const) : null;
}
