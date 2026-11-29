'use client';

import LoadError from '@/shared/ui/LoadError';

type Props = { retry: () => void };

export default function Error({ retry }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container pt-8 pb-14 sm:pt-10">
        <LoadError message="지원 혜택을 불러오지 못했어요." onRetry={retry} />
      </div>
    </main>
  );
}
