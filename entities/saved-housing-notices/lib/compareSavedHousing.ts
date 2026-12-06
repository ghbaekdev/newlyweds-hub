import type { SavedHousingSnapshot } from '../model/types';

export function compareSavedHousing(
  before: SavedHousingSnapshot | null | undefined,
  after: SavedHousingSnapshot | null | undefined,
) {
  if (
    !before ||
    !after ||
    before.recruitment !== after.recruitment ||
    before.version === after.version
  )
    return [];
  const sameField = (a: SavedHousingSnapshot['values'][number], b: typeof a) =>
    a.scope === b.scope && a.label === b.label;
  return before.values.flatMap((old) => {
    if (before.values.filter((row) => sameField(old, row)).length !== 1) return [];
    const matching = after.values.filter((row) => sameField(old, row));
    const next = matching[0];
    return matching.length === 1 && next.value !== old.value
      ? [{ label: old.label, before: old.value, after: next.value }]
      : [];
  });
}
