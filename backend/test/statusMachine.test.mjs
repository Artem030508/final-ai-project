import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransition } from '../src/services/statusMachine.js';

test('allows valid transitions', () => {
  assert.equal(canTransition('created', 'confirmed'), true);
  assert.equal(canTransition('created', 'cancelled'), true);
  assert.equal(canTransition('confirmed', 'in_progress'), true);
  assert.equal(canTransition('confirmed', 'cancelled'), true);
  assert.equal(canTransition('in_progress', 'completed'), true);
  assert.equal(canTransition('in_progress', 'cancelled'), true);
});

test('rejects invalid transitions', () => {
  assert.equal(canTransition('created', 'completed'), false);
  assert.equal(canTransition('confirmed', 'created'), false);
  assert.equal(canTransition('completed', 'cancelled'), false);
  assert.equal(canTransition('cancelled', 'confirmed'), false);
  assert.equal(canTransition('unknown', 'confirmed'), false);
});
