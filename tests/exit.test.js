import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuest, completeDialogue, getDialogue } from '../src/quest.js';
import { CLASSROOM_EXIT, isExitUnlocked, exitProximity, arriveAtExit } from '../src/exit.js';

const finish = (quest, npcId) => completeDialogue(quest, getDialogue(npcId, quest));

test('the door guide unlocks only after both NPC conversations are finished', () => {
  const initial = createQuest();
  const partner = finish(initial, 'liliana');
  const supplied = finish(partner, 'bear');
  assert.equal(isExitUnlocked(initial), false);
  assert.equal(isExitUnlocked(partner), false);
  assert.equal(isExitUnlocked(supplied), true);
  assert.strictEqual(arriveAtExit(initial, CLASSROOM_EXIT.x), initial);
  assert.strictEqual(arriveAtExit(partner, CLASSROOM_EXIT.x), partner);
  assert.equal(exitProximity(CLASSROOM_EXIT.x, false).near, false);
});

test('exit proximity includes both boundaries and never marks a distant character as arrived', () => {
  const { x, range } = CLASSROOM_EXIT;
  assert.equal(exitProximity(x - range, true).near, true);
  assert.equal(exitProximity(x + range, true).near, true);
  assert.equal(exitProximity(x + range + 0.01, true).near, false);
  assert.equal(exitProximity(x - range - 0.01, true).near, false);
  assert.equal(exitProximity(Number.NaN, true).near, false);
});

test('the guide points toward the actual wooden door from either side', () => {
  assert.equal(exitProximity(CLASSROOM_EXIT.x + 600, true).direction, -1);
  assert.equal(exitProximity(CLASSROOM_EXIT.x - 60, true).direction, 1);
  assert.equal(exitProximity(CLASSROOM_EXIT.x, true).direction, 0);
});

test('arriving completes the final step once and keeps rewards intact', () => {
  const quest = finish(finish(createQuest(), 'liliana'), 'bear');
  const before = structuredClone(quest);
  assert.strictEqual(arriveAtExit(quest, CLASSROOM_EXIT.x + CLASSROOM_EXIT.range + 1), quest);
  const arrived = arriveAtExit(quest, CLASSROOM_EXIT.x);
  assert.equal(arrived.stage, 'complete');
  assert.equal(arrived.hasSpellbook, true);
  assert.equal(arrived.rewardClaimed, true);
  assert.deepEqual(quest, before);
  assert.strictEqual(arriveAtExit(arrived, CLASSROOM_EXIT.x), arrived);
});
