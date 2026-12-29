/** All sound is synthesised, which keeps audio files out of the build. */
export class Sfx {
  private ctx?: AudioContext;
  muted = false;

  /** Browsers only allow audio after a gesture, so call this from the first tap. */
  unlock(): void {
    try {
      this.ctx ??= new AudioContext();
      void this.ctx.resume();
    } catch { /* No audio support: the game stays playable. */ }
  }

  suspend(paused: boolean): void {
    if (paused) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  private tone(freq: number, ms: number, type: OscillatorType = 'sine', gain = 0.16, to = freq, delay = 0): void {
    if (!this.ctx || this.muted) return;
    const at = this.ctx.currentTime + delay / 1000;
    const end = at + ms / 1000;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(to, end);
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(at);
    osc.stop(end);
  }

  launch(): void { this.tone(180, 160, 'triangle', 0.2, 420); }
  switchOff(): void { this.tone(900, 45, 'square', 0.07, 200); this.tone(110, 380, 'sine', 0.2, 45, 30); }
  switchOn(): void { this.tone(300, 50, 'square', 0.06, 900); }
  boost(): void { this.tone(260, 260, 'sawtooth', 0.06, 1000); }
  boing(): void { this.tone(150, 260, 'sine', 0.26, 420); this.tone(300, 180, 'triangle', 0.09, 620, 20); }
  hop(): void { this.tone(210, 110, 'sine', 0.16, 340); }
  warp(): void { this.tone(900, 240, 'sine', 0.12, 120); this.tone(120, 260, 'sine', 0.12, 900, 90); }
  slide(): void { this.tone(420, 90, 'triangle', 0.06, 300); }
  clunk(): void { this.tone(130, 90, 'square', 0.07, 70); }
  tick(): void { this.tone(660, 70, 'triangle', 0.14); }
  go(): void { this.tone(990, 200, 'triangle', 0.16, 1320); }
  wall(): void { this.tone(240, 60, 'triangle', 0.12, 160); }
  perfect(): void { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 240, 'triangle', 0.15, f, i * 65)); }
  good(): void { [440, 587].forEach((f, i) => this.tone(f, 200, 'triangle', 0.14, f, i * 80)); }
  miss(): void { this.tone(210, 340, 'sawtooth', 0.08, 80); }
}
