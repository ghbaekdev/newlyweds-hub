'use server';

import regions from '@/data/regions.json';
import { revalidatePath } from 'next/cache';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdConditionDraft } from '@/entities/household-profiles/api/getHouseholdConditionDraft';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { writeHouseholdConditionDraft } from '@/entities/household-profiles/api/writeHouseholdConditionDraft';
import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import {
  changedConditionFields,
  type ConditionDraft,
  type ConditionPatch,
  conditionQuestions,
  conditionSteps,
  mergeConditionProfile,
  overlayConditionPatch,
  readConditionStep,
  rebaseConditionDraft,
  reviewStep,
  skipConditionStep,
} from '../lib/conditionDraft';

type Request = {
  version: string | null;
  requestId: string;
  intent: 'next' | 'skip' | 'review' | 'apply' | 'previewItem' | 'applyItem' | 'discard' | 'clear';
  step: number;
};

type Result =
  | { error: string; conflict?: boolean; signedOut?: boolean }
  | {
      error: null;
      conflict?: never;
      signedOut?: never;
      version?: string | null;
      draft: ConditionDraft | null;
      preview?: { profile: HouseholdProfile; excluded: string[]; change: ConditionPatch };
    };

const conflict = {
  error: '다른 탭이나 기기에서 조건이 변경됐어요. 최신 조건을 다시 열어 주세요.',
  conflict: true,
} as const;
const unauthorized = {
  error: '로그인이 만료됐어요. 다시 로그인해 주세요.',
  signedOut: true,
} as const;
const intents: readonly Request['intent'][] = [
  'next',
  'skip',
  'review',
  'apply',
  'previewItem',
  'applyItem',
  'discard',
  'clear',
];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function updateConditionDraft(request: Request, form: FormData): Promise<Result> {
  const { intent, version, requestId, step } = request;
  if (
    !uuid.test(requestId) ||
    (version != null && !uuid.test(version)) ||
    !Number.isInteger(step) ||
    !intents.includes(intent)
  ) {
    return { error: '다시 입력해 주세요.' };
  }
  try {
    const account = await getCurrentAccount();
    if (!account) return unauthorized;
    const current = await getHouseholdConditionDraft<ConditionDraft>(account.id);
    if (current.version === requestId) return { error: null, ...current };
    if (current.version !== version) return conflict;
    const applied = intent === 'discard' ? null : await getHouseholdProfile(account.id);

    const item = intent === 'previewItem' || intent === 'applyItem';
    const appliedDraft = current.draft?.patch ?? {};
    const pending = mergeConditionProfile(applied, appliedDraft).profile;
    let draft = current.draft;
    let updated = null;

    if (intent === 'discard') {
      draft = null;
    } else if (intent === 'apply') {
      if (!draft || !Object.keys(draft.patch).length)
        return { error: '적용할 조건을 입력해 주세요.' };
      updated = pending;
      draft = null;
    } else {
      const available = conditionSteps(item ? applied : pending);
      if (!conditionQuestions[step] || !available.includes(step))
        return { error: '이전 질문의 답변을 확인해 주세요.' };
      let change: ConditionPatch = {};
      if (intent !== 'skip') {
        const question = conditionQuestions[step];
        const field = form.get('clearField');
        if (
          typeof field === 'string' &&
          [...question.fields, ...question.housing].some((key) => key === field)
        ) {
          const base = item ? applied : pending;
          if (
            (question.housing as readonly string[]).includes(field) &&
            Object.hasOwn(base?.housing_conditions ?? {}, field)
          ) {
            change = {
              clearHousing: [field as NonNullable<ConditionPatch['clearHousing']>[number]],
            };
          } else if ((question.fields as readonly string[]).includes(field)) {
            const fields = field.endsWith('_province')
              ? [field, field.replace('_province', '_district')]
              : [field];
            change = Object.fromEntries(
              fields.map((key) => [key, key === 'desired_regions' ? [] : null]),
            );
          }
        } else if (intent === 'clear' || field !== null) {
          return { error: '지울 답변을 다시 선택해 주세요.' };
        } else {
          const parsed = readConditionStep(step, form, regions);
          if (parsed.error != null) return { error: parsed.error };
          change = changedConditionFields(parsed.patch, item ? applied : pending);
        }
      }
      if (item) {
        if (!Object.keys(change).length) return { error: '수정하거나 지울 답변을 선택해 주세요.' };
        const preview = mergeConditionProfile(applied, change);
        const remaining = draft && rebaseConditionDraft(draft.patch, change, preview.profile);
        draft = draft && remaining ? { ...draft, patch: remaining } : null;
        if (intent === 'previewItem')
          return { error: null, preview: { ...preview, change }, draft };
        updated = preview.profile;
      } else {
        const patch =
          intent === 'skip'
            ? skipConditionStep(appliedDraft, step)
            : overlayConditionPatch(appliedDraft, change);
        const nextProfile = mergeConditionProfile(applied, patch).profile;
        const nextStep =
          intent === 'clear'
            ? step
            : (conditionSteps(nextProfile).find((candidate) => candidate > step) ?? reviewStep);
        draft = { patch, nextStep };
      }
    }
    const result = await writeHouseholdConditionDraft(version, requestId, draft, updated);
    if (result === 'conflict') return conflict;
    if (result === 'unauthorized') return unauthorized;
    if (updated || intent === 'discard') revalidatePath('/my-page');
    if (updated) {
      revalidatePath('/housing');
      revalidatePath('/housing/[slug]', 'page');
      revalidatePath('/benefits/personalized');
    }
    return { error: null, version: requestId, draft };
  } catch {
    return { error: '조건을 저장하지 못했어요. 다시 시도해 주세요.' };
  }
}
