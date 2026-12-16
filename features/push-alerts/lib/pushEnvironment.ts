/** 이 브라우저에서 알림을 켤 수 있는지, 없으면 무엇을 안내할지 */
export const PushEnvironment = {
  READY: 'ready',
  /** 아이폰·아이패드는 홈 화면에 설치한 앱만 푸시를 받는다 */
  NEEDS_INSTALL: 'needs_install',
  /** 카카오톡 등 다른 앱 안의 브라우저 */
  IN_APP_BROWSER: 'in_app_browser',
  /** 알림 권한을 거부했다. 브라우저 설정에서만 풀 수 있다 */
  BLOCKED: 'blocked',
  UNSUPPORTED: 'unsupported',
} as const;
export type PushEnvironment = (typeof PushEnvironment)[keyof typeof PushEnvironment];

const IN_APP = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|\bLine\//i;

type Input = {
  userAgent: string;
  maxTouchPoints: number;
  /** 홈 화면에 설치한 앱으로 열었는지 */
  standalone: boolean;
  hasPush: boolean;
  permission: NotificationPermission | null;
};

/** 아이패드는 데스크톱 사파리처럼 자신을 Macintosh로 알린다. 터치가 되는 맥은 없다. */
export function isAppleMobile({
  userAgent,
  maxTouchPoints,
}: Pick<Input, 'userAgent' | 'maxTouchPoints'>) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function pushEnvironment(input: Input): PushEnvironment {
  if (IN_APP.test(input.userAgent)) return PushEnvironment.IN_APP_BROWSER;
  if (isAppleMobile(input) && !input.standalone) return PushEnvironment.NEEDS_INSTALL;
  if (!input.hasPush) return PushEnvironment.UNSUPPORTED;
  if (input.permission === 'denied') return PushEnvironment.BLOCKED;
  return PushEnvironment.READY;
}
