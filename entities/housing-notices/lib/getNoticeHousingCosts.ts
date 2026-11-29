import reviewed from '../data/rent-21590-housing-costs.json' with { type: 'json' };
import type { HousingCostOption, MyhomeCatalogItem } from '../model/myhomeCatalog';
import { HousingCostContract, MyhomePdfStatus } from '../model/myhomeCatalog.ts';

export function getNoticeHousingCosts(notice: MyhomeCatalogItem | undefined): {
  options: HousingCostOption[];
  sourceUrl?: string;
} {
  if (notice?.pdfStatus !== MyhomePdfStatus.PARSED) return { options: [] };
  if (notice.housingCostOptions?.length) return { options: notice.housingCostOptions };
  if (
    notice.slug !== reviewed.slug ||
    notice.pdfHash !== reviewed.pdfHash ||
    !notice.resolvedOfficialUrl ||
    !URL.canParse(notice.resolvedOfficialUrl) ||
    new URL(notice.resolvedOfficialUrl).searchParams.get('panId') !== reviewed.noticeId
  )
    return { options: [] };

  return {
    sourceUrl: reviewed.sourceUrl,
    options: Object.entries(reviewed.options).flatMap(([district, units]) =>
      units.flatMap(([number, area, floorArea, depositKrw]) =>
        typeof number === 'number' &&
        typeof area === 'string' &&
        typeof floorArea === 'number' &&
        typeof depositKrw === 'number'
          ? [
              {
                id: String(number),
                region: `경기도|${district}`,
                label: `목록 ${number}번 · ${area} · ${floorArea}㎡`,
                kind: HousingCostContract.PUBLIC_RENTAL,
                depositKrw,
              },
            ]
          : [],
      ),
    ),
  };
}
