import PageHeading from '@/shared/ui/PageHeading';
import Skeleton from '@/shared/ui/Skeleton';

export default function NoticeCalendarLoading() {
  return (
    <main className="hub-page" aria-busy="true">
      <div className="hub-container hub-page-content">
        <PageHeading title="공고 캘린더" description="임대·분양 공고의 접수 일정을 날짜로 봐요." />
        <Skeleton className="h-96 w-full" />
        <p role="status" className="sr-only">
          공고 일정을 불러오는 중이에요.
        </p>
      </div>
    </main>
  );
}
