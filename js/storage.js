(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;

  const SAVE_KEY = 'gece_firini_save_v6';
  const PREV_SAVE_KEY = 'gece_firini_save_v5';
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
      schemaVersion: 6,
      chapterIndex: 0,
      chapterEarned: 0,
      completedChapters: [],
      cash: config.getChapter(0).startCash, // Instant fun rhythm: serve first 2-3 guests -> sweep cash -> unlock 2nd table!
      totalEarned: 0,
      unlocked: { zones, stations, tables, staff },
      padPaid,
      upgrades: { speed: 0, capacity: 0, ovenSpeed: 0, income: 0, staff: 0 },
      stats: { served: 0, cleaned: 0, padsOpened: 0, missed: 0, bestStreak: 0, vipServed: 0 },
      settings: { soundMuted: Boolean(keepMuted) },
      savedAt: Date.now(),
    };
  }

  function sanitize(raw, allowV5) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.schemaVersion !== 6 && !(allowV5 && raw.schemaVersion === 5)) return null;
    const isMigration = raw.schemaVersion === 5;
    const base = createInitialState(Boolean(raw.settings && raw.settings.soundMuted));

    if (!isMigration && Number.isFinite(raw.chapterIndex)) {
      base.chapterIndex = Math.max(0, Math.min(config.CHAPTERS.length - 1, Math.floor(raw.chapterIndex)));
    }
    if (Number.isFinite(raw.cash)) base.cash = Math.max(0, Math.round(raw.cash));
    if (Number.isFinite(raw.totalEarned)) base.totalEarned = Math.max(0, Math.round(raw.totalEarned));
    if (!isMigration && Number.isFinite(raw.chapterEarned)) {
      base.chapterEarned = Math.max(0, Math.round(raw.chapterEarned));
    } else if (isMigration) {
      base.chapterEarned = base.totalEarned;
    }
    if (!isMigration && Array.isArray(raw.completedChapters)) {
      const validIds = new Set(config.CHAPTERS.map((c) => c.id));
      base.completedChapters = raw.completedChapters.filter((id) => validIds.has(id));
    }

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
          const maxCost = config.getPadCost(p, base.chapterIndex);
          base.padPaid[p.id] = Math.max(0, Math.min(maxCost, Math.round(raw.padPaid[p.id])));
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
      if (txt) {
        const parsed = sanitize(JSON.parse(txt), false);
        if (parsed) return parsed;
      }
      const oldTxt = window.localStorage.getItem(PREV_SAVE_KEY);
      if (oldTxt) {
        const migrated = sanitize(JSON.parse(oldTxt), true);
        if (migrated) {
          save(migrated);
          return migrated;
        }
      }
      return createInitialState(false);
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
    try {
      window.localStorage.removeItem(SAVE_KEY);
      window.localStorage.removeItem(PREV_SAVE_KEY);
      return true;
    } catch (_) {
      return false;
    }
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
