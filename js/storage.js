(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;

  const SAVE_KEY = 'gece_firini_save_v4';
  let resetting = false;

  function createInitialState(keepMuted) {
    const padPaid = Object.create(null);
    const unlocked = {
      stations: { oven1: true, oven2: false, semaver: true },
      tables: { table1: true, table2: false, table3: false, table4: false },
      staff: { cirak: false, garson: false, kasiyer: false, cayci: false },
      window: false,
    };
    config.PADS.forEach((p) => { padPaid[p.id] = 0; });

    return {
      schemaVersion: 4,
      cash: 45, // Fast satisfying start: serve 1-2 customers & immediately afford first floor pad!
      totalEarned: 0,
      branchIndex: 0,
      unlocked,
      padPaid,
      upgrades: { speed: 0, capacity: 0, income: 0 },
      stats: {
        served: 0,
        cleaned: 0,
        collected: 0,
      },
      settings: { soundMuted: Boolean(keepMuted) },
      savedAt: Date.now(),
    };
  }

  function sanitize(raw) {
    if (!raw || typeof raw !== 'object' || raw.schemaVersion !== 4) return null;
    const base = createInitialState(Boolean(raw.settings && raw.settings.soundMuted));
    if (Number.isFinite(raw.cash)) base.cash = Math.max(0, Math.round(raw.cash));
    if (Number.isFinite(raw.totalEarned)) base.totalEarned = Math.max(0, Math.round(raw.totalEarned));
    if (Number.isFinite(raw.branchIndex)) {
      base.branchIndex = Math.max(0, Math.min(config.BRANCHES.length - 1, Math.floor(raw.branchIndex)));
    }
    if (raw.unlocked && typeof raw.unlocked === 'object') {
      if (raw.unlocked.stations) {
        Object.keys(base.unlocked.stations).forEach((k) => {
          base.unlocked.stations[k] = Boolean(raw.unlocked.stations[k]);
        });
      }
      if (raw.unlocked.tables) {
        Object.keys(base.unlocked.tables).forEach((k) => {
          base.unlocked.tables[k] = Boolean(raw.unlocked.tables[k]);
        });
      }
      if (raw.unlocked.staff) {
        Object.keys(base.unlocked.staff).forEach((k) => {
          base.unlocked.staff[k] = Boolean(raw.unlocked.staff[k]);
        });
      }
      base.unlocked.window = Boolean(raw.unlocked.window);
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
          const maxLv = config.CHAR_UPGRADES[k].costs.length;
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
      const clean = sanitize(JSON.parse(txt));
      return clean || createInitialState(false);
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
