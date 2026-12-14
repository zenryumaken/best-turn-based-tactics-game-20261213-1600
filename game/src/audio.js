// Tiny Web Audio bleeps — no audio files, created on first user gesture.
let ctx = null, unlocked = false;
export function unlockAudio() { unlocked = true; }
export function beep(freq, dur = 0.09, type = 'square', gain = 0.04) {
  if (!unlocked) return; // no AudioContext before a user gesture (no console warnings)
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  } catch { /* sound is optional */ }
}
export const sfx = {
  move: () => beep(330, 0.06), hit: () => beep(140, 0.14, 'sawtooth', 0.06),
  douse: () => beep(880, 0.16, 'sine', 0.05), rain: () => { beep(520, 0.3, 'sine', 0.06); beep(780, 0.4, 'sine', 0.05); },
  win: () => { beep(523, 0.15); beep(659, 0.15); beep(784, 0.3); },
  lose: () => beep(110, 0.5, 'sawtooth', 0.06), click: () => beep(440, 0.05),
};
