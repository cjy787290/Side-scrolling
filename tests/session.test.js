import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaySession } from '../src/session.js';
import { createQuest, completeDialogue, getDialogue, getChecklist } from '../src/quest.js';
import { isExitUnlocked } from '../src/exit.js';

test('launching a new lesson ignores completed saves from every earlier version', () => {
  for (const version of [1, 2]) {
    for (const stage of ['book', 'return', 'exit', 'complete']) {
      const saved = { version, quest: { stage, hasSpellbook: true, rewardClaimed: true }, x: 250 };
      const before = structuredClone(saved);
      const session = createPlaySession(saved);
      assert.deepEqual(session, { quest: createQuest(), x: 480 });
      assert.deepEqual(getChecklist(session.quest).map(step => step.done), [false, false, false]);
      assert.equal(isExitUnlocked(session.quest), false);
      assert.deepEqual(saved, before, 'preparing the intro must not overwrite the existing save');
    }
  }
});

test('new lesson checks and door unlock only after ordered, completed conversations', () => {
  let { quest } = createPlaySession({ version: 2, quest: { stage: 'exit' }, x: 250 });
  quest = completeDialogue(quest, getDialogue('bear', quest));
  assert.deepEqual(getChecklist(quest).map(step => step.done), [false, false, false]);
  assert.equal(isExitUnlocked(quest), false);
  quest = completeDialogue(quest, getDialogue('liliana', quest));
  assert.deepEqual(getChecklist(quest).map(step => step.done), [true, false, false]);
  assert.equal(isExitUnlocked(quest), false);
  quest = completeDialogue(quest, getDialogue('bear', quest));
  assert.deepEqual(getChecklist(quest).map(step => step.done), [true, true, false]);
  assert.equal(isExitUnlocked(quest), true);
});

test('only explicit resume restores saved progress and player position', () => {
  const saved = { version: 2, quest: { stage: 'book' }, x: 2000 };
  assert.deepEqual(createPlaySession(saved, true), {
    quest: { stage: 'book', hasSpellbook: false, rewardClaimed: false }, x: 2000,
  });
  assert.equal(createPlaySession({ version: 2, quest: { stage: 'exit' }, x: 250 }, true).quest.stage, 'exit');
  assert.deepEqual(createPlaySession(null, true), { quest: createQuest(), x: 480 });
  assert.equal(createPlaySession({ ...saved, x: Infinity }, true).x, 480);
});
