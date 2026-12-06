import type { MyhomeCatalogItem } from '../model/myhomeCatalog';

export function indexHousingRecruitments(notices: MyhomeCatalogItem[]) {
  const items = new Map(notices.map((notice) => [notice.slug, notice]));
  const resolved = new Map<string, MyhomeCatalogItem>();
  for (const notice of notices) {
    const seen = new Set<string>();
    let current: MyhomeCatalogItem | undefined = notice;
    while (current?.duplicateOf && !seen.has(current.slug)) {
      seen.add(current.slug);
      current = items.get(current.duplicateOf);
    }
    if (!current || current.duplicateOf) continue;

    resolved.set(notice.slug, current);
    for (const alias of notice.aliases ?? []) {
      if (!items.has(alias.slug)) resolved.set(alias.slug, current);
    }
    if (current.recruitmentId && !items.has(current.recruitmentId))
      resolved.set(current.recruitmentId, current);
  }
  return resolved;
}
