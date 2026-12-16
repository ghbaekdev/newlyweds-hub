import 'server-only';

import { fetchGithubActions } from '@/shared/lib/api/githubActions';

import { noticeSyncStatus } from '../lib/noticeSyncStatus';

type Runs = { workflow_runs: { status: string; conclusion: string | null }[] };

/** 가장 최근 공고 수집의 상태. 방금 띄운 실행은 몇 초 뒤에 목록에 나타난다. */
export async function getNoticeSyncStatus() {
  const response = await fetchGithubActions(
    '/workflows/myhome-sync.yml/runs?branch=main&per_page=1',
  );
  const { workflow_runs } = (await response.json()) as Runs;
  return noticeSyncStatus(workflow_runs[0]);
}
