import type { GeocodedAddress } from '@/entities/geocoded-addresses/model/types';
import type { HousingDetail } from '@/entities/housing-notices/model/housingDetail';
import type { MyhomeCatalogItem } from '@/entities/housing-notices/model/myhomeCatalog';
import type { SaleNotice, SaleSnapshot } from '@/entities/sale-notices/model/types';

import { HOUSING_DETAIL_SCHEMA } from '../../../entities/housing-notices/model/housingDetail.ts';
import type { MapPlace } from '../model/types';
import { mapNoticeKey } from './mapNoticeKey.ts';
import { emptyMapFilters, toMapSearch } from './mapSearchParams.ts';
import { toPreviewPlaces } from './toPreviewPlaces.ts';

/** 상세 화면이 캐시에서 읽어 오는 지도 재료. 카탈로그를 읽지 못했으면 null */
type MapSources = {
  catalog: MyhomeCatalogItem[] | null;
  snapshot: SaleSnapshot | null;
  geocoded: GeocodedAddress[];
  now: number;
};
type HousingDetailRow = { document_version: string; result: HousingDetail; organized_at: string };
/** 미리보기에 찍을 주소(좌표가 하나도 없으면 null)와, 지도 화면이 이 공고를 보여줄 때의 주소 */
type NoticeMapPreview = { places: MapPlace[] | null; href: string | undefined };

const mapNoticeHref = (key: string | null) =>
  key ? `/map?${toMapSearch(emptyMapFilters, { notice: key, place: 0 })}` : undefined;

/** 위치가 배열이면 규격 2로 정리한 상세다. 위치가 없으면 지도 미리보기를 그리지 않는다. */
export function hasHousingLocations(
  row: HousingDetailRow | null | undefined,
): row is HousingDetailRow {
  return Boolean(row && Array.isArray(row.result.locations) && row.result.locations.length > 0);
}

/** 임대·카탈로그 공고 상세의 지도 미리보기. 카탈로그를 읽지 못했으면 지도 링크는 뺀다. */
export function housingNoticeMapPreview(
  slug: string,
  row: HousingDetailRow,
  { catalog, snapshot, geocoded, now }: MapSources,
): NoticeMapPreview {
  const places = toPreviewPlaces(row.result.locations, geocoded);
  if (!places || !catalog) return { places, href: undefined };
  // 지도는 이 공고의 행만 있으면 판단할 수 있다.
  const key = mapNoticeKey(
    {
      catalog,
      facts: [
        {
          notice_slug: slug,
          document_version: row.document_version,
          facts: row.result.facts,
          organized_at: row.organized_at,
        },
      ],
      locations: [
        {
          notice_slug: slug,
          document_version: row.document_version,
          schema_version: HOUSING_DETAIL_SCHEMA,
          locations: row.result.locations,
        },
      ],
      snapshot,
      geocoded,
      now,
    },
    { slug },
  );
  return { places, href: mapNoticeHref(key) };
}

/** 청약홈 분양 공고 상세의 지도 미리보기 */
export function saleNoticeMapPreview(
  notice: Pick<SaleNotice, 'id' | 'title' | 'address'>,
  { catalog, snapshot, geocoded, now }: MapSources,
): NoticeMapPreview {
  const places = toPreviewPlaces([{ name: notice.title, address: notice.address }], geocoded);
  if (!places) return { places, href: undefined };
  const key = mapNoticeKey(
    { catalog: catalog ?? [], facts: [], locations: [], snapshot, geocoded, now },
    { applyhomeId: notice.id },
  );
  return { places, href: mapNoticeHref(key) };
}
