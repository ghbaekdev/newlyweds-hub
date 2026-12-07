'use client';

import { Bookmark } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useOptimistic } from 'react';

import { loginPath } from '@/features/account-sessions/lib/loginPath';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/ToastProvider';

import { setNoticeSaved } from '../model/setNoticeSaved';

type Props = {
  slug: string;
  saved: boolean;
  signedIn: boolean;
  compact?: boolean;
  selection?: { route: string; option?: string; version: string };
};

export default function SaveNoticeButton({ slug, saved, signedIn, compact, selection }: Props) {
  const controlClass = cn(
    'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    !compact && 'border-hub-line border px-3',
  );
  const toast = useToast();
  const [optimisticSaved, setOptimisticSaved] = useOptimistic(saved);
  const [, action, pending] = useActionState(async (_: null, form: FormData) => {
    const nextSaved = form.get('intent') === 'save';
    setOptimisticSaved(nextSaved);

    let error: string;
    try {
      error = await setNoticeSaved('', form);
    } catch {
      error = '관심 공고를 변경하지 못했어요. 다시 시도해 주세요.';
    }

    toast(
      error
        ? { tone: 'error', message: error }
        : {
            tone: 'success',
            message: nextSaved ? '관심 공고에 저장했어요.' : '관심 공고에서 해제했어요.',
          },
    );
    return null;
  }, null);

  if (!signedIn) {
    return (
      <Link
        className={cn(controlClass, 'text-hub-muted hover:bg-hub-soft hover:text-hub-accent')}
        href={loginPath(`/housing/${slug}`)}
        aria-label="로그인하고 관심 공고 저장"
        title="로그인하고 저장"
      >
        <Bookmark size={18} aria-hidden="true" />
        {!compact && '로그인하고 저장'}
      </Link>
    );
  }

  const label = optimisticSaved ? '관심 공고 저장 해제' : '관심 공고 저장';
  return (
    <form action={action}>
      <input type="hidden" name="slug" value={slug} />
      {selection && (
        <>
          <input type="hidden" name="route" value={selection.route} />
          <input type="hidden" name="option" value={selection.option ?? ''} />
          <input type="hidden" name="version" value={selection.version} />
        </>
      )}
      <input type="hidden" name="intent" value={saved ? 'remove' : 'save'} />
      <Button
        className={cn(
          controlClass,
          optimisticSaved
            ? 'bg-hub-soft text-hub-accent'
            : 'text-hub-muted hover:bg-hub-soft hover:text-hub-accent',
        )}
        type="submit"
        disabled={pending}
        aria-pressed={optimisticSaved}
        aria-label={compact ? '관심 공고' : label}
        title={compact ? label : undefined}
      >
        <Bookmark
          size={18}
          className={optimisticSaved ? 'fill-current' : undefined}
          aria-hidden="true"
        />
        {!compact && (optimisticSaved ? '저장 해제' : '관심 공고 저장')}
      </Button>
    </form>
  );
}
