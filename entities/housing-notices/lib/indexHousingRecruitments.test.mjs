import assert from 'node:assert/strict';
import test from 'node:test';

test('old detail addresses, source aliases and the stable saved ID resolve to the latest recruitment', async () => {
  const { indexHousingRecruitments } = await import('./indexHousingRecruitments.ts');
  const latest = { slug: 'lh-3', recruitmentId: 'rent-1', aliases: [{ slug: 'sh-7' }] };
  const separate = { slug: 'lh-4' };
  const bySlug = indexHousingRecruitments([
    { slug: 'rent-1', duplicateOf: 'lh-2', aliases: [{ slug: 'sh-1' }] },
    { slug: 'lh-2', duplicateOf: 'lh-3' },
    latest,
    separate,
    { slug: 'lh-5', duplicateOf: 'lh-6' },
    { slug: 'lh-6', duplicateOf: 'lh-5' },
  ]);
  for (const slug of ['rent-1', 'lh-2', 'sh-1', 'sh-7', 'lh-3']) {
    assert.equal(bySlug.get(slug), latest);
  }
  assert.equal(bySlug.get('lh-4'), separate);
  assert.equal(bySlug.get('lh-5'), undefined);
});
