import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { housingDocuments } from '@/entities/housing-notices/lib/housingDocuments';
import { selectHousingQueue } from '@/entities/housing-notices/lib/selectHousingQueue';

import { museFailure, museResponse, readQueueInput, rejectMuseRequest } from '../_lib/museRequest';

/** Muse 예약이 읽는 대기 목록. 작업 지시문을 함께 보내 예약을 다시 걸지 않고 규격을 고친다. */
export async function GET(request: Request) {
  const rejected = rejectMuseRequest(request);
  if (rejected) return rejected;
  try {
    const [instructions, input] = await Promise.all([
      readFile(path.join(process.cwd(), 'entities/housing-notices/data/muse-task.md'), 'utf8'),
      readQueueInput(),
    ]);
    return museResponse({
      instructions,
      submitUrl: new URL('/api/housing/muse/results', request.url).href,
      notices: selectHousingQueue(input).map((notice) => ({
        slug: notice.slug,
        title: notice.title,
        supplier: notice.supplier,
        kind: notice.kind,
        supplyType: notice.supplyType,
        announceDate: notice.announceDate,
        officialUrl: notice.resolvedOfficialUrl ?? notice.officialUrl,
        documents: housingDocuments(notice),
      })),
    });
  } catch (error) {
    return museFailure(error);
  }
}
