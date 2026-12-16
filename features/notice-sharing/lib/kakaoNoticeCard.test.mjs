import assert from 'node:assert/strict';
import test from 'node:test';

import { kakaoNoticeCard } from './kakaoNoticeCard.ts';

const notice = {
  title: '행복주택 입주자 모집',
  url: 'https://zipalim.app/housing/rent-1',
  imageUrl: 'https://zipalim.app/brand/share.png',
};
const link = { mobileWebUrl: notice.url, webUrl: notice.url };

test('card shows the title, the period and a button to the notice', () => {
  assert.deepEqual(kakaoNoticeCard({ ...notice, period: '12.20 ~ 12.24' }), {
    objectType: 'feed',
    content: {
      title: notice.title,
      description: '신청 기간 12.20 ~ 12.24',
      imageUrl: notice.imageUrl,
      link,
    },
    buttons: [{ title: '공고 보기', link }],
  });
});

test('card leaves the description out when the period is unknown', () => {
  for (const period of [undefined, null]) {
    assert.equal('description' in kakaoNoticeCard({ ...notice, period }).content, false);
  }
});
