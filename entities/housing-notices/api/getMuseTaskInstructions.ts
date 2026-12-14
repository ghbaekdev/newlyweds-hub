import { readFile } from 'node:fs/promises';
import path from 'node:path';
import 'server-only';

/**
 * Muse 작업 지시문. 대기 목록과 함께 보내 예약을 다시 걸지 않고 규격을 고친다.
 * 배포본에 포함되도록 `next.config.ts`의 `outputFileTracingIncludes`에 이 파일을 넣어 두었다.
 */
export async function getMuseTaskInstructions(): Promise<string> {
  return readFile(path.join(process.cwd(), 'entities/housing-notices/data/muse-task.md'), 'utf8');
}
