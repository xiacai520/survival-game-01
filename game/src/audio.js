// Emberwild — small synthesized sounds. WebAudio oscillators only, no audio files,
// so the game stays a handful of static files and loads nothing.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (Ctor) this.ctx = new Ctor();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  blip(freq, duration, type = 'sine', gain = 0.08, slideTo = null) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration + 0.02);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  chop() { this.blip(180, 0.09, 'triangle', 0.1, 90); }
  gather() { this.blip(520, 0.12, 'sine', 0.09, 780); }
  hit() { this.blip(140, 0.12, 'square', 0.07, 70); }
  hurt() { this.blip(220, 0.25, 'sawtooth', 0.08, 90); }
  craft() { this.blip(440, 0.1, 'sine', 0.08, 660); this.blip(660, 0.14, 'sine', 0.06, 880); }
  cook() { this.blip(300, 0.2, 'sine', 0.07, 500); }
  dawn() { this.blip(392, 0.3, 'sine', 0.07, 523); this.blip(523, 0.4, 'sine', 0.05, 784); }
  wolfDie() { this.blip(160, 0.3, 'sawtooth', 0.08, 50); }
  gameOver() { this.blip(330, 0.5, 'triangle', 0.09, 110); }
}
