import { parseSearchQuery } from '../../../shared/lib/parseSearchQuery.ts';

export const housingFilterKeys = [
  'region',
  'kind',
  'supplyType',
  'supplier',
  'applicationStatus',
] as const;
export const housingViewKeys = [
  ...housingFilterKeys,
  'conditions',
  'assessment',
  'includeIneligible',
] as const;
type Params = { get: (key: string) => string | null };

export function housingSearchParams(source: Params) {
  const result = new URLSearchParams();
  const q = parseSearchQuery(source.get('q') ?? undefined);
  if (q) result.set('q', q);
  for (const key of housingViewKeys) {
    const value = source.get(key);
    if (value && value.length <= 100) result.set(key, value);
  }
  return result;
}
