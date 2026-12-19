'use client';

import { AnimatePresence } from 'motion/react';
import { useState } from 'react';

import type { HousingConditions } from '@/entities/household-profiles/model/types';

import Button from '@/shared/ui/Button';
import ChoiceGroup from '@/shared/ui/ChoiceGroup';
import Label from '@/shared/ui/Label';
import MonthPicker from '@/shared/ui/MonthPicker';
import Reveal, { RevealPanel } from '@/shared/ui/Reveal';

type Children = HousingConditions['children'];
type Props = { value: Children; onValueChange: (value: Children) => void };

const maxChildren = 30;
const ChildrenAnswer = { SOME: 'some', NONE: 'none' } as const;
const childrenOptions = [
  { value: ChildrenAnswer.SOME, label: '있어요' },
  { value: ChildrenAnswer.NONE, label: '없어요' },
] as const;

export default function ChildrenFields({ value, onValueChange }: Props) {
  const children = value ?? [];
  // 가운데 자녀를 지워도 남은 줄이 자기 값을 유지하도록 줄마다 번호를 붙인다.
  const [keys, setKeys] = useState(() => children.map((_, index) => index));
  const nextKey = Math.max(-1, ...keys) + 1;

  function add() {
    setKeys([...keys, nextKey]);
    onValueChange([...children, { bornOn: null }]);
  }

  function remove(index: number) {
    setKeys(keys.filter((_, i) => i !== index));
    const rest = children.filter((_, i) => i !== index);
    onValueChange(rest.length ? rest : undefined);
  }

  return (
    <div>
      <ChoiceGroup
        label="자녀가 있나요?"
        options={childrenOptions}
        value={!value ? '' : value.length ? ChildrenAnswer.SOME : ChildrenAnswer.NONE}
        onValueChange={(choice) => {
          if (choice === ChildrenAnswer.SOME) return add();
          setKeys([]);
          onValueChange(choice === ChildrenAnswer.NONE ? [] : undefined);
        }}
      />
      <AnimatePresence initial={false}>
        {children.map(({ bornOn }, index) => {
          const id = `child-${keys[index]}-born-on`;
          return (
            <RevealPanel key={keys[index]}>
              <div className="grid gap-1.5 pt-4">
                <Label htmlFor={id} className="text-[0.9375rem] font-semibold">
                  자녀 {index + 1} 출생 연월
                </Label>
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <MonthPicker
                      id={id}
                      label={`자녀 ${index + 1} 출생 연월`}
                      value={bornOn?.slice(0, 7).replace('-', '/') ?? ''}
                      onValueChange={(month) =>
                        onValueChange(
                          children.map((child, i) =>
                            i === index ? { bornOn: month.replace('/', '-') || null } : child,
                          ),
                        )
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    aria-label={`자녀 ${index + 1} 삭제`}
                    className="min-h-13 shrink-0 cursor-pointer rounded-xl px-4 text-sm font-semibold"
                    onClick={() => remove(index)}
                  >
                    삭제
                  </Button>
                </div>
              </div>
            </RevealPanel>
          );
        })}
      </AnimatePresence>
      <Reveal show={children.length > 0}>
        <div className="grid pt-4">
          <Button
            type="button"
            variant="secondary"
            className="min-h-12 cursor-pointer rounded-xl px-3 text-sm font-semibold"
            disabled={children.length >= maxChildren}
            onClick={add}
          >
            자녀 추가
          </Button>
        </div>
      </Reveal>
    </div>
  );
}
