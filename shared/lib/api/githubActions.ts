import 'server-only';

const API = 'https://api.github.com/repos/ghbaekdev/zipalim/actions';

/** 이 저장소의 GitHub Actions API. 토큰은 Actions 읽기·쓰기 권한만 있으면 된다. */
export async function fetchGithubActions(path: string, init?: RequestInit) {
  const token = process.env.GITHUB_ACTIONS_TOKEN;
  if (!token) throw new Error('GITHUB_ACTIONS_TOKEN이 설정되지 않았어요.');
  const response = await fetch(`${API}${path}`, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!response.ok) throw new Error(`GitHub Actions 요청 실패: ${response.status}`);
  return response;
}
