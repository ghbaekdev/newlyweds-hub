import 'server-only';

import {
  householdProfileFields,
  toHouseholdProfile,
} from '@/entities/household-profiles/lib/toHouseholdProfile';
import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import { DAY_MS } from '@/shared/lib/calendarDate';
import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import type { AlertSettings, SentAlert } from '../model/types';

/** 같은 공고가 다시 접수를 받아도 이보다 오래된 기록과는 겹치지 않는다. */
const HISTORY = 180 * DAY_MS;

/** 한 사람의 알림을 계산하는 데 필요한 값. 설정이 없으면 null */
export async function getAlertInput(userId: string, now: number) {
  const client = createAdminClient();
  const [settings, saved, household, sent] = await Promise.all([
    client
      .from('alert_settings')
      .select('opens, closes, winners, matches, matches_enabled_on')
      .eq('user_id', userId)
      .maybeSingle<AlertSettings>(),
    client
      .from('saved_housing_notices')
      .select('notice_slug')
      .eq('user_id', userId)
      .order('saved_at', { ascending: false })
      .returns<{ notice_slug: string }[]>(),
    client
      .from('household_profiles')
      .select(householdProfileFields)
      .eq('user_id', userId)
      .maybeSingle<HouseholdProfile>(),
    client
      .from('alert_deliveries')
      .select('notice_slug, kind, target_on, sent_at')
      .eq('user_id', userId)
      .gte('sent_at', new Date(now - HISTORY).toISOString())
      .order('sent_at', { ascending: false })
      .returns<SentAlert[]>(),
  ]);
  const error = settings.error ?? saved.error ?? household.error ?? sent.error;
  if (error) throw new Error(`알림 대상 조회 실패: ${error.message}`);
  if (!settings.data) return null;
  return {
    settings: settings.data,
    saved: saved.data ?? [],
    household: household.data && toHouseholdProfile(household.data),
    sent: sent.data ?? [],
  };
}
