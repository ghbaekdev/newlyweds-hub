import { ChevronDown } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import HousingNoticeCatalogView from '@/views/housing-notices/ui/HousingNoticeCatalogView';
import HousingNoticeDetailView from '@/views/housing-notices/ui/HousingNoticeDetailView';

import HousingBenefitResults from '@/widgets/benefit-results/ui/HousingBenefitResults';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import HousingEligibilityForm from '@/features/housing-eligibility/ui/HousingEligibilityForm';
import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getBenefits } from '@/entities/benefits/api/getBenefits';
import { benefitDate } from '@/entities/benefits/lib/evaluateBenefit';
import {
  findBenefitCandidates,
  housingBenefitContext,
} from '@/entities/benefits/lib/personalizedBenefits';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeNotice } from '@/entities/housing-notices/api/getMyhomeNotice';
import { getMyhomeNoticeDetails } from '@/entities/housing-notices/api/getMyhomeNoticeDetails';
import { getNoticeRuleAvailability } from '@/entities/housing-notices/lib/getApplicationStatus';
import { housingNoticeRules } from '@/entities/housing-notices/model/housingNoticeRules';
import type { MyhomeCatalogItem } from '@/entities/housing-notices/model/myhomeCatalog';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';

import { housingNoticePath, pageMetadata } from '../../_lib/seo';

export function generateStaticParams() {
  return getMyhomeNoticeDetails().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/housing/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const result = await getMyhomeNotice(slug);
  if (!result) notFound();

  const { notice } = result;
  const description =
    result.source === 'sample'
      ? result.notice.eligibility.summary
      : [
          result.notice.regions.join(', '),
          result.notice.supplier,
          result.notice.supplyType,
          result.notice.noticeStatus,
          '공고 내용과 공식 원문을 확인하세요.',
        ]
          .filter(Boolean)
          .join(' · ');

  return pageMetadata(housingNoticePath(notice.slug), notice.title, description);
}

export default async function Page({ params, searchParams }: PageProps<'/housing/[slug]'>) {
  const { slug } = await params;
  const result = await getMyhomeNotice(slug);
  if (!result) notFound();

  const saveControl = (
    <Suspense>
      <NoticeSaveControl slug={slug} />
    </Suspense>
  );
  const eligibilityControl = (
    <section
      className="border-hub-line space-y-2 border-t pt-6"
      aria-labelledby="household-eligibility"
    >
      <h2 id="household-eligibility" className="text-2xl font-bold tracking-tight">
        우리 가구 자격·선정 기준
      </h2>
      <Suspense
        fallback={
          <p className="text-sm" role="status">
            판정 가능 여부 확인 중…
          </p>
        }
      >
        <NoticeEligibility slug={slug} current={result.current} />
      </Suspense>
    </section>
  );
  const benefitControl = (
    <details className="group border-hub-line border-t pt-6">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <h2 className="text-2xl font-bold tracking-tight">이 주택과 함께 볼 주거비 지원</h2>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 group-open:rotate-180" />
      </summary>
      <div id="housing-cost-support" className="scroll-mt-4 pt-3">
        <Suspense
          fallback={
            <p className="text-sm" role="status">
              주거비 지원 후보 확인 중…
            </p>
          }
        >
          <NoticeBenefits result={result} searchParams={searchParams} />
        </Suspense>
      </div>
    </details>
  );
  return result.source === 'sample' ? (
    <HousingNoticeDetailView
      notice={result.notice}
      saveControl={saveControl}
      eligibilityControl={eligibilityControl}
      benefitControl={benefitControl}
    />
  ) : (
    <HousingNoticeCatalogView
      notice={result.notice}
      saveControl={saveControl}
      eligibilityControl={eligibilityControl}
      benefitControl={benefitControl}
    />
  );
}

type NoticeBenefitsProps = {
  result: NonNullable<Awaited<ReturnType<typeof getMyhomeNotice>>>;
  searchParams: PageProps<'/housing/[slug]'>['searchParams'];
};

async function NoticeBenefits({ result, searchParams }: NoticeBenefitsProps) {
  const [query, now, benefits] = await Promise.all([
    searchParams,
    requestTime(),
    getBenefits().catch(() => null),
  ]);
  const context = housingBenefitContext(
    result,
    typeof query.supportRegion === 'string' ? query.supportRegion : '',
    typeof query.supportHome === 'string' ? query.supportHome : '',
    now,
  );
  const account = context.referenceOnly || context.unverified ? null : await getCurrentAccount();
  const pending = account && (await isWithdrawalPending());
  const profile =
    account && !pending ? await getHouseholdProfile(account.id).catch(() => undefined) : null;
  const { slug } = result.notice;
  return (
    <HousingBenefitResults
      candidates={benefits ? findBenefitCandidates(benefits, context, context.kind) : null}
      context={{ ...context, profile }}
      noticePath={housingNoticePath(slug)}
      slug={slug}
      asOf={benefitDate(now)}
      viewer={
        pending
          ? 'unavailable'
          : !account
            ? 'guest'
            : profile
              ? 'ready'
              : profile === undefined
                ? 'profile-error'
                : 'needs-profile'
      }
    />
  );
}

async function NoticeSaveControl({ slug }: { slug: string }) {
  const account = await getCurrentAccount();
  const saved = account ? await getSavedHousingNotices(account.id).catch(() => null) : [];
  if (!saved) return <p role="status">관심 공고를 불러오지 못했어요.</p>;
  return (
    <SaveNoticeButton
      slug={slug}
      saved={saved.some((notice) => notice.notice_slug === slug)}
      signedIn={Boolean(account)}
    />
  );
}

async function NoticeEligibility({ slug, current }: { slug: string; current?: MyhomeCatalogItem }) {
  const rule = housingNoticeRules[slug];
  if (!rule) return <p className="text-sm">이 공고는 자격 판정 준비 중이에요.</p>;
  const availability = getNoticeRuleAvailability(rule, current, await requestTime());
  if (availability === 'cancelled') return <p className="text-sm">취소된 공고예요.</p>;
  if (availability === 'closed')
    return (
      <p className="text-sm">접수가 종료됐어요. 일정과 선정 기준은 공고문에서 볼 수 있어요.</p>
    );
  if (availability === 'version')
    return (
      <p className="text-sm">
        최신 공고문 버전을 확인하는 동안 개인 판정을 보류해요.{' '}
        <a className="underline underline-offset-4" href={rule.pdfUrl}>
          검토한 LH 공고문
        </a>
      </p>
    );

  const account = await getCurrentAccount();
  if (!account)
    return (
      <p className="text-sm">
        <Link
          className="font-semibold underline underline-offset-4"
          href={loginPath(housingNoticePath(slug))}
        >
          로그인
        </Link>
        하면 기준일의 가구 조건으로 자격과 예상 배점을 계산할 수 있어요.
      </p>
    );
  if (await isWithdrawalPending())
    return <p className="text-sm">활성 계정으로 이용할 수 있어요.</p>;
  const profile = await getHouseholdProfile(account.id).catch(() => undefined);
  return (
    <>
      {profile === undefined && (
        <p className="text-sm" role="status">
          저장된 가구 조건을 불러오지 못했어요.
        </p>
      )}
      <HousingEligibilityForm
        slug={slug}
        asOf={rule.asOf}
        kind={rule.kind}
        pdfUrl={rule.pdfUrl}
        regions={rule.regions}
        hasProfile={Boolean(profile)}
      />
    </>
  );
}

async function requestTime() {
  await connection();
  return Date.now();
}
