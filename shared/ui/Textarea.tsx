import type { ComponentProps } from 'react';

import { cn } from '@/shared/lib/cn';

export default function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'hub-field focus-visible:outline-ring py-2.5 leading-relaxed focus-visible:outline-2 focus-visible:outline-offset-2',
        className,
      )}
      {...props}
    />
  );
}
