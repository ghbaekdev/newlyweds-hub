'use client';

import * as m from 'motion/react-m';
import { ArrowLeft, ChevronDown, RefreshCw } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useId, useState } from 'react';

import Button from '@/shared/ui/Button';
import CatalogSearch from '@/shared/ui/CatalogSearch';
import LoadError from '@/shared/ui/LoadError';
import LoadingSkeleton from '@/shared/ui/LoadingSkeleton';
import PageHeading from '@/shared/ui/PageHeading';
import Select, { SelectItem } from '@/shared/ui/Select';

import { useGov24Request } from '../model/useGov24Request';

type Hit = { field: string; keyword: string; snippet: string };
type Item = {
  id: string;
  name: string;
  org: string;
  orgType: string;
  field: string;
  supportType: string;
  target: string;
  content: string;
  deadline: string;
  url: string;
  views: number;
  keywords: string[];
  hits: Hit[];
};
type Result = {
  fetchedAt: string;
  totalCount: number;
  loadedCount: number;
  matchedCount: number;
  keywords: string[];
  stats: Record<'byKeyword' | 'byField' | 'byOrgType' | 'byServiceField', [string, number][]>;
  items: Item[];
};
type Detail = {
  detail: Record<string, string> | null;
  conditions: { ageFrom: unknown; ageTo: unknown; flags: { code: string; label: string }[] };
};

const LIST_URL = '/api/gov24/newlywed';

export default function BenefitsExplorer() {
  const { data, error, loading, retry } = useGov24Request<Result>(
    LIST_URL,
    `${LIST_URL}?refresh=1`,
  );
  const [keywordOverrides, setKeywordOverrides] = useState<Record<string, boolean>>({});
  const [orgType, setOrgType] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  const activeKeywords = new Set(
    data?.keywords.filter((keyword) => keywordOverrides[keyword] ?? keyword !== '결혼이민'),
  );
  const q = query.trim();
  const filtered =
    data?.items.filter(
      (item) =>
        item.keywords.some((keyword) => activeKeywords.has(keyword)) &&
        (!orgType || item.orgType === orgType) &&
        (!q || `${item.name} ${item.org} ${item.target}`.includes(q)),
    ) ?? [];

  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <Link
          href="/benefits"
          className="text-hub-accent -mt-2 mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline"
        >
          <ArrowLeft size={16} aria-hidden="true" /> 지원 혜택
        </Link>
        <PageHeading
          title="보조금24 원본 탐색"
          description="공공서비스 원본에서 서비스명, 지원 대상, 지원 내용을 키워드로 찾아보세요."
        >
          <Button
            onClick={retry}
            disabled={loading}
            variant="secondary"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-wait disabled:opacity-75"
          >
            <RefreshCw
              size={16}
              aria-hidden="true"
              className={loading ? 'motion-safe:animate-spin' : undefined}
            />
            {loading ? (data ? '목록 갱신 중…' : '목록 불러오는 중…') : 'API에서 새로 받기'}
          </Button>
        </PageHeading>

        {error && (
          <div className="mb-6">
            <LoadError
              message={
                data
                  ? '목록을 새로 받지 못했어요. 마지막으로 받은 결과를 표시하고 있어요.'
                  : '서비스 목록을 불러오지 못했어요.'
              }
              onRetry={retry}
            />
          </div>
        )}

        {loading && !data && (
          <div className="space-y-5">
            <LoadingSkeleton label="보조금24 서비스 목록을 불러오는 중이에요." variant="stats" />
            <LoadingSkeleton variant="page" />
          </div>
        )}

        {data && (
          <m.div
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <p role="status" className="sr-only">
              {loading
                ? '서비스 목록을 갱신하는 중이에요.'
                : !error
                  ? `검색 결과 ${filtered.length}건`
                  : ''}
            </p>
            <section
              aria-label="원본 서비스 검색"
              className="hub-panel mb-4 flex flex-wrap items-center gap-2 p-3 sm:p-4"
            >
              <CatalogSearch
                label="서비스명·기관·대상 검색"
                value={query}
                onValueChange={setQuery}
                placeholder="서비스명·기관·대상 검색 (예: 서울, 전세)"
                className="basis-full"
              />
              {data.stats.byKeyword.map(([k, n]) => {
                const on = activeKeywords.has(k);
                return (
                  <Button
                    key={k}
                    aria-pressed={on}
                    onClick={() => setKeywordOverrides((current) => ({ ...current, [k]: !on }))}
                    className={`min-h-11 rounded-full border px-3 py-1 text-sm ${
                      on
                        ? 'border-hub-accent bg-hub-accent text-white'
                        : 'border-hub-line text-hub-muted hover:bg-hub-row-hover bg-white'
                    }`}
                  >
                    {k} <span className="opacity-75">{n}</span>
                  </Button>
                );
              })}
              <Select aria-label="소관기관유형" value={orgType} onValueChange={setOrgType}>
                <SelectItem value="">소관기관유형 전체</SelectItem>
                {data.stats.byOrgType
                  .filter(([k]) => k !== '(없음)')
                  .map(([k]) => (
                    <SelectItem key={k} value={k}>
                      {k}
                    </SelectItem>
                  ))}
              </Select>
            </section>

            <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="전체 서비스" value={data.totalCount.toLocaleString()} />
              <Stat label="받은 건수" value={data.loadedCount.toLocaleString()} />
              <Stat label="키워드 매칭" value={data.matchedCount.toLocaleString()} />
              <Stat label="현재 필터" value={filtered.length.toLocaleString()} />
            </section>

            <details className="hub-panel mb-6 px-4">
              <summary className="text-hub-accent min-h-11 cursor-pointer py-3 text-sm font-semibold">
                매칭 통계 자세히
              </summary>
              <div className="grid gap-3 pb-4 sm:grid-cols-3">
                <Breakdown title="매칭 필드" rows={data.stats.byField} />
                <Breakdown title="소관기관유형" rows={data.stats.byOrgType} />
                <Breakdown title="서비스분야" rows={data.stats.byServiceField} />
              </div>
            </details>

            <section className="hub-panel" aria-labelledby="raw-results">
              <div className="hub-list-heading justify-between">
                <h2 id="raw-results">서비스 목록</h2>
                <p className="text-hub-muted text-xs font-medium tracking-normal">
                  캐시 시각 {new Date(data.fetchedAt).toLocaleString('ko-KR')} · 조회수 순
                </p>
              </div>
              <ul className="hub-results">
                {filtered.slice(0, 300).map((i) => (
                  <ServiceRow
                    key={i.id}
                    item={i}
                    open={open === i.id}
                    reduceMotion={Boolean(reduceMotion)}
                    onToggle={() => setOpen(open === i.id ? null : i.id)}
                  />
                ))}
                {filtered.length === 0 && (
                  <li className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <p className="text-hub-muted text-sm">조건에 맞는 서비스가 없습니다.</p>
                    <Button
                      type="button"
                      variant="reset"
                      onClick={() => {
                        setKeywordOverrides({});
                        setOrgType('');
                        setQuery('');
                      }}
                    >
                      조건 초기화
                    </Button>
                  </li>
                )}
              </ul>
            </section>
            {filtered.length > 300 && (
              <p className="text-hub-muted mt-2 text-xs">상위 300건만 표시합니다.</p>
            )}
          </m.div>
        )}
      </div>
    </main>
  );
}

function ServiceRow({
  item: i,
  open,
  onToggle,
  reduceMotion,
}: {
  item: Item;
  open: boolean;
  reduceMotion: boolean;
  onToggle: () => void;
}) {
  const panelId = useId();
  return (
    <li className="p-2 sm:p-3">
      <Button
        className="group hover:bg-hub-row-hover min-h-11 w-full cursor-pointer rounded-lg p-2 text-left"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
      >
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{i.name}</span>
          <span className="text-hub-muted text-xs">
            {i.org} · {i.orgType} · {i.field} · {i.supportType}
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className="text-hub-accent ml-auto self-center group-aria-expanded:rotate-180 motion-safe:transition-transform"
          />
        </span>
        <span className="mt-1 flex flex-wrap gap-1">
          {i.keywords.map((k) => (
            <span key={k} className="bg-hub-soft text-hub-accent rounded px-1.5 text-xs">
              {k}
            </span>
          ))}
        </span>
        <span className="text-hub-muted mt-2 grid gap-1 text-sm">
          {i.hits.slice(0, 2).map((h, idx) => (
            <span key={idx}>
              <span className="text-hub-muted mr-1 text-xs">[{h.field}]</span>
              <Highlight text={h.snippet} />
            </span>
          ))}
        </span>
      </Button>
      <div id={panelId} hidden={!open}>
        {open && (
          <m.div
            initial={reduceMotion ? false : { opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <ServiceDetail id={i.id} url={i.url} />
          </m.div>
        )}
      </div>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="hub-panel p-3 sm:p-4">
      <div className="text-hub-muted text-xs">{label}</div>
      <div className="text-hub-accent mt-1 text-xl font-bold tabular-nums">{value}</div>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <div className="border-hub-line rounded-xl border bg-white p-3 text-sm">
      <div className="text-hub-muted mb-2 text-xs">{title}</div>
      <ul className="space-y-0.5">
        {rows.slice(0, 6).map(([k, n]) => (
          <li key={k} className="flex justify-between gap-2">
            <span className="truncate">{k}</span>
            <span className="text-zinc-500 tabular-nums">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const HL = /(신혼|예비\s?(?:부부|신랑|신부)|혼인|결혼)/g;
function Highlight({ text }: { text: string }) {
  return (
    <>
      {text.split(HL).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded bg-yellow-200 px-0.5">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

const DETAIL_FIELDS = [
  '서비스목적',
  '지원대상',
  '선정기준',
  '지원내용',
  '신청방법',
  '신청기한',
  '구비서류',
  '접수기관명',
  '문의처',
];

function ServiceDetail({ id, url }: { id: string; url: string }) {
  const reduceMotion = useReducedMotion();
  const {
    data: d,
    error,
    retry,
  } = useGov24Request<Detail>(`/api/gov24/service/${encodeURIComponent(id)}`);

  if (error)
    return (
      <div className="mt-3">
        <LoadError message="서비스 상세를 불러오지 못했어요." onRetry={retry} />
      </div>
    );
  if (!d) return <LoadingSkeleton className="mt-3" label="서비스 상세를 불러오는 중이에요." />;

  const { conditions } = d;
  return (
    <m.div
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      className="bg-hub-row-hover mt-3 space-y-3 rounded-md p-3 text-sm"
    >
      <div>
        <div className="text-hub-muted mb-1 text-xs font-medium">지원조건 (supportConditions)</div>
        <div className="flex flex-wrap gap-1">
          {(conditions.ageFrom != null || conditions.ageTo != null) && (
            <span className="border-hub-line rounded border px-1.5 text-xs">
              연령 {String(conditions.ageFrom ?? '')}~{String(conditions.ageTo ?? '')}
            </span>
          )}
          {conditions.flags.map((f) => (
            <span
              key={f.code}
              className="border-hub-line rounded border px-1.5 text-xs"
              title={f.code}
            >
              {f.label}
            </span>
          ))}
          {conditions.flags.length === 0 && (
            <span className="text-hub-muted text-xs">표시된 조건 없음</span>
          )}
        </div>
      </div>
      {d.detail &&
        DETAIL_FIELDS.filter((f) => d.detail?.[f]).map((f) => (
          <div key={f}>
            <div className="text-hub-muted text-xs font-medium">{f}</div>
            <p className="whitespace-pre-line">
              <Highlight text={d.detail![f]} />
            </p>
          </div>
        ))}
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="text-hub-accent inline-block text-xs underline"
        >
          보조금24에서 보기
        </a>
      )}
    </m.div>
  );
}
