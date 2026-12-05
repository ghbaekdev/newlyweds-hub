import { Search } from 'lucide-react';

import { cn } from '@/shared/lib/cn';

import Input from './Input';

type Props = {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
  placeholder?: string;
};

export default function CatalogSearch({
  label,
  value,
  onValueChange,
  className,
  placeholder = label,
}: Props) {
  return (
    <div className={cn('relative min-w-0', className)}>
      <Search
        size={19}
        aria-hidden="true"
        className="text-hub-accent pointer-events-none absolute inset-y-0 left-3.5 my-auto"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className="min-h-12 pl-10"
      />
    </div>
  );
}
