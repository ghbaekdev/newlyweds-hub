import type { HousingCostOption, MyhomeCatalogItem } from '../model/myhomeCatalog';
import { MyhomePdfStatus } from '../model/myhomeCatalog.ts';

export function getNoticeHousingCosts(notice: MyhomeCatalogItem): HousingCostOption[] {
  return (notice.pdfStatus === MyhomePdfStatus.PARSED && notice.housingCostOptions) || [];
}
