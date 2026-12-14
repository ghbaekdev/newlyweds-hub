import type { ReactNode } from 'react';

import AppScreen from '@/shared/ui/AppScreen';

type Props = { children: ReactNode };

/** 내 조건 입력 화면의 틀. 머리줄(뒤로 가기·진행률)과 하단 버튼은 폼이 그린다. */
export default function HouseholdConditionsView({ children }: Props) {
  return <AppScreen>{children}</AppScreen>;
}
