import Link from 'next/link';

import PageHeading from '@/shared/ui/PageHeading';

export default function NotFound() {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <PageHeading
          title="페이지를 찾을 수 없어요"
          description="주소를 확인하거나 다른 공고와 혜택을 찾아보세요."
        />
        <nav
          aria-label="다른 화면 찾기"
          className="text-hub-accent flex flex-wrap gap-4 font-semibold"
        >
          <Link href="/" className="flex min-h-11 items-center underline">
            홈
          </Link>
          <Link href="/housing" className="flex min-h-11 items-center underline">
            주택 공고
          </Link>
          <Link href="/benefits" className="flex min-h-11 items-center underline">
            지원 혜택
          </Link>
        </nav>
      </div>
    </main>
  );
}
