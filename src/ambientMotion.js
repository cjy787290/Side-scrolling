const BLINK_SPACING = 4300;
const BLINK_JITTER = 750;
const CLOSE_MS = 70;
const HOLD_MS = 35;
const OPEN_MS = 100;
const BLINK_MS = CLOSE_MS + HOLD_MS + OPEN_MS;

const neutral = () => ({ x: 0, y: 0, angle: 0, scaleX: 1, scaleY: 1 });
const clamp01 = (value) => Math.max(0, Math.min(1, value));
const smooth = (value) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

function seedNumber(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0;
  const text = String(seed ?? '');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

function cycleNoise(seed, cycle) {
  let value = (seed ^ Math.imul(cycle + 1, 0x9e3779b9)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return ((value ^ (value >>> 15)) >>> 0) / 0xffffffff;
}

function blinkAt(state, cycle) {
  return state.startedAt + BLINK_SPACING * (cycle + 1)
    + (cycleNoise(state.seed, cycle) * 2 - 1) * BLINK_JITTER;
}

/** Each character owns its state. Times are absolute milliseconds. */
export function createBlinkState(seed, startTime = 0) {
  const state = {
    seed: seedNumber(seed),
    startedAt: Number.isFinite(startTime) ? startTime : 0,
    cycle: 0,
    nextAt: 0,
  };
  state.nextAt = blinkAt(state, 0);
  return state;
}

/**
 * Pure absolute-time sampler: a skipped frame cannot leave an eyelid closed.
 * Jittered 4.3-second slots give intervals between 2.8 and 5.8 seconds.
 */
export function updateBlink(state, time, { enabled = true } = {}) {
  if (!Number.isFinite(time)) return { state, closure: 0 };

  let cycle = Math.max(0, Math.floor((time - state.startedAt) / BLINK_SPACING) - 1);
  // The closest nominal slot can only be one blink behind after its jitter.
  if (blinkAt(state, cycle + 1) <= time) cycle += 1;
  const at = blinkAt(state, cycle);
  const elapsed = time - at;
  const nextAt = elapsed < 0 ? at : blinkAt(state, cycle + 1);
  const nextState = { ...state, cycle, nextAt };
  if (!enabled || elapsed < 0 || elapsed >= BLINK_MS) {
    return { state: nextState, closure: 0 };
  }

  let closure;
  if (elapsed < CLOSE_MS) closure = smooth(elapsed / CLOSE_MS);
  else if (elapsed < CLOSE_MS + HOLD_MS) closure = 1;
  else closure = 1 - smooth((elapsed - CLOSE_MS - HOLD_MS) / OPEN_MS);
  return { state: nextState, closure };
}

function gestureEnvelope(timeSeconds, period, offset, duration) {
  const local = ((timeSeconds + offset) % period + period) % period;
  if (local >= duration) return 0;
  const sine = Math.sin(Math.PI * local / duration);
  return sine * sine;
}

/** Bottom-centred poses keep the feet grounded; use angle in degrees. */
export function sampleNpcIdle(id, time, { reducedMotion = false, talking = false } = {}) {
  if (reducedMotion || !Number.isFinite(time)) return neutral();
  const t = time / 1000;
  const activity = talking ? 0.6 : 1;
  if (id === 'liliana') {
    const breath = Math.sin(t * 1.65 + 0.8);
    const sway = Math.sin(t * 0.8 + 0.4);
    const greeting = gestureEnvelope(t, 11.7, 5.1, 2.2);
    return {
      x: sway * 0.85 * activity,
      y: 0,
      angle: (sway * 0.55 + greeting * 0.75) * activity,
      scaleX: 1 - breath * 0.0015,
      scaleY: 1 + breath * 0.0035,
    };
  }
  if (id === 'bear') {
    const breath = Math.sin(t * 1.18 + 2.7);
    const reading = gestureEnvelope(t, 14.3, 8.4, 3.6);
    return {
      x: Math.sin(t * 0.56 + 2.2) * 0.4 * activity,
      y: 0,
      angle: (Math.sin(t * 0.56 + 2.2) * 0.3 - reading * 0.8) * activity,
      scaleX: 1 - breath * 0.0014,
      scaleY: 1 + breath * 0.003,
    };
  }
  return neutral();
}

/** idleSeconds is the time since walking stopped, independent of frame rate. */
export function sampleSharkIdle(time, idleSeconds, { reducedMotion = false } = {}) {
  if (reducedMotion || !Number.isFinite(time) || !Number.isFinite(idleSeconds)) return neutral();
  const weight = smooth((idleSeconds - 0.4) / 0.9);
  if (weight === 0) return neutral();
  const t = time / 1000;
  const breath = Math.sin(t * 1.65 + 1.3);
  const curiousLean = gestureEnvelope(t, 13.8, 3.7, 2.4);
  return {
    x: Math.sin(t * 0.72 + 0.3) * 0.6 * weight,
    y: 0,
    angle: (Math.sin(t * 0.72 + 0.3) * 0.35 + curiousLean * 0.55) * weight,
    scaleX: 1 - breath * 0.0018 * weight,
    scaleY: 1 + breath * 0.004 * weight,
  };
}
