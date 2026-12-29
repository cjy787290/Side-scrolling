import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS_LOCATIONS, getCampusDestination, isLocationOpen, navigateCampus, restoreCampusLocation } from '../src/campus.js';
import { createQuest, restoreQuest } from '../src/quest.js';
import { CLASSROOM_EXIT, canLeaveClassroom } from '../src/exit.js';

test('the freshman classroom returns to the original scene and only two destinations are open', () => {
  assert.deepEqual(CAMPUS_LOCATIONS.map(item => item.name), ['新生教室', '首席賢者塔樓', '魔導師互助公會', '魔法師調度處', '星象運算室']);
  assert.deepEqual(CAMPUS_LOCATIONS.filter(item => isLocationOpen(item.id)).map(item => item.id), ['freshman', 'dispatch']);
  assert.equal(getCampusDestination('freshman'), 'classroom');
  assert.equal(getCampusDestination('dispatch'), 'dispatch');
  for (const id of ['sage', 'guild', 'observatory', 'unknown']) assert.equal(getCampusDestination(id), null);
  assert.equal(isLocationOpen('unknown'), false);
});

test('directional navigation can reach every destination including locked ones', () => {
  const visited = new Set(['dispatch']);
  const queue = ['dispatch'];
  while (queue.length) {
    const id = queue.shift();
    for (const direction of ['left', 'right', 'up', 'down']) {
      const next = navigateCampus(id, direction);
      assert.ok(CAMPUS_LOCATIONS.some(location => location.id === next));
      if (!visited.has(next)) { visited.add(next); queue.push(next); }
    }
  }
  assert.equal(visited.size, 5);
  assert.equal(navigateCampus('dispatch', 'left'), 'observatory');
  assert.equal(navigateCampus('dispatch', 'up'), 'guild');
});

test('the door requires completed NPC progress and real proximity', () => {
  assert.equal(canLeaveClassroom(createQuest(), CLASSROOM_EXIT.x), false);
  assert.equal(canLeaveClassroom(restoreQuest({ stage: 'book' }), CLASSROOM_EXIT.x), false);
  for (const stage of ['exit', 'complete']) {
    const quest = restoreQuest({ stage });
    assert.equal(canLeaveClassroom(quest, CLASSROOM_EXIT.x), true);
    assert.equal(canLeaveClassroom(quest, CLASSROOM_EXIT.x + CLASSROOM_EXIT.range + 1), false);
    assert.equal(canLeaveClassroom(quest, NaN), false);
  }
});

test('saved locations cannot bypass the introductory lesson', () => {
  for (const location of ['campus', 'dispatch', 'sage', 'unknown']) {
    assert.equal(restoreCampusLocation({ location }, createQuest()), 'classroom');
  }
  const completed = restoreQuest({ stage: 'complete' });
  assert.equal(restoreCampusLocation({ location: 'dispatch' }, completed), 'dispatch');
  assert.equal(restoreCampusLocation({ location: 'campus' }, completed), 'campus');
  assert.equal(restoreCampusLocation({ location: 'sage' }, completed), 'classroom');
});
