import type { getPublicHousingGuide } from '@/entities/housing-notices/lib/getReviewedHousingRoutes';

type Props = { guide: NonNullable<ReturnType<typeof getPublicHousingGuide>> };

function formatKrw(amount?: number) {
  return amount === undefined ? '공고 확인' : `${amount.toLocaleString('ko-KR')}원`;
}

export default function HousingPublicGuide({ guide }: Props) {
  return (
    <section className="border-hub-line space-y-4 border-t pt-6" aria-labelledby="reviewed-guide">
      <h2 id="reviewed-guide" className="text-xl font-bold">
        신청 자격과 임대조건
      </h2>
      <p className="text-hub-muted text-sm">자격 기준일 {guide.asOf}</p>
      {guide.routes.map((route, index) => (
        <details key={route.id} className="border-hub-line border-t py-3" open={index === 0}>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">
            {route.label} · {route.region.replace('|', ' ')}
          </summary>
          <div className="mt-4 space-y-3">
            <p className="text-sm">
              <a className="hub-source-link" href={route.href}>
                {route.period.group} {route.period.opensOn} {route.period.opensAt} ~{' '}
                {route.period.closesOn} {route.period.closesAt}
              </a>
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {route.conditions.map(({ key, label, href }) => (
                <li key={key}>
                  <a className="hub-source-link" href={href}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            <div
              className="overflow-x-auto"
              role="region"
              aria-label={`${route.label} 임대조건 표`}
              tabIndex={0}
            >
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">{route.label}의 주택형별 임대조건</caption>
                <thead className="bg-hub-soft border-hub-line border-b">
                  <tr>
                    <th scope="col" className="p-2">
                      공급 주택 · 임대조건
                    </th>
                    <th scope="col" className="p-2">
                      보증금
                    </th>
                    <th scope="col" className="p-2">
                      월세
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {route.options.map(({ id, label, kind, depositKrw, monthlyRentKrw, href }) => (
                    <tr key={id} className="border-hub-line border-b">
                      <th scope="row" className="p-2 font-medium">
                        <a className="hub-source-link" href={href}>
                          {label} · {kind}
                        </a>
                      </th>
                      <td className="p-2 font-semibold whitespace-nowrap tabular-nums">
                        {formatKrw(depositKrw)}
                      </td>
                      <td className="p-2 font-semibold whitespace-nowrap tabular-nums">
                        {formatKrw(monthlyRentKrw)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </details>
      ))}
    </section>
  );
}
