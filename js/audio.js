(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  let ctx = null;
  let muted = false;
  let lastCoinMs = 0;
  let lastTickMs = 0;
  let coinPitchStep = 0;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (_) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(f0, f1, dur, type, peak, delay) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak || 0.07, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // Punchy rising "pıt-pıt" when picking up stacked simits/tea!
  function playPickup(stackIdx) {
    const step = Math.min(8, stackIdx || 0);
    const base = 360 + step * 38;
    tone(base, base * 1.45, 0.075, 'triangle', 0.065, 0);
  }

  // Soft warm thud/clink when dropping items onto the counter
  function playDrop() {
    tone(290, 210, 0.065, 'sine', 0.055, 0);
    tone(660, 740, 0.07, 'triangle', 0.03, 0.02);
  }

  // Sparkling ascending "çın-çın-çın" when sweeping cash stacks!
  function playCoin() {
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastCoinMs > 420) coinPitchStep = 0;
    if (now - lastCoinMs < 65) return;
    lastCoinMs = now;
    const notes = [880, 988, 1109, 1175, 1319, 1480, 1568, 1760];
    const f = notes[Math.min(notes.length - 1, coinPitchStep)];
    coinPitchStep = Math.min(notes.length - 1, coinPitchStep + 1);
    tone(f, f * 1.18, 0.11, 'sine', 0.06, 0);
    tone(f * 1.5, f * 1.5, 0.09, 'triangle', 0.025, 0.025);
  }

  // Quick soft bill-drain tick while standing on a Floor Unlock Pad
  function playPadTick() {
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastTickMs < 85) return;
    lastTickMs = now;
    tone(620, 720, 0.04, 'triangle', 0.03, 0);
  }

  // Joyful major fanfare when unlocking a new table, oven, window, or staff!
  function playUnlockFanfare() {
    tone(523, 523, 0.11, 'triangle', 0.075, 0);
    tone(659, 659, 0.11, 'triangle', 0.075, 0.08);
    tone(784, 784, 0.12, 'triangle', 0.08, 0.16);
    tone(1046, 1046, 0.28, 'sine', 0.085, 0.24);
  }

  function playClean() {
    tone(784, 1175, 0.08, 'sine', 0.055, 0);
    tone(1319, 1568, 0.11, 'triangle', 0.04, 0.05);
  }

  function playUpgrade() {
    tone(440, 659, 0.09, 'triangle', 0.065, 0);
    tone(659, 880, 0.14, 'sine', 0.07, 0.07);
  }

  function playUiTap() {
    tone(580, 720, 0.045, 'sine', 0.03, 0);
  }

  Firin.audio = Object.freeze({
    init: (m) => { muted = Boolean(m); },
    unlock: () => { ensure(); },
    setMuted: (m) => { muted = Boolean(m); },
    isMuted: () => muted,
    playPickup,
    playDrop,
    playCoin,
    playPadTick,
    playUnlockFanfare,
    playClean,
    playUpgrade,
    playUiTap,
  });
})();
