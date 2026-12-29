import test from 'node:test';
import assert from 'node:assert/strict';
import { DISPATCH_WORLD, DISPATCH_SPAWN, DISPATCH_EXIT, canLeaveDispatch, createDispatchQuest, restoreDispatchQuest, assignDispatchQuest, getDispatchChecklist, getReceptionDialogue, completeReceptionDialogue } from '../src/dispatch.js';
import { createQuest, restoreQuest, getChecklist } from '../src/quest.js';
import { getCollectibles, hasHandbookUpdate } from '../src/handbook.js';

test('office arrival is inside the room beside the right door; Q exit requires approaching it', () => {
  assert.ok(DISPATCH_SPAWN < DISPATCH_EXIT.x && DISPATCH_SPAWN > DISPATCH_WORLD.width / 2);
  assert.ok(DISPATCH_SPAWN < DISPATCH_WORLD.width - 140);
  assert.equal(canLeaveDispatch(DISPATCH_SPAWN), false);
  assert.equal(canLeaveDispatch(DISPATCH_EXIT.x - DISPATCH_EXIT.range), true);
  assert.equal(canLeaveDispatch(DISPATCH_EXIT.x + DISPATCH_EXIT.range), true);
  assert.equal(canLeaveDispatch(DISPATCH_EXIT.x - DISPATCH_EXIT.range - .1), false);
  assert.equal(canLeaveDispatch(550), false, 'Q at the reception desk must not leave the office');
  assert.equal(canLeaveDispatch(Number.NaN), false);
});

test('first arrival assigns the counter task once without granting its future handbook', () => {
  const initial = createDispatchQuest();
  assert.deepEqual(getDispatchChecklist(initial), []);
  const assigned = assignDispatchQuest(initial);
  assert.equal(initial.assigned, false);
  assert.deepEqual(getDispatchChecklist(assigned), [{ title: '跟櫃台人員說話', description: '取得見習魔法師手冊', done: false }]);
  assert.strictEqual(assignDispatchQuest(assigned), assigned);
  const lesson = restoreQuest({ stage: 'complete' });
  assert.deepEqual(getChecklist(lesson, assigned).map(step => step.done), [true, true, true, false]);
  assert.equal(getCollectibles(lesson, assigned).find(item => item.id === 'apprentice-handbook').owned, false);
  assert.equal(hasHandbookUpdate(lesson, lesson, initial, assigned), true);
  assert.equal(hasHandbookUpdate(lesson, lesson, assigned, assignDispatchQuest(assigned)), false);
});

test('only finishing the assigned reception conversation grants the handbook once', () => {
  const lesson = restoreQuest({ stage: 'complete' });
  const unassigned = createDispatchQuest();
  const early = getReceptionDialogue(unassigned);
  const assigned = assignDispatchQuest(unassigned);
  assert.strictEqual(completeReceptionDialogue(assigned, early), assigned);
  const conversation = getReceptionDialogue(assigned);
  assert.equal(conversation.lines.length, 4);
  assert.equal(conversation.lines[0].speaker, '瑪均');
  assert.equal(assigned.hasHandbook, false, 'opening or abandoning a conversation does not change progress');
  const completed = completeReceptionDialogue(assigned, conversation);
  assert.equal(assigned.hasHandbook, false);
  assert.equal(completed.hasHandbook, true);
  assert.deepEqual(getChecklist(lesson, completed).map(step => step.done), [true, true, true, true]);
  assert.equal(getCollectibles(lesson, completed).filter(item => item.owned).length, 3);
  assert.equal(hasHandbookUpdate(lesson, lesson, assigned, completed), true);
  assert.strictEqual(completeReceptionDialogue(completed, conversation), completed);
  const repeat = getReceptionDialogue(completed);
  assert.equal(repeat.reward, undefined);
  assert.strictEqual(completeReceptionDialogue(completed, repeat), completed);
  assert.equal(hasHandbookUpdate(lesson, lesson, completed, completed), false);
  assert.deepEqual(restoreDispatchQuest(completed, lesson), completed);
});

test('restoring old saves neither invents a dispatch assignment nor bypasses classroom progress', () => {
  assert.deepEqual(restoreDispatchQuest(undefined, restoreQuest({ stage: 'complete' })), createDispatchQuest());
  assert.deepEqual(restoreDispatchQuest({ assigned: true, hasHandbook: true }, createQuest()), createDispatchQuest());
  assert.deepEqual(restoreDispatchQuest({ assigned: false, hasHandbook: true }, restoreQuest({ stage: 'complete' })), createDispatchQuest());
  const assigned = { assigned: true, hasHandbook: false };
  assert.deepEqual(restoreDispatchQuest(assigned, restoreQuest({ stage: 'complete' })), assigned);
});
