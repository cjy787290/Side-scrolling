import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBlinkState, updateBlink, sampleNpcIdle, sampleSharkIdle,
} from '../src/ambientMotion.js';

const neutral = { x: 0, y: 0, angle: 0, scaleX: 1, scaleY: 1 };

test('blink closes, holds briefly, and opens without changing its input state', () => {
  const state = createBlinkState('shark', 1500);
  const snapshot = structuredClone(state);
  const at = state.nextAt;
  assert.equal(updateBlink(state, at - 1).closure, 0);
  assert.ok(updateBlink(state, at + 35).closure > 0.3);
  assert.equal(updateBlink(state, at + 80).closure, 1);
  assert.ok(updateBlink(state, at + 150).closure < 1);
  assert.equal(updateBlink(state, at + 220).closure, 0);
  assert.deepEqual(state, snapshot);
});

test('blink sampling is independent of frame rate and long gaps recover open eyes', () => {
  const seed = createBlinkState('bear', 0);
  const target = 60523;
  let state = seed;
  for (let time = 0; time < target; time += 1000 / 60) {
    state = updateBlink(state, time).state;
  }
  const stepped = updateBlink(state, target);
  const jumped = updateBlink(seed, target);
  assert.deepEqual(stepped, jumped);
  const longJump = updateBlink(seed, 86400000);
  assert.ok(Number.isFinite(longJump.closure));
  assert.ok(longJump.closure >= 0 && longJump.closure <= 1);
  assert.equal(updateBlink(seed, longJump.state.nextAt - 100).closure, 0);
});

test('blink intervals stay natural over many cycles and characters do not blink together', () => {
  let state = createBlinkState('liliana');
  const other = createBlinkState('bear');
  assert.notEqual(state.nextAt, other.nextAt);
  for (let i = 0; i < 200; i += 1) {
    const at = state.nextAt;
    const blink = updateBlink(state, at + 80);
    assert.equal(blink.closure, 1);
    const gap = blink.state.nextAt - at;
    assert.ok(gap >= 2800 && gap <= 5800, `Unexpected gap: ${gap}`);
    state = blink.state;
  }
});

test('disabled blinking opens the eyes while preserving the schedule', () => {
  const state = createBlinkState(92);
  const at = state.nextAt + 80;
  assert.equal(updateBlink(state, at, { enabled: false }).closure, 0);
  assert.equal(updateBlink(state, at).closure, 1);
  assert.equal(updateBlink(state, Number.NaN, { enabled: false }).closure, 0);
});

test('resetting a returning character schedules a complete blink on the current scene clock', () => {
  for (const returnedAt of [0, 14325, 3600000]) {
    const state = createBlinkState('shasha', returnedAt);
    assert.ok(state.nextAt > returnedAt + 2800 && state.nextAt < returnedAt + 5800);
    assert.equal(updateBlink(state, returnedAt).closure, 0);
    assert.equal(updateBlink(state, state.nextAt + 80).closure, 1);
    assert.equal(updateBlink(state, state.nextAt + 220).closure, 0);
  }
});

test('ambient poses remain bounded, grounded, finite and deterministic', () => {
  for (let time = 0; time < 120000; time += 47) {
    const poses = [
      sampleNpcIdle('liliana', time), sampleNpcIdle('bear', time),
      sampleSharkIdle(time, 5),
    ];
    for (const pose of poses) {
      assert.ok(Object.values(pose).every(Number.isFinite));
      assert.equal(pose.y, 0);
      assert.ok(Math.abs(pose.angle) <= 1.8);
      assert.ok(Math.abs(pose.x) <= 2);
      assert.ok(Math.abs(pose.scaleX - 1) <= 0.005);
      assert.ok(Math.abs(pose.scaleY - 1) <= 0.005);
    }
    assert.deepEqual(sampleNpcIdle('bear', time), poses[1]);
  }
  assert.notDeepEqual(sampleNpcIdle('liliana', 9300), sampleNpcIdle('bear', 9300));
});

test('shark waits after stopping and eases into its idle pose', () => {
  assert.deepEqual(sampleSharkIdle(5000, 0), neutral);
  assert.deepEqual(sampleSharkIdle(5000, 0.4), neutral);
  const entering = sampleSharkIdle(5000, 0.45);
  const resting = sampleSharkIdle(5000, 3);
  assert.ok(Math.abs(entering.angle) < Math.abs(resting.angle) * 0.05);
  assert.ok(Math.abs(entering.scaleY - 1) < Math.abs(resting.scaleY - 1) * 0.05);
  assert.notDeepEqual(resting, neutral);
});

test('reduced motion removes body gestures and invalid sample times stay neutral', () => {
  assert.deepEqual(sampleNpcIdle('liliana', 3000, { reducedMotion: true }), neutral);
  assert.deepEqual(sampleNpcIdle('bear', 8000, { reducedMotion: true }), neutral);
  assert.deepEqual(sampleSharkIdle(8000, 2, { reducedMotion: true }), neutral);
  assert.deepEqual(sampleSharkIdle(Number.NaN, 2), neutral);
  assert.deepEqual(sampleNpcIdle('bear', Number.POSITIVE_INFINITY), neutral);
});
