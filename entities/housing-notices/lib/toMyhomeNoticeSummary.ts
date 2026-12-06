import { myhomePdfLabels, MyhomePdfStatus } from '../model/myhomeCatalog';
import type { MyhomeCatalogItem } from '../model/myhomeCatalog';
import type { MyhomeNoticeSummary } from '../model/myhomeNoticeDetails';

export function toMyhomeNoticeSummary(item: MyhomeCatalogItem): MyhomeNoticeSummary {
  const schedulePending =
    item.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING ||
    (item.documentRevision &&
      item.pdfStatus !== MyhomePdfStatus.PARSED &&
      item.pdfStatus !== MyhomePdfStatus.NO_TEXT);
  return {
    slug: item.slug,
    title: item.title,
    kind: item.kind,
    supplier: item.supplier,
    supplyType: item.supplyType,
    location: item.regions.join(', ') || '지역 미제공',
    catalogPeriod: schedulePending
      ? { startsOn: null, endsOn: null }
      : { startsOn: item.startsOn, endsOn: item.endsOn },
    regions: item.regions,
    cancelled: item.pdfStatus === MyhomePdfStatus.CANCELLED,
    statusLabel: myhomePdfLabels[item.pdfStatus],
  };
}
