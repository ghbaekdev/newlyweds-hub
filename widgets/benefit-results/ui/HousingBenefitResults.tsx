import Link from 'next/link';

import { personalizedBenefitsPath } from '@/features/personalized-benefits/lib/benefitPaths';
import { BenefitViewer } from '@/features/personalized-benefits/model/benefitViewer';

import type {
  BenefitCandidate,
  NoticeBenefitContext,
} from '@/entities/benefits/model/personalizedBenefits';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import { loginPath } from '@/shared/lib/auth/loginPath';
import Button from '@/shared/ui/Button';
import FormSelect from '@/shared/ui/FormSelect';
import { SelectItem } from '@/shared/ui/Select';

import BenefitResults from './BenefitResults';

type Props = {
  candidates: BenefitCandidate[] | null;
  context: NoticeBenefitContext;
  noticePath: string;
  slug: string;
  asOf: string;
  viewer: BenefitViewer;
};

const linkClass = 'text-hub-accent font-semibold underline underline-offset-4';

export default function HousingBenefitResults({
  candidates,
  context,
  noticePath,
  slug,
  asOf,
  viewer,
}: Props) {
  const { region, regions, options, selectedOption, kind, referenceOnly, unverified, cancelled } =
    context;
  const chosenHome = options.find(({ id }) => id === selectedOption);
  const backToNotice = new URLSearchParams();
  if (region) backToNotice.set('supportRegion', region);
  if (selectedOption) backToNotice.set('supportHome', selectedOption);
  const loginReturn = `${noticePath}${backToNotice.size ? `?${backToNotice}` : ''}#housing-cost-support`;
  return (
    <div className="space-y-3">
      <p className="text-hub-muted text-sm">
        {cancelled
          ? '취소된 공고의 참고용 혜택이에요.'
          : referenceOnly
            ? '접수를 마친 공고의 참고용 혜택이에요.'
            : unverified
              ? '현재 공고 일정이나 최신 조건을 확인하는 동안 혜택 후보를 보여드려요.'
              : '선택한 공급 지역과 주택 조건으로 지원 후보를 확인해요.'}
      </p>
      <div className="bg-hub-canvas space-y-3 rounded-2xl p-4 sm:p-5 [&_.hub-field]:bg-white">
        <p className="text-hub-muted text-sm">
          {kind === MyhomeKind.RENT ? '임대' : '분양'} 주택
          {region && ` · ${region.replace('|', ' ')}`}
        </p>
        {regions.length > 1 && (
          <form
            action={`${noticePath}#housing-cost-support`}
            className="flex flex-wrap items-end gap-2"
          >
            <div className="grid gap-1 text-sm font-semibold">
              <span aria-hidden="true">공급 지역</span>
              <FormSelect name="supportRegion" defaultValue={region} aria-label="공급 지역">
                <SelectItem value="">지역 선택</SelectItem>
                {regions.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </FormSelect>
            </div>
            <Button
              type="submit"
              variant="primary"
              className="min-h-13 cursor-pointer rounded-xl px-5 text-base"
            >
              지역 적용
            </Button>
          </form>
        )}
        {!region && (
          <p className="text-hub-muted text-sm">
            {regions.length > 1
              ? '지역을 선택하면 해당 지역의 지원도 함께 보여드려요.'
              : '공급 지역을 공식 공고문에서 확인해 주세요.'}
          </p>
        )}
        {region && !region.includes('|') && (
          <p className="text-hub-muted text-sm">
            시·군·구 단위 지원의 적용 지역은 공고 원문에서 확인해 주세요.
          </p>
        )}
        {options.length > 0 && (
          <form
            action={`${noticePath}#housing-cost-support`}
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="supportRegion" value={region} />
            <div className="grid gap-1 text-sm font-semibold">
              <span aria-hidden="true">공고의 주택형·계약 조건</span>
              <FormSelect
                name="supportHome"
                defaultValue={selectedOption}
                aria-label="공고의 주택형·계약 조건"
              >
                <SelectItem value="">주택형 미선택</SelectItem>
                {options.map(({ id, label }) => (
                  <SelectItem key={id} value={id}>
                    {label}
                  </SelectItem>
                ))}
              </FormSelect>
            </div>
            <Button
              type="submit"
              variant="primary"
              className="min-h-13 cursor-pointer rounded-xl px-5 text-base"
            >
              주택형 적용
            </Button>
          </form>
        )}
        {chosenHome && (
          <p className="text-hub-muted text-sm">
            공고 기준 임대보증금{' '}
            {chosenHome.depositKrw === undefined
              ? '확인 필요'
              : `${chosenHome.depositKrw.toLocaleString('ko-KR')}원`}
            . 계약 시 금액은 달라질 수 있어요.
          </p>
        )}
        {!selectedOption && kind === MyhomeKind.RENT && (
          <p className="text-hub-muted text-sm">
            보증금과 계약 조건은 공고의 주택형이나 첨부 원문에서 확인해 주세요.
          </p>
        )}
      </div>
      {!referenceOnly && !unverified && viewer === BenefitViewer.GUEST && (
        <p className="text-hub-muted text-sm">
          <Link href={loginPath(loginReturn)} className={linkClass}>
            로그인
          </Link>
          하면 저장한 가구 조건을 적용할 수 있어요.
        </p>
      )}
      {!referenceOnly && !unverified && viewer === BenefitViewer.NEEDS_PROFILE && (
        <p className="text-hub-muted text-sm">
          <Link href="/my-page" className={linkClass}>
            가구 조건을 저장
          </Link>
          하면 개인 자격을 확인할 수 있어요.
        </p>
      )}
      {viewer === BenefitViewer.PROFILE_ERROR && (
        <p className="text-hub-muted text-sm" role="status">
          저장된 가구 조건을 불러오지 못했어요.
        </p>
      )}
      {candidates ? (
        <BenefitResults
          candidates={candidates}
          context={context}
          scope={{ mode: context.mode, slug, region, option: selectedOption }}
          asOf={asOf}
        />
      ) : (
        <p className="text-hub-muted text-sm" role="status">
          혜택 카탈로그를 불러오지 못했어요.
        </p>
      )}
      <Link
        href={personalizedBenefitsPath}
        prefetch={false}
        className={`inline-flex min-h-10 items-center text-sm ${linkClass}`}
      >
        우리 집에 맞는 혜택 보기
      </Link>
    </div>
  );
}
