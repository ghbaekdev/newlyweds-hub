import type { PublishedHousingDetail } from '@/entities/housing-notices/lib/getPublishedHousingDetail';

type Props = { detail: PublishedHousingDetail };

const sectionOrder = [
  'overview',
  'supply',
  'rentTerms',
  'rent',
  'spreadsheetRent',
  'saleTerms',
  'stages',
  'schedule',
  'qualification',
  'eligibility',
  'incomeLimits',
  'assetLimits',
  'selection',
  'documents',
  'instructions',
];

export default function PublishedHousingDetails({ detail }: Props) {
  const sections = sectionOrder.flatMap((id) => {
    const section = detail.sections[id];
    return section?.rows.length ? [{ id, ...section }] : [];
  });
  if (!sections.length) return null;

  const rent = detail.sections.rentTerms?.rows.find(
    ({ cells }) => /신혼|한부모/.test(cells[1] ?? '') && cells[2] === '기본',
  );
  const applications = (
    detail.sections.stages?.rows ??
    detail.sections.schedule?.rows ??
    []
  ).filter(({ application }) => application);

  return (
    <section className="border-hub-line border-t pt-6" aria-labelledby="published-details">
      <h2 id="published-details" className="text-2xl font-bold">
        공고문에서 확인한 내용
      </h2>
      {applications.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {applications.map(({ cells, source }) => (
            <li key={JSON.stringify(cells)}>
              <strong>{cells[0]}</strong>{' '}
              <a
                href={source.href}
                className="text-hub-accent inline-flex min-h-11 items-center underline underline-offset-4"
              >
                {cells[1]}
              </a>
            </li>
          ))}
        </ul>
      )}
      {rent && (
        <div className="bg-hub-soft mt-4 rounded-lg p-4">
          <p className="text-sm font-semibold">
            {rent.cells[0]} · {rent.cells[1]} · 기본 임대조건
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">
            보증금 {rent.cells[3]} · 월세 {rent.cells[4]}
          </p>
          <a
            href={rent.source.href}
            className="mt-1 inline-flex min-h-11 items-center text-sm underline"
          >
            {rent.source.label}
          </a>
        </div>
      )}
      <nav
        aria-label="상세 정보 목차"
        className="mt-3 flex flex-wrap gap-x-4 text-sm font-semibold"
      >
        {sections.map(({ id, title }) => (
          <a
            key={id}
            href={`#reviewed-${id}`}
            className="text-hub-accent inline-flex min-h-11 items-center underline-offset-4 hover:underline"
          >
            {title}
          </a>
        ))}
      </nav>
      {sections.map(({ id, title, headers, rows, partial }) => (
        <section
          key={id}
          id={`reviewed-${id}`}
          className="border-hub-line mt-5 scroll-mt-24 border-t pt-5"
          aria-labelledby={`reviewed-${id}-heading`}
        >
          <h3 id={`reviewed-${id}-heading`} className="text-lg font-bold">
            {title}
          </h3>
          {partial && (
            <p className="text-hub-muted mt-1 text-sm">
              원문 확인을 마친 항목부터 표시하고 있어요.
            </p>
          )}
          <div
            className="mt-3 overflow-x-auto"
            role="region"
            aria-label={`${title} 표`}
            tabIndex={0}
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-hub-soft">
                <tr>
                  {headers.map((header) => (
                    <th key={header} scope="col" className="px-3 py-2 whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2 whitespace-nowrap">
                    공식 근거
                  </th>
                </tr>
              </thead>
              <tbody className="divide-hub-line divide-y">
                {rows.map(({ cells, source }) => (
                  <tr key={JSON.stringify([cells, source.href, source.label])}>
                    {cells.map((cell, index) => (
                      <td
                        key={headers[index]}
                        className="min-w-20 px-3 py-2 align-top tabular-nums"
                      >
                        {cell}
                      </td>
                    ))}
                    <td className="px-3 align-top">
                      <a
                        href={source.href}
                        className="text-hub-accent inline-flex min-h-11 items-center whitespace-nowrap underline underline-offset-4"
                      >
                        {source.label}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </section>
  );
}
