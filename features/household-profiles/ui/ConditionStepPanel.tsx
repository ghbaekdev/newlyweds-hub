'use client';

import { motion, useIsPresent } from 'motion/react';
import { type ReactNode, type Ref, useEffect, useRef } from 'react';

/** 앞으로 1, 뒤로 -1. 처음 열린 화면은 0이고 포커스를 옮기지 않는다. */
export type StepDirection = 1 | 0 | -1;

type Props = {
  direction: StepDirection;
  title: string;
  /** 제목 위 작은 글자. 예: 단계 위치 */
  eyebrow?: string;
  hidden?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLFieldSetElement>;
};

const distance = 64;
const variants = {
  enter: (direction: StepDirection) => ({ x: direction * distance, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: StepDirection) => ({ x: direction * -distance, opacity: 0 }),
};

export default function ConditionStepPanel({
  direction,
  title,
  eyebrow,
  hidden,
  children,
  ref,
}: Props) {
  const present = useIsPresent();
  const heading = useRef<HTMLHeadingElement>(null);
  const wasHidden = useRef(false);

  useEffect(() => {
    if (hidden) wasHidden.current = true;
    else if (direction !== 0 || wasHidden.current) heading.current?.focus();
    // 화면이 나타날 때만 옮긴다. 방향만 바뀌면 입력 중인 포커스를 뺏지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden]);

  // 나가는 화면의 입력이 다음 단계의 값으로 섞이지 않도록 disabled로 폼에서 뺀다.
  return (
    <motion.fieldset
      ref={ref}
      hidden={hidden}
      disabled={!present}
      inert={!present}
      custom={direction}
      variants={variants}
      initial={direction === 0 ? false : 'enter'}
      animate="center"
      exit="exit"
      className="grid w-full min-w-0 gap-4 [&[hidden]]:hidden"
    >
      <div className="grid gap-1.5 px-1">
        {eyebrow && (
          <p className="text-hub-blue-ink text-[0.9375rem] font-semibold tabular-nums">{eyebrow}</p>
        )}
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-[1.625rem] leading-snug font-extrabold tracking-[-0.03em] text-balance outline-none"
        >
          {title}
        </h1>
      </div>
      {children}
    </motion.fieldset>
  );
}
