(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  let ctx = null;
  let muted = false;
  let lastCoinMs = 0;
  let lastHeatWarnMs = 0;
  let lastAngryMs = 0;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch (_) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type, gainPeak, delay) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak || 0.06, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, filterFreq, gainPeak) {
    const c = ensureContext();
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 2200;
    filter.Q.value = 1.6;
    const gain = c.createGain();
    gain.gain.setValueAtTime(gainPeak || 0.08, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  // Çay bardağı çınlaması
  function playTeaPour() {
    tone(1480, 1760, 0.09, 'sine', 0.045, 0);
    tone(2217, 2093, 0.14, 'triangle', 0.025, 0.03);
  }

  // Kasa "tık-çın"
  function playCoinSale() {
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastCoinMs < 240) return;
    lastCoinMs = now;
    tone(880, 880, 0.045, 'triangle', 0.03, 0);
    tone(1318, 1568, 0.13, 'sine', 0.045, 0.045);
  }

  // Fırın aşırı ısı uyarı "bıp"
  function playHeatWarning() {
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastHeatWarnMs < 2600) return;
    lastHeatWarnMs = now;
    tone(980, 980, 0.08, 'square', 0.022, 0);
    tone(980, 980, 0.08, 'square', 0.022, 0.13);
  }

  // Tepsi yanma "cız"
  function playBurn() {
    noiseBurst(0.32, 3400, 0.09);
    tone(240, 110, 0.24, 'sawtooth', 0.035, 0);
  }

  // Müşteri memnuniyetsiz ayrılma
  function playAngryLeave() {
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastAngryMs < 900) return;
    lastAngryMs = now;
    tone(330, 185, 0.22, 'triangle', 0.04, 0);
    tone(260, 155, 0.22, 'sine', 0.03, 0.08);
  }

  function playPurchase() {
    tone(523, 659, 0.08, 'sine', 0.045, 0);
    tone(784, 987, 0.12, 'triangle', 0.04, 0.06);
  }

  function playCoolDown() {
    noiseBurst(0.18, 1400, 0.055);
    tone(660, 392, 0.14, 'sine', 0.028, 0);
  }

  function playEvent() {
    tone(587, 587, 0.08, 'triangle', 0.045, 0);
    tone(880, 1046, 0.16, 'sine', 0.05, 0.09);
  }

  function playDayEnd() {
    tone(523, 523, 0.15, 'sine', 0.045, 0);
    tone(659, 659, 0.15, 'sine', 0.045, 0.14);
    tone(784, 784, 0.28, 'triangle', 0.05, 0.28);
  }

  function playBlocked() {
    tone(190, 150, 0.09, 'triangle', 0.035, 0);
  }

  function playUiTap() {
    tone(620, 740, 0.04, 'sine', 0.022, 0);
  }

  Firin.audio = Object.freeze({
    init: (isMuted) => { muted = Boolean(isMuted); },
    unlock: () => { ensureContext(); },
    setMuted: (isMuted) => { muted = Boolean(isMuted); },
    isMuted: () => muted,
    playTeaPour,
    playCoinSale,
    playHeatWarning,
    playBurn,
    playAngryLeave,
    playPurchase,
    playCoolDown,
    playEvent,
    playDayEnd,
    playBlocked,
    playUiTap,
  });
})();
