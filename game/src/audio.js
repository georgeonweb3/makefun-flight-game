// audio.js: every sound is synthesized with WebAudio — an engine hum that
// follows the throttle, a chime for rings, a blip for fuel, a beep for
// warnings and a thud for crashes. No audio files, no network. Audio starts
// only after the player's first gesture (the browser's rule).

export function makeAudio() {
  return {
    ctx: null,
    master: null,
    engine: null,
    engineGain: null,
    muted: false,
    started: false,
  };
}

export function ensureAudio(audio) {
  if (audio.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    // Engine: a low sawtooth plus a soft sine, through a low-pass filter.
    audio.engine = audio.ctx.createOscillator();
    audio.engine.type = 'sawtooth';
    audio.engine.frequency.value = 70;
    const sub = audio.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 35;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0.0;
    audio.engine.connect(filter);
    sub.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engine.start();
    sub.start();
    audio.sub = sub;
    audio.filter = filter;
    audio.started = true;
  } catch {
    // No audio device, no problem: the game plays silent.
  }
}

export function setEngine(audio, throttle, speed, boosting) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime;
  const freq = 62 + throttle * 55 + (boosting ? 26 : 0);
  audio.engine.frequency.setTargetAtTime(freq, t, 0.12);
  audio.sub.frequency.setTargetAtTime(freq / 2, t, 0.12);
  audio.filter.frequency.setTargetAtTime(260 + speed * 2.2, t, 0.2);
  audio.engineGain.gain.setTargetAtTime(
    audio.muted ? 0 : 0.05 + throttle * 0.05,
    t,
    0.15,
  );
}

function tone(audio, freq, dur, type, vol, when = 0) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function ringChime(audio, combo) {
  const base = 660 + Math.min(combo, 8) * 40;
  tone(audio, base, 0.22, 'sine', 0.32);
  tone(audio, base * 1.5, 0.3, 'sine', 0.26, 0.07);
}

export function fuelBlip(audio) {
  tone(audio, 520, 0.12, 'triangle', 0.3);
  tone(audio, 780, 0.16, 'triangle', 0.28, 0.08);
}

export function warnBeep(audio) {
  tone(audio, 220, 0.18, 'square', 0.16);
}

export function crashThud(audio) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime;
  const noise = audio.ctx.createBufferSource();
  const len = audio.ctx.sampleRate * 0.5;
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  noise.buffer = buf;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.5, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  noise.connect(gain);
  gain.connect(audio.master);
  noise.start(t);
  tone(audio, 55, 0.5, 'sine', 0.5);
}

export function levelFanfare(audio) {
  [523, 659, 784, 1047].forEach((f, i) => tone(audio, f, 0.32, 'triangle', 0.26, i * 0.11));
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) {
    audio.master.gain.value = audio.muted ? 0 : 0.5;
  }
  return audio.muted;
}
