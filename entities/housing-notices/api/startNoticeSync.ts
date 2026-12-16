import 'server-only';

import { fetchGithubActions } from '@/shared/lib/api/githubActions';

/** 공고 수집(Sync Myhome notices)을 수동 실행으로 띄운다. 예약 실행과 달리 바로 시작한다. */
export async function startNoticeSync() {
  await fetchGithubActions('/workflows/myhome-sync.yml/dispatches', {
    method: 'POST',
    body: JSON.stringify({ ref: 'main' }),
  });
}
