import { ArrowLeft, ChevronDown } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import HousingNoticeCatalogView from '@/views/housing-notices/ui/HousingNoticeCatalogView';
import HousingNoticeDetailView from '@/views/housing-notices/ui/HousingNoticeDetailView';

import HousingBenefitResults from '@/widgets/benefit-results/ui/HousingBenefitResults';
import HousingPublicGuide from '@/widgets/housing-notice-details/ui/HousingPublicGuide';
import PublishedHousingDetails from '@/widgets/housing-notice-details/ui/PublishedHousingDetails';

import {
  housingSearchParams,
  resolveHousingRegions,
} from '@/features/housing-filters/lib/housingSearchParams';
import { confirmHousingMatch } from '@/features/housing-filters/model/confirmHousingMatch';
import { readHousingBudgetSession } from '@/features/housing-filters/model/housingBudgetSession';
import { getHousingMatchAnswers } from '@/features/housing-filters/model/housingMatchAnswers';
import HousingMatchDetails from '@/features/housing-filters/ui/HousingMatchDetails';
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
import { readPublishedHousingDetail } from '@/entities/housing-notices/api/readPublishedHousingDetail';
import {
  ApplicationStatus,
  getApplicationStatus,
} from '@/entities/housing-notices/lib/getApplicationStatus';
import {
  getPublicHousingGuide,
  getReviewedHousingRoutes,
} from '@/entities/housing-notices/lib/getReviewedHousingRoutes';
import {
  matchHousingRoutes,
  MatchStatus,
  parseHousingBudget,
  savedHousingBudget,
} from '@/entities/housing-notices/lib/matchHousingRoutes';
import { MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import { MyhomeKind } from '@/entities/housing-notices/model/types';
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

  return pageMetadata(
    housingNoticePath(result.current?.recruitmentId ?? notice.slug),
    notice.title,
    description,
  );
}

export default async function Page({ params, searchParams }: PageProps<'/housing/[slug]'>) {
  const { slug } = await params;
  const result = await getMyhomeNotice(slug);
  if (!result) notFound();

  const saveControl = (
    <Suspense>
      <NoticeSaveControl slug={result.notice.slug} relatedSlugs={result.relatedSlugs} />
    </Suspense>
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
  const publicGuide = getPublicHousingGuide(result.current);
  const matchControl = (
    <>
      <Suspense>
        <NoticePublication notice={result.current} />
      </Suspense>
      {result.notice.kind === MyhomeKind.RENT && publicGuide && (
        <HousingPublicGuide guide={publicGuide} />
      )}
      <Suspense>
        <NoticeMatch result={result} searchParams={searchParams} />
      </Suspense>
    </>
  );
  const backLink = (
    <Suspense fallback={<NoticeListLink />}>
      <NoticeListReturn searchParams={searchParams} />
    </Suspense>
  );
  return result.source === 'sample' ? (
    <HousingNoticeDetailView
      notice={result.notice}
      backLink={backLink}
      saveControl={saveControl}
      benefitControl={benefitControl}
      matchControl={matchControl}
    />
  ) : (
    <HousingNoticeCatalogView
      notice={result.notice}
      backLink={backLink}
      saveControl={saveControl}
      benefitControl={benefitControl}
      matchControl={matchControl}
    />
  );
}

async function NoticePublication({
  notice,
}: {
  notice: Parameters<typeof readPublishedHousingDetail>[0];
}) {
  const detail = await readPublishedHousingDetail(notice);
  return detail ? <PublishedHousingDetails detail={detail} /> : null;
}

async function NoticeListReturn({
  searchParams,
}: Pick<PageProps<'/housing/[slug]'>, 'searchParams'>) {
  const params = await searchParams;
  const filterParams = housingSearchParams({
    get: (key) => (typeof params[key] === 'string' ? params[key] : null),
  });
  return <NoticeListLink href={filterParams.size ? `/housing?${filterParams}` : '/housing'} />;
}

function NoticeListLink({
  href = '/housing',
}: {
  href?: React.ComponentProps<typeof Link>['href'];
}) {
  return (
    <Link
      href={href}
      className="text-hub-accent inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:underline"
    >
      <ArrowLeft size={16} aria-hidden="true" /> 공고 목록
    </Link>
  );
}

type NoticeBenefitsProps = {
  result: NonNullable<Awaited<ReturnType<typeof getMyhomeNotice>>>;
  searchParams: PageProps<'/housing/[slug]'>['searchParams'];
};

async function NoticeMatch({ result, searchParams }: NoticeBenefitsProps) {
  const [account, query, now] = await Promise.all([
    getCurrentAccount(),
    searchParams,
    requestTime(),
  ]);
  if (!account || query.conditions === 'off') return null;
  const profile = await getHouseholdProfile(account.id).catch(() => null);
  if (!profile) return null;
  const answers = (await getHousingMatchAnswers(account.id, profile))(result.notice.slug);
  const desired = resolveHousingRegions(query.region, profile.desired_regions);
  const reviewed = getReviewedHousingRoutes(result.current, profile, answers, desired);
  if (!reviewed) {
    const period = result.current && {
      startsOn: result.current.startsOn,
      endsOn: result.current.endsOn,
    };
    if (
      result.current?.pdfStatus === MyhomePdfStatus.CANCELLED ||
      getApplicationStatus(period, now) === ApplicationStatus.CLOSED
    )
      return null;
    return (
      <section id="housing-match" className="border-hub-line scroll-mt-4 border-t pt-6">
        <h2 className="text-2xl font-bold">신청 자격과 예산</h2>
        <p className="text-hub-muted mt-2 text-sm">
          {MatchStatus.UNKNOWN} ·{' '}
          {result.current?.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING
            ? '정정공고의 신청 자격과 비용을 확인하고 있어요.'
            : '공고 자료 확인 필요 · 최신 원문에서 신청 자격과 비용을 확인해야 해요.'}
        </p>
      </section>
    );
  }
  const budgetInput = await readHousingBudgetSession(account.id);
  const { invalid } = parseHousingBudget(budgetInput);
  const savedBudget = savedHousingBudget(profile.housing_conditions);
  const effectiveBudget = parseHousingBudget(budgetInput, savedBudget).budget;
  const assessed = matchHousingRoutes(reviewed.routes, desired, effectiveBudget, now, true);
  const match =
    invalid && assessed.status !== MatchStatus.CLOSED
      ? { status: MatchStatus.UNKNOWN, reasons: [] }
      : assessed;
  if (match.status === MatchStatus.CLOSED) return null;
  return (
    <HousingMatchDetails
      reviewed={reviewed}
      answers={answers}
      match={match}
      returnQuery={housingSearchParams({
        get: (key) => (typeof query[key] === 'string' ? query[key] : null),
      }).toString()}
      invalidBudget={invalid}
      action={confirmHousingMatch.bind(null, result.notice.slug)}
    />
  );
}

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

async function NoticeSaveControl({ slug, relatedSlugs }: { slug: string; relatedSlugs: string[] }) {
  const account = await getCurrentAccount();
  const saved = account ? await getSavedHousingNotices(account.id).catch(() => null) : [];
  if (!saved) return <p role="status">관심 공고를 불러오지 못했어요.</p>;
  return (
    <SaveNoticeButton
      slug={slug}
      saved={saved.some((notice) => relatedSlugs.includes(notice.notice_slug))}
      signedIn={Boolean(account)}
    />
  );
}

async function requestTime() {
  await connection();
  return Date.now();
}
