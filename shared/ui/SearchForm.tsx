'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

import { parseSearchQuery } from '@/shared/lib/parseSearchQuery';

import Button from './Button';
import Input from './Input';

type Destination = { href: string; title: string; label: string };
type Props = {
  destinations: readonly [Destination, ...Destination[]];
  query?: string;
  className?: string;
};

export default function SearchForm({ destinations, query = '', className }: Props) {
  const router = useRouter();
  const [destination, setDestination] = useState(destinations[0]);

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
      <div className="border-hub-control flex min-w-0 border bg-white">
        <div className="relative min-w-0 flex-1">
          <Search
            size={20}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3.5 my-auto"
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
            className="h-full min-h-12 w-full px-3 pl-10 focus-visible:-outline-offset-2"
          />
        </div>
        <Button
          type="submit"
          variant="primary"
          className="min-h-12 cursor-pointer px-5 font-bold sm:px-8"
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
