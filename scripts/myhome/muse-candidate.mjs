import { isDeepStrictEqual } from 'node:util';

import { checkFields, schemaFor } from './extract-matching.mjs';
import { structuredMatchingFields } from './structured-matching.mjs';

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const requestedFields = (notice) =>
  Object.keys(structuredMatchingFields).filter(
    (field) => field !== (notice.kind.endsWith('분양') ? 'rentTerms' : 'saleTerms'),
  );

export function createMuseJob(notice, version) {
  const fields = requestedFields(notice);
  const { properties } = schemaFor({ fields: Object.fromEntries(fields.map((key) => [key, []])) });
  const fieldSchemas = Object.fromEntries(
    fields.map((key) => {
      const { items } = properties[key];
      return [
        key,
        {
          type: 'array',
          items: {
            ...items,
            properties: {
              ...items.properties,
              routeIds: { type: 'array', maxItems: 0 },
              documentHash: { type: 'string', pattern: '^[a-f0-9]{64}$' },
            },
            required: [...items.required, 'documentHash'],
          },
        },
      ];
    }),
  );
  return {
    slug: notice.slug,
    title: notice.title,
    version,
    documents: [
      { title: notice.title, pdfUrl: notice.pdfUrl, pdfHash: notice.pdfHash },
      ...(notice.pdfAnnexes ?? []).filter(({ title }) => title !== '정정 전 공식 공고문'),
    ].map(({ title, pdfUrl, pdfHash, format = 'pdf' }) => ({
      title,
      url: pdfUrl,
      documentHash: pdfHash,
      format,
    })),
    resultSchema: {
      type: 'object',
      properties: {
        slug: { const: notice.slug },
        version: { const: version },
        fields: {
          type: 'object',
          properties: fieldSchemas,
          required: fields,
          additionalProperties: false,
        },
        unresolved: {
          type: 'array',
          items: {
            type: 'object',
            properties: { field: { enum: fields }, reason: { type: 'string', minLength: 1 } },
            required: ['field', 'reason'],
            additionalProperties: false,
          },
        },
      },
      required: ['slug', 'version', 'fields', 'unresolved'],
      additionalProperties: false,
    },
  };
}

export function checkMuseCandidate(job, notice, version, artifact) {
  if (
    !isRecord(artifact) ||
    artifact.slug !== job.slug ||
    !isDeepStrictEqual(artifact.version, version)
  )
    throw new Error('Muse 결과의 공고 ID 또는 문서 버전이 달라요.');
  const requested = requestedFields(notice);
  if (
    !isRecord(artifact.fields) ||
    !Object.keys(artifact.fields).every((name) => requested.includes(name)) ||
    !Array.isArray(artifact.unresolved) ||
    !artifact.unresolved.every(
      (item) =>
        requested.includes(item?.field) && typeof item.reason === 'string' && item.reason.trim(),
    )
  )
    throw new Error('Muse 결과에 공고 추출 항목과 보류 사유가 필요해요.');

  const sources = new Map(
    job.input.sources
      .filter(({ format }) => format !== 'xlsx')
      .map((source) => [source.pdfHash, source]),
  );
  const absent = {};
  const raw = { unresolved: [] };
  for (const field of Object.keys(job.input.fields)) {
    if (!Array.isArray(artifact.fields[field])) {
      absent[field] = { reason: 'Muse 결과에 요청한 항목 배열이 없어요.' };
      raw[field] = [];
      continue;
    }
    raw[field] = artifact.fields[field].map((row) => {
      if (!isRecord(row) || !Array.isArray(row.routeIds) || row.routeIds.length) return null;
      const { documentHash, ...claim } = row;
      const source = sources.get(documentHash);
      if (!source || !Number.isSafeInteger(row.page) || row.page < 1) return null;
      const page = source.firstPage + row.page - 1;
      return page <= source.lastPage ? { ...claim, page } : null;
    });
  }
  const result = checkFields(job.input, raw, {
    allowEmpty: true,
    allowUnscoped: true,
    preserveStageEvidence: true,
  });
  result.output.unresolved = artifact.unresolved;
  const rejectedRows = Object.fromEntries(
    Object.entries(job.input.fields).map(([field]) => [
      field,
      raw[field].length - (result.output[field]?.length ?? 0),
    ]),
  );
  return {
    ...result,
    rejected: { ...result.rejected, ...absent },
    run: { model: 'muse', rejectedRows },
  };
}
