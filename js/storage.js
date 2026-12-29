(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const stateMod = Firin.state;
  const SAVE_KEY = config.CONSTANTS.SAVE_KEY;

  let isResetting = false;
  let lastSavedAt = null;
  let lifecycleBound = false;

  function serializeState(currentState, lastExitAt) {
    return {
      schemaVersion: config.CONSTANTS.SCHEMA_VERSION,
      createdAt: currentState.createdAt,
      lastExitAt,
      cash: currentState.cash,
      runEarned: currentState.runEarned,
      lifetimeEarned: currentState.lifetimeEarned,
      levels: {
        cay: currentState.levels.cay,
        simit: currentState.levels.simit,
        pogaca: currentState.levels.pogaca,
        kunefe: currentState.levels.kunefe,
        staff: currentState.levels.staff,
      },
      boughtUpgrades: Array.isArray(currentState.boughtUpgrades) ? currentState.boughtUpgrades.slice() : [],
      branchIndex: currentState.branchIndex,
      totalPrestiges: currentState.totalPrestiges,
      stats: {
        lifetimeTaps: currentState.stats.lifetimeTaps,
        runTaps: currentState.stats.runTaps,
        lifetimeTeaSold: currentState.stats.lifetimeTeaSold,
        lifetimeSales: currentState.stats.lifetimeSales,
        lifetimeEventsCaught: currentState.stats.lifetimeEventsCaught,
        runEventsCaught: currentState.stats.runEventsCaught,
        totalUpgradesBought: currentState.stats.totalUpgradesBought,
      },
      quests: {
        salesChainIndex: currentState.quests.salesChainIndex,
        levelChainIndex: currentState.quests.levelChainIndex,
        milestoneChainIndex: currentState.quests.milestoneChainIndex,
        dailyDate: currentState.quests.dailyDate,
        dailyProgress: {
          tea: currentState.quests.dailyProgress.tea,
          events: currentState.quests.dailyProgress.events,
          levels: currentState.quests.dailyProgress.levels,
        },
        dailyClaimed: {
          tea: Boolean(currentState.quests.dailyClaimed.tea),
          events: Boolean(currentState.quests.dailyClaimed.events),
          levels: Boolean(currentState.quests.dailyClaimed.levels),
        },
      },
      pendingOffline: currentState.pendingOffline
        ? {
            amount: currentState.pendingOffline.amount,
            elapsedSec: currentState.pendingOffline.elapsedSec,
            cappedSec: currentState.pendingOffline.cappedSec,
            isCapped: Boolean(currentState.pendingOffline.isCapped),
          }
        : null,
      settings: {
        soundMuted: Boolean(currentState.settings && currentState.settings.soundMuted),
        buyMode: (currentState.settings && currentState.settings.buyMode) || '1',
      },
    };
  }

  function loadGame() {
    let rawStr = null;
    try {
      if (typeof window.localStorage === 'undefined' || !window.localStorage) {
        return { state: stateMod.createInitialState(), isNew: true, recovered: false };
      }
      rawStr = window.localStorage.getItem(SAVE_KEY);
    } catch (_err) {
      return { state: stateMod.createInitialState(), isNew: true, recovered: false };
    }

    if (rawStr === null) {
      lastSavedAt = null;
      return { state: stateMod.createInitialState(), isNew: true, recovered: false };
    }

    if (typeof rawStr !== 'string' || rawStr.trim() === '') {
      lastSavedAt = null;
      return { state: stateMod.createInitialState(), isNew: false, recovered: true };
    }

    let parsed;
    try {
      parsed = JSON.parse(rawStr);
    } catch (_err) {
      lastSavedAt = null;
      return { state: stateMod.createInitialState(), isNew: false, recovered: true };
    }

    const result = stateMod.sanitizeState(parsed);
    lastSavedAt = result.state.lastExitAt || null;
    return {
      state: result.state,
      isNew: false,
      recovered: result.recovered,
    };
  }

  function saveGame(currentState, nowMs) {
    if (isResetting || !currentState) return false;
    const effectiveNow =
      nowMs === null
        ? null
        : typeof nowMs === 'number' && Number.isFinite(nowMs) && nowMs > 0
          ? Math.floor(nowMs)
          : Date.now();

    try {
      if (typeof window.localStorage === 'undefined' || !window.localStorage) {
        return false;
      }
      const payload = serializeState(currentState, effectiveNow);
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      currentState.lastExitAt = effectiveNow;
      lastSavedAt = effectiveNow;
      return true;
    } catch (_err) {
      return false;
    }
  }

  function clearGame() {
    try {
      if (typeof window.localStorage !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(SAVE_KEY);
      }
      lastSavedAt = null;
      return true;
    } catch (_err) {
      return false;
    }
  }

  function setResetting(flag) {
    isResetting = Boolean(flag);
  }

  function getLastSavedAt() {
    return lastSavedAt;
  }

  function bindLifecycleSaves(getState, onBeforeSave) {
    if (lifecycleBound) return;
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    lifecycleBound = true;

    const handleSave = () => {
      if (isResetting) return;
      if (typeof onBeforeSave === 'function') {
        try {
          onBeforeSave();
        } catch (_err) {
          // Never block saving if optional hook fails
        }
      }
      const s = typeof getState === 'function' ? getState() : null;
      if (s) saveGame(s);
    };

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) handleSave();
      });
    }
    window.addEventListener('pagehide', handleSave);
    window.addEventListener('beforeunload', handleSave);
  }

  Firin.storage = Object.freeze({
    SAVE_KEY,
    loadGame,
    saveGame,
    clearGame,
    setResetting,
    getLastSavedAt,
    bindLifecycleSaves,
  });
})();
