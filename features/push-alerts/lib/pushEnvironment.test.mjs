import assert from 'node:assert/strict';
import test from 'node:test';

import { pushEnvironment } from './pushEnvironment.ts';

const iphone =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const android = 'Mozilla/5.0 (Linux; Android 16; SM-S938N) AppleWebKit/537.36 (KHTML, like Gecko)';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
const detect = (userAgent, fields = {}) =>
  pushEnvironment({
    userAgent,
    maxTouchPoints: 0,
    standalone: false,
    hasPush: true,
    permission: 'default',
    ...fields,
  });

test('sends people out of browsers inside other apps first', () => {
  for (const app of [
    'KAKAOTALK 26.1.0',
    'NAVER(inapp; search; 2000; 12.1.0)',
    'Instagram 400.0',
    '[FBAN/FBIOS;FBAV/500.0]',
    'Line/15.0.0',
  ]) {
    assert.equal(detect(`${iphone} ${app}`, { hasPush: false }), 'in_app_browser', app);
    assert.equal(detect(`${android} ${app}`), 'in_app_browser', app);
  }
});

test('asks iPhone and iPad browsers to install first', () => {
  const missing = { hasPush: false, permission: null };
  assert.equal(
    detect(`${iphone} Version/26.1 Mobile/15E148 Safari/604.1`, missing),
    'needs_install',
  );
  assert.equal(
    detect(`${iphone} CriOS/158.0 Mobile/15E148 Safari/604.1`, missing),
    'needs_install',
  );
  assert.equal(
    detect(`${mac} Version/26.1 Safari/605.1.15`, { maxTouchPoints: 5 }),
    'needs_install',
  );
});

test('is ready in an installed iPhone app and in ordinary browsers', () => {
  assert.equal(detect(iphone, { standalone: true }), 'ready');
  assert.equal(detect(`${android} Chrome/158.0 Mobile Safari/537.36`), 'ready');
  assert.equal(detect(`${mac} Version/26.1 Safari/605.1.15`), 'ready');
});

test('explains blocked and unsupported browsers', () => {
  assert.equal(detect(android, { permission: 'denied' }), 'blocked');
  assert.equal(detect(android, { hasPush: false, permission: null }), 'unsupported');
  assert.equal(detect(iphone, { standalone: true, hasPush: false }), 'unsupported');
});
