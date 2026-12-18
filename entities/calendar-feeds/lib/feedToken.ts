import { randomBytes } from 'node:crypto';

const FEED_TOKEN = /^[A-Za-z0-9_-]{32}$/;

/** 계정마다 하나 갖는 구독 주소의 비밀 값. 이름·메일·계정 번호를 섞지 않은 무작위 32자다. */
export function newFeedToken(): string {
  return randomBytes(24).toString('base64url');
}

export function isFeedToken(value: unknown): value is string {
  return typeof value === 'string' && FEED_TOKEN.test(value);
}
