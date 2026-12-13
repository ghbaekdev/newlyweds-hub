'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getMyhomeNotice } from '@/entities/housing-notices/api/getMyhomeNotice';
import { removeSavedHousingNotice } from '@/entities/saved-housing-notices/api/removeSavedHousingNotice';
import { saveHousingNotice } from '@/entities/saved-housing-notices/api/saveHousingNotice';
import { housingNoticeSnapshot } from '@/entities/saved-housing-notices/lib/housingNoticeSnapshot';

import { NoticeSaveIntent } from './noticeSaveIntent';

export async function setNoticeSaved(_: string, form: FormData): Promise<string> {
  const slug = form.get('slug');
  const intent = form.get('intent');
  if (typeof slug !== 'string' || !/^(rent|sale|sh|gh|lh|gh-apply-[0-9]+)-[0-9]+$/.test(slug))
    return '공고를 확인할 수 없어요.';
  try {
    const account = await getCurrentAccount();
    if (!account) return '다시 로그인해 주세요.';
    switch (intent) {
      case NoticeSaveIntent.REMOVE: {
        // 공고 목록을 못 읽어도 저장은 해제할 수 있게 한다.
        const result = await getMyhomeNotice(slug).catch(() => null);
        await removeSavedHousingNotice(account.id, result?.relatedSlugs ?? [slug]);
        break;
      }
      case NoticeSaveIntent.SAVE: {
        const result = await getMyhomeNotice(slug);
        if (!result) return '공고를 확인할 수 없어요.';
        const { notice, verified } = result;
        await saveHousingNotice(account.id, {
          notice_slug: (verified && notice.recruitmentId) || notice.slug,
          title: notice.title,
          kind: notice.kind,
          location: notice.regions.join(', ') || '지역 미제공',
          official_url: notice.resolvedOfficialUrl ?? notice.officialUrl,
          official_snapshot: verified ? housingNoticeSnapshot(notice) : undefined,
        });
        break;
      }
      default:
        return '요청을 확인할 수 없어요.';
    }
  } catch {
    return '관심 공고를 변경하지 못했어요. 다시 시도해 주세요.';
  }
  revalidatePath('/housing');
  revalidatePath(`/housing/${slug}`);
  revalidatePath('/my-page');
  return '';
}
