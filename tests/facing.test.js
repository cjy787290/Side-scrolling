import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveFacing, facingFrame } from '../src/facing.js';

test('NPCs stay front-facing at a distance and turn within about five steps', () => {
  assert.equal(resolveFacing(100, 500), 0);
  assert.equal(resolveFacing(900, 500), 0);
  assert.equal(resolveFacing(200, 500), -1, 'a player 300 pixels to the left now attracts attention');
  assert.equal(resolveFacing(800, 500), 1, 'a player 300 pixels to the right now attracts attention');
  assert.equal(resolveFacing(300, 500), -1);
  assert.equal(resolveFacing(700, 500), 1);
  assert.equal(resolveFacing(500, 500), 0, 'a front-facing NPC stays front-facing at the exact center');
});

test('enter and exit boundaries retain attention without repeated turning at the edge', () => {
  for (const side of [-1, 1]) {
    const at = distance => 500 + side * distance;
    assert.equal(resolveFacing(at(350.01), 500), 0);
    assert.equal(resolveFacing(at(350), 500), side, 'the five-step enter boundary is inclusive');
    let facing = side;
    for (const distance of [349, 351, 355, 380, 385, 352]) {
      facing = resolveFacing(at(distance), 500, facing);
      assert.equal(facing, side, `distance ${distance} retains the current attention`);
    }
    facing = resolveFacing(at(385.01), 500, facing);
    assert.equal(facing, 0, 'outside the exit boundary returns to the front pose');
    assert.equal(resolveFacing(at(370), 500, facing), 0, 'returning only part way does not turn again');
  }
});

test('an NPC turns when the player crosses beyond the center dead zone', () => {
  let facing = resolveFacing(350, 500);
  assert.equal(facing, -1);
  for (const playerX of [478, 490, 500, 510, 522]) {
    facing = resolveFacing(playerX, 500, facing);
    assert.equal(facing, -1);
  }
  facing = resolveFacing(522.01, 500, facing);
  assert.equal(facing, 1);
  for (const playerX of [510, 500, 490, 478]) {
    facing = resolveFacing(playerX, 500, facing);
    assert.equal(facing, 1);
  }
  assert.equal(resolveFacing(477.99, 500, facing), -1);
});

test('two NPCs independently turn nearby and return to the front when the player leaves', () => {
  const teacherX = 1390;
  const bearX = 2700;
  let teacherFacing = resolveFacing(2000, teacherX);
  let bearFacing = resolveFacing(2000, bearX);
  assert.equal(teacherFacing, 0);
  assert.equal(bearFacing, 0);
  teacherFacing = resolveFacing(1200, teacherX, teacherFacing);
  bearFacing = resolveFacing(1200, bearX, bearFacing);
  assert.equal(teacherFacing, -1);
  assert.equal(bearFacing, 0);
  teacherFacing = resolveFacing(1550, teacherX, teacherFacing);
  bearFacing = resolveFacing(1550, bearX, bearFacing);
  assert.equal(teacherFacing, 1);
  assert.equal(bearFacing, 0);
  teacherFacing = resolveFacing(2550, teacherX, teacherFacing);
  bearFacing = resolveFacing(2550, bearX, bearFacing);
  assert.equal(teacherFacing, 0);
  assert.equal(bearFacing, -1);
  teacherFacing = resolveFacing(2850, teacherX, teacherFacing);
  bearFacing = resolveFacing(2850, bearX, bearFacing);
  assert.equal(teacherFacing, 0);
  assert.equal(bearFacing, 1);
  assert.equal(resolveFacing(3000, bearX, bearFacing), 1, '300 pixels is still within five steps');
  assert.equal(resolveFacing(3100, bearX, bearFacing), 0);
});

test('the distance and center rules work symmetrically with custom ranges', () => {
  const options = { enterDistance: 100, exitDistance: 125, deadZone: 10 };
  for (const previous of [-1, 0, 1]) {
    for (const offset of [0, 1, 10, 10.01, 90, 100, 100.01, 125, 126]) {
      const right = resolveFacing(500 + offset, 500, previous, options);
      const left = resolveFacing(500 - offset, 500, -previous, options);
      assert.equal(left, right === 0 ? 0 : -right);
    }
  }
  assert.equal(resolveFacing(590, 500, 0, options), 1);
  assert.equal(resolveFacing(610, 500, 0, options), 0);
  assert.equal(resolveFacing(610, 500, 1, options), 1);
  assert.equal(resolveFacing(626, 500, 1, options), 0);
  assert.equal(resolveFacing(501, 500, -1, { deadZone: 0 }), 1);
});

test('frame names include the front pose and invalid inputs are rejected', () => {
  assert.equal(facingFrame(-1), 'left');
  assert.equal(facingFrame(0), 'front');
  assert.equal(facingFrame(1), 'right');
  for (const badPosition of [NaN, Infinity, -Infinity, '500']) {
    assert.throws(() => resolveFacing(badPosition, 500), RangeError);
    assert.throws(() => resolveFacing(500, badPosition), RangeError);
  }
  for (const badDirection of [2, NaN, 'left']) {
    assert.throws(() => resolveFacing(500, 500, badDirection), RangeError);
    assert.throws(() => facingFrame(badDirection), RangeError);
  }
  for (const options of [
    { deadZone: -1 }, { deadZone: NaN }, { deadZone: Infinity }, { deadZone: '22' },
    { enterDistance: -1 }, { enterDistance: Infinity }, { enterDistance: '350' },
    { enterDistance: 20 }, { exitDistance: 349 }, { exitDistance: NaN },
  ]) {
    assert.throws(() => resolveFacing(500, 500, 0, options), RangeError);
  }
});
