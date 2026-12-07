// Sound, all synthesized by the Web Audio API: no files, no network. A short
// kick thump, the rising whoosh of a shot as it charges, the net's rustle when
// the ball crosses the line, the referee's whistle, and a crowd bed that swells
// with the ball's danger. Every call is safe when audio is unavailable (a
// headless screenshot, a browser that blocks it before a gesture).

let audio = null;

function ctx() {
  if (audio) return audio;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    audio = new AC();
  } catch {
    return null;
  }
  return audio;
}

/** Resume the audio context on the first user gesture (browsers require one). */
export function unlockAudio() {
  const a = ctx();
  if (a && a.state === 'suspended') a.resume();
}

function tone(freq, dur, type, gain, when = 0, slideTo = null) {
  const a = ctx();
  if (!a || a.state !== 'running') return;
  const t = a.currentTime + when;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain, filterFreq, when = 0) {
  const a = ctx();
  if (!a || a.state !== 'running') return;
  const t = a.currentTime + when;
  const n = Math.floor(a.sampleRate * dur);
  const buffer = a.createBuffer(1, n, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t);
}

/** The thump of a boot on the ball. */
export function playKick(power) {
  tone(120 + power * 60, 0.09, 'triangle', 0.12 + power * 0.1);
  noise(0.05, 0.08, 1800);
}

/** A rising whine while a shot is charged; call once when a shot is released. */
export function playShot(charge) {
  tone(300 + charge * 200, 0.18, 'sawtooth', 0.06, 0, 900 + charge * 500);
}

/** The net's rustle and the crowd's roar when the ball crosses the line. */
export function playGoal() {
  noise(0.5, 0.22, 900);
  tone(440, 0.35, 'square', 0.06);
  tone(554, 0.35, 'square', 0.06, 0.1);
  tone(659, 0.5, 'square', 0.06, 0.2);
  noise(1.6, 0.14, 500);
}

/** The referee's whistle: two short blasts. */
export function playWhistle() {
  tone(2350, 0.18, 'sine', 0.05);
  tone(2350, 0.18, 'sine', 0.05, 0.22);
}

/** A muted bounce of the ball off the boards. */
export function playBounce(strength) {
  tone(90, 0.06, 'sine', 0.04 + strength * 0.06);
}
