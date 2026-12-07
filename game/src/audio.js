// Synthesized sound for VEILWARDEN v6: every cue is a Web Audio
// oscillator, no audio files, nothing loaded over the network. Audio
// starts only after a user gesture (the first click or key), and M mutes
// everything. If the browser has no AudioContext, every call is a safe
// no-op and the game plays on silently.
let audioCtx = null;
let muted = false;

export function ensureAudio() {
  if (audioCtx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
  } catch {
    audioCtx = null;
  }
}

export function setMuted(value) {
  muted = value;
}

function tone(freq, dur, type, gain, when) {
  if (!audioCtx || muted) return;
  try {
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.08, audioCtx.currentTime + (when || 0));
    amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (when || 0) + dur);
    osc.connect(amp);
    amp.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + (when || 0));
    osc.stop(audioCtx.currentTime + (when || 0) + dur + 0.05);
  } catch {
    // A cue must never break the game.
  }
}

export function playScanPing() {
  tone(880, 0.35, 'sine', 0.07, 0);
  tone(1320, 0.5, 'sine', 0.05, 0.08);
}

export function playDiscoveryChime() {
  tone(523, 0.25, 'triangle', 0.08, 0);
  tone(659, 0.25, 'triangle', 0.08, 0.1);
  tone(784, 0.45, 'triangle', 0.08, 0.2);
}

export function playHazardThud() {
  tone(110, 0.3, 'sawtooth', 0.07, 0);
  tone(82, 0.4, 'sawtooth', 0.06, 0.05);
}

export function playEchoChime() {
  tone(1046, 0.5, 'sine', 0.07, 0);
  tone(784, 0.7, 'sine', 0.06, 0.18);
  tone(523, 0.9, 'sine', 0.05, 0.36);
}

export function playUpgradeBlip() {
  tone(660, 0.15, 'square', 0.05, 0);
  tone(990, 0.25, 'square', 0.05, 0.09);
}

export function playArrival() {
  tone(392, 0.3, 'sine', 0.06, 0);
  tone(587, 0.4, 'sine', 0.06, 0.12);
}
