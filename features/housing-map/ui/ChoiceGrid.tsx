import { cn } from '@/shared/lib/cn';

type Props = {
  options: { value: string; label: string; sub?: string }[];
  isPressed: (value: string) => boolean;
  onPress: (value: string) => void;
  /** grid-cols-* 클래스 */
  columns: string;
  /** 칸을 떨어뜨린 버튼으로 둔다. */
  separated?: boolean;
  /** 바깥 테두리 없이 다른 상자 안에 들어간다. */
  flush?: boolean;
};

/** 칸을 붙인 선택 격자. 고른 칸은 진한 테두리다. */
export default function ChoiceGrid({
  options,
  isPressed,
  onPress,
  columns,
  separated,
  flush,
}: Props) {
  return (
    <div
      className={cn(
        'grid',
        columns,
        separated ? 'gap-2' : !flush && 'border-hub-line overflow-hidden rounded-[10px] border',
      )}
    >
      {options.map(({ value, label, sub }) => {
        const pressed = isPressed(value);
        // 고른 게 없다는 뜻인 '전체'는 굵게만 두고, 파란색은 실제로 고른 값에만 쓴다.
        const picked = pressed && value !== '';
        return (
          <button
            key={value || 'all'}
            type="button"
            aria-pressed={pressed}
            data-picked={picked || undefined}
            onClick={() => onPress(value)}
            className={cn(
              'group focus-visible:outline-ring hover:bg-hub-row-hover grid min-h-12 cursor-pointer place-content-center gap-px px-1 py-1.5 text-center text-sm leading-tight font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:font-bold',
              'data-picked:bg-hub-filter-blue-surface data-picked:text-hub-filter-blue',
              separated
                ? 'border-hub-line data-picked:border-hub-accent rounded-[10px] border data-picked:shadow-[inset_0_0_0_1px_var(--color-hub-accent)]'
                : 'relative shadow-[inset_-1px_-1px_0_var(--color-hub-line)] data-picked:z-10 data-picked:rounded-[9px] data-picked:shadow-[inset_0_0_0_2px_var(--color-hub-accent)]',
            )}
          >
            <span className="break-keep">{label}</span>
            {sub && (
              <span className="text-hub-muted group-data-picked:text-hub-filter-blue text-[11px] font-medium">
                {sub}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
