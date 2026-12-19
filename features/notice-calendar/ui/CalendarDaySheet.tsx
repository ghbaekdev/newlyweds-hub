import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';

import type { CalendarDay } from '../lib/calendarDays';
import { dayLabel, daySummary } from '../lib/calendarDayText';

type Props = {
  open: boolean;
  /** 선택한 날 YYYY-MM-DD. 바뀌면 그 주가 시트 위로 보이게 화면을 올린다 */
  date: string;
  day: CalendarDay | undefined;
  onClose: () => void;
  children: ReactNode;
};

/** 이만큼 끌어내리면 닫는다 */
const CLOSE_DRAG_PX = 72;

/** 좁은 화면에서 날짜를 누르면 그날 목록을 화면 아래에서 올린다. 달력은 그대로 누를 수 있다. */
export default function CalendarDaySheet({ open, date, day, onClose, children }: Props) {
  const sheet = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);
  const [dragged, setDragged] = useState(0);

  useEffect(() => {
    const element = sheet.current;
    // 넓은 화면에서는 시트가 그려지지 않는다.
    if (!open || !element || element.offsetHeight === 0) return;
    if (list.current) list.current.scrollTop = 0;
    const cell = document.querySelector('[data-selected="true"]');
    if (!cell) return;
    // 시트는 올라오는 중이라 지금 위치가 아니라 다 올라온 자리로 잰다.
    const sheetTop =
      window.innerHeight - parseFloat(getComputedStyle(element).bottom) - element.offsetHeight;
    const hidden = cell.getBoundingClientRect().bottom + 8 - sheetTop;
    if (hidden <= 0) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: hidden, behavior: reduced ? 'auto' : 'smooth' });
  }, [open, date]);

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    // 닫기 버튼을 누른 것은 끌기로 치지 않는다.
    if ((event.target as HTMLElement).closest('button')) return;
    dragStart.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (dragStart.current === null) return;
    setDragged(Math.max(0, event.clientY - dragStart.current));
  }

  function endDrag() {
    if (dragStart.current === null) return;
    dragStart.current = null;
    if (dragged > CLOSE_DRAG_PX) onClose();
    setDragged(0);
  }

  return (
    <section
      ref={sheet}
      aria-labelledby="calendar-sheet-heading"
      inert={!open}
      style={dragged > 0 ? { translate: `0 ${dragged}px`, transition: 'none' } : undefined}
      className={cn(
        'border-hub-line fixed inset-x-0 bottom-(--hub-tab-bar) z-20 flex max-h-[46dvh] flex-col rounded-t-3xl border-t bg-white shadow-[0_-8px_24px_rgb(25_31_40/0.12)] transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none lg:hidden',
        !open && 'pointer-events-none translate-y-full opacity-0',
      )}
    >
      {/* 목록을 내려도 어느 날인지 보이게 날짜는 위에 붙여 둔다. 이 줄을 끌어내려 닫는다. */}
      <div
        onPointerDown={startDrag}
        onPointerMove={drag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="border-hub-line shrink-0 touch-none border-b pt-2 pr-2 pb-2.5 pl-4"
      >
        <span aria-hidden="true" className="bg-hub-line mx-auto block h-1 w-9 rounded-full" />
        <div className="mt-1 flex items-center gap-2">
          <div aria-live="polite" className="min-w-0 flex-1">
            <h2 id="calendar-sheet-heading" className="text-lg font-bold tracking-[-0.02em]">
              {dayLabel(date)}
            </h2>
            {day && <p className="text-hub-muted text-sm tabular-nums">{daySummary(day)}</p>}
          </div>
          <Button
            type="button"
            aria-label="목록 닫기"
            onClick={onClose}
            className="text-hub-muted hover:bg-hub-filter-surface grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl"
          >
            <X aria-hidden="true" className="size-5" />
          </Button>
        </div>
      </div>
      <div ref={list} className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-4">
        {children}
      </div>
    </section>
  );
}
