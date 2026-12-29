import test from 'node:test';
import assert from 'node:assert/strict';
import { GLASSES_CYCLE_MS, GLASSES_POSES, sampleGlassesGesture } from '../src/receptionMotion.js';

test('the hand raises, presses the glasses up, restores them and then lowers', () => {
  const changes = [];
  for (let t = 0; t < GLASSES_CYCLE_MS; t += 10) {
    const pose = sampleGlassesGesture(t);
    assert.equal(pose.active, pose.frame !== 'rest');
    if (changes.at(-1) !== pose.frame) changes.push(pose.frame);
  }
  assert.deepEqual(changes, [
    'rest', 'raise-low', 'raise-mid', 'raise-high', 'lift', 'approach', 'push',
    'push-up-6', 'push-up-12', 'push-up-16', 'push-up-12', 'push-up-6', 'push',
    'approach', 'lift', 'raise-high', 'raise-mid', 'raise-low', 'rest',
  ]);
  assert.equal(sampleGlassesGesture(1299).frame, 'approach');
  assert.equal(sampleGlassesGesture(1300).frame, 'push');
  assert.equal(sampleGlassesGesture(1360).frame, 'push-up-6');
  assert.equal(sampleGlassesGesture(1420).frame, 'push-up-12');
  assert.equal(sampleGlassesGesture(1480).frame, 'push-up-16');
  assert.equal(sampleGlassesGesture(1609).frame, 'push-up-16');
  assert.equal(sampleGlassesGesture(1610).frame, 'push-up-12');
  assert.equal(sampleGlassesGesture(1670).frame, 'push-up-6');
  assert.equal(sampleGlassesGesture(1730).frame, 'push');
  assert.equal(sampleGlassesGesture(1789).frame, 'push');
  assert.equal(sampleGlassesGesture(1790).frame, 'approach');
  assert.equal(sampleGlassesGesture(2400).frame, 'rest');
});

test('the extra two seconds extend rest without slowing the original gesture', () => {
  assert.equal(sampleGlassesGesture(699).frame, 'rest');
  assert.equal(sampleGlassesGesture(700).frame, 'raise-low');
  assert.equal(sampleGlassesGesture(2399).frame, 'raise-low');
  for (let t = 2400; t < 5700; t += 10) {
    assert.deepEqual(sampleGlassesGesture(t), { frame: 'rest', active: false });
  }
  assert.equal(sampleGlassesGesture(5700).frame, 'raise-low');
  assert.equal(sampleGlassesGesture(6300).frame, 'push');
});

test('base poses and glasses press frames repeat every five seconds without interpolation', () => {
  assert.equal(GLASSES_CYCLE_MS, 5000);
  const seen = new Set();
  for (let t = 0; t < 5000; t += 17) {
    const pose = sampleGlassesGesture(t);
    seen.add(pose.frame);
    assert.deepEqual(pose, sampleGlassesGesture(t + 5000));
    assert.deepEqual(pose, sampleGlassesGesture(t + 10000));
  }
  assert.deepEqual([...seen], GLASSES_POSES);
});

test('reduced motion and invalid clocks show the resting source image', () => {
  const resting = { frame: 'rest', active: false };
  for (const time of [0, 750, 850, 1000, 1100, 1200, 1500, 16000, NaN, Infinity, -1]) {
    assert.deepEqual(sampleGlassesGesture(time, { reducedMotion: true }), resting);
  }
  for (const time of [NaN, Infinity, -1]) assert.deepEqual(sampleGlassesGesture(time), resting);
});
