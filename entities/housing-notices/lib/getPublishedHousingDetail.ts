import details from '../data/published-details.json' with { type: 'json' };
import type { MyhomeCatalogItem } from '../model/myhomeCatalog';
import { MyhomePdfStatus } from '../model/myhomeCatalog.ts';
import type { HousingRouteSelection } from './resolveCorrectedHousingSelection';

type PublishedSection = {
  title: string;
  partial?: boolean;
  headers: string[];
  rows: {
    cells: string[];
    source: { href: string; label: string; documentHash?: string };
    footnotes?: { locator: string; text: string }[];
    application?: boolean;
    routeCorrection?: { from: HousingRouteSelection; to: HousingRouteSelection };
    comparisons?: { appliesTo: string; scope: string; label: string; value: string }[];
  }[];
};

export type PublishedHousingDetail = {
  pdfHash: string;
  pdfUrl: string;
  annexes: NonNullable<MyhomeCatalogItem['pdfAnnexes']>;
  sections: Record<string, PublishedSection>;
};

export function getPublishedHousingDetail(
  notice: MyhomeCatalogItem | undefined,
  records: Record<string, PublishedHousingDetail> = details,
) {
  if (
    !notice ||
    notice.duplicateOf ||
    notice.pdfAnnexPending ||
    (notice.pdfStatus !== MyhomePdfStatus.PARSED && notice.pdfStatus !== MyhomePdfStatus.NO_TEXT)
  )
    return undefined;

  const detail = records[notice.slug];
  if (!detail || detail.pdfUrl !== notice.pdfUrl || detail.pdfHash !== notice.pdfHash)
    return undefined;

  const identity = ({ pdfUrl, pdfHash, format }: (typeof detail.annexes)[number]) =>
    JSON.stringify([pdfUrl, pdfHash, format]);
  return JSON.stringify(detail.annexes.map(identity)) ===
    JSON.stringify((notice.pdfAnnexes ?? []).map(identity))
    ? detail
    : undefined;
}
