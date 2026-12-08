// Tiny WebAudio synth — no audio files. Whistle, boot-on-ball thump,
// keeper parry, tackle scuff and a little goal arpeggio, all oscillators.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.muted = true;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.08, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  kick() { this.tone(120, 0.09, 'triangle', 0.16, 0, -60); this.noise(0.05, 0.05); }
  whistle(long = false) {
    const d = long ? 0.55 : 0.22;
    this.tone(2350, d, 'square', 0.05);
    this.tone(2480, d, 'square', 0.04, 0.02);
  }
  save() { this.tone(300, 0.12, 'triangle', 0.14, 0, 160); this.noise(0.08, 0.07); }
  tackle() { this.noise(0.09, 0.1); this.tone(90, 0.08, 'sine', 0.1, 0, -30); }
  wall() { this.tone(180, 0.05, 'sine', 0.05); }
  goal() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.24, 'triangle', 0.13, i * 0.09));
    this.noise(0.5, 0.04, 0.05);
    this.whistle(false);
  }

  play(events) {
    if (!this.ctx || this.muted) return;
    for (const e of events) {
      if (e === 'kick') this.kick();
      else if (e === 'goal') this.goal();
      else if (e === 'whistle') this.whistle(false);
      else if (e === 'save') this.save();
      else if (e === 'tackle') this.tackle();
      else if (e === 'wall') this.wall();
    }
  }
}
