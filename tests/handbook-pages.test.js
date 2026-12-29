import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS_LOCATIONS } from '../src/campus.js';
import { createQuest, getDialogue, completeDialogue } from '../src/quest.js';
import { createDispatchQuest, assignDispatchQuest, getReceptionDialogue, completeReceptionDialogue } from '../src/dispatch.js';
import { arriveAtExit, CLASSROOM_EXIT } from '../src/exit.js';
import { getHandbookPage, getHandbookOpeningScene } from '../src/handbookPages.js';
import { hasHandbookUpdate } from '../src/handbook.js';

test('five map scenes have handbook pages; only the two playable scenes have content', () => {
  const quest = createQuest();
  const pages = CAMPUS_LOCATIONS.map(location => getHandbookPage(location.id, quest));
  assert.equal(pages.length, 5);
  assert.deepEqual(pages.map(page => page.name), CAMPUS_LOCATIONS.map(location => location.name));
  const classroom = pages.find(page => page.id === 'freshman');
  assert.equal(classroom.steps.length, 3);
  assert.deepEqual(classroom.collectibles.map(item => item.id), ['spellbook', 'badge']);
  const office = pages.find(page => page.id === 'dispatch');
  assert.deepEqual(office.steps.map(step => step.title), ['跟櫃台人員說話']);
  assert.deepEqual(office.collectibles.map(item => item.id), ['apprentice-handbook']);
  for (const page of pages.filter(page => !['freshman', 'dispatch'].includes(page.id))) {
    assert.deepEqual(page.steps, []);
    assert.deepEqual(page.collectibles, []);
  }
  assert.equal(getHandbookPage('unknown', quest), null);
});

test('previewing every page neither assigns tasks nor grants rewards or update notifications', () => {
  const quest = Object.freeze(createQuest());
  const officeQuest = Object.freeze(createDispatchQuest());
  for (const location of CAMPUS_LOCATIONS) {
    const page = getHandbookPage(location.id, quest, officeQuest);
    assert.ok(page.steps.every(step => !step.done));
    assert.ok(page.collectibles.every(item => !item.owned));
  }
  assert.equal(getHandbookPage('dispatch', quest, officeQuest).steps[0].current, false);
  assert.deepEqual(officeQuest, createDispatchQuest());
  assert.deepEqual(quest, createQuest());
  assert.equal(hasHandbookUpdate(quest, quest, officeQuest, officeQuest), false);
});

test('completion stays on its own scene page through classroom and reception dialogue', () => {
  let quest = createQuest();
  let officeQuest = createDispatchQuest();
  const page = id => getHandbookPage(id, quest, officeQuest);
  quest = completeDialogue(quest, getDialogue('liliana', quest));
  assert.deepEqual(page('freshman').steps.map(step => step.done), [true, false, false]);
  assert.equal(page('freshman').steps[1].current, true);
  quest = completeDialogue(quest, getDialogue('bear', quest));
  assert.deepEqual(page('freshman').collectibles.map(item => item.owned), [true, true]);
  assert.equal(page('dispatch').collectibles[0].owned, false);
  quest = arriveAtExit(quest, CLASSROOM_EXIT.x);
  officeQuest = assignDispatchQuest(officeQuest);
  assert.equal(page('dispatch').steps[0].current, true);
  officeQuest = completeReceptionDialogue(officeQuest, getReceptionDialogue(officeQuest));
  assert.equal(page('dispatch').steps[0].done, true);
  assert.equal(page('dispatch').steps[0].current, false);
  assert.equal(page('dispatch').collectibles[0].owned, true);
  assert.deepEqual(page('freshman').steps.map(step => step.done), [true, true, true]);
  assert.deepEqual(page('sage').steps, []);
  assert.deepEqual(page('sage').collectibles, []);
});

test('opening selects the current room or the highlighted campus destination, including future scenes', () => {
  assert.equal(getHandbookOpeningScene('classroom', 'dispatch'), 'freshman');
  assert.equal(getHandbookOpeningScene('dispatch', 'freshman'), 'dispatch');
  for (const location of CAMPUS_LOCATIONS) {
    assert.equal(getHandbookOpeningScene('campus', location.id), location.id);
  }
  assert.equal(getHandbookOpeningScene('campus', 'unknown'), 'freshman');
});
