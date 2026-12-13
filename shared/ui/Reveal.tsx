'use client';

import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import type { ReactNode } from 'react';

type RevealProps = { show: boolean; children: ReactNode };

/** 조건에 따라 나타나는 입력을 높이로 펼치고 접는다. 여백은 children 안쪽에 둬야 함께 접힌다. */
export default function Reveal({ show, children }: RevealProps) {
  return (
    <AnimatePresence initial={false}>
      {show && <RevealPanel key="panel">{children}</RevealPanel>}
    </AnimatePresence>
  );
}

const closed = { height: 0, opacity: 0, overflow: 'hidden' };

/** 여러 개를 나열할 때 AnimatePresence 안에 직접 둔다. 접히는 동안에는 폼에 값을 보내지 않는다. */
export function RevealPanel({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return (
    <motion.fieldset
      disabled={!present}
      inert={!present}
      className="min-w-0"
      initial={closed}
      animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
      exit={closed}
    >
      {children}
    </motion.fieldset>
  );
}
