import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';
import type { SavedHousingSnapshot } from '../model/types';
import { housingNoticeSnapshot } from './housingNoticeSnapshot.ts';

/** 저장한 뒤 같은 모집의 원문이 바뀌었는지. 예전 모양(values가 있는) 기록은 비교하지 않는다. */
export function savedNoticeChanged(
  saved: SavedHousingSnapshot | null | undefined,
  notice: MyhomeCatalogItem | undefined,
) {
  const current = notice && housingNoticeSnapshot(notice);
  if (!saved || !current || 'values' in saved) return false;
  return saved.recruitment === current.recruitment && saved.version !== current.version;
}
