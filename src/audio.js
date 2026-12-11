/** Quiet, original synthesized sounds. The game also works without Web Audio. */
export class MagicAudio {
  constructor() {
    this._AudioContext = typeof window === 'undefined'
      ? null
      : window.AudioContext || window.webkitAudioContext || null;
    this._available = Boolean(this._AudioContext);
    this._muted = true;
    this._context = null;
    this._master = null;
    this._timer = null;
    this._voices = new Set();
    this._lastStepTime = -Infinity;
    this._ambientBeat = 0;
    this._destroyed = false;
    this._unlocking = null;
  }

  get available() { return this._available; }
  get muted() { return this._muted; }

  /** Call directly from the start button's user gesture. Never invoked automatically. */
  async unlock() {
    if (this._destroyed || !this._available) return false;
    if (this._unlocking) return this._unlocking;
    this._unlocking = this._unlock();
    try { return await this._unlocking; }
    catch { return false; }
    finally { this._unlocking = null; }
  }

  async _unlock() {
    try {
      if (!this._context) {
        this._context = new this._AudioContext();
        this._master = this._context.createGain();
        this._master.gain.value = this._muted ? 0 : 0.7;
        this._master.connect(this._context.destination);
      }
      if (this._context.state === 'suspended') await this._context.resume();
      if (this._destroyed || this._context.state === 'closed') return false;
      if (!this._timer) {
        // One quiet note every other second; the four-note phrase repeats in eight seconds.
        this._timer = setInterval(() => this._ambientTick(), 1000);
      }
      return this._context.state === 'running';
    } catch {
      this._available = false;
      return false;
    }
  }

  setMuted(value) {
    this._muted = Boolean(value);
    try {
      if (!this._master || !this._context || this._context.state === 'closed') return;
      const now = this._context.currentTime;
      const gain = this._master.gain;
      if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
      else {
        const current = gain.value;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(current, now);
      }
      gain.linearRampToValueAtTime(this._muted ? 0 : 0.7, now + 0.06);
    } catch { /* Audio restrictions must not interrupt the game. */ }
  }

  _canPlay() {
    return !this._destroyed && this._available && !this._muted
      && this._context?.state === 'running'
      && (typeof document === 'undefined' || !document.hidden);
  }

  _ambientTick() {
    try {
      if (!this._canPlay()) return;
      const phrase = [196, 0, 246.94, 0, 293.66, 0, 246.94, 0];
      const frequency = phrase[this._ambientBeat];
      this._ambientBeat = (this._ambientBeat + 1) % phrase.length;
      if (frequency) this._tone(frequency, 0, 2.5, 0.018);
    } catch { /* A suspended/hidden tab stays silent. */ }
  }

  play(kind = 'tap') {
    try {
      if (!this._canPlay()) return;
      switch (kind) {
        case 'step': {
          const now = this._context.currentTime;
          if (now - this._lastStepTime < 0.18) return;
          this._lastStepTime = now;
          this._tone(92, 0, 0.09, 0.035);
          this._tone(138, 0.012, 0.065, 0.012);
          break;
        }
        case 'dialogue':
          this._tone(293.66, 0, 0.38, 0.055);
          this._tone(369.99, 0.09, 0.42, 0.035);
          break;
        case 'reward':
          [261.63, 329.63, 392, 523.25].forEach((note, index) => {
            this._tone(note, index * 0.13, 0.8, index === 3 ? 0.045 : 0.04);
          });
          break;
        case 'tap':
        default:
          this._tone(329.63, 0, 0.22, 0.045);
      }
    } catch { /* Missing/blocked audio is a supported silent mode. */ }
  }

  _tone(frequency, delay, duration, volume) {
    let oscillator;
    let envelope;
    let voice;
    try {
      const context = this._context;
      if (!context || context.state !== 'running' || !this._master) return;
      const start = context.currentTime + delay;
      oscillator = context.createOscillator();
      envelope = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(volume, start + Math.min(0.025, duration / 4));
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      envelope.gain.linearRampToValueAtTime(0, start + duration + 0.03);
      oscillator.connect(envelope);
      envelope.connect(this._master);
      voice = { oscillator, envelope };
      this._voices.add(voice);
      oscillator.onended = () => {
        try { oscillator.disconnect(); envelope.disconnect(); } catch { /* Already disposed. */ }
        this._voices.delete(voice);
      };
      oscillator.start(start);
      oscillator.stop(start + duration + 0.04);
    } catch {
      try { oscillator?.disconnect(); envelope?.disconnect(); } catch { /* Already disposed. */ }
      if (voice) this._voices.delete(voice);
    }
  }

  destroy() {
    this._destroyed = true;
    this._available = false;
    this._muted = true;
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    for (const { oscillator, envelope } of this._voices) {
      try { oscillator.onended = null; oscillator.stop(); } catch { /* May have ended. */ }
      try { oscillator.disconnect(); envelope.disconnect(); } catch { /* Already disposed. */ }
    }
    this._voices.clear();
    try { this._master?.disconnect(); } catch { /* Already disposed. */ }
    try { this._context?.close()?.catch(() => {}); } catch { /* Already closed. */ }
    this._master = null;
  }
}
