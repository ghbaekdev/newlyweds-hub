/** 저장 버튼 폼이 보내는 `intent` 값 */
export const NoticeSaveIntent = {
  SAVE: 'save',
  REMOVE: 'remove',
} as const;
export type NoticeSaveIntent = (typeof NoticeSaveIntent)[keyof typeof NoticeSaveIntent];
