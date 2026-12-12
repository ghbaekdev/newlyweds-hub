import { housingDocumentVersion } from '../../housing-notices/lib/housingDocuments.ts';
import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';
import type { SavedHousingSnapshot } from '../model/types';

/** 저장한 시점의 원문 버전. 원문이 확정되지 않은 공고는 undefined */
export function housingNoticeSnapshot(notice: MyhomeCatalogItem): SavedHousingSnapshot | undefined {
  const version = housingDocumentVersion(notice);
  return version === null
    ? undefined
    : { recruitment: notice.recruitmentId ?? notice.slug, version };
}
