'use client';

import { useTransition } from 'react';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/ToastProvider';

import {
  connectCalendarFeed,
  disconnectCalendarFeed,
  reissueCalendarFeed,
} from '../model/feedActions';
import ConfirmAction from './ConfirmAction';

const notes = [
  '관심 공고를 바꾸면 캘린더에도 반영돼요. 구글 캘린더는 하루쯤 걸릴 수 있어요.',
  '네이버 캘린더는 PC에서 캘린더 만들기의 URL 추가에 주소를 붙여 넣어요.',
  '이 주소를 아는 사람은 내 관심 공고 일정을 볼 수 있어요.',
];

const linkClass =
  'border-hub-control text-hub-accent hover:bg-hub-row-hover focus-visible:outline-ring inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl border bg-white px-4 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-colors';

type Props = {
  /** 연결 전이면 null, 불러오지 못했으면 undefined */
  links: { https: string; webcal: string; google: string } | null | undefined;
  /** 애플 캘린더가 있는 기기(아이폰·아이패드·맥)에서 열었는지. 다른 기기에서는 그 버튼이 아무 일도 하지 않는다. */
  appleCalendar: boolean;
};

export default function CalendarFeedPanel({ links, appleCalendar }: Props) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<string>, success: string, failure: string) {
    startTransition(async () => {
      const error = await action().catch(() => failure);
      toast(error ? { tone: 'error', message: error } : { tone: 'success', message: success });
    });
  }

  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      toast({ tone: 'success', message: '주소를 복사했어요.' });
    } catch {
      toast({ tone: 'error', message: '주소를 복사하지 못했어요. 다시 시도해 주세요.' });
    }
  }

  return (
    <section
      id="calendar-feed"
      aria-labelledby="calendar-feed-title"
      className="bg-hub-filter-surface scroll-mt-6 rounded-2xl p-5"
    >
      <h2 id="calendar-feed-title" className="text-lg font-bold">
        캘린더 연결
      </h2>
      {links === undefined ? (
        <p role="status" className="text-hub-muted mt-1 text-sm">
          캘린더 연결 상태를 불러오지 못했어요.
        </p>
      ) : (
        <p className="text-hub-muted mt-1 text-sm leading-relaxed">
          관심 공고의 접수·발표·계약 일정이 내 캘린더에 들어가요.
        </p>
      )}
      {links === undefined ? null : links === null ? (
        <>
          <Button
            type="button"
            variant="primary"
            pending={pending}
            onClick={() =>
              run(
                connectCalendarFeed,
                '캘린더를 연결했어요.',
                '캘린더를 연결하지 못했어요. 다시 시도해 주세요.',
              )
            }
            className="mt-4 min-h-12 w-full cursor-pointer rounded-xl px-4 font-bold"
          >
            연결하기
          </Button>
        </>
      ) : (
        <div className="mt-4 grid gap-3">
          <div className={cn('grid gap-2', appleCalendar && 'sm:grid-cols-2')}>
            {appleCalendar && (
              <a href={links.webcal} className={linkClass}>
                애플 캘린더에 추가
              </a>
            )}
            <a href={links.google} target="_blank" rel="noopener noreferrer" className={linkClass}>
              구글 캘린더에 추가
            </a>
          </div>
          <input
            type="text"
            readOnly
            aria-label="구독 주소"
            value={links.https}
            onFocus={(event) => event.currentTarget.select()}
            className="border-hub-control focus-visible:outline-ring min-h-12 w-full min-w-0 rounded-xl border bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => copyAddress(links.https)}
            className="min-h-12 cursor-pointer rounded-xl px-4 font-bold"
          >
            주소 복사
          </Button>
          <ul className="text-hub-muted grid gap-1 text-sm leading-relaxed">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          <div className="border-hub-line flex flex-wrap gap-x-4 border-t pt-3">
            <ConfirmAction
              title="주소를 다시 만들까요?"
              description="지금 주소는 바로 쓸 수 없게 돼요. 캘린더 앱에서 예전 구독을 지우고 다시 추가해 주세요."
              confirmLabel="다시 만들기"
              onConfirm={() =>
                run(
                  reissueCalendarFeed,
                  '주소를 다시 만들었어요.',
                  '주소를 다시 만들지 못했어요. 다시 시도해 주세요.',
                )
              }
            >
              <Button type="button" variant="reset" disabled={pending}>
                주소 다시 만들기
              </Button>
            </ConfirmAction>
            <ConfirmAction
              title="연결을 끊을까요?"
              description="캘린더 앱에 남은 구독은 직접 지워 주세요."
              confirmLabel="연결 끊기"
              onConfirm={() =>
                run(
                  disconnectCalendarFeed,
                  '연결을 끊었어요.',
                  '연결을 끊지 못했어요. 다시 시도해 주세요.',
                )
              }
            >
              <Button type="button" variant="reset" disabled={pending}>
                연결 끊기
              </Button>
            </ConfirmAction>
          </div>
        </div>
      )}
    </section>
  );
}
