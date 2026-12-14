// Synthesizes a realistic WhatsApp-like festive ringtone & magical chimes using Web Audio API

class SoundEffects {
  private ctx: AudioContext | null = null;
  private ringInterval: number | null = null;
  private vibrateInterval: number | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    try {
      this.ensureContext();
    } catch {
      // Ignore audio unlock errors
    }
  }

  private playTone(freq: number, startTime: number, duration: number, volume = 0.16, type: OscillatorType = 'sine') {
    const ctx = this.ensureContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playRingPhrase() {
    try {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      // Gentle marimba/bell WhatsApp-inspired festive motif (C5 - E5 - G5 - C6 - G5)
      const notes = [
        { f: 523.25, t: 0.0, d: 0.22 },
        { f: 659.25, t: 0.16, d: 0.22 },
        { f: 783.99, t: 0.32, d: 0.25 },
        { f: 1046.5, t: 0.52, d: 0.45 },
        { f: 783.99, t: 0.78, d: 0.35 },
      ];
      notes.forEach((n) => {
        this.playTone(n.f, now + n.t, n.d, 0.16, 'triangle');
        this.playTone(n.f * 2, now + n.t, n.d * 0.6, 0.04, 'sine');
      });
    } catch {
      // Ignore playback errors before gesture
    }
  }

  public startRingtone() {
    this.stopRingtone();
    this.playRingPhrase();
    this.ringInterval = window.setInterval(() => {
      this.playRingPhrase();
    }, 2400);

    if ('vibrate' in navigator) {
      try {
        navigator.vibrate([400, 200, 400]);
        this.vibrateInterval = window.setInterval(() => {
          navigator.vibrate([400, 200, 400]);
        }, 2400);
      } catch {
        // Ignore vibrate errors
      }
    }
  }

  public stopRingtone() {
    if (this.ringInterval !== null) {
      clearInterval(this.ringInterval);
      this.ringInterval = null;
    }
    if (this.vibrateInterval !== null) {
      clearInterval(this.vibrateInterval);
      this.vibrateInterval = null;
    }
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore
      }
    }
  }

  public playMagicChime() {
    try {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      const sparkle = [783.99, 987.77, 1174.66, 1567.98, 2093.0];
      sparkle.forEach((f, idx) => {
        this.playTone(f, now + idx * 0.08, 0.45, 0.11, 'sine');
      });
    } catch {
      // Ignore
    }
  }

  public playEndCallTone() {
    try {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      this.playTone(480, now, 0.18, 0.14, 'sine');
      this.playTone(360, now + 0.18, 0.28, 0.14, 'sine');
    } catch {
      // Ignore
    }
  }
}

export const soundEffects = new SoundEffects();
