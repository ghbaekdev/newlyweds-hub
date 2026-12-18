import { Fragment } from 'react';
import type { ReactNode } from 'react';

import type { HousingDocument } from '@/entities/housing-notices/lib/housingDocuments';
import { HousingBlockType, HousingSectionId } from '@/entities/housing-notices/model/housingDetail';
import type {
  HousingBlock,
  HousingDetail,
  HousingSource,
} from '@/entities/housing-notices/model/housingDetail';

import { AdPlacement } from '@/shared/lib/adPlacements';
import AdSlot from '@/shared/ui/AdSlot';
import ExpandableTable from '@/shared/ui/ExpandableTable';
import Table, {
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/Table';

import { middleAdIndex } from '../lib/middleAdIndex';

type Props = {
  detail: HousingDetail;
  documents: HousingDocument[];
  /** 핵심 요약과 본문 사이에 넣을 내용 */
  children?: ReactNode;
  /** "단지 개요" 섹션의 본문 아래에 넣을 내용. 예: 주택 위치 미리보기 */
  overviewExtra?: ReactNode;
};

export default function HousingDetailSections({
  detail,
  documents,
  children,
  overviewExtra,
}: Props) {
  const adIndex = middleAdIndex(detail.sections);
  return (
    <>
      <section
        id="detail-summary"
        className="border-hub-line scroll-mt-4 border-t pt-6"
        aria-labelledby="detail-summary-heading"
      >
        <h2 id="detail-summary-heading" className="text-xl font-bold tracking-tight">
          핵심 요약
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">
          {detail.summary.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
        <p className="text-hub-muted mt-3 text-sm">
          공고문을 바탕으로 AI가 정리했어요. 최종 조건은 공식 공고문에서 확인해 주세요.
        </p>
      </section>
      {children}
      {/* 넓은 화면에서는 왼쪽 목차(PageToc)가 대신한다. */}
      <nav aria-label="공고 상세 목차" className="border-hub-line border-t pt-5 lg:hidden">
        <ol className="flex flex-wrap gap-x-4 text-sm">
          {detail.sections.map(({ id, title }) => (
            <li key={id}>
              <a
                href={`#detail-${id}`}
                className="hub-source-link inline-flex min-h-11 items-center"
              >
                {title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {detail.sections.map(({ id, title, source, blocks }, index) => (
        <Fragment key={id}>
          <section
            id={`detail-${id}`}
            aria-labelledby={`detail-${id}-heading`}
            className="border-hub-line scroll-mt-4 border-t pt-6"
          >
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h2 id={`detail-${id}-heading`} className="text-xl font-bold tracking-tight">
                <span className="text-hub-muted mr-2 tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {title}
              </h2>
              <SourceLink source={source} documents={documents} />
            </div>
            <div className="mt-2 space-y-4">
              {blocks.map((block, blockIndex) => (
                <div key={blockIndex}>
                  <DetailBlock block={block} label={title} />
                  {block.source && !sameSource(block.source, source) && (
                    <SourceLink source={block.source} documents={documents} />
                  )}
                </div>
              ))}
            </div>
            {id === HousingSectionId.OVERVIEW && overviewExtra && (
              <div className="mt-4">{overviewExtra}</div>
            )}
          </section>
          {index === adIndex && (
            <AdSlot placement={AdPlacement.DETAIL_MIDDLE} className="min-[90rem]:hidden" />
          )}
        </Fragment>
      ))}
      {detail.unresolved.length > 0 && (
        <section
          id="detail-unresolved"
          className="border-hub-line scroll-mt-4 border-t pt-6"
          aria-labelledby="detail-unresolved-heading"
        >
          <h2 id="detail-unresolved-heading" className="text-xl font-bold tracking-tight">
            공고문에서 확인하지 못한 내용
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">
            {detail.unresolved.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

type DetailBlockProps = { block: HousingBlock; label: string };

function DetailBlock({ block, label }: DetailBlockProps) {
  switch (block.type) {
    case HousingBlockType.TEXT:
      return <p className="leading-relaxed whitespace-pre-line">{block.text}</p>;
    case HousingBlockType.LIST:
      return (
        <ul className="list-disc space-y-1.5 pl-5 leading-relaxed">
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );
    case HousingBlockType.STEPS:
      return (
        <ol className="space-y-3">
          {block.items.map(({ label: step, when, how }, index) => (
            <li key={index} className="border-hub-line border-l-2 pl-4">
              <p className="font-semibold">{step}</p>
              <p className="tabular-nums">{when}</p>
              {how && <p className="text-hub-muted text-sm leading-relaxed">{how}</p>}
            </li>
          ))}
        </ol>
      );
    case HousingBlockType.TABLE:
      return (
        <ExpandableTable rowCount={block.rows.length}>
          <div
            className="overflow-x-auto"
            role="region"
            aria-label={`${block.caption ?? label} 표`}
            tabIndex={0}
          >
            <Table className="w-full border-collapse text-left text-sm wrap-break-word">
              {block.caption && (
                <TableCaption className="pb-2 text-left font-semibold">
                  {block.caption}
                </TableCaption>
              )}
              <TableHeader className="bg-hub-soft">
                <TableRow>
                  {block.headers.map((header, index) => (
                    <TableHead key={index} scope="col" className="px-3 py-2 whitespace-nowrap">
                      {header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody className="divide-hub-line divide-y">
                {block.rows.map((row, rowIndex) => (
                  <TableRow key={rowIndex}>
                    {row.map((cell, index) => (
                      <TableCell key={index} className="min-w-20 px-3 py-2 align-top tabular-nums">
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </ExpandableTable>
      );
  }
}

type SourceLinkProps = { source: HousingSource; documents: HousingDocument[] };

/** 주소는 결과가 아니라 수집한 공고의 원문 목록에서 찾는다. */
function SourceLink({ source, documents }: SourceLinkProps) {
  const document = documents.find(({ documentHash }) => documentHash === source.documentHash);
  if (!document) return null;
  return (
    <a
      href={source.page ? `${document.url}#page=${source.page}` : document.url}
      target="_blank"
      rel="noreferrer"
      title={document.main ? undefined : document.title}
      className="hub-source-link inline-flex min-h-11 items-center text-sm"
    >
      {document.main ? '원문' : '별첨'} {source.page ? `p.${source.page}` : source.sheet}
    </a>
  );
}

function sameSource(a: HousingSource, b: HousingSource) {
  return a.documentHash === b.documentHash && a.page === b.page && a.sheet === b.sheet;
}
