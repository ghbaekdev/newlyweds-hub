export function formatHousingLocations(regions: string[]) {
  const normalized = [
    ...new Set(regions.map((region) => region.replaceAll('|', ' ').trim())),
  ].filter(Boolean);
  const locations = normalized.filter(
    (region) => !normalized.some((other) => other.startsWith(`${region} `)),
  );
  const [first, ...remaining] = locations;
  return {
    locations,
    summary: remaining.length ? `${first} 외 ${remaining.length}곳` : (first ?? ''),
  };
}
