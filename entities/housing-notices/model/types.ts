export const MyhomeKind = {
  RENT: '임대',
  SALE: '분양',
} as const;
export type MyhomeKind = (typeof MyhomeKind)[keyof typeof MyhomeKind];
