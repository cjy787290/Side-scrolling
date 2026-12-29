import test from 'node:test';
import assert from 'node:assert/strict';
import { followCamera } from '../src/camera.js';

const VIEW = 960;
const WORLD = 10000;
const SPEED = 340;

function walk({ fps = 60, seconds = 8, direction = 1, start = 5000 } = {}) {
  let center = start;
  const positions = [];
  const velocities = [];
  for (let frame = 1; frame <= seconds * fps; frame += 1) {
    const player = start + direction * SPEED * frame / fps;
    const next = followCamera(center, player, 1 / fps, VIEW, WORLD);
    positions.push(next);
    velocities.push((next - center) * fps);
    center = next;
  }
  return { center, positions, velocities };
}

test('holding a direction follows continuously instead of alternating pauses and fast catches', () => {
  for (const fps of [30, 60, 144]) {
    for (const direction of [-1, 1]) {
      const { velocities } = walk({ fps, direction });
      const settled = velocities.slice(fps);
      for (const velocity of settled) {
        assert.ok(direction * velocity > SPEED * 0.98, 'the camera keeps moving after the initial acceleration');
        assert.ok(direction * velocity <= SPEED + 1e-6, 'there are no 900 px/s catch-up bursts');
      }
      for (let frame = 1; frame < velocities.length; frame += 1) {
        assert.ok(Math.abs(velocities[frame] - velocities[frame - 1]) < 65,
          'following accelerates gradually instead of switching speeds');
      }
    }
  }
});

test('short steps stay within the quiet zone without dragging the camera', () => {
  for (const offset of [-32, -20, 0, 20, 32]) {
    assert.equal(followCamera(1000, 1000 + offset, 1 / 60, VIEW, WORLD), 1000);
  }
  assert.ok(followCamera(1000, 1033, 1 / 60, VIEW, WORLD) > 1000);
  assert.ok(followCamera(1000, 967, 1 / 60, VIEW, WORLD) < 1000);
});

test('left and right following are symmetric', () => {
  const right = walk({ direction: 1 });
  const left = walk({ direction: -1 });
  for (let frame = 0; frame < right.positions.length; frame += 1) {
    assert.ok(Math.abs(right.positions[frame] + left.positions[frame] - 10000) < 1e-8);
  }
});

test('stopping settles monotonically without reversing or crossing the quiet-zone edge', () => {
  for (const direction of [-1, 1]) {
    let { center } = walk({ direction, seconds: 4 });
    const player = 5000 + direction * SPEED * 4;
    const target = player - direction * 32;
    let previousDistance = Math.abs(target - center);
    for (let frame = 0; frame < 180; frame += 1) {
      const next = followCamera(center, player, 1 / 60, VIEW, WORLD);
      assert.ok(direction * (next - center) >= -1e-9);
      assert.ok(direction * (target - next) >= -1e-9, 'the camera does not overshoot');
      assert.ok(Math.abs(target - next) <= previousDistance + 1e-9);
      previousDistance = Math.abs(target - next);
      center = next;
    }
    assert.ok(previousDistance < 0.001);
  }
});

test('reversing direction stays continuous and then follows the opposite way', () => {
  let { center } = walk({ seconds: 4 });
  let player = 5000 + SPEED * 4;
  let hasReversed = false;
  for (let frame = 0; frame < 180; frame += 1) {
    player -= SPEED / 60;
    const next = followCamera(center, player, 1 / 60, VIEW, WORLD);
    const delta = next - center;
    assert.ok(Math.abs(delta) <= SPEED / 60 + 1e-6, 'the camera does not jump when direction changes');
    if (delta < -1e-6) hasReversed = true;
    if (hasReversed) assert.ok(delta <= 1e-9, 'after reversing it never bounces back');
    center = next;
  }
  assert.ok(hasReversed);
  assert.ok(Math.abs(center - player) < 100);
});

test('frame rates produce nearly the same long-walk camera position', () => {
  const values = [30, 60, 144].map(fps => walk({ fps }).center);
  assert.ok(Math.max(...values) - Math.min(...values) < 5);
});

test('approaching either classroom edge eases to a stop before the camera reaches its bound', () => {
  const world = 3240;
  const minCenter = VIEW / 2;
  const maxCenter = world - minCenter;
  for (const fps of [30, 60, 144]) {
    for (const direction of [-1, 1]) {
      let center = world / 2;
      let player = center;
      let previousSpeed = 0;
      let easingFrames = 0;
      const edge = direction === 1 ? maxCenter : minCenter;
      for (let frame = 0; frame < 8 * fps; frame += 1) {
        player = Math.min(world - 140, Math.max(140, player + direction * SPEED / fps));
        const next = followCamera(center, player, 1 / fps, VIEW, world);
        const speed = direction * (next - center) * fps;
        const distance = direction * (edge - next);
        assert.ok(next >= minCenter && next <= maxCenter, 'the classroom never shows beyond the background');
        assert.ok(speed >= -1e-8, 'edge braking never reverses direction');
        assert.ok(Math.abs(speed - previousSpeed) < 65, 'edge braking does not end a full-speed frame with a hard stop');
        if (direction * (player - edge) >= 32) {
          easingFrames += 1;
          assert.ok(speed <= previousSpeed + 1e-7, 'speed decreases after the target reaches the world edge');
          if (distance > 0.001) {
            assert.ok(speed > 0, 'the camera is still approaching while it remains visibly away from the edge');
          }
          if (easingFrames === Math.round(fps / 2)) {
            assert.ok(speed < SPEED / 8, 'braking is gradual and substantially slows before reaching the bound');
            assert.ok(distance > 1, 'slowing starts before a boundary collision');
          }
        }
        previousSpeed = speed;
        center = next;
      }
      assert.ok(easingFrames > fps, 'the simulation includes enough edge settling to detect an abrupt stop');
      assert.ok(Math.abs(center - edge) < 0.001);
    }
  }
});

test('camera respects world edges, a narrow viewport, and worlds smaller than the viewport', () => {
  assert.equal(followCamera(480, -1000, 1, VIEW, 3240), 480);
  assert.equal(followCamera(2760, 5000, 1, VIEW, 3240), 2760);
  assert.equal(followCamera(5000, 5000, 0, VIEW, 3240), 2760, 'a resized viewport corrects an invalid center');
  assert.equal(followCamera(100, 103.5, 1 / 60, 100, 1000), 100);
  assert.ok(followCamera(100, 104, 1 / 60, 100, 1000) > 100);
  assert.equal(followCamera(200, 100, 1 / 60, 1000, 800), 400);
  assert.equal(followCamera(200, 100, 1 / 60, 800, 800), 400);
});

test('zero elapsed time preserves a valid camera center and invalid inputs are rejected', () => {
  assert.equal(followCamera(1000, 2000, 0, VIEW, WORLD), 1000);
  for (let argument = 0; argument < 5; argument += 1) {
    for (const value of [NaN, Infinity, -Infinity, '1000', undefined]) {
      const inputs = [1000, 1500, 1 / 60, VIEW, WORLD];
      inputs[argument] = value;
      assert.throws(() => followCamera(...inputs), RangeError);
    }
  }
  for (const inputs of [
    [1000, 1500, -0.1, VIEW, WORLD],
    [1000, 1500, 0.1, 0, WORLD],
    [1000, 1500, 0.1, -1, WORLD],
    [1000, 1500, 0.1, VIEW, 0],
    [1000, 1500, 0.1, VIEW, -1],
  ]) {
    assert.throws(() => followCamera(...inputs), RangeError);
  }
});
