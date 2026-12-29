/** Face the player only nearby; use separate enter/exit ranges to prevent jitter. */
export function resolveFacing(playerX, npcX, previousFacing = 0, {
  enterDistance = 350,
  exitDistance = 385,
  deadZone = 22,
} = {}) {
  if (!Number.isFinite(playerX) || !Number.isFinite(npcX)) {
    throw new RangeError('Player and NPC positions must be finite numbers.');
  }
  if (![-1, 0, 1].includes(previousFacing)) {
    throw new RangeError('Previous facing must be -1, 0, or 1.');
  }
  if (![enterDistance, exitDistance, deadZone].every(Number.isFinite)
    || deadZone < 0 || enterDistance < deadZone || exitDistance < enterDistance) {
    throw new RangeError('Facing ranges must be finite and satisfy 0 <= dead zone <= enter distance <= exit distance.');
  }

  const offset = playerX - npcX;
  const activeDistance = previousFacing === 0 ? enterDistance : exitDistance;
  if (Math.abs(offset) > activeDistance) return 0;
  if (offset > deadZone) return 1;
  if (offset < -deadZone) return -1;
  return previousFacing === 0 ? 0 : previousFacing;
}

export function facingFrame(facing) {
  if (![-1, 0, 1].includes(facing)) {
    throw new RangeError('Facing must be -1, 0, or 1.');
  }
  return facing === 0 ? 'front' : facing === -1 ? 'left' : 'right';
}
