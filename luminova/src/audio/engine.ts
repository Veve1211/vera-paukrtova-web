/**
 * Generative ambient soundscape, synthesised live with Web Audio.
 * No samples: every sound is original and royalty-free by construction.
 */

const PROGRESSION: number[][] = [
  // Dmaj9 · Bm11 · Gmaj9(#11) · Aadd9 — open, unresolved, calm
  [73.42, 146.83, 220.0, 329.63, 369.99, 554.37],
  [61.74, 123.47, 185.0, 277.18, 329.63, 440.0],
  [49.0, 98.0, 146.83, 246.94, 277.18, 369.99],
  [55.0, 110.0, 164.81, 246.94, 329.63, 493.88],
];
const SHIMMER = [587.33, 659.25, 739.99, 880.0, 987.77, 1108.73, 1318.51];

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private reverb!: ConvolverNode;
  private wet!: GainNode;
  private dry!: GainNode;
  private padFilter!: BiquadFilterNode;
  private voices: { osc: OscillatorNode[]; gain: GainNode }[] = [];
  private chordIndex = 0;
  private timers: number[] = [];
  private enabled = false;

  get ready() {
    return this.ctx !== null;
  }

  /** Must be called from a user gesture (autoplay policy). */
  async start(enabled: boolean) {
    this.enabled = enabled;
    if (!this.ctx) this.build();
    if (enabled) await this.resume();
  }

  private build() {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx({ latencyHint: "playback" });
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(6.5, 2.6);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.55;
    this.dry = ctx.createGain();
    this.dry.gain.value = 0.5;
    this.reverb.connect(this.wet).connect(this.master);
    this.dry.connect(this.master);

    // Pad
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = "lowpass";
    this.padFilter.frequency.value = 900;
    this.padFilter.Q.value = 0.4;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.035;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 380;
    lfo.connect(lfoGain).connect(this.padFilter.frequency);
    lfo.start();
    const padGain = ctx.createGain();
    padGain.gain.value = 0.16;
    this.padFilter.connect(padGain);
    padGain.connect(this.reverb);
    padGain.connect(this.dry);

    const chord = PROGRESSION[0]!;
    chord.forEach((f, i) => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const a = ctx.createOscillator();
      a.type = i === 0 ? "sine" : "triangle";
      a.frequency.value = f;
      const b = ctx.createOscillator();
      b.type = "sine";
      b.frequency.value = f;
      b.detune.value = 7 + i * 1.5;
      a.connect(gain);
      b.connect(gain);
      // Each voice breathes at its own slow rate.
      const swell = ctx.createOscillator();
      swell.frequency.value = 0.04 + i * 0.013;
      const swellDepth = ctx.createGain();
      swellDepth.gain.value = 0.05;
      swell.connect(swellDepth).connect(gain.gain);
      gain.connect(this.padFilter);
      a.start();
      b.start();
      swell.start();
      gain.gain.setTargetAtTime(i === 0 ? 0.11 : 0.075 / (1 + i * 0.25), ctx.currentTime, 3);
      this.voices.push({ osc: [a, b], gain });
    });

    this.timers.push(window.setInterval(() => this.nextChord(), 19000));
    const shimmerLoop = () => {
      this.shimmer();
      this.timers.push(window.setTimeout(shimmerLoop, 3500 + Math.random() * 6000));
    };
    this.timers.push(window.setTimeout(shimmerLoop, 4000));
  }

  private impulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  private nextChord() {
    if (!this.ctx) return;
    this.chordIndex = (this.chordIndex + 1) % PROGRESSION.length;
    const chord = PROGRESSION[this.chordIndex]!;
    const t = this.ctx.currentTime;
    this.voices.forEach((v, i) => {
      for (const o of v.osc) o.frequency.setTargetAtTime(chord[i]!, t, 2.5);
    });
  }

  private shimmer() {
    if (!this.ctx || !this.enabled) return;
    const f = SHIMMER[Math.floor(Math.random() * SHIMMER.length)]!;
    this.bell(f, 0.03, Math.random() * 1.6 - 0.8, 5);
  }

  private bell(freq: number, level: number, pan: number, decay: number, when = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + when;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(level, t + 0.012);
    out.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    out.connect(panner);
    panner.connect(this.reverb);
    panner.connect(this.dry);
    // Bell-like partials
    [
      [1, 1],
      [2.0, 0.35],
      [3.01, 0.14],
      [4.2, 0.06],
    ].forEach(([ratio, amp]) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = freq * ratio!;
      const g = ctx.createGain();
      g.gain.value = amp!;
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + decay + 0.1);
    });
  }

  /** A world sings its note. */
  tone(freq: number, pan = 0) {
    if (!this.ctx || !this.enabled) return;
    this.bell(freq, 0.16, pan, 4.5);
    this.bell(freq * 1.5, 0.04, -pan, 3.5, 0.18);
  }

  /** The First Light answers a touch. */
  light() {
    if (!this.ctx || !this.enabled) return;
    [587.33, 739.99, 880.0, 1108.73].forEach((f, i) => this.bell(f, 0.07, i % 2 ? 0.4 : -0.4, 4, i * 0.09));
  }

  /** The great swell of a new world being born. */
  birth(notes: number[], radiant = false) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Rising filtered-noise breath
    const noise = ctx.createBufferSource();
    noise.buffer = this.impulse(2.2, 0.01);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.5;
    bp.frequency.setValueAtTime(200, t);
    bp.frequency.exponentialRampToValueAtTime(3200, t + 1.7);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.12, t + 1.5);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    noise.connect(bp).connect(ng).connect(this.reverb);
    noise.start(t);
    // Deep warm bloom at the moment of birth
    const sub = ctx.createOscillator();
    sub.frequency.setValueAtTime(110, t + 1.7);
    sub.frequency.exponentialRampToValueAtTime(48, t + 3.8);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t + 1.7);
    sg.gain.linearRampToValueAtTime(0.22, t + 1.75);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    sub.connect(sg).connect(this.master);
    sub.start(t + 1.7);
    sub.stop(t + 4.6);
    // Arpeggiated chord of the newborn world
    const chord = radiant ? [220, 277.18, 329.63, 440, 554.37, 659.25, 880] : notes;
    chord.forEach((f, i) => this.bell(f, radiant ? 0.1 : 0.12, (i / chord.length) * 1.6 - 0.8, 6, 1.72 + i * 0.12));
  }

  async setEnabled(on: boolean) {
    this.enabled = on;
    if (!this.ctx) return;
    if (on) await this.resume();
    else {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(0, t, 0.4);
      window.setTimeout(() => {
        if (!this.enabled) void this.ctx?.suspend();
      }, 1800);
    }
  }

  private async resume() {
    if (!this.ctx) return;
    await this.ctx.resume();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0.9, t, 1.6);
  }
}

export const audio = new AudioEngine();
