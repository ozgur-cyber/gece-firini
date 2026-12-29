(() => {
  'use strict';

  window.Firin = window.Firin || {};

  const MAX_VOICES = 12;
  const MASTER_GAIN_UNMUTED = 0.75;
  const NOISE_DURATION = 0.2;

  const COOLDOWNS = {
    teaPour: 75,
    coinManual: 90,
    coinAuto: 260,
    purchase: 90,
    golden: 250,
    quest: 200,
    milestone: 200,
    prestige: 600,
    uiTap: 45,
    blocked: 120
  };

  let ctx = null;
  let masterCompressor = null;
  let masterGain = null;
  let noiseBuffer = null;
  let muted = false;
  let activeVoices = 0;
  let listenersBound = false;
  const lastPlayed = Object.create(null);

  function nowMs() {
    return typeof performance !== 'undefined' && performance.now
      ? performance.now()
      : Date.now();
  }

  function jitter(base, pct) {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  function ensureContext() {
    if (ctx) return ctx;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      masterCompressor = ctx.createDynamicsCompressor();
      masterCompressor.threshold.setValueAtTime(-14, ctx.currentTime);
      masterCompressor.knee.setValueAtTime(18, ctx.currentTime);
      masterCompressor.ratio.setValueAtTime(4, ctx.currentTime);
      masterCompressor.attack.setValueAtTime(0.005, ctx.currentTime);
      masterCompressor.release.setValueAtTime(0.12, ctx.currentTime);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : MASTER_GAIN_UNMUTED, ctx.currentTime);

      masterCompressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Single reusable 0.2s mono white-noise buffer
      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * NOISE_DURATION));
      noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return ctx;
    } catch (_) {
      ctx = null;
      return null;
    }
  }

  function canPlay(id, isNonCritical) {
    if (muted) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    const t = nowMs();
    const minGap = COOLDOWNS[id] || 60;
    if (lastPlayed[id] && t - lastPlayed[id] < minGap) {
      return false;
    }
    if (isNonCritical && activeVoices >= MAX_VOICES - 2) {
      return false;
    }
    if (activeVoices >= MAX_VOICES) {
      return false;
    }
    if (!ctx || ctx.state !== 'running') {
      return false;
    }
    lastPlayed[id] = t;
    return true;
  }

  function trackVoice(node, durationSec) {
    activeVoices++;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      activeVoices = Math.max(0, activeVoices - 1);
      try {
        node.disconnect();
      } catch (_) {
        // Ignore already-disconnected nodes
      }
    };
    try {
      node.onended = release;
    } catch (_) {
      // Fallback timer handles release
    }
    setTimeout(release, Math.ceil(durationSec * 1000) + 120);
  }

  function playTone(opts) {
    if (!ctx || !masterCompressor || activeVoices >= MAX_VOICES) return;
    const {
      type = 'sine',
      freq,
      endFreq = null,
      delay = 0,
      attack = 0.003,
      decay = 0.16,
      gain = 0.12,
      dest = masterCompressor
    } = opts;
    try {
      const start = ctx.currentTime + delay;
      const stop = start + attack + decay + 0.02;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freq), start);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + attack + decay);
      }

      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + attack);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);

      osc.connect(amp);
      amp.connect(dest);

      trackVoice(osc, delay + attack + decay + 0.04);
      osc.start(start);
      osc.stop(stop);
    } catch (_) {
      // Headless / suspended AudioContext safety
    }
  }

  function playNoise(opts) {
    if (!ctx || !noiseBuffer || !masterCompressor || activeVoices >= MAX_VOICES) return;
    const {
      filterType = 'bandpass',
      freq = 1500,
      q = 1.8,
      delay = 0,
      attack = 0.005,
      decay = 0.055,
      gain = 0.06
    } = opts;
    try {
      const start = ctx.currentTime + delay;
      const stop = Math.min(start + attack + decay + 0.02, start + NOISE_DURATION);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, start);
      filter.Q.setValueAtTime(q, start);

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + attack);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);

      src.connect(filter);
      filter.connect(amp);
      amp.connect(masterCompressor);

      trackVoice(src, delay + attack + decay + 0.04);
      src.start(start);
      src.stop(stop);
    } catch (_) {
      // Ignore noise playback errors
    }
  }

  function unlock() {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    try {
      if (audioCtx.state === 'suspended') {
        const res = audioCtx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch (_) {
      // Safe no-op in restricted environments
    }
  }

  function bindUnlockListeners() {
    if (listenersBound || typeof document === 'undefined') return;
    listenersBound = true;
    const handler = () => unlock();
    document.addEventListener('pointerdown', handler, { passive: true });
    document.addEventListener('touchstart', handler, { passive: true });
    document.addEventListener('keydown', handler, { passive: true });
  }

  function init(initialMuted = false) {
    muted = Boolean(initialMuted);
    bindUnlockListeners();
    if (masterGain && ctx) {
      try {
        masterGain.gain.setValueAtTime(muted ? 0 : MASTER_GAIN_UNMUTED, ctx.currentTime);
      } catch (_) {}
    }
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    if (masterGain && ctx) {
      try {
        masterGain.gain.setValueAtTime(muted ? 0 : MASTER_GAIN_UNMUTED, ctx.currentTime);
      } catch (_) {}
    }
  }

  function isMuted() {
    return muted;
  }

  // 1. Tea glass "çın" + subtle pour hiss
  function playTeaPour() {
    if (!canPlay('teaPour', false)) return;
    playTone({ type: 'sine', freq: jitter(2420, 0.03), attack: 0.002, decay: 0.16, gain: 0.18 });
    playTone({ type: 'triangle', freq: jitter(3190, 0.03), attack: 0.001, decay: 0.095, gain: 0.07 });
    playNoise({ filterType: 'bandpass', freq: 1500, q: 1.8, attack: 0.005, decay: 0.055, gain: 0.06 });
  }

  // 2. Coin sale (manual or quieter throttled auto)
  function playCoinSale(isAuto = false) {
    const id = isAuto ? 'coinAuto' : 'coinManual';
    if (!canPlay(id, Boolean(isAuto))) return;
    const peak = isAuto ? 0.075 : 0.17;
    playTone({ type: 'sine', freq: jitter(987.77, 0.015), attack: 0.003, decay: 0.08, gain: peak });
    playTone({ type: 'sine', freq: jitter(1318.51, 0.015), delay: 0.045, attack: 0.003, decay: 0.17, gain: peak });
    if (!isAuto) {
      playTone({ type: 'triangle', freq: jitter(2637, 0.015), delay: 0.045, attack: 0.002, decay: 0.09, gain: 0.055 });
    }
  }

  // 3. Station / Upgrade purchase warm C-major arpeggio
  function playPurchase() {
    if (!canPlay('purchase', false)) return;
    try {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2800, ctx.currentTime);
      lp.connect(masterCompressor);
      playTone({ type: 'triangle', freq: 523.25, delay: 0, attack: 0.005, decay: 0.18, gain: 0.14, dest: lp });
      playTone({ type: 'triangle', freq: 659.25, delay: 0.045, attack: 0.005, decay: 0.18, gain: 0.14, dest: lp });
      playTone({ type: 'triangle', freq: 783.99, delay: 0.09, attack: 0.005, decay: 0.18, gain: 0.14, dest: lp });
      setTimeout(() => { try { lp.disconnect(); } catch (_) {} }, 520);
    } catch (_) {}
  }

  // 4. Golden Simit / Bonus pentatonic sparkle sweep
  function playGoldenBonus() {
    if (!canPlay('golden', false)) return;
    const notes = [783.99, 987.77, 1174.66, 1567.98, 1975.53];
    notes.forEach((f, idx) => {
      playTone({ type: 'sine', freq: f, delay: idx * 0.042, attack: 0.004, decay: 0.24, gain: 0.16 });
      if (idx % 2 === 0) {
        playTone({ type: 'triangle', freq: f * 1.5, delay: idx * 0.042, attack: 0.003, decay: 0.14, gain: 0.045 });
      }
    });
    playNoise({ filterType: 'highpass', freq: 3500, q: 0.9, delay: 0.02, attack: 0.005, decay: 0.12, gain: 0.04 });
  }

  // 5. Quest Claim warm F-major bell triad
  function playQuestClaim() {
    if (!canPlay('quest', false)) return;
    const notes = [
      { f: 698.46, d: 0 },
      { f: 880.00, d: 0.055 },
      { f: 1046.50, d: 0.11 },
      { f: 1396.91, d: 0.175 }
    ];
    notes.forEach(({ f, d }) => {
      playTone({ type: 'sine', freq: f, delay: d, attack: 0.004, decay: 0.32, gain: 0.16 });
      playTone({ type: 'triangle', freq: f * 2, delay: d, attack: 0.003, decay: 0.18, gain: 0.04 });
    });
  }

  // 6. Milestone hit (bright F-major chime)
  function playMilestone() {
    if (!canPlay('milestone', false)) return;
    const notes = [
      { f: 783.99, d: 0 },
      { f: 1046.50, d: 0.05 },
      { f: 1318.51, d: 0.10 },
      { f: 1567.98, d: 0.15 }
    ];
    notes.forEach(({ f, d }) => {
      playTone({ type: 'sine', freq: f, delay: d, attack: 0.004, decay: 0.28, gain: 0.15 });
      playTone({ type: 'triangle', freq: f, delay: d, attack: 0.004, decay: 0.16, gain: 0.05 });
    });
  }

  // 7. Prestige / New Branch celebratory fanfare
  function playPrestige() {
    if (!canPlay('prestige', false)) return;
    try {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, ctx.currentTime);
      lp.frequency.linearRampToValueAtTime(3400, ctx.currentTime + 0.55);
      lp.connect(masterCompressor);

      // Opening warm chord C4 + G4 + C5
      [261.63, 392.00, 523.25].forEach((f) => {
        playTone({ type: 'triangle', freq: f, delay: 0, attack: 0.012, decay: 0.30, gain: 0.10, dest: lp });
      });
      // Rising steps D5 -> E5 -> G5
      playTone({ type: 'triangle', freq: 587.33, delay: 0.14, attack: 0.01, decay: 0.22, gain: 0.12, dest: lp });
      playTone({ type: 'triangle', freq: 659.25, delay: 0.26, attack: 0.01, decay: 0.22, gain: 0.12, dest: lp });
      playTone({ type: 'triangle', freq: 783.99, delay: 0.38, attack: 0.01, decay: 0.22, gain: 0.13, dest: lp });
      // Triumphant final chord C4 + G4 + C5 + E5 + G5 + C6
      [261.63, 392.00, 523.25, 659.25, 783.99, 1046.50].forEach((f) => {
        playTone({ type: 'sine', freq: f, delay: 0.52, attack: 0.012, decay: 0.62, gain: 0.085, dest: lp });
      });
      setTimeout(() => { try { lp.disconnect(); } catch (_) {} }, 1450);
    } catch (_) {}
  }

  // 8. Subtle UI tap
  function playUiTap() {
    if (!canPlay('uiTap', false)) return;
    playTone({ type: 'triangle', freq: jitter(420, 0.02), endFreq: 220, attack: 0.002, decay: 0.028, gain: 0.055 });
  }

  // 9. Blocked / disabled gentle thud
  function playBlocked() {
    if (!canPlay('blocked', false)) return;
    playTone({ type: 'sine', freq: 165, endFreq: 128, attack: 0.003, decay: 0.055, gain: 0.06 });
  }

  window.Firin.audio = {
    init,
    unlock,
    setMuted,
    isMuted,
    playTeaPour,
    playCoinSale,
    playPurchase,
    playMilestone,
    playGoldenBonus,
    playQuestClaim,
    playPrestige,
    playUiTap,
    playBlocked
  };
})();
