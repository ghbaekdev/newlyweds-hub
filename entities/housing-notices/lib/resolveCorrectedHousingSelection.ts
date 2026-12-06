import type { PublishedHousingDetail } from './getPublishedHousingDetail';

export type HousingRouteSelection = { version: string; route: string; option?: string };

export function resolveCorrectedHousingSelection(
  detail: PublishedHousingDetail | undefined,
  previous: HousingRouteSelection,
) {
  if (!detail || detail.pdfHash === previous.version) return undefined;
  const matches = Object.values(detail.sections).flatMap(({ rows }) =>
    rows.flatMap(({ routeCorrection, source, cells }) => {
      if (
        !routeCorrection ||
        !URL.canParse(source.href) ||
        new URL(source.href).protocol !== 'https:'
      )
        return [];
      const { from, to } = routeCorrection;
      return from.version === previous.version &&
        from.route === previous.route &&
        from.option === previous.option &&
        to.version === detail.pdfHash &&
        Boolean(to.option) === Boolean(previous.option)
        ? [{ from, to, source, cells }]
        : [];
    }),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
