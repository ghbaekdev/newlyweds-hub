'use client';

import { useActionState, useId, useState } from 'react';

import type { BenefitRuleId } from '@/entities/benefits/model/benefitRules';
import type { BenefitAssessment } from '@/entities/benefits/model/personalizedBenefits';

import Button from '@/shared/ui/Button';
import Input from '@/shared/ui/Input';
import Select, { SelectItem } from '@/shared/ui/Select';

import { benefitQuestions } from '../lib/benefitQuestions';
import { assessBenefit, type BenefitScope } from '../model/assessBenefit';
import BenefitAssessmentDetails from './BenefitAssessmentDetails';

type Props = { id: BenefitRuleId; scope: BenefitScope; original: BenefitAssessment; asOf: string };

export default function BenefitQuestionsForm({ id, scope, original, asOf }: Props) {
  const [result, action, pending] = useActionState(assessBenefit.bind(null, id, scope), null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<Record<string, string>>();
  const formId = useId();
  const current = !pending && submitted === values ? result : null;
  return (
    <>
      <div aria-live="polite">
        {current && 'assessment' in current ? (
          <BenefitAssessmentDetails assessment={current.assessment} asOf={current.asOf} />
        ) : (
          <BenefitAssessmentDetails assessment={original} asOf={asOf} />
        )}
      </div>
      <details className="border-hub-canvas mt-3 border-t pt-3">
        <summary className="text-hub-blue-ink cursor-pointer text-[0.9375rem] font-bold">
          추가 조건 입력
        </summary>
        <form
          action={action}
          onSubmit={() => setSubmitted(values)}
          className="bg-hub-canvas mt-3 space-y-4 rounded-2xl p-4 sm:p-5 [&_.hub-field]:bg-white"
        >
          <p className="text-hub-muted text-sm">
            이 혜택의 자격 확인에만 사용하며 가구 프로필에 저장하지 않아요.
          </p>
          <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
            <legend className="sr-only">혜택별 자격 조건</legend>
            {benefitQuestions(id, scope.mode)
              .filter(({ name }) => !original.inferred?.includes(name))
              .map((field) => {
                const inputId = `${formId}-${field.name}`;
                const binding = {
                  id: inputId,
                  name: field.name,
                  'aria-describedby': field.help ? `${inputId}-help` : undefined,
                  value: values[field.name] ?? '',
                  onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                    setValues({ ...values, [field.name]: event.target.value }),
                };
                return (
                  <div key={field.name} className="grid content-start gap-1.5">
                    <label htmlFor={inputId} className="text-sm font-semibold">
                      {field.label}
                    </label>
                    {field.help && (
                      <p id={`${inputId}-help`} className="text-hub-muted text-sm">
                        {field.help}
                      </p>
                    )}
                    {field.kind === 'number' ? (
                      <Input {...binding} type="text" inputMode="numeric" pattern="[0-9]{1,15}" />
                    ) : (
                      <Select
                        name={field.name}
                        aria-label={field.label}
                        value={values[field.name] ?? ''}
                        onValueChange={(value) => setValues({ ...values, [field.name]: value })}
                        disabled={pending}
                      >
                        <SelectItem value="">미확인</SelectItem>
                        {(field.kind === 'select'
                          ? field.options
                          : [
                              ['yes', '예'],
                              ['no', '아니요'],
                            ]
                        ).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </Select>
                    )}
                  </div>
                );
              })}
          </fieldset>
          <Button
            variant="primary"
            type="submit"
            pending={pending}
            className="min-h-13 cursor-pointer rounded-xl px-5 text-base"
          >
            {pending ? '확인 중…' : '조건 확인'}
          </Button>
          {current && 'message' in current && (
            <p role="status" className="text-sm">
              {current.message}
            </p>
          )}
        </form>
      </details>
    </>
  );
}
