import { readFile } from 'node:fs/promises';
import path from 'node:path';
import 'server-only';

/** Muse가 매일 따르는 순서(수집, 정리, 알림 발송). 배포본 포함은 `getMuseTaskInstructions`와 같다. */
export async function getMuseDailyInstructions(): Promise<string> {
  return readFile(path.join(process.cwd(), 'entities/housing-notices/data/muse-daily.md'), 'utf8');
}
