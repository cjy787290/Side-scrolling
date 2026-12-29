import test from 'node:test';
import assert from 'node:assert/strict';
import { playerFacing, visualFacing } from '../src/playerFacing.js';

test('left and right movement intent immediately sets player direction', () => {
  assert.equal(playerFacing(1, -1), -1);
  assert.equal(playerFacing(-1, 1), 1);
  assert.equal(playerFacing(-1, -1), -1);
  assert.equal(playerFacing(1, 1), 1);
});

test('idle preserves the last direction after either movement direction', () => {
  for (const direction of [-1, 1]) {
    let facing = playerFacing(-direction, direction);
    for (let frame = 0; frame < 60; frame += 1) {
      facing = playerFacing(facing, 0);
      assert.equal(facing, direction);
    }
  }
});

test('quick reversals do not wait for walking animation or displacement', () => {
  let facing = 1;
  for (const direction of [-1, 1, -1, 1, 1, -1]) {
    facing = playerFacing(facing, direction);
    assert.equal(facing, direction);
  }
});

test('movement intent still turns the character when the world boundary blocks movement', () => {
  const boundaryX = 120;
  let x = boundaryX;
  let facing = 1;
  const direction = -1;
  x = Math.max(boundaryX, x + direction * 5);
  facing = playerFacing(facing, direction);
  assert.equal(x, boundaryX);
  assert.equal(facing, -1);
  assert.equal(playerFacing(facing, 0), -1);
});

test('mirroring retains the feet center and leaves the world root unchanged', () => {
  const feetX = [-39, 3];
  const rootX = 1390;
  for (const facing of [-1, 1]) {
    const transform = visualFacing(facing);
    const transformedFeet = feetX.map(x => x * transform.scaleX + transform.x);
    assert.equal((transformedFeet[0] + transformedFeet[1]) / 2, -18);
    assert.equal(rootX + (transformedFeet[0] + transformedFeet[1]) / 2, rootX - 18);
    assert.deepEqual([...transformedFeet].sort((a, b) => a - b), feetX);
  }
  assert.deepEqual(visualFacing(1), { scaleX: 1, x: 0 });
  assert.deepEqual(visualFacing(-1), { scaleX: -1, x: -36 });
});

test('invalid player directions and visual facings are rejected', () => {
  for (const invalid of [0, 2, -2, NaN, Infinity, -Infinity, '1', null, undefined]) {
    assert.throws(() => playerFacing(invalid, 1), RangeError);
    assert.throws(() => visualFacing(invalid), RangeError);
  }
  for (const invalid of [2, -2, NaN, Infinity, -Infinity, '0', null, undefined]) {
    assert.throws(() => playerFacing(1, invalid), RangeError);
  }
});
