// WebAudio synth SFX — no audio files, nothing loaded over the network.
// The context is created lazily on the first user gesture; every call is safe
// before that (it just does nothing), so staged screenshots stay silent.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.14;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqA, freqB, dur, type, vol, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone(880, 320, 0.07, 'square', 0.12);
    },
    enemyShoot() {
      tone(300, 180, 0.12, 'sawtooth', 0.08);
    },
    explosion(big = false) {
      noise(big ? 0.5 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1400);
      tone(big ? 160 : 220, 40, big ? 0.45 : 0.25, 'sine', 0.35);
    },
    hit() {
      tone(200, 60, 0.25, 'sawtooth', 0.3);
      noise(0.2, 0.25, 700);
    },
    powerup() {
      tone(523, 523, 0.09, 'sine', 0.2);
      tone(659, 659, 0.09, 'sine', 0.2, 0.08);
      tone(784, 784, 0.14, 'sine', 0.22, 0.16);
    },
    dash() {
      noise(0.18, 0.2, 2400);
    },
    wave() {
      tone(392, 392, 0.12, 'triangle', 0.2);
      tone(523, 523, 0.12, 'triangle', 0.2, 0.1);
      tone(659, 659, 0.2, 'triangle', 0.22, 0.2);
    },
    waveClear() {
      tone(523, 784, 0.15, 'triangle', 0.2);
      tone(784, 1046, 0.2, 'triangle', 0.2, 0.12);
    },
    boss() {
      tone(110, 55, 0.6, 'sawtooth', 0.3);
      noise(0.5, 0.2, 500, 0.1);
    },
    gameOver() {
      tone(392, 392, 0.2, 'triangle', 0.22);
      tone(311, 311, 0.2, 'triangle', 0.22, 0.18);
      tone(233, 155, 0.45, 'triangle', 0.24, 0.36);
    },
  };
}
