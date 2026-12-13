import HouseholdConditionsView from '@/views/household-conditions/ui/HouseholdConditionsView';

import HouseholdProfileFormSkeleton from '@/features/household-profiles/ui/HouseholdProfileFormSkeleton';

export default function Loading() {
  return (
    <HouseholdConditionsView>
      <HouseholdProfileFormSkeleton />
    </HouseholdConditionsView>
  );
}
