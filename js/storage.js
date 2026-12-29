(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const stateMod = Firin.state;

  const SAVE_KEY = 'gece_firini_save_v3';
  let lastSavedAt = 0;
  let resetting = false;

  function sanitize(raw) {
    if (!raw || typeof raw !== 'object' || raw.schemaVersion !== 3) return null;
    const base = stateMod.createInitialState(Date.now(), {
      soundMuted: Boolean(raw.settings && raw.settings.soundMuted),
      branchIndex: Number(raw.branchIndex) || 0,
      totalPrestiges: Number(raw.totalPrestiges) || 0,
      lifetimeEarned: Number(raw.lifetimeEarned) || 0,
    });

    if (Number.isFinite(raw.cash)) base.cash = Math.round(raw.cash);
    if (Number.isFinite(raw.day) && raw.day >= 1) base.day = Math.floor(raw.day);
    if (Number.isFinite(raw.dayTimeSec)) base.dayTimeSec = Math.max(0, Math.min(config.DAY_DURATION_SEC, raw.dayTimeSec));
    if (Number.isFinite(raw.reputation)) base.reputation = Math.max(1, Math.min(5, raw.reputation));
    if (Number.isFinite(raw.debtDays)) base.debtDays = Math.max(0, Math.floor(raw.debtDays));
    if (Number.isFinite(raw.runEarned)) base.runEarned = Math.max(0, Math.round(raw.runEarned));
    if (Number.isFinite(raw.furnitureTier)) base.furnitureTier = Math.max(1, Math.min(config.FURNITURE_TIERS.length, Math.floor(raw.furnitureTier)));

    config.STATIONS.forEach((s) => {
      if (raw.levels && Number.isFinite(raw.levels[s.id])) base.levels[s.id] = Math.max(0, Math.floor(raw.levels[s.id]));
      if (raw.prices && Number.isFinite(raw.prices[s.id])) base.prices[s.id] = Math.max(s.minPrice, Math.min(s.maxPrice, Math.round(raw.prices[s.id])));
      if (raw.heat && Number.isFinite(raw.heat[s.id])) base.heat[s.id] = Math.max(22, Math.min(100, raw.heat[s.id]));
    });
    config.MATERIALS.forEach((m) => {
      if (raw.stock && Number.isFinite(raw.stock[m.id])) base.stock[m.id] = Math.max(0, Math.floor(raw.stock[m.id]));
      if (raw.wholesalePrices && Number.isFinite(raw.wholesalePrices[m.id])) base.wholesalePrices[m.id] = Math.max(2, Math.round(raw.wholesalePrices[m.id]));
    });
    config.TABLES.forEach((t) => {
      if (raw.tables && raw.tables[t.id]) {
        base.tables[t.id] = {
          unlocked: Boolean(raw.tables[t.id].unlocked),
          dirty: Boolean(raw.tables[t.id].dirty),
          dirtyPlates: Math.max(0, Math.floor(Number(raw.tables[t.id].dirtyPlates) || 0)),
          tipsPending: Math.max(0, Math.round(Number(raw.tables[t.id].tipsPending) || 0)),
        };
      }
    });
    config.DECOR_UPGRADES.forEach((d) => {
      if (raw.decor && raw.decor[d.id]) base.decor[d.id] = true;
    });
    config.STAFF.forEach((p) => {
      if (raw.staff && raw.staff[p.id]) {
        base.staff[p.id] = {
          hired: Boolean(raw.staff[p.id].hired),
          fatigue: Math.max(0, Math.min(100, Number(raw.staff[p.id].fatigue) || 0)),
          resting: Boolean(raw.staff[p.id].resting),
        };
      }
    });
    config.QUESTS.forEach((q) => {
      if (raw.claimedQuests && raw.claimedQuests[q.id]) base.claimedQuests[q.id] = true;
    });
    if (raw.today && typeof raw.today === 'object') {
      Object.keys(base.today).forEach((k) => { if (Number.isFinite(raw.today[k])) base.today[k] = Math.max(0, Math.round(raw.today[k])); });
    }
    if (raw.stats && typeof raw.stats === 'object') {
      Object.keys(base.stats).forEach((k) => { if (Number.isFinite(raw.stats[k])) base.stats[k] = Math.max(0, Math.round(raw.stats[k])); });
    }
    base.lastExitAt = Number.isFinite(raw.lastExitAt) ? raw.lastExitAt : Date.now();
    return base;
  }

  function loadGame() {
    try {
      const txt = window.localStorage.getItem(SAVE_KEY);
      if (!txt) return { state: stateMod.createInitialState(Date.now()), isNew: true };
      const clean = sanitize(JSON.parse(txt));
      if (!clean) return { state: stateMod.createInitialState(Date.now()), isNew: true };
      lastSavedAt = clean.lastExitAt;
      return { state: clean, isNew: false };
    } catch (_) {
      return { state: stateMod.createInitialState(Date.now()), isNew: true };
    }
  }

  function saveGame(state) {
    if (resetting || !state) return false;
    try {
      state.lastExitAt = Date.now();
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      lastSavedAt = state.lastExitAt;
      return true;
    } catch (_) {
      return false;
    }
  }

  function clearGame() {
    try { window.localStorage.removeItem(SAVE_KEY); return true; } catch (_) { return false; }
  }

  Firin.storage = Object.freeze({
    SAVE_KEY,
    loadGame,
    saveGame,
    clearGame,
    getLastSavedAt: () => lastSavedAt,
    setResetting: (v) => { resetting = Boolean(v); },
  });
})();
