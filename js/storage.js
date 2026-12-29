(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;

  const SAVE_KEY = 'gece_firini_save_v5';
  let resetting = false;

  function createInitialState(keepMuted) {
    const zones = Object.create(null);
    const stations = Object.create(null);
    const tables = Object.create(null);
    const staff = Object.create(null);
    const padPaid = Object.create(null);

    config.ZONES.forEach((z) => { zones[z.id] = Boolean(z.unlockedByDefault); });
    Object.keys(config.STATIONS).forEach((k) => { stations[k] = Boolean(config.STATIONS[k].unlockedByDefault); });
    config.TABLES.forEach((t) => { tables[t.id] = Boolean(t.unlockedByDefault); });
    Object.keys(config.STAFF_DEFS).forEach((k) => { staff[k] = false; });
    config.PADS.forEach((p) => { padPaid[p.id] = 0; });

    return {
      schemaVersion: 5,
      cash: 45, // Instant fun rhythm: serve first 2-3 guests -> sweep cash -> unlock 2nd table!
      totalEarned: 0,
      unlocked: { zones, stations, tables, staff },
      padPaid,
      upgrades: { speed: 0, capacity: 0, income: 0, staff: 0 },
      stats: { served: 0, cleaned: 0, padsOpened: 0 },
      settings: { soundMuted: Boolean(keepMuted) },
      savedAt: Date.now(),
    };
  }

  function sanitize(raw) {
    if (!raw || typeof raw !== 'object' || raw.schemaVersion !== 5) return null;
    const base = createInitialState(Boolean(raw.settings && raw.settings.soundMuted));
    if (Number.isFinite(raw.cash)) base.cash = Math.max(0, Math.round(raw.cash));
    if (Number.isFinite(raw.totalEarned)) base.totalEarned = Math.max(0, Math.round(raw.totalEarned));

    if (raw.unlocked && typeof raw.unlocked === 'object') {
      if (raw.unlocked.zones) {
        Object.keys(base.unlocked.zones).forEach((k) => {
          if (raw.unlocked.zones[k]) base.unlocked.zones[k] = true;
        });
      }
      if (raw.unlocked.stations) {
        Object.keys(base.unlocked.stations).forEach((k) => {
          if (raw.unlocked.stations[k]) base.unlocked.stations[k] = true;
        });
      }
      if (raw.unlocked.tables) {
        Object.keys(base.unlocked.tables).forEach((k) => {
          if (raw.unlocked.tables[k]) base.unlocked.tables[k] = true;
        });
      }
      if (raw.unlocked.staff) {
        Object.keys(base.unlocked.staff).forEach((k) => {
          if (raw.unlocked.staff[k]) base.unlocked.staff[k] = true;
        });
      }
    }
    if (raw.padPaid && typeof raw.padPaid === 'object') {
      config.PADS.forEach((p) => {
        if (Number.isFinite(raw.padPaid[p.id])) {
          base.padPaid[p.id] = Math.max(0, Math.min(p.cost, Math.round(raw.padPaid[p.id])));
        }
      });
    }
    if (raw.upgrades && typeof raw.upgrades === 'object') {
      Object.keys(base.upgrades).forEach((k) => {
        if (Number.isFinite(raw.upgrades[k])) {
          const maxLv = config.UPGRADES[k].costs.length;
          base.upgrades[k] = Math.max(0, Math.min(maxLv, Math.floor(raw.upgrades[k])));
        }
      });
    }
    if (raw.stats && typeof raw.stats === 'object') {
      Object.keys(base.stats).forEach((k) => {
        if (Number.isFinite(raw.stats[k])) base.stats[k] = Math.max(0, Math.floor(raw.stats[k]));
      });
    }
    return base;
  }

  function load() {
    try {
      const txt = window.localStorage.getItem(SAVE_KEY);
      if (!txt) return createInitialState(false);
      return sanitize(JSON.parse(txt)) || createInitialState(false);
    } catch (_) {
      return createInitialState(false);
    }
  }

  function save(state) {
    if (resetting || !state) return false;
    try {
      state.savedAt = Date.now();
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  function clear() {
    try { window.localStorage.removeItem(SAVE_KEY); return true; } catch (_) { return false; }
  }

  Firin.storage = Object.freeze({
    SAVE_KEY,
    createInitialState,
    load,
    save,
    clear,
    setResetting: (v) => { resetting = Boolean(v); },
  });
})();
