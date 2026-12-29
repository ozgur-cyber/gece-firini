(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  let ctx = null;
  let muted = false;
  let lastCoinMs = 0;
  let lastWarnMs = 0;
  let lastAngryMs = 0;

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
    g.gain.linearRampToValueAtTime(peak || 0.05, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, freq, peak) {
    const c = ensure();
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq || 2000;
    f.Q.value = 1.6;
    const g = c.createGain();
    g.gain.setValueAtTime(peak || 0.06, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start();
  }

  function playSale() {
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastCoinMs < 240) return;
    lastCoinMs = now;
    tone(1046, 1318, 0.07, 'sine', 0.04, 0);
    tone(1568, 1760, 0.12, 'triangle', 0.032, 0.045);
  }

  function playTeaClink() {
    tone(1760, 1980, 0.08, 'sine', 0.032, 0);
    tone(2489, 2349, 0.11, 'triangle', 0.02, 0.025);
  }

  function playClean() {
    tone(740, 1180, 0.09, 'sine', 0.038, 0);
    tone(1320, 1660, 0.11, 'triangle', 0.028, 0.05);
  }

  function playHeatWarning() {
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastWarnMs < 2800) return;
    lastWarnMs = now;
    tone(940, 940, 0.08, 'square', 0.02, 0);
    tone(940, 940, 0.08, 'square', 0.02, 0.14);
  }

  function playBurn() {
    noise(0.3, 3200, 0.08);
    tone(230, 105, 0.22, 'sawtooth', 0.03, 0);
  }

  function playAngryLeave() {
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastAngryMs < 900) return;
    lastAngryMs = now;
    tone(320, 180, 0.2, 'triangle', 0.038, 0);
    tone(240, 145, 0.2, 'sine', 0.028, 0.08);
  }

  function playCool() {
    noise(0.18, 1500, 0.05);
    tone(640, 380, 0.14, 'sine', 0.025, 0);
  }

  function playPurchase() {
    tone(523, 659, 0.08, 'sine', 0.042, 0);
    tone(784, 987, 0.12, 'triangle', 0.036, 0.06);
  }

  function playEvent() {
    tone(587, 659, 0.08, 'triangle', 0.042, 0);
    tone(880, 1046, 0.16, 'sine', 0.045, 0.09);
  }

  function playDayEnd() {
    tone(523, 523, 0.14, 'sine', 0.04, 0);
    tone(659, 659, 0.14, 'sine', 0.04, 0.13);
    tone(784, 784, 0.26, 'triangle', 0.045, 0.26);
  }

  function playBlocked() { tone(190, 145, 0.09, 'triangle', 0.032, 0); }
  function playUiTap() { tone(620, 740, 0.04, 'sine', 0.02, 0); }

  Firin.audio = Object.freeze({
    init: (m) => { muted = Boolean(m); },
    unlock: () => { ensure(); },
    setMuted: (m) => { muted = Boolean(m); },
    isMuted: () => muted,
    playSale,
    playTeaClink,
    playClean,
    playHeatWarning,
    playBurn,
    playAngryLeave,
    playCool,
    playPurchase,
    playEvent,
    playDayEnd,
    playBlocked,
    playUiTap,
  });
})();
