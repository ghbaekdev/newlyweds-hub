import assert from 'node:assert/strict';
import test from 'node:test';

import { noticeSyncStatus } from './noticeSyncStatus.ts';

test('reports a finished run by its conclusion', () => {
  assert.equal(noticeSyncStatus({ status: 'completed', conclusion: 'success' }), 'succeeded');
  for (const conclusion of ['failure', 'cancelled', 'timed_out', null])
    assert.equal(noticeSyncStatus({ status: 'completed', conclusion }), 'failed');
});

test('treats every unfinished state as running', () => {
  for (const status of ['queued', 'in_progress', 'waiting', 'pending', 'requested'])
    assert.equal(noticeSyncStatus({ status, conclusion: null }), 'running');
});

test('does not wait for a run that never existed', () => {
  assert.equal(noticeSyncStatus(undefined), 'failed');
});
