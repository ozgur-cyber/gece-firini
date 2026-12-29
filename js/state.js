(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const format = Firin.format;
  const economy = Firin.economy;
  const C = config.CONSTANTS;

  const MIGRATIONS = Object.freeze({
    // Future schema upgrades: 1: (raw) => ({ ...raw, schemaVersion: 2 })
  });

  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function createInitialState(nowMs, preservedSettings) {
    const safeNow = typeof nowMs === 'number' && Number.isFinite(nowMs) && nowMs > 0 ? Math.floor(nowMs) : Date.now();
    const soundMuted = Boolean(preservedSettings && preservedSettings.soundMuted);
    const rawBuyMode = preservedSettings && preservedSettings.buyMode;
    const buyMode = C.BUY_MODES.indexOf(rawBuyMode) >= 0 ? rawBuyMode : '1';

    return {
      schemaVersion: C.SCHEMA_VERSION,
      createdAt: safeNow,
      lastExitAt: null,
      cash: 0,
      runEarned: 0,
      lifetimeEarned: 0,
      levels: {
        cay: 0,
        simit: 0,
        pogaca: 0,
        kunefe: 0,
        staff: 0,
      },
      boughtUpgrades: [],
      branchIndex: 0,
      totalPrestiges: 0,
      comboCount: 0,
      comboDecayTimer: 0,
      stats: {
        lifetimeTaps: 0,
        runTaps: 0,
        lifetimeTeaSold: 0,
        lifetimeSales: 0,
        lifetimeEventsCaught: 0,
        runEventsCaught: 0,
        totalUpgradesBought: 0,
      },
      quests: {
        salesChainIndex: 0,
        levelChainIndex: 0,
        milestoneChainIndex: 0,
        dailyDate: format.getLocalDateKey(new Date(safeNow)),
        dailyProgress: { tea: 0, events: 0, levels: 0 },
        dailyClaimed: { tea: false, events: false, levels: false },
      },
      pendingOffline: null,
      settings: {
        soundMuted,
        buyMode,
      },
    };
  }

  function sanitizeState(raw, nowMs) {
    const safeNow = typeof nowMs === 'number' && Number.isFinite(nowMs) && nowMs > 0 ? Math.floor(nowMs) : Date.now();
    if (!isPlainObject(raw)) {
      return { state: createInitialState(safeNow), recovered: true };
    }

    let recovered = false;
    let src = raw;

    if (
      typeof src.schemaVersion !== 'number' ||
      !Number.isInteger(src.schemaVersion) ||
      src.schemaVersion < 1 ||
      src.schemaVersion > C.SCHEMA_VERSION
    ) {
      return { state: createInitialState(safeNow), recovered: true };
    }

    if (src.schemaVersion < C.SCHEMA_VERSION) {
      src = Object.assign({}, src);
      while (src.schemaVersion < C.SCHEMA_VERSION) {
        const migrate = MIGRATIONS[src.schemaVersion];
        if (typeof migrate !== 'function') {
          return { state: createInitialState(safeNow), recovered: true };
        }
        src = migrate(src);
        recovered = true;
      }
    }

    function safeNum(v, fallback, min, integer) {
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        if (v !== undefined) recovered = true;
        return fallback;
      }
      if (v < min) {
        recovered = true;
        return min;
      }
      const out = integer ? Math.floor(v) : v;
      return out === 0 ? 0 : out;
    }

    const base = createInitialState(safeNow);

    base.createdAt =
      typeof src.createdAt === 'number' && Number.isFinite(src.createdAt) && src.createdAt > 0
        ? Math.floor(src.createdAt)
        : safeNow;
    if (src.createdAt !== undefined && base.createdAt !== Math.floor(src.createdAt)) {
      recovered = true;
    }

    if (src.lastExitAt === null || src.lastExitAt === undefined) {
      base.lastExitAt = null;
    } else if (typeof src.lastExitAt === 'number' && Number.isFinite(src.lastExitAt) && src.lastExitAt > 0) {
      base.lastExitAt = Math.floor(src.lastExitAt);
    } else {
      base.lastExitAt = null;
      recovered = true;
    }

    base.cash = safeNum(src.cash, 0, 0, false);
    base.runEarned = safeNum(src.runEarned, 0, 0, false);
    base.lifetimeEarned = safeNum(src.lifetimeEarned, 0, 0, false);

    if (isPlainObject(src.levels)) {
      for (let i = 0; i < config.ALL_STATION_IDS.length; i++) {
        const id = config.ALL_STATION_IDS[i];
        const val = safeNum(src.levels[id], 0, 0, true);
        if (val > C.MAX_STATION_LEVEL) {
          base.levels[id] = C.MAX_STATION_LEVEL;
          recovered = true;
        } else {
          base.levels[id] = val;
        }
      }
    } else if (src.levels !== undefined) {
      recovered = true;
    }

    if (Array.isArray(src.boughtUpgrades)) {
      const seen = new Set();
      for (let i = 0; i < src.boughtUpgrades.length; i++) {
        const id = src.boughtUpgrades[i];
        if (typeof id === 'string' && config.UPGRADE_MAP[id] && !seen.has(id)) {
          seen.add(id);
          base.boughtUpgrades.push(id);
        } else {
          recovered = true;
        }
      }
    } else if (src.boughtUpgrades !== undefined) {
      recovered = true;
    }

    const branchIndex = safeNum(src.branchIndex, 0, 0, true);
    if (branchIndex > 500) {
      base.branchIndex = 500;
      recovered = true;
    } else {
      base.branchIndex = branchIndex;
    }
    base.totalPrestiges = safeNum(src.totalPrestiges, 0, 0, true);

    if (isPlainObject(src.stats)) {
      base.stats.lifetimeTaps = safeNum(src.stats.lifetimeTaps, 0, 0, true);
      base.stats.runTaps = safeNum(src.stats.runTaps, 0, 0, true);
      base.stats.lifetimeTeaSold = safeNum(src.stats.lifetimeTeaSold, 0, 0, true);
      base.stats.lifetimeSales = safeNum(src.stats.lifetimeSales, 0, 0, true);
      base.stats.lifetimeEventsCaught = safeNum(src.stats.lifetimeEventsCaught, 0, 0, true);
      base.stats.runEventsCaught = safeNum(src.stats.runEventsCaught, 0, 0, true);
      base.stats.totalUpgradesBought = safeNum(src.stats.totalUpgradesBought, 0, 0, true);
    } else if (src.stats !== undefined) {
      recovered = true;
    }

    if (isPlainObject(src.quests)) {
      base.quests.salesChainIndex = safeNum(src.quests.salesChainIndex, 0, 0, true);
      base.quests.levelChainIndex = safeNum(src.quests.levelChainIndex, 0, 0, true);
      base.quests.milestoneChainIndex = safeNum(src.quests.milestoneChainIndex, 0, 0, true);

      if (typeof src.quests.dailyDate === 'string' && DATE_KEY_RE.test(src.quests.dailyDate)) {
        base.quests.dailyDate = src.quests.dailyDate;
      } else if (src.quests.dailyDate !== undefined) {
        recovered = true;
      }

      if (isPlainObject(src.quests.dailyProgress)) {
        base.quests.dailyProgress.tea = safeNum(src.quests.dailyProgress.tea, 0, 0, true);
        base.quests.dailyProgress.events = safeNum(src.quests.dailyProgress.events, 0, 0, true);
        base.quests.dailyProgress.levels = safeNum(src.quests.dailyProgress.levels, 0, 0, true);
      } else if (src.quests.dailyProgress !== undefined) {
        recovered = true;
      }

      if (isPlainObject(src.quests.dailyClaimed)) {
        base.quests.dailyClaimed.tea = Boolean(src.quests.dailyClaimed.tea);
        base.quests.dailyClaimed.events = Boolean(src.quests.dailyClaimed.events);
        base.quests.dailyClaimed.levels = Boolean(src.quests.dailyClaimed.levels);
      } else if (src.quests.dailyClaimed !== undefined) {
        recovered = true;
      }
    } else if (src.quests !== undefined) {
      recovered = true;
    }

    if (src.pendingOffline === null || src.pendingOffline === undefined) {
      base.pendingOffline = null;
    } else if (
      isPlainObject(src.pendingOffline) &&
      typeof src.pendingOffline.amount === 'number' &&
      Number.isFinite(src.pendingOffline.amount) &&
      src.pendingOffline.amount > 0
    ) {
      const elapsedSec = safeNum(src.pendingOffline.elapsedSec, 0, 0, true);
      const rawCappedSec = safeNum(src.pendingOffline.cappedSec, Math.min(elapsedSec, C.MAX_OFFLINE_SEC), 0, true);
      let cappedSec = rawCappedSec;
      if (cappedSec > C.MAX_OFFLINE_SEC) {
        cappedSec = C.MAX_OFFLINE_SEC;
        recovered = true;
      }
      base.pendingOffline = {
        amount: Math.floor(src.pendingOffline.amount),
        elapsedSec,
        cappedSec,
        isCapped: Boolean(src.pendingOffline.isCapped),
      };
    } else {
      base.pendingOffline = null;
      recovered = true;
    }

    if (isPlainObject(src.settings)) {
      base.settings.soundMuted = Boolean(src.settings.soundMuted);
      if (typeof src.settings.buyMode === 'string' && C.BUY_MODES.indexOf(src.settings.buyMode) >= 0) {
        base.settings.buyMode = src.settings.buyMode;
      } else if (src.settings.buyMode !== undefined) {
        base.settings.buyMode = '1';
        recovered = true;
      }
    } else if (src.settings !== undefined) {
      recovered = true;
    }

    return { state: base, recovered };
  }

  function applyManualTap(state, activeBuff) {
    state.comboCount = Math.min(C.MAX_COMBO, Math.max(0, Math.floor(state.comboCount || 0)) + 1);
    state.comboDecayTimer = C.COMBO_HOLD_SEC;

    const derived = economy.getDerivedStats(state, activeBuff || null);
    const tapValue = derived.tapValue;

    state.cash = economy.safeAdd(state.cash, tapValue);
    state.runEarned = economy.safeAdd(state.runEarned, tapValue);
    state.lifetimeEarned = economy.safeAdd(state.lifetimeEarned, tapValue);
    state.stats.runTaps += 1;
    state.stats.lifetimeTaps += 1;
    state.stats.lifetimeTeaSold += 1;
    state.stats.lifetimeSales += 1;
    state.quests.dailyProgress.tea += 1;

    return {
      tapValue,
      comboCount: state.comboCount,
      comboMult: derived.comboMult,
    };
  }

  function tickCombo(state, dtSec) {
    if (!state || !state.comboCount || state.comboCount <= 0) return 0;
    if (!Number.isFinite(dtSec) || dtSec <= 0) return state.comboCount;

    state.comboDecayTimer = (Number.isFinite(state.comboDecayTimer) ? state.comboDecayTimer : 0) - dtSec;
    while (state.comboDecayTimer <= 0 && state.comboCount > 0) {
      state.comboCount -= 1;
      state.comboDecayTimer += C.COMBO_DECAY_INTERVAL_SEC;
    }
    if (state.comboCount <= 0) {
      state.comboCount = 0;
      state.comboDecayTimer = 0;
    }
    return state.comboCount;
  }

  function isUpgradeUnlocked(state, upgrade) {
    if (!upgrade || !state) return false;
    if (!upgrade.req) return true;
    const reqStation = upgrade.req.station;
    const minLevel = upgrade.req.minLevel || 0;
    const lvl = state.levels && Number.isFinite(state.levels[reqStation]) ? state.levels[reqStation] : 0;
    return lvl >= minLevel;
  }

  function getUpgradeStatus(state, upgrade) {
    if (!upgrade || !state) return 'locked';
    if (Array.isArray(state.boughtUpgrades) && state.boughtUpgrades.indexOf(upgrade.id) >= 0) {
      return 'bought';
    }
    if (!isUpgradeUnlocked(state, upgrade)) return 'locked';
    return (Number.isFinite(state.cash) ? state.cash : 0) >= upgrade.cost ? 'affordable' : 'unlocked';
  }

  function buyStation(state, stationId, mode) {
    if (!state || !config.STATION_MAP[stationId]) {
      return { ok: false, count: 0, cost: 0, milestonesHit: [] };
    }

    const effectiveMode = mode || (state.settings && state.settings.buyMode) || '1';
    const quote = economy.getBuyQuote(state, stationId, effectiveMode);
    if (!quote.affordable || quote.count <= 0 || quote.isFallbackOne) {
      return { ok: false, count: 0, cost: quote.cost, milestonesHit: [] };
    }

    const prevLevel = Math.max(0, Math.floor(state.levels[stationId] || 0));
    const newLevel = Math.min(C.MAX_STATION_LEVEL, prevLevel + quote.count);
    const bought = newLevel - prevLevel;
    if (bought <= 0) {
      return { ok: false, count: 0, cost: 0, milestonesHit: [] };
    }

    state.cash = Math.max(0, state.cash - quote.cost);
    state.levels[stationId] = newLevel;
    state.quests.dailyProgress.levels += bought;

    const milestonesHit = economy.getCrossedMilestones(prevLevel, newLevel, stationId === 'staff');

    return {
      ok: true,
      count: bought,
      cost: quote.cost,
      milestonesHit,
    };
  }

  function buyUpgrade(state, upgradeId) {
    const upgrade = config.UPGRADE_MAP[upgradeId];
    if (!state || !upgrade) {
      return { ok: false, upgrade: null };
    }

    const status = getUpgradeStatus(state, upgrade);
    if (status !== 'affordable') {
      return { ok: false, upgrade };
    }

    state.cash = Math.max(0, state.cash - upgrade.cost);
    state.boughtUpgrades.push(upgrade.id);
    state.stats.totalUpgradesBought += 1;

    return { ok: true, upgrade };
  }

  function canPrestige(state) {
    const currentIndex = state && Number.isFinite(state.branchIndex) ? Math.max(0, Math.floor(state.branchIndex)) : 0;
    const nextBranch = config.getBranchConfig(currentIndex + 1);
    const runEarned = state && Number.isFinite(state.runEarned) ? Math.max(0, state.runEarned) : 0;
    const threshold = nextBranch.threshold;
    const ratio = threshold > 0 ? Math.max(0, Math.min(1, runEarned / threshold)) : 1;
    return {
      ready: runEarned >= threshold,
      nextBranch,
      runEarned,
      threshold,
      ratio,
    };
  }

  function executePrestige(state) {
    if (!state) {
      return { ok: false, prevBranch: config.getBranchConfig(0), nextBranch: config.getBranchConfig(1) };
    }
    const prevBranch = config.getBranchConfig(state.branchIndex || 0);
    const check = canPrestige(state);
    if (!check.ready) {
      return { ok: false, prevBranch, nextBranch: check.nextBranch };
    }

    state.branchIndex = prevBranch.index + 1;
    state.totalPrestiges = (state.totalPrestiges || 0) + 1;
    state.cash = 0;
    state.runEarned = 0;
    state.levels = { cay: 0, simit: 0, pogaca: 0, kunefe: 0, staff: 0 };
    state.boughtUpgrades = [];
    state.comboCount = 0;
    state.comboDecayTimer = 0;
    state.stats.runTaps = 0;
    state.stats.runEventsCaught = 0;
    state.pendingOffline = null;

    return { ok: true, prevBranch, nextBranch: check.nextBranch };
  }

  function computeOffline(state, nowMs) {
    const safeNow = typeof nowMs === 'number' && Number.isFinite(nowMs) && nowMs > 0 ? Math.floor(nowMs) : Date.now();
    if (!state) {
      return { show: false, pendingOffline: null };
    }

    if (
      state.pendingOffline &&
      typeof state.pendingOffline.amount === 'number' &&
      Number.isFinite(state.pendingOffline.amount) &&
      state.pendingOffline.amount > 0
    ) {
      return { show: true, pendingOffline: state.pendingOffline };
    }

    if (state.lastExitAt === null || typeof state.lastExitAt !== 'number' || !Number.isFinite(state.lastExitAt)) {
      state.lastExitAt = safeNow;
      return { show: false, pendingOffline: null };
    }

    const elapsedSec = Math.floor((safeNow - state.lastExitAt) / 1000);
    if (elapsedSec < 0 || elapsedSec < C.MIN_OFFLINE_SEC) {
      state.lastExitAt = safeNow;
      return { show: false, pendingOffline: null };
    }

    const cappedSec = Math.min(elapsedSec, C.MAX_OFFLINE_SEC);
    const baseAutoIPS = economy.getDerivedStats(state, null).baseAutoIPS;
    const amount = Math.floor(baseAutoIPS * cappedSec * C.OFFLINE_EFFICIENCY);

    state.lastExitAt = safeNow;
    if (Number.isFinite(amount) && amount > 0) {
      state.pendingOffline = {
        amount,
        elapsedSec,
        cappedSec,
        isCapped: elapsedSec > C.MAX_OFFLINE_SEC,
      };
      return { show: true, pendingOffline: state.pendingOffline };
    }

    return { show: false, pendingOffline: null };
  }

  function claimOffline(state) {
    if (
      !state ||
      !state.pendingOffline ||
      typeof state.pendingOffline.amount !== 'number' ||
      !Number.isFinite(state.pendingOffline.amount) ||
      state.pendingOffline.amount <= 0
    ) {
      return { ok: false, amount: 0 };
    }

    const amount = Math.floor(state.pendingOffline.amount);
    state.pendingOffline = null;
    state.cash = economy.safeAdd(state.cash, amount);
    state.runEarned = economy.safeAdd(state.runEarned, amount);
    state.lifetimeEarned = economy.safeAdd(state.lifetimeEarned, amount);

    return { ok: true, amount };
  }

  Firin.state = Object.freeze({
    createInitialState,
    sanitizeState,
    applyManualTap,
    tickCombo,
    buyStation,
    buyUpgrade,
    canPrestige,
    executePrestige,
    computeOffline,
    claimOffline,
    isUpgradeUnlocked,
    getUpgradeStatus,
  });
})();
