import { Suspense } from 'react';

import PersonalizedBenefitsView from '@/views/personalized-benefits/ui/PersonalizedBenefitsView';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getBenefits } from '@/entities/benefits/api/getBenefits';
import { benefitDate } from '@/entities/benefits/lib/evaluateBenefit';
import {
  findBenefitCandidates,
  getBenefitGroup,
} from '@/entities/benefits/lib/personalizedBenefits';
import {
  type BenefitContext,
  BenefitGroup,
  BenefitMode,
} from '@/entities/benefits/model/personalizedBenefits';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';

export const metadata = {
  title: '우리 집에 맞는 혜택',
  robots: { index: false },
};

type Props = Pick<PageProps<'/benefits/personalized'>, 'searchParams'>;

export default function Page({ searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <main className="hub-page" aria-busy="true">
          <p className="hub-container pt-8 text-sm" role="status">
            맞춤 혜택을 불러오고 있어요…
          </p>
        </main>
      }
    >
      <PersonalizedBenefits searchParams={searchParams} />
    </Suspense>
  );
}

async function PersonalizedBenefits({ searchParams }: Props) {
  const [account, benefits, query] = await Promise.all([
    getCurrentAccount(),
    getBenefits().catch(() => null),
    searchParams,
  ]);
  const pending = account && (await isWithdrawalPending());
  const profile =
    account && !pending ? await getHouseholdProfile(account.id).catch(() => undefined) : null;
  const group =
    query.group === BenefitGroup.HOUSING || query.group === BenefitGroup.LIFE ? query.group : '';
  const moveTo =
    typeof query.moveTo === 'string' && profile?.desired_regions.includes(query.moveTo)
      ? query.moveTo
      : '';
  const context: Exclude<BenefitContext, { mode: typeof BenefitMode.NOTICE }> = moveTo
    ? { mode: BenefitMode.MOVE, region: moveTo, profile }
    : { mode: BenefitMode.CURRENT, profile };
  const candidates = benefits
    ? findBenefitCandidates(benefits, context).filter(
        ({ benefit }) => !group || getBenefitGroup(benefit) === group,
      )
    : null;

  return (
    <PersonalizedBenefitsView
      candidates={candidates}
      context={context}
      asOf={benefitDate()}
      group={group}
      accountState={account ? (pending ? 'unavailable' : 'active') : 'guest'}
      profileError={profile === undefined}
    />
  );
}
