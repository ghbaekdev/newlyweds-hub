import assert from 'node:assert/strict';
import test from 'node:test';

import { isAppleDevice } from './isAppleDevice.ts';

const agents = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  ipadClassic:
    'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  // 아이패드 사파리는 자신을 맥으로 알린다
  ipadDesktop:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1',
  android:
    'Mozilla/5.0 (Linux; Android 15; SM-S938N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  linux:
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
};

test('아이폰·아이패드·맥은 애플 기기다', () => {
  for (const name of ['iphone', 'ipadClassic', 'ipadDesktop', 'macChrome', 'iphoneChrome'])
    assert.equal(isAppleDevice(agents[name]), true, name);
});

test('안드로이드·윈도우·리눅스는 아니다. AppleWebKit이라는 말에 속지 않는다', () => {
  for (const name of ['android', 'windows', 'linux'])
    assert.equal(isAppleDevice(agents[name]), false, name);
});

test('알 수 없으면 아니다', () => {
  assert.equal(isAppleDevice(null), false);
  assert.equal(isAppleDevice(''), false);
});
