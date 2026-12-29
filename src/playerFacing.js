/** Movement intent changes facing immediately; idle keeps the last direction. */
export function playerFacing(previousFacing, direction) {
  if (previousFacing !== -1 && previousFacing !== 1) {
    throw new RangeError('Previous player facing must be -1 or 1.');
  }
  if (direction !== -1 && direction !== 0 && direction !== 1) {
    throw new RangeError('Player direction must be -1, 0, or 1.');
  }
  return direction === 0 ? previousFacing : direction;
}

/** Mirror the artwork around the feet center without moving the world root. */
export function visualFacing(facing) {
  if (facing !== -1 && facing !== 1) {
    throw new RangeError('Player facing must be -1 or 1.');
  }
  return { scaleX: facing, x: facing === 1 ? 0 : -36 };
}
