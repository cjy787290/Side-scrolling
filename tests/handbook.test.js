import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuest, getDialogue, completeDialogue } from '../src/quest.js';
import { arriveAtExit, CLASSROOM_EXIT } from '../src/exit.js';
import { getCollectibles, hasHandbookUpdate } from '../src/handbook.js';

const finish = (quest, npc) => completeDialogue(quest, getDialogue(npc, quest));

test('collectible cards reflect actual rewards and never grant items by viewing them', () => {
  const initial = createQuest();
  assert.deepEqual(getCollectibles(initial).map(item => item.owned), [false, false, false]);
  const registered = finish(initial, 'liliana');
  assert.deepEqual(getCollectibles(registered).map(item => item.owned), [false, false, false]);
  const rewarded = finish(registered, 'bear');
  assert.deepEqual(getCollectibles(rewarded).map(item => item.owned), [true, true, false]);
  assert.deepEqual(initial, createQuest());
});

test('completed tasks and newly assigned objectives each create a handbook update', () => {
  const initial = createQuest();
  const partner = finish(initial, 'liliana');
  const bear = finish(partner, 'bear');
  const door = arriveAtExit(bear, CLASSROOM_EXIT.x);
  assert.equal(hasHandbookUpdate(initial, partner), true);
  assert.equal(hasHandbookUpdate(partner, bear), true);
  assert.equal(hasHandbookUpdate(bear, door), true);
});

test('early, abandoned and repeated conversations or UI refreshes do not re-alert', () => {
  const initial = createQuest();
  assert.equal(hasHandbookUpdate(initial, finish(initial, 'bear')), false);
  getDialogue('liliana', initial); // opened but not committed
  assert.equal(hasHandbookUpdate(initial, { ...initial }), false);
  const partner = finish(initial, 'liliana');
  assert.equal(hasHandbookUpdate(partner, finish(partner, 'liliana')), false);
  const bear = finish(partner, 'bear');
  assert.equal(hasHandbookUpdate(bear, finish(bear, 'bear')), false);
});

test('new items trigger updates even without a quest-stage change', () => {
  const initial = createQuest();
  const book = { ...initial, hasSpellbook: true };
  const badge = { ...book, rewardClaimed: true };
  assert.equal(hasHandbookUpdate(initial, book), true);
  assert.equal(hasHandbookUpdate(book, badge), true);
  assert.equal(hasHandbookUpdate(badge, { ...badge }), false);
});
