/** 조건 초안 요청이 하려는 일 */
export const ConditionDraftIntent = {
  NEXT: 'next',
  SKIP: 'skip',
  REVIEW: 'review',
  APPLY: 'apply',
  PREVIEW_ITEM: 'previewItem',
  APPLY_ITEM: 'applyItem',
  DISCARD: 'discard',
} as const;
export type ConditionDraftIntent = (typeof ConditionDraftIntent)[keyof typeof ConditionDraftIntent];
