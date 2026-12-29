const RESPONSE = 5.5;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Follow a horizontal position with a small quiet zone and continuous damping.
 * The target is the nearest edge of that zone, so stopping never overshoots
 * and changing direction does not introduce a new look-ahead offset.
 */
export function followCamera(center, playerX, deltaSeconds, viewWidth, worldWidth) {
  if (![center, playerX, deltaSeconds, viewWidth, worldWidth].every(Number.isFinite)
    || deltaSeconds < 0 || viewWidth <= 0 || worldWidth <= 0) {
    throw new RangeError('Camera inputs must be finite, time must be nonnegative, and widths must be positive.');
  }

  if (viewWidth >= worldWidth) return worldWidth / 2;

  const minCenter = viewWidth / 2;
  const maxCenter = worldWidth - minCenter;
  const quietZone = Math.min(32, viewWidth * 0.035);
  const target = clamp(clamp(center, playerX - quietZone, playerX + quietZone), minCenter, maxCenter);
  const blend = -Math.expm1(-RESPONSE * deltaSeconds);
  return clamp(center + (target - center) * blend, minCenter, maxCenter);
}
