import type { MyhomeCatalogItem } from '../model/myhomeCatalog';
import { housingDocumentVersion } from './housingDocuments.ts';

/** 지금 원문으로 정리한 상세만 돌려준다. 정정으로 원문이 바뀌면 다시 정리될 때까지 없는 것으로 본다. */
export function currentHousingDetail<T extends { document_version: string }>(
  notice: MyhomeCatalogItem,
  row: T | undefined,
): T | undefined {
  const version = housingDocumentVersion(notice);
  return version !== null && row?.document_version === version ? row : undefined;
}
