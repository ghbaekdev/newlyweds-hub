import assert from 'node:assert/strict';
import test from 'node:test';

import { BenefitViewer } from '../model/benefitViewer.ts';
import { toBenefitViewer } from './toBenefitViewer.ts';

test('picks the viewer state in order of precedence', () => {
  const view = (signedIn, withdrawalPending, profile) =>
    toBenefitViewer({ signedIn, withdrawalPending, profile });
  assert.equal(view(true, true, {}), BenefitViewer.UNAVAILABLE);
  assert.equal(view(false, false, null), BenefitViewer.GUEST);
  assert.equal(view(true, false, {}), BenefitViewer.READY);
  assert.equal(view(true, false, undefined), BenefitViewer.PROFILE_ERROR);
  assert.equal(view(true, false, null), BenefitViewer.NEEDS_PROFILE);
});
