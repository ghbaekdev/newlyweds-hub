'use client';

import { useActionState, useState } from 'react';

import { Eligibility } from '@/entities/housing-notices/lib/evaluateHousingNotice';

import Button from '@/shared/ui/Button';
import Input from '@/shared/ui/Input';

import { housingEligibilityFields } from '../lib/housingEligibilityFields';
import { assessHousingNotice } from '../model/assessHousingNotice';

type Props = {
  slug: string;
  kind: 'rental' | 'sale';
  asOf: string;
  pdfUrl: string;
  hasProfile: boolean;
  regions: readonly string[];
};

export default function HousingEligibilityForm({
  slug,
  kind,
  asOf,
  pdfUrl,
  hasProfile,
  regions,
}: Props) {
  const [result, action, pending] = useActionState(assessHousingNotice.bind(null, slug), null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [region, setRegion] = useState(regions[0]);
  const [submission, setSubmission] = useState<{
    values: Record<string, string>;
    region: string;
  }>();
  const visibleResult =
    !pending && submission?.values === values && submission.region === region ? result : null;
  const fields = housingEligibilityFields(kind).filter(
    (field) => hasProfile || field.name !== 'confirmProfile',
  );
  const pageLink = (page: number) => (
    <a className="underline underline-offset-4" href={`${pdfUrl}#page=${page}`}>
      원문 {page}쪽
    </a>
  );

  return (
    <>
      <p className="mt-2 text-sm">
        기준일 {asOf} 당시 조건을 입력하세요. 입력한 답변은 이 공고 계산에만 사용합니다.
      </p>
      <form
        action={action}
        onSubmit={() => setSubmission({ values, region })}
        className="mt-4 space-y-4"
      >
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <legend className="sr-only">기준일 가구 조건</legend>
          {regions.length > 1 && (
            <label className="grid gap-1 text-sm font-semibold">
              판정할 공급 시·군
              <select
                name="region"
                className="border-hub-line min-h-10 rounded-md border bg-white px-2"
                value={region}
                onChange={(event) => {
                  setRegion(event.target.value);
                  setValues({ ...values, noRestrictions: '' });
                }}
              >
                {regions.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          {fields.map((field) => {
            const binding = {
              name: field.name,
              value: values[field.name] ?? '',
              onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                setValues({ ...values, [field.name]: event.target.value });
              },
            };
            return (
              <div key={field.name} className="grid content-start gap-1">
                <label htmlFor={field.name} className="text-sm font-semibold">
                  {field.label}
                </label>
                {field.type === 'boolean' || field.type === 'select' ? (
                  <select
                    {...binding}
                    id={field.name}
                    className="border-hub-line min-h-10 rounded-md border bg-white px-2 text-sm"
                  >
                    <option value="">미확인</option>
                    {(field.type === 'boolean'
                      ? [
                          ['yes', '예'],
                          ['no', '아니요'],
                        ]
                      : field.options
                    ).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                ) : field.type === 'date' && field.allowNone ? (
                  <div className="space-y-2">
                    <Input
                      {...binding}
                      id={field.name}
                      type="date"
                      value={binding.value === 'none' ? '' : binding.value}
                      max={asOf}
                      disabled={binding.value === 'none'}
                    />
                    {binding.value === 'none' && (
                      <input type="hidden" name={field.name} value="none" />
                    )}
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={binding.value === 'none'}
                        onChange={(event) =>
                          setValues({ ...values, [field.name]: event.target.checked ? 'none' : '' })
                        }
                      />
                      해당 없음 (0점)
                    </label>
                  </div>
                ) : (
                  <Input
                    {...binding}
                    id={field.name}
                    type={field.type}
                    {...(field.type === 'date' ? { max: asOf } : { min: field.min ?? 0, step: 1 })}
                  />
                )}
                {field.help && (
                  <p className="text-hub-muted text-xs leading-relaxed">{field.help}</p>
                )}
              </div>
            );
          })}
        </fieldset>
        <Button type="submit" disabled={pending}>
          {pending ? '계산 중…' : '자격·선정 기준 계산'}
        </Button>
      </form>
      <div className="mt-4 space-y-3" aria-live="polite">
        {visibleResult && 'message' in visibleResult && (
          <p role="status">{visibleResult.message}</p>
        )}
        {visibleResult && 'routes' in visibleResult && (
          <>
            {visibleResult.routes
              .filter((route) => route.region === region)
              .map((route) => (
                <section
                  key={route.period.group}
                  className="border-hub-line space-y-3 rounded-md border bg-white p-4 text-sm"
                >
                  <h3 className="font-bold">
                    {route.region} · {route.period.group} · {route.status}
                  </h3>
                  <p>
                    {route.period.opensOn} {route.period.opensAt} ~ {route.period.closesOn}{' '}
                    {route.period.closesAt} · {pageLink(route.period.sourcePage)}
                  </p>
                  <ul className="space-y-1">
                    {route.conditions.map((item) => (
                      <li key={item.label}>
                        {item.label} · {item.status}
                        {item.detail && ` (${item.detail})`} · {pageLink(item.page)}
                      </li>
                    ))}
                  </ul>
                  {kind === 'rental' && route.status !== Eligibility.UNMET && (
                    <p className="font-semibold">
                      예상 입주 순위 {route.rank === null ? '추가 확인 필요' : `${route.rank}순위`}{' '}
                      · {pageLink(4)}
                    </p>
                  )}
                  {route.regionalAllocation && (
                    <div className="border-hub-line space-y-1 border-t pt-2">
                      <h4 className="font-semibold">지역우선 배정 · {pageLink(10)}</h4>
                      <p>
                        해당 구간{' '}
                        {route.regionalAllocation.eligibleShare === null
                          ? '추가 확인 필요'
                          : `${route.regionalAllocation.eligibleShare}% 물량부터 경쟁`}
                      </p>
                      <ul>
                        {route.regionalAllocation.groups.map(({ label, share }) => (
                          <li key={share}>
                            {label} · {share}%
                          </li>
                        ))}
                      </ul>
                      <p>
                        우선 구간에서 낙첨되면 다음 지역 물량에서 다시 경쟁합니다. 남은 물량도 다음
                        지역 구간으로 넘어갑니다.
                      </p>
                    </div>
                  )}
                  {route.selection.map((stage) => (
                    <div key={stage.name} className="border-hub-line space-y-1 border-t pt-2">
                      <h4 className="font-semibold">
                        {stage.name} · {stage.status} · {stage.method} · {pageLink(stage.page)}
                      </h4>
                      {stage.status !== Eligibility.UNMET && stage.scores.length > 0 && (
                        <>
                          <ul>
                            {stage.scores.map((item) => (
                              <li key={item.key}>
                                {item.label} ·{' '}
                                {item.points === null ? '추가 확인 필요' : `${item.points}점`} ·{' '}
                                {pageLink(item.page)}
                              </li>
                            ))}
                          </ul>
                          {stage.total !== null && (
                            <p className="font-bold">합계 {stage.total}점</p>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </section>
              ))}
          </>
        )}
      </div>
    </>
  );
}
