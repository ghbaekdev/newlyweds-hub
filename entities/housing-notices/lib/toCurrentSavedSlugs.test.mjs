import assert from 'node:assert/strict';
import test from 'node:test';

import { toCurrentSavedSlugs } from './toCurrentSavedSlugs.ts';

test('maps saved recruitment slugs to the current notice and keeps unknown ones', () => {
  const notices = [{ slug: 'old', duplicateOf: 'new' }, { slug: 'new' }];
  assert.deepEqual(
    toCurrentSavedSlugs(notices, [{ notice_slug: 'old' }, { notice_slug: 'gone' }]),
    ['new', 'gone'],
  );
});
