'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getMyhomeNotice } from '@/entities/housing-notices/api/getMyhomeNotice';
import { toMyhomeNoticeSummary } from '@/entities/housing-notices/lib/toMyhomeNoticeSummary';
import { removeSavedHousingNotice } from '@/entities/saved-housing-notices/api/removeSavedHousingNotice';
import { saveHousingNotice } from '@/entities/saved-housing-notices/api/saveHousingNotice';

export async function setNoticeSaved(_: string, form: FormData): Promise<string> {
  const slug = form.get('slug');
  const intent = form.get('intent');
  if (typeof slug !== 'string' || !/^(rent|sale|sh|gh|lh|gh-apply-[0-9]+)-[0-9]+$/.test(slug))
    return '공고를 확인할 수 없어요.';
  try {
    const account = await getCurrentAccount();
    if (!account) return '다시 로그인해 주세요.';
    const result = await getMyhomeNotice(slug);
    switch (intent) {
      case 'remove':
        await removeSavedHousingNotice(account.id, result?.relatedSlugs ?? [slug]);
        break;
      case 'save': {
        if (!result) return '공고를 확인할 수 없어요.';
        const { title, kind, location } =
          result.source === 'sample' ? result.notice : toMyhomeNoticeSummary(result.notice);
        await saveHousingNotice(account.id, {
          notice_slug: result.current?.recruitmentId ?? result.notice.slug,
          title,
          kind,
          location,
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
