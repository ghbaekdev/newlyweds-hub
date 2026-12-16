export const NoticeSyncStatus = {
  RUNNING: 'running',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
} as const;
export type NoticeSyncStatus = (typeof NoticeSyncStatus)[keyof typeof NoticeSyncStatus];

/** GitHub Actions 실행 한 건을 Muse가 기다릴지 정할 수 있는 상태로 바꾼다. */
export function noticeSyncStatus(
  run: { status: string; conclusion: string | null } | undefined,
): NoticeSyncStatus {
  if (!run) return NoticeSyncStatus.FAILED;
  if (run.status !== 'completed') return NoticeSyncStatus.RUNNING;
  return run.conclusion === 'success' ? NoticeSyncStatus.SUCCEEDED : NoticeSyncStatus.FAILED;
}
