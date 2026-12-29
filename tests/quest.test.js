import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuest, restoreQuest, getChecklist, getDialogue, completeDialogue, getObjective, getNearestNpc, movePlayer } from '../src/quest.js';
import { arriveAtExit, CLASSROOM_EXIT } from '../src/exit.js';

const finish = (quest, npcId) => completeDialogue(quest, getDialogue(npcId, quest));

test('the lesson progresses through partner, bear and door without a second partner visit', () => {
  const initial = createQuest();
  assert.deepEqual(initial, { stage: 'meet', hasSpellbook: false, rewardClaimed: false });
  assert.deepEqual(getObjective(initial), {
    title: '入學第一課', description: '向資深夥伴莉莉亞娜報到', target: 'liliana', step: 1, complete: false,
  });

  const registered = finish(initial, 'liliana');
  assert.equal(registered.stage, 'book');
  assert.equal(initial.stage, 'meet', 'progress must not mutate previous snapshots');
  assert.equal(getObjective(registered).target, 'bear');
  assert.equal(getObjective(registered).step, 2);

  const bookDialogue = getDialogue('bear', registered);
  assert.equal(bookDialogue.reward.id, 'spellbook');
  const withBook = completeDialogue(registered, bookDialogue);
  assert.equal(withBook.stage, 'exit');
  assert.equal(withBook.hasSpellbook, true);
  assert.equal(withBook.rewardClaimed, true);
  assert.equal(getObjective(withBook).target, 'exit');
  assert.equal(getObjective(withBook).step, 3);
  assert.strictEqual(completeDialogue(withBook, bookDialogue), withBook, 'old reward cannot be claimed twice');
  assert.equal(getDialogue('bear', withBook).reward, undefined);
  assert.strictEqual(finish(withBook, 'bear'), withBook);

  assert.strictEqual(finish(withBook, 'liliana'), withBook, 'returning to the partner is optional');
  const completed = arriveAtExit(withBook, CLASSROOM_EXIT.x);
  assert.deepEqual(completed, { stage: 'complete', hasSpellbook: true, rewardClaimed: true });
  assert.equal(getObjective(completed).complete, true);
  assert.equal(getObjective(completed).target, null);
  assert.strictEqual(arriveAtExit(completed, CLASSROOM_EXIT.x), completed);
  for (const npcId of ['liliana', 'bear']) {
    assert.equal(getDialogue(npcId, completed).reward, undefined);
    assert.strictEqual(finish(completed, npcId), completed);
  }
});

test('visiting the bear early or revisiting the teacher cannot skip the book', () => {
  const initial = createQuest();
  const early = getDialogue('bear', initial);
  assert.equal(early.nextStage, undefined);
  assert.deepEqual(early.lines, [{ speaker: '領領熊', text: '先去找你的資深夥伴唷~' }]);
  assert.equal(early.reward, undefined);
  assert.strictEqual(completeDialogue(initial, early), initial);
  const registered = finish(initial, 'liliana');
  assert.strictEqual(finish(registered, 'liliana'), registered);
  assert.equal(registered.hasSpellbook, false);
  assert.strictEqual(completeDialogue(registered, early), registered, 'stale conversations cannot advance a newer state');
});

test('opening and abandoning a conversation leaves the quest untouched and allows restarting it', () => {
  for (const quest of [createQuest(), finish(createQuest(), 'liliana')]) {
    const npcId = getObjective(quest).target;
    const before = structuredClone(quest);
    const abandoned = getDialogue(npcId, quest);
    assert.ok(abandoned.lines.length > 1);
    assert.deepEqual(quest, before, 'reading some lines and closing with Esc must not commit progress');
    const restarted = getDialogue(npcId, quest);
    assert.deepEqual(restarted, abandoned);
    assert.notEqual(completeDialogue(quest, restarted).stage, quest.stage);
  }
});

test('every conversation line contains a speaker and non-empty text', () => {
  let quest = createQuest();
  for (const stage of ['meet', 'book', 'exit', 'complete']) {
    assert.equal(quest.stage, stage);
    for (const npcId of ['liliana', 'bear']) {
      const dialogue = getDialogue(npcId, quest);
      assert.equal(dialogue.stageSnapshot, stage);
      assert.ok(dialogue.lines.length > 0);
      dialogue.lines.forEach(line => {
        assert.equal(typeof line.speaker, 'string');
        assert.ok(line.speaker.length > 0);
        assert.equal(typeof line.text, 'string');
        assert.ok(line.text.length > 0);
      });
    }
    if (stage === 'exit') quest = arriveAtExit(quest, CLASSROOM_EXIT.x);
    else if (stage !== 'complete') quest = finish(quest, getObjective(quest).target);
  }
  assert.throws(() => getDialogue('missing', quest), RangeError);
});

test('each checklist check completes only after its corresponding conversation or door visit', () => {
  const initial = createQuest();
  const partner = finish(initial, 'liliana');
  const bear = finish(partner, 'bear');
  const arrived = arriveAtExit(bear, CLASSROOM_EXIT.x);
  assert.deepEqual(getChecklist(initial).map(step => step.done), [false, false, false]);
  assert.deepEqual(getChecklist(partner).map(step => step.done), [true, false, false]);
  assert.deepEqual(getChecklist(bear).map(step => step.done), [true, true, false]);
  assert.deepEqual(getChecklist(arrived).map(step => step.done), [true, true, true]);
  assert.equal(getChecklist(initial)[0].title, '向資深夥伴報到');
  assert.ok(getChecklist(initial)[1].description.includes('班導領領熊'));
  assert.equal(getChecklist(initial)[2].title, '出發到其他地方吧');
});

test('old saves preserve NPC progress and resume the new door objective', () => {
  assert.deepEqual(restoreQuest({ stage: 'meet' }, 1), createQuest());
  assert.deepEqual(restoreQuest({ stage: 'book' }, 1), { stage: 'book', hasSpellbook: false, rewardClaimed: false });
  for (const stage of ['return', 'complete']) {
    const restored = restoreQuest({ stage }, 1);
    assert.deepEqual(restored, { stage: 'exit', hasSpellbook: true, rewardClaimed: true });
    assert.deepEqual(getChecklist(restored).map(step => step.done), [true, true, false]);
  }
  assert.deepEqual(restoreQuest({ stage: 'complete' }, 2), { stage: 'complete', hasSpellbook: true, rewardClaimed: true });
  assert.deepEqual(restoreQuest({ stage: 'meet', hasSpellbook: true, rewardClaimed: true }, 2), createQuest());
  assert.deepEqual(restoreQuest({ stage: 'missing' }, 2), createQuest());
  assert.deepEqual(restoreQuest(null), createQuest());
});

test('nearest NPC uses an inclusive range, one closest target and a stable tie break', () => {
  const liliana = { id: 'liliana', x: 300 };
  const bear = { id: 'bear', x: 500 };
  assert.equal(getNearestNpc(0, [liliana, bear]), null);
  assert.strictEqual(getNearestNpc(110, [liliana, bear]), liliana, 'exactly 190px is in range');
  assert.equal(getNearestNpc(109, [liliana, bear]), null);
  assert.strictEqual(getNearestNpc(350, [liliana, bear]), liliana);
  assert.strictEqual(getNearestNpc(400, [liliana, bear]), bear);
  assert.strictEqual(getNearestNpc(400, [bear, liliana]), bear);
  assert.equal(getNearestNpc(400, [liliana, bear], 99), null);
  assert.equal(getNearestNpc(400, []), null);
});

test('movement is clamped to the classroom and consistent across frame rates', () => {
  assert.equal(movePlayer(100, -1, 1, 300, 80, 1800), 80);
  assert.equal(movePlayer(1700, 1, 1, 300, 80, 1800), 1800);
  assert.equal(movePlayer(100, 0, 1, 300, 80, 1800), 100);
  assert.equal(movePlayer(100, 1, 0, 300, 80, 1800), 100);
  assert.equal(movePlayer(100, 1, -1, 300, 80, 1800), 100);
  const simulate = fps => {
    let x = 100;
    for (let frame = 0; frame < fps; frame++) x = movePlayer(x, 1, 1 / fps, 300, 80, 1800);
    return x;
  };
  assert.ok(Math.abs(simulate(30) - 400) < 1e-9);
  assert.ok(Math.abs(simulate(60) - simulate(144)) < 1e-9);
});
