// Sound for Emberfall Deck: every sound is synthesized live with WebAudio —
// no audio files, no network. A short blip for a card, a thud for a hit, a
// warm chord for a victory. Silent until the player first interacts, as
// browsers require, and a mute toggle lives on the title screen.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function sfxDraw() {
  tone(620, 0.07, 'triangle', 0.05, 0, 880);
}

export function sfxPlayCard() {
  tone(440, 0.09, 'triangle', 0.08, 0, 660);
  tone(880, 0.08, 'sine', 0.05, 0.05);
}

export function sfxHit() {
  tone(180, 0.12, 'sawtooth', 0.09, 0, 90);
  tone(1200, 0.05, 'square', 0.04, 0, 500);
}

export function sfxBlock() {
  tone(300, 0.1, 'sine', 0.07, 0, 180);
}

export function sfxEnemyDie() {
  tone(220, 0.25, 'sawtooth', 0.08, 0, 55);
  tone(440, 0.2, 'triangle', 0.05, 0.08, 110);
}

export function sfxHeal() {
  tone(523, 0.12, 'sine', 0.06);
  tone(659, 0.12, 'sine', 0.06, 0.09);
  tone(784, 0.18, 'sine', 0.06, 0.18);
}

export function sfxWin() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.07, i * 0.11));
}

export function sfxLose() {
  const notes = [392, 330, 262, 196];
  notes.forEach((n, i) => tone(n, 0.3, 'sine', 0.06, i * 0.14));
}

export function sfxClick() {
  tone(700, 0.05, 'sine', 0.05);
}
