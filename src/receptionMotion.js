export const GLASSES_CYCLE_MS = 5000;
export const GLASSES_POSES = ['rest', 'raise-low', 'raise-mid', 'raise-high', 'lift', 'approach', 'push', 'push-up-6', 'push-up-12', 'push-up-16'];

const SEQUENCE = [
  [700, 'rest'], [820, 'raise-low'], [950, 'raise-mid'], [1060, 'raise-high'],
  [1180, 'lift'], [1300, 'approach'], [1360, 'push'],
  [1420, 'push-up-6'], [1480, 'push-up-12'], [1610, 'push-up-16'],
  [1670, 'push-up-12'], [1730, 'push-up-6'], [1790, 'push'],
  [1900, 'approach'], [2010, 'lift'], [2110, 'raise-high'], [2230, 'raise-mid'], [2400, 'raise-low'],
  // Keep the original gesture timing; add two seconds only to the rest after it.
  [GLASSES_CYCLE_MS, 'rest'],
];

/** Switch complete source images directly; no articulated or blended arm. */
export function sampleGlassesGesture(time, { reducedMotion = false } = {}) {
  const phase = Number.isFinite(time) && time >= 0 ? time % GLASSES_CYCLE_MS : 0;
  const frame = reducedMotion ? 'rest' : SEQUENCE.find(([end]) => phase < end)[1];
  return { frame, active: frame !== 'rest' };
}
