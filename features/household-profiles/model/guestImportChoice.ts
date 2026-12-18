/** 로그인 전에 이 브라우저에 담아 둔 조건을 어떻게 할지 */
export const GuestImportChoice = {
  /** 계정에 저장한다. 계정에 조건이 있으면 바꾼다. */
  IMPORT: 'import',
  /** 계정에 넣지 않고 브라우저에서 지운다. */
  DISCARD: 'discard',
} as const;
export type GuestImportChoice = (typeof GuestImportChoice)[keyof typeof GuestImportChoice];
