// Every sound the game makes is synthesised here with the Web Audio API: a muted thud for soil, a
// ringing tap for stone, a bright chime for crystal, the whoosh of a gravity seam, a shard's
// arpeggio and the chord of the crown. No audio file is loaded, so the game stays offline.
const MASTER = 0.35;

export function createAudio() {
  let context = null;
  let master = null;
  let noise = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return context;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(context.destination);
    const length = Math.floor(context.sampleRate * 0.5);
    noise = context.createBuffer(1, length, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return context;
  }

  function tone({ type = 'sine', from = 440, to = 440, duration = 0.16, gain = 0.3, delay = 0, sweep = 'exponential' }) {
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const start = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) {
      if (sweep === 'linear') osc.frequency.linearRampToValueAtTime(to, start + duration);
      else osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
    }
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function burst({ duration = 0.12, gain = 0.25, frequency = 900, q = 1, type = 'bandpass', delay = 0 }) {
    const ctx = ensure();
    if (!ctx) return;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const amp = ctx.createGain();
    const start = ctx.currentTime + delay;
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(amp).connect(master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  const MATERIALS = {
    soft: { frequency: 480, q: 0.7, gain: 0.22 },
    stone: { frequency: 1400, q: 2.2, gain: 0.24 },
    wood: { frequency: 820, q: 1.6, gain: 0.22 },
    crystal: { frequency: 2600, q: 6, gain: 0.2 },
  };

  function dig(material = 'soft') {
    const preset = MATERIALS[material] ?? MATERIALS.soft;
    burst({ duration: 0.09, gain: preset.gain, frequency: preset.frequency, q: preset.q });
    burst({ duration: 0.05, gain: preset.gain * 0.6, frequency: preset.frequency * 1.6, q: preset.q, delay: 0.04 });
  }

  function place() {
    burst({ duration: 0.08, gain: 0.26, frequency: 320, q: 0.9, type: 'lowpass' });
    tone({ type: 'triangle', from: 180, to: 120, duration: 0.12, gain: 0.16 });
  }

  function jump() {
    tone({ type: 'triangle', from: 320, to: 620, duration: 0.14, gain: 0.14 });
  }

  function flip() {
    tone({ type: 'sine', from: 780, to: 220, duration: 0.5, gain: 0.2 });
    tone({ type: 'triangle', from: 300, to: 900, duration: 0.45, gain: 0.12, delay: 0.06 });
    burst({ duration: 0.4, gain: 0.12, frequency: 700, q: 0.6 });
  }

  /** A springy boing: up fast, then wobbling back down, for when gravity lets go. */
  function boing() {
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const wobble = ctx.createOscillator();
    const wobbleGain = ctx.createGain();
    const start = ctx.currentTime;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, start);
    osc.frequency.exponentialRampToValueAtTime(780, start + 0.17);
    osc.frequency.exponentialRampToValueAtTime(230, start + 0.66);
    wobble.type = 'sine';
    wobble.frequency.setValueAtTime(24, start);
    wobble.frequency.linearRampToValueAtTime(9, start + 0.62);
    wobbleGain.gain.value = 52;
    wobble.connect(wobbleGain).connect(osc.frequency);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(0.24, start + 0.025);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.64);
    osc.connect(amp).connect(master);
    osc.start(start);
    wobble.start(start);
    osc.stop(start + 0.68);
    wobble.stop(start + 0.68);
    // a little rubbery knock underneath
    tone({ type: 'triangle', from: 150, to: 90, duration: 0.16, gain: 0.14 });
  }

  function shard() {
    [0, 0.09, 0.18, 0.28].forEach((delay, index) => {
      tone({ type: 'triangle', from: 660 * Math.pow(1.26, index), duration: 0.3, gain: 0.2, delay });
      tone({ type: 'sine', from: 1320 * Math.pow(1.26, index), duration: 0.24, gain: 0.08, delay: delay + 0.01 });
    });
  }

  function hurt() {
    tone({ type: 'sawtooth', from: 220, to: 70, duration: 0.42, gain: 0.22 });
    burst({ duration: 0.25, gain: 0.16, frequency: 220, q: 0.8, type: 'lowpass' });
  }

  function win() {
    [523, 659, 784, 1047].forEach((frequency, index) => {
      tone({ type: 'triangle', from: frequency, duration: 1.4, gain: 0.14, delay: index * 0.12 });
      tone({ type: 'sine', from: frequency * 2, duration: 1.2, gain: 0.06, delay: index * 0.12 + 0.02 });
    });
  }

  function lose() {
    [392, 330, 262, 196].forEach((frequency, index) => {
      tone({ type: 'triangle', from: frequency, duration: 0.5, gain: 0.16, delay: index * 0.16 });
    });
  }

  function click() {
    tone({ type: 'square', from: 880, to: 660, duration: 0.06, gain: 0.08 });
  }

  function step() {
    burst({ duration: 0.05, gain: 0.06, frequency: 260, q: 1, type: 'lowpass' });
  }

  function setMuted(next) {
    muted = next;
    if (master) master.gain.value = muted ? 0 : MASTER;
  }

  function isMuted() {
    return muted;
  }

  return { ensure, dig, place, jump, flip, boing, shard, hurt, win, lose, click, step, setMuted, isMuted };
}
