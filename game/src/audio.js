// Lumen Reef — every sound is one short WebAudio oscillator, made on the spot.
// No audio files, no network, nothing to load: the game is silent until the
// first gesture unlocks the AudioContext, and stays silent if that fails.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  /** Build the context on a user gesture; browsers forbid it before one. */
  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** One blip: a sine/triangle tone that slides from `from` to `to` Hz. */
  function blip(from, to, seconds, type = 'sine', volume = 1) {
    if (muted || !ctx || !master) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  /** A short burst of filtered noise, for a hit. */
  function thud() {
    if (muted || !ctx || !master) return;
    try {
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.18);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(now);
    } catch {
      // As above: never let sound break play.
    }
  }

  return {
    ensure,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    pickup(combo) {
      // The blip climbs with the chain, so a long combo sounds like one.
      blip(520 + Math.min(combo, 8) * 45, 780 + Math.min(combo, 8) * 45, 0.09, 'sine', 0.8);
    },
    ember() {
      blip(660, 1320, 0.16, 'triangle', 0.9);
      blip(990, 1980, 0.2, 'sine', 0.5);
    },
    dash() {
      blip(300, 90, 0.14, 'sawtooth', 0.35);
    },
    hit() {
      thud();
      blip(220, 55, 0.3, 'square', 0.5);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        window.setTimeout(() => blip(freq, freq, 0.14, 'triangle', 0.7), i * 70);
      });
    },
    gameOver() {
      [392, 330, 262, 196].forEach((freq, i) => {
        window.setTimeout(() => blip(freq, freq * 0.9, 0.22, 'triangle', 0.6), i * 130);
      });
    },
    start() {
      blip(440, 880, 0.12, 'triangle', 0.6);
    },
  };
}
