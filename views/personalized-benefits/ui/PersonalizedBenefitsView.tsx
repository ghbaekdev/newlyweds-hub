import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import BenefitResults from '@/widgets/benefit-results/ui/BenefitResults';

import {
  personalizedBenefitsPath,
  personalizedBenefitsUrl,
} from '@/features/personalized-benefits/lib/benefitPaths';
import { BenefitAccountState } from '@/features/personalized-benefits/model/benefitViewer';

import { householdAddresses } from '@/entities/benefits/lib/personalizedBenefits';
import {
  type BenefitCandidate,
  type BenefitContext,
  BenefitGroup,
  BenefitMode,
} from '@/entities/benefits/model/personalizedBenefits';

import { loginPath } from '@/shared/lib/auth/loginPath';
import Button from '@/shared/ui/Button';
import FormSelect from '@/shared/ui/FormSelect';
import PageHeading from '@/shared/ui/PageHeading';
import { SelectItem } from '@/shared/ui/Select';

type HomeContext = Exclude<BenefitContext, { mode: typeof BenefitMode.NOTICE }>;
type Props = {
  candidates: BenefitCandidate[] | null;
  context: HomeContext;
  asOf: string;
  group: string;
  accountState: BenefitAccountState;
  profileError: boolean;
};

export const personalizedBenefitsDescription =
  '전국과 우리 지역의 주거비·생활 혜택을 가구 조건에 맞춰 확인해 보세요.';

export const benefitGroupTabs = [
  ['', '전체'],
  [BenefitGroup.HOUSING, '주거비·주거'],
  [BenefitGroup.LIFE, '생활'],
] as const;

const actionLink = 'text-hub-blue-ink font-bold hover:underline';

export default function PersonalizedBenefitsView({
  candidates,
  context,
  asOf,
  group,
  accountState,
  profileError,
}: Props) {
  const region = context.mode === BenefitMode.MOVE ? context.region : '';
  const { profile } = context;
  const addresses = householdAddresses(profile);

  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content sm:pt-6">
        <Link
          href="/benefits"
          className="text-hub-blue-ink mb-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[0.9375rem] font-semibold hover:underline"
        >
          <ArrowLeft size={16} aria-hidden="true" /> 전체 지원 혜택
        </Link>
        <PageHeading title="우리 집에 맞는 혜택" description={personalizedBenefitsDescription} />
        <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[21rem_minmax(0,1fr)]">
          <section aria-labelledby="benefit-region" className="hub-card space-y-3 p-5 sm:p-7">
            <h2 id="benefit-region" className="text-lg font-bold tracking-tight sm:text-xl">
              확인할 지역
            </h2>
            {accountState === BenefitAccountState.GUEST && (
              <p className="text-hub-muted text-sm">
                전국 혜택 후보를 보고 있어요.{' '}
                <Link className={actionLink} href={loginPath(personalizedBenefitsUrl(group, ''))}>
                  로그인
                </Link>
                하면 거주지 혜택과 가구 자격을 확인할 수 있어요.
              </p>
            )}
            {accountState === BenefitAccountState.UNAVAILABLE && (
              <p className="text-hub-muted text-sm">
                전국 혜택 후보를 보고 있어요. 가구 판정은 활성 계정에서 이용할 수 있어요.
              </p>
            )}
            {accountState === BenefitAccountState.ACTIVE && (
              <div className="grid gap-3 text-[0.9375rem]">
                {profileError && <p role="status">가구 조건을 불러오지 못했어요.</p>}
                {!profile && !profileError && (
                  <p>가구 프로필을 저장하면 지역 혜택도 확인할 수 있어요.</p>
                )}
                {profile && (
                  <dl className="grid gap-2">
                    {addresses.map(({ role, province, district }) => (
                      <div key={role} className="flex justify-between gap-4">
                        <dt className="text-hub-subtle">
                          {role === 'applicant' ? '신청인' : '배우자'}
                        </dt>
                        <dd className="text-right font-semibold">
                          {[province, district].filter(Boolean).join(' ') || '주소 미입력'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                <Link href="/my-page" className={actionLink}>
                  가구 조건·희망 지역 관리
                </Link>
              </div>
            )}
            {!!profile?.desired_regions.length && (
              <form
                action={personalizedBenefitsPath}
                className="border-hub-canvas grid gap-2 border-t pt-4"
              >
                {group && <input type="hidden" name="group" value={group} />}
                <div className="grid gap-1.5 text-sm font-semibold">
                  <span aria-hidden="true">결과에 적용할 지역</span>
                  <FormSelect name="moveTo" defaultValue={region} aria-label="결과에 적용할 지역">
                    <SelectItem value="">현재 거주지</SelectItem>
                    {profile.desired_regions.map((area) => (
                      <SelectItem key={area} value={area}>
                        {area.replace('|', ' ')} · 이사 후 검토
                      </SelectItem>
                    ))}
                  </FormSelect>
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  className="min-h-13 cursor-pointer rounded-xl px-4 font-semibold"
                >
                  지역 적용
                </Button>
              </form>
            )}
          </section>
          <section aria-labelledby="benefit-results" className="hub-card p-5 sm:p-7">
            <h2 id="benefit-results" className="text-lg font-bold tracking-tight sm:text-xl">
              {region ? `${region.replace('|', ' ')} · 이사 후 검토` : '현재 조건의 혜택'}
            </h2>
            {region && (
              <p className="text-hub-muted mt-2 text-sm">
                전입, 연속 거주 기간 등 이사 후 충족해야 할 조건은 공식 안내에서 확인하세요.
              </p>
            )}
            <nav aria-label="혜택 유형" className="mt-4 mb-1 flex flex-wrap gap-2">
              {benefitGroupTabs.map(([value, label]) => (
                <Link
                  key={value}
                  href={personalizedBenefitsUrl(value, region)}
                  prefetch={false}
                  aria-current={group === value ? 'page' : undefined}
                  className="bg-hub-filter-surface text-hub-muted hover:bg-hub-filter-hover aria-[current]:bg-hub-ink inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold aria-[current]:font-bold aria-[current]:text-white"
                >
                  {label}
                </Link>
              ))}
            </nav>
            {candidates ? (
              <BenefitResults
                candidates={candidates}
                context={context}
                scope={region ? { mode: BenefitMode.MOVE, region } : { mode: BenefitMode.CURRENT }}
                asOf={asOf}
              />
            ) : (
              <p role="status" className="text-hub-muted py-4 text-sm">
                혜택 카탈로그를 불러오지 못했어요. 잠시 후 다시 열어 주세요.
              </p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
