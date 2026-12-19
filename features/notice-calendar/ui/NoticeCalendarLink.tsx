import { CalendarDays } from 'lucide-react';
import Link from 'next/link';

import Button from '@/shared/ui/Button';

type Props = { href: string };

/** 공고 상세 머리와 지도 패널의 "캘린더에서 보기". 캘린더에 이 공고가 있을 때만 둔다. */
export default function NoticeCalendarLink({ href }: Props) {
  return (
    <Button
      asChild
      variant="secondary"
      className="inline-flex min-h-13 items-center justify-center gap-1.5 rounded-[0.875rem] px-4 font-semibold"
    >
      <Link href={href}>
        <CalendarDays aria-hidden="true" className="size-4" />
        캘린더에서 보기
      </Link>
    </Button>
  );
}
