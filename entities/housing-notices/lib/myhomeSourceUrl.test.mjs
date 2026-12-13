import assert from 'node:assert/strict';
import test from 'node:test';

import { myhomeSourceUrl } from './myhomeSourceUrl.ts';

const origin = 'https://www.myhome.go.kr';

test('accepts only Myhome notice pages and their attachments', () => {
  for (const url of [
    `${origin}/hws/portal/sch/selectRsdtRcritNtcDetailView.do?pblancId=21628`,
    `${origin}/hws/portal/sch/selectLttotHouseDetailView.do?pblancId=1532`,
    `${origin}/hws/com/fms/cvplFileDownload.do?atchFileId=1a22b8b890c86&fileSn=1`,
  ])
    assert.equal(myhomeSourceUrl(url), url);
});

test('drops parameters the page does not need', () => {
  assert.equal(
    myhomeSourceUrl(`${origin}/hws/portal/sch/selectRsdtRcritNtcDetailView.do?pblancId=1&next=x#y`),
    `${origin}/hws/portal/sch/selectRsdtRcritNtcDetailView.do?pblancId=1`,
  );
});

test('rejects every other address', () => {
  const detail = '/hws/portal/sch/selectRsdtRcritNtcDetailView.do?pblancId=21628';
  for (const url of [
    null,
    '',
    'not a url',
    `http://www.myhome.go.kr${detail}`,
    `https://user:pw@www.myhome.go.kr${detail}`,
    `https://www.myhome.go.kr:8443${detail}`,
    `https://www.myhome.go.kr.example.com${detail}`,
    `https://127.0.0.1${detail}`,
    `${origin}/`,
    `${origin}/hws/portal/sch/selectRsdtRcritNtcDetailView.do`,
    `${origin}/hws/portal/sch/selectRsdtRcritNtcDetailView.do?pblancId=1%26a`,
    `${origin}/hws/com/fms/cvplFileDownload.do?atchFileId=../a&fileSn=1`,
    `${origin}/hws/com/fms/cvplFileDownload.do?atchFileId=abc`,
  ])
    assert.equal(myhomeSourceUrl(url), undefined, String(url));
});
