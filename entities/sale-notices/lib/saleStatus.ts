import type { SalePeriod } from '../model/types';
import { SaleStatus } from '../model/types.ts';

/** today는 한국 날짜(YYYY-MM-DD)다. 마지막 날까지 접수 중으로 본다. */
export function saleStatus({ startsOn, endsOn }: SalePeriod, today: string): SaleStatus {
  if (today < startsOn) return SaleStatus.UPCOMING;
  return today > endsOn ? SaleStatus.CLOSED : SaleStatus.OPEN;
}
