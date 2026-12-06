'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

import { cn } from '@/shared/lib/cn';
import { parseSearchQuery } from '@/shared/lib/parseSearchQuery';

import Button from './Button';
import Input from './Input';

type Destination = { href: string; title: string; label: string };
type Props = {
  destinations: readonly [Destination, ...Destination[]];
  query?: string;
  className?: string;
  appearance?: 'default' | 'soft';
};

export default function SearchForm({
  destinations,
  query = '',
  className,
  appearance = 'default',
}: Props) {
  const router = useRouter();
  const [destination, setDestination] = useState(destinations[0]);
  const soft = appearance === 'soft';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = parseSearchQuery(String(new FormData(event.currentTarget).get('q') ?? ''));
    navigate(term);
  }

  function navigate(term: string) {
    const params =
      window.location.pathname === destination.href
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    if (term) params.set('q', term);
    else params.delete('q');
    router.push(params.size ? `${destination.href}?${params}` : destination.href);
  }

  return (
    <form action={destination.href} onSubmit={submit} className={className} role="search">
      {destinations.length > 1 && (
        <fieldset className="mb-3 flex gap-5">
          <legend className="sr-only">검색 대상</legend>
          {destinations.map((item) => (
            <label key={item.href} className="cursor-pointer">
              <input
                type="radio"
                name="destination"
                checked={item.href === destination.href}
                onChange={() => setDestination(item)}
                className="peer sr-only"
              />
              <span className="peer-checked:border-hub-accent peer-checked:text-hub-accent peer-focus-visible:outline-ring inline-flex min-h-11 items-center border-b-2 border-transparent font-bold peer-focus-visible:outline-2">
                {item.title}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div
        className={cn(
          'flex min-w-0',
          soft ? 'gap-2' : 'border-hub-control rounded-md border bg-white',
        )}
      >
        <div
          className={cn(
            'relative min-w-0 flex-1',
            soft &&
              'bg-hub-filter-surface focus-within:outline-hub-filter-blue rounded-lg focus-within:outline-2 focus-within:outline-offset-2',
          )}
        >
          <Search
            size={20}
            aria-hidden="true"
            className="text-hub-muted pointer-events-none absolute inset-y-0 left-3.5 my-auto"
          />
          <Input
            onKeyDown={(event) => {
              if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
            }}
            key={query}
            appearance="custom"
            type="search"
            name="q"
            defaultValue={query}
            aria-label={destination.label}
            placeholder={destination.label}
            className={cn(
              'h-full min-h-12 w-full px-3 pl-10 focus-visible:-outline-offset-2',
              soft && 'placeholder:text-hub-muted focus-visible:outline-none',
            )}
          />
        </div>
        <Button
          type="submit"
          variant={soft ? 'default' : 'primary'}
          className={cn(
            'min-h-12 cursor-pointer font-semibold',
            soft
              ? 'bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover rounded-lg px-4 sm:px-6'
              : 'rounded-r-[5px] px-5 sm:px-7',
          )}
        >
          검색
        </Button>
      </div>
      {query && (
        <Button type="button" variant="reset" onClick={() => navigate('')}>
          검색어 지우기
        </Button>
      )}
    </form>
  );
}
