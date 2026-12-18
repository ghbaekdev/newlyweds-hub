'use client';

import { AlertDialog } from 'radix-ui';
import type { ReactNode } from 'react';

type Props = {
  /** 확인 창을 여는 버튼 */
  children: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
};

/** 되돌릴 수 없는 일을 하기 전에 한 번 더 묻는다. */
export default function ConfirmAction({
  children,
  title,
  description,
  confirmLabel,
  onConfirm,
}: Props) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>{children}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-[rgb(25_31_40/0.32)]" />
        <AlertDialog.Content className="text-hub-ink fixed top-1/2 left-1/2 z-50 w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 shadow-[0_8px_32px_rgb(25_31_40/0.16)] outline-none">
          <AlertDialog.Title className="text-lg font-bold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="text-hub-muted mt-1 text-sm leading-relaxed">
            {description}
          </AlertDialog.Description>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <AlertDialog.Cancel className="border-hub-control text-hub-accent hover:bg-hub-row-hover focus-visible:outline-ring min-h-12 cursor-pointer rounded-xl border bg-white font-bold focus-visible:outline-2 focus-visible:outline-offset-2">
              취소
            </AlertDialog.Cancel>
            <AlertDialog.Action
              onClick={onConfirm}
              className="bg-primary hover:bg-primary-hover focus-visible:outline-ring min-h-12 cursor-pointer rounded-xl font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {confirmLabel}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
