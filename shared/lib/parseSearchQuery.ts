export function parseSearchQuery(value: string | string[] | undefined): string {
  const query = Array.isArray(value) ? value[0] : value;
  return Array.from((query ?? '').trim().replace(/\s+/g, ' '))
    .slice(0, 100)
    .join('');
}
