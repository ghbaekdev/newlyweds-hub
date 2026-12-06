'use client';

import { useSearchParams } from 'next/navigation';

import type { HousingBudget } from '@/entities/housing-notices/lib/matchHousingRoutes';

import Button from '@/shared/ui/Button';
import Collapsible, { CollapsibleContent, CollapsibleTrigger } from '@/shared/ui/Collapsible';
import Input from '@/shared/ui/Input';
import Label from '@/shared/ui/Label';

import { housingSearchParams } from '../lib/housingSearchParams';
import { applyHousingBudget } from '../model/applyHousingBudget';

type Props = { budget?: HousingBudget; invalid?: boolean };

export default function HousingBudgetForm({ budget, invalid }: Props) {
  const search = useSearchParams();
  if (search.get('conditions') === 'off') return null;
  const params = housingSearchParams(search);
  return (
    <Collapsible key={invalid ? 'invalid' : 'budget'} defaultOpen={invalid} className="contents">
      <CollapsibleTrigger className="text-hub-muted hover:text-hub-ink min-h-11 cursor-pointer font-medium hover:underline hover:underline-offset-4">
        이번 탐색 예산
      </CollapsibleTrigger>
      <CollapsibleContent forceMount className="min-w-0 basis-full data-[state=closed]:hidden">
        <form
          key={`${budget?.deposit ?? ''}:${budget?.monthlyRent ?? ''}`}
          action={applyHousingBudget}
          className="border-hub-line flex flex-wrap items-end gap-3 border-y py-4"
        >
          <input type="hidden" name="returnQuery" value={params.toString()} />
          <div className="w-full">
            <h2 className="font-bold">이번 탐색의 임대 예산</h2>
            <p className="text-hub-muted text-sm">
              이번 탐색에만 적용됩니다. 저장한 조건은 마이페이지에서 수정할 수 있어요.
            </p>
          </div>
          <Label className="grid w-full gap-1 text-sm font-medium sm:w-44">
            보증금 상한 (원)
            <Input
              name="deposit"
              inputMode="numeric"
              pattern="[0-9]+"
              defaultValue={budget?.deposit}
            />
          </Label>
          <Label className="grid w-full gap-1 text-sm font-medium sm:w-44">
            월세 상한 (원)
            <Input
              name="monthlyRent"
              inputMode="numeric"
              pattern="[0-9]+"
              defaultValue={budget?.monthlyRent}
            />
          </Label>
          <Button
            type="submit"
            variant="primary"
            className="min-h-11 rounded-lg px-4 font-semibold"
          >
            예산 적용
          </Button>
          <Button
            type="submit"
            name="intent"
            value="clear"
            formNoValidate
            variant="reset"
            className="px-2"
          >
            저장한 예산 사용
          </Button>
          {invalid && (
            <p role="alert" className="w-full text-sm text-red-700">
              예산을 0 이상의 정수로 입력해 주세요.
            </p>
          )}
        </form>
      </CollapsibleContent>
    </Collapsible>
  );
}
