type KakaoLink = { mobileWebUrl: string; webUrl: string };

/** 카카오톡 피드 메시지 중 이 프로젝트가 쓰는 부분 */
export type KakaoFeed = {
  objectType: 'feed';
  content: { title: string; description?: string; imageUrl: string; link: KakaoLink };
  buttons: { title: string; link: KakaoLink }[];
};

export type KakaoShareSdk = {
  init(appKey: string): void;
  isInitialized(): boolean;
  Share: { sendDefault(message: KakaoFeed): void };
};

declare global {
  interface Window {
    /** 카카오 JavaScript SDK. 지도 SDK의 `window.kakao`와 다르다. */
    Kakao?: KakaoShareSdk;
  }
}

const SCRIPT_URL = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js';
const SCRIPT_INTEGRITY = 'sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj';
const LOAD_TIMEOUT_MS = 10_000;

let pending: Promise<KakaoShareSdk> | null = null;

/**
 * 카카오톡 공유 SDK를 한 번만 불러온다.
 * 받지 못하거나 시간 안에 준비되지 않으면 reject하고, 다음 호출에서 처음부터 다시 시도한다.
 */
export function loadKakaoShare(appKey: string): Promise<KakaoShareSdk> {
  pending ??= insertScript()
    .then((sdk) => {
      if (!sdk.isInitialized()) sdk.init(appKey);
      return sdk;
    })
    .catch((error: unknown) => {
      pending = null;
      throw error;
    });
  return pending;
}

function insertScript(): Promise<KakaoShareSdk> {
  if (window.Kakao) return Promise.resolve(window.Kakao);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = (message: string) => {
      window.clearTimeout(timer);
      script.remove();
      reject(new Error(message));
    };
    const timer = window.setTimeout(
      () => fail('카카오 공유 SDK가 제시간에 준비되지 않았어요'),
      LOAD_TIMEOUT_MS,
    );
    script.async = true;
    script.src = SCRIPT_URL;
    script.integrity = SCRIPT_INTEGRITY;
    script.crossOrigin = 'anonymous';
    script.onerror = () => fail('카카오 공유 SDK를 받지 못했어요');
    script.onload = () => {
      if (!window.Kakao) {
        fail('카카오 공유 SDK가 비어 있어요');
        return;
      }
      window.clearTimeout(timer);
      resolve(window.Kakao);
    };
    document.head.appendChild(script);
  });
}
