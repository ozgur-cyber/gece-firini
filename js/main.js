(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const format = Firin.format;
  const economy = Firin.economy;
  const stateMod = Firin.state;
  const storage = Firin.storage;
  const eventsMod = Firin.events;
  const quests = Firin.quests;
  const audio = Firin.audio;
  const scene = Firin.scene;
  const ui = Firin.ui;

  const PROD_IDS = config.PRODUCTION_STATION_IDS;
  const AUTOSAVE_MS = config.CONSTANTS.AUTOSAVE_INTERVAL_MS || 5000;

  let state = null;
  let eventCtrl = null;
  let rafId = null;
  let lastFrameMs = 0;
  let autosaveAccMs = 0;
  let lastDailyCheckMs = 0;
  let lastSceneSyncMs = 0;
  let started = false;

  const realCycleAcc = Object.create(null);
  const visualCycleAcc = Object.create(null);

  function resetCycleAccumulators() {
    for (let i = 0; i < PROD_IDS.length; i++) {
      const id = PROD_IDS[i];
      realCycleAcc[id] = 0;
      visualCycleAcc[id] = 0;
    }
  }

  function formatMultNum(val) {
    if (!Number.isFinite(val) || val <= 0) return '1';
    const rounded = Math.round(val * 100) / 100;
    return Number.isInteger(rounded)
      ? String(rounded)
      : String(Number(rounded.toFixed(2))).replace('.', ',');
  }

  function buildSnapshot() {
    const activeEv = eventCtrl ? eventCtrl.getActiveState() : { sprite: null, buff: null };
    const stats = economy.getDerivedStats(state, activeEv.buff);
    const decor = economy.getDecorFlags(state);
    const questViews = quests.getQuestViews(state, stats);
    const prestige = stateMod.canPrestige(state);
    return {
      state,
      stats,
      decor,
      activeEv,
      questViews,
      prestige,
    };
  }

  function syncSceneFromSnapshot(snap) {
    const branchCfg = config.getBranchConfig(snap.state.branchIndex || 0);
    scene.syncState({
      branchIndex: snap.state.branchIndex || 0,
      branchName: branchCfg.signName || branchCfg.name,
      decor: snap.decor,
      levels: snap.state.levels,
      activeBuff: snap.activeEv.buff,
      eventSprite: snap.activeEv.sprite,
      customerSpeedFactor: snap.stats.customerSpeedFactor,
      comboCount: snap.state.comboCount || 0,
      tapValue: snap.stats.tapValue,
      autoIPS: snap.stats.effectiveAutoIPS,
    });
  }

  function refreshAll() {
    const snap = buildSnapshot();
    syncSceneFromSnapshot(snap);
    ui.renderAll(snap);
    lastSceneSyncMs = performance.now ? performance.now() : Date.now();
    return snap;
  }

  function saveNowSilently() {
    quests.ensureDailyDate(state);
    return storage.saveGame(state);
  }

  /* ================= Action Handlers ================= */

  function handleSemaverTap(e) {
    audio.unlock();
    const activeEv = eventCtrl.getActiveState();
    const res = stateMod.applyManualTap(state, activeEv.buff);

    scene.spawnTapFloater(
      res.tapValue,
      res.comboCount,
      e && Number.isFinite(e.clientX) ? e.clientX : undefined,
      e && Number.isFinite(e.clientY) ? e.clientY : undefined
    );
    audio.playTeaPour();
    if (res.comboCount % 5 === 0) {
      audio.playCoinSale(false);
    }

    refreshAll();
  }

  function handleEventTap() {
    audio.unlock();
    const baseStats = economy.getDerivedStats(state, null);
    const res = eventCtrl.catchActiveSprite(state, baseStats);
    if (!res || !res.ok) return;

    audio.playGoldenBonus();
    if (res.reward > 0) {
      const rewardStr = format.formatMoney(res.reward, { compact: true });
      scene.spawnEventBurst('+' + rewardStr, true);
      ui.showToast(res.title + ': +' + format.formatMoney(res.reward));
      ui.announce(res.title + ' yakalandı, ' + format.formatMoney(res.reward) + ' kazanıldı');
    } else if (res.buffActivated) {
      scene.spawnEventBurst(res.buffActivated.shortTitle + '!', false);
      ui.showToast(res.buffActivated.title + ' başladı!');
      ui.announce(res.buffActivated.title + ' başladı');
    }

    saveNowSilently();
    refreshAll();
  }

  function handleBuyMode(mode) {
    audio.unlock();
    if (config.CONSTANTS.BUY_MODES.indexOf(mode) < 0) return;
    if (state.settings.buyMode === mode) return;
    state.settings.buyMode = mode;
    audio.playUiTap();
    saveNowSilently();
    refreshAll();
  }

  function handleBuyStation(stationId) {
    audio.unlock();
    const prevLevel = (state.levels && state.levels[stationId]) || 0;
    const res = stateMod.buyStation(state, stationId, state.settings.buyMode);
    if (!res.ok) {
      audio.playBlocked();
      return;
    }

    const stationCfg = config.STATION_MAP[stationId];
    const stationName = stationCfg ? stationCfg.name : stationId;

    if (res.milestonesHit && res.milestonesHit.length > 0) {
      audio.playMilestone();
      const lastHit = res.milestonesHit[res.milestonesHit.length - 1];
      if (stationId !== 'staff') {
        scene.triggerMilestoneFlash(stationId);
      }
      ui.flashStationCard(stationId);
      if (lastHit.roleTitle) {
        const msg = 'Terfi! ' + lastHit.roleTitle + ' açıldı!';
        ui.showToast(msg);
        ui.announce(msg);
      } else {
        const msg =
          stationName +
          ' Sv. ' +
          lastHit.threshold +
          ' — ' +
          (stationId === 'staff' ? 'Hız ' : 'Gelir ') +
          '×' +
          formatMultNum(lastHit.mult) +
          '!';
        ui.showToast(msg);
        ui.announce(msg);
      }
    } else {
      audio.playPurchase();
      if (prevLevel === 0 && stationId !== 'staff') {
        scene.triggerMilestoneFlash(stationId);
        ui.showToast(stationName + ' açıldı!');
        ui.announce(stationName + ' açıldı');
      }
    }

    saveNowSilently();
    refreshAll();
  }

  function handleBuyUpgrade(upgradeId) {
    audio.unlock();
    const res = stateMod.buyUpgrade(state, upgradeId);
    if (!res.ok || !res.upgrade) {
      audio.playBlocked();
      return;
    }

    audio.playPurchase();
    const hasDecor = Boolean(res.upgrade.effect && res.upgrade.effect.decorKey);
    if (hasDecor) {
      scene.spawnEventBurst('Yeni Dekor!', false);
      ui.showToast(res.upgrade.name + ' açıldı!');
      ui.announce(res.upgrade.name + ' dekoru açıldı');
    } else {
      ui.showToast(res.upgrade.name + ' alındı!');
      ui.announce(res.upgrade.name + ' satın alındı');
    }

    saveNowSilently();
    refreshAll();
  }

  function handleClaimQuest(questId) {
    audio.unlock();
    const baseStats = economy.getDerivedStats(state, null);
    const res = quests.claimQuest(state, questId, baseStats);
    if (!res.ok) {
      audio.playBlocked();
      return;
    }

    audio.playQuestClaim();
    const msg = 'Görev ödülü alındı: +' + format.formatMoney(res.reward, { compact: true });
    ui.showToast(msg);
    ui.announce(msg);

    saveNowSilently();
    refreshAll();
  }

  function handleOpenPrestige() {
    audio.unlock();
    const check = stateMod.canPrestige(state);
    if (!check.ready) {
      audio.playBlocked();
      return;
    }
    const prevBranch = config.getBranchConfig(state.branchIndex || 0);
    audio.playUiTap();
    ui.showPrestigeModal({
      prevBranch,
      nextBranch: check.nextBranch,
    });
  }

  function handleConfirmPrestige() {
    audio.unlock();
    const res = stateMod.executePrestige(state);
    if (!res.ok) {
      audio.playBlocked();
      ui.hidePrestigeModal();
      return;
    }

    eventCtrl.clear();
    resetCycleAccumulators();
    scene.resetVisuals();
    audio.playPrestige();
    ui.hidePrestigeModal();
    ui.setActiveTab('stations');

    const msg = 'Yeni Şube Açıldı: ' + res.nextBranch.name + '!';
    ui.showToast(msg);
    ui.announce(msg);

    saveNowSilently();
    refreshAll();
  }

  function handleToggleMute() {
    audio.unlock();
    const nextMuted = !state.settings.soundMuted;
    state.settings.soundMuted = nextMuted;
    audio.setMuted(nextMuted);
    if (!nextMuted) {
      audio.playUiTap();
    }
    saveNowSilently();
    ui.renderAll(buildSnapshot());
  }

  function handleOpenSettings() {
    audio.unlock();
    audio.playUiTap();
    ui.showSettingsModal({
      state,
      lastSavedAt: storage.getLastSavedAt(),
    });
  }

  function handleSaveNow() {
    audio.unlock();
    const ok = saveNowSilently();
    if (ok) {
      audio.playUiTap();
      ui.updateSettingsSavedAt(storage.getLastSavedAt());
      ui.showToast('Oyun kaydedildi');
      ui.announce('Oyun kaydedildi');
    } else {
      audio.playBlocked();
      ui.showToast('Kayıt yapılamadı');
    }
  }

  function handleConfirmReset() {
    audio.unlock();
    storage.setResetting(true);
    try {
      const preservedMuted = Boolean(state.settings && state.settings.soundMuted);
      eventCtrl.clear();
      scene.resetVisuals();
      storage.clearGame();
      state = stateMod.createInitialState(Date.now(), {
        soundMuted: preservedMuted,
        buyMode: '1',
      });
      resetCycleAccumulators();
      autosaveAccMs = 0;
      audio.setMuted(preservedMuted);
    } finally {
      storage.setResetting(false);
    }

    storage.saveGame(state);
    ui.hideSettingsModal();
    ui.setActiveTab('stations');
    refreshAll();
    ui.showToast('Oyun sıfırlandı');
    ui.announce('Oyun sıfırlandı');
  }

  function handleClaimOffline() {
    audio.unlock();
    const res = stateMod.claimOffline(state);
    ui.hideOfflineModal();
    if (res.ok && res.amount > 0) {
      audio.playQuestClaim();
      scene.spawnEventBurst('+' + format.formatMoney(res.amount, { compact: true }), true);
      const msg = 'Çevrimdışı kazanç alındı: +' + format.formatMoney(res.amount);
      ui.showToast(msg);
      ui.announce(msg);
      saveNowSilently();
    }
    refreshAll();
  }

  function handleTabChange() {
    audio.unlock();
    audio.playUiTap();
  }

  function handleUpgradeFilter() {
    audio.unlock();
    audio.playUiTap();
  }

  /* ================= Main Loop ================= */

  function onFrame(nowMs) {
    rafId = window.requestAnimationFrame(onFrame);

    if (!lastFrameMs) {
      lastFrameMs = nowMs;
      return;
    }

    const rawDeltaMs = Math.max(0, nowMs - lastFrameMs);
    lastFrameMs = nowMs;
    const dt = Math.min(0.1, rawDeltaMs / 1000);
    if (dt <= 0) return;

    // 1. Combo decay & random event controller
    stateMod.tickCombo(state, dt);
    const evRes = eventCtrl.tick(dt, state, document.hidden);
    if (evRes.spawned) {
      if (evRes.spawned.kind === 'buff') {
        audio.playGoldenBonus();
        ui.showToast(evRes.spawned.title);
        ui.announce(evRes.spawned.title);
        saveNowSilently();
      } else if (evRes.spawned.kind === 'sprite') {
        audio.playMilestone();
        ui.showToast(evRes.spawned.title + ' çıktı! Dokunarak kap!');
        ui.announce(evRes.spawned.title + ' çıktı');
      }
    }

    // 2. Derived stats with active event buff
    const activeEv = eventCtrl.getActiveState();
    const stats = economy.getDerivedStats(state, activeEv.buff);

    // 3. Exact production revenue + authentic real cycle counts + visual cycles
    let anyVisualSale = false;
    for (let i = 0; i < PROD_IDS.length; i++) {
      const id = PROD_IDS[i];
      const st = stats.stations[id];
      if (!st || st.level <= 0) {
        realCycleAcc[id] = 0;
        visualCycleAcc[id] = 0;
        scene.setStationProgress(id, 0, false);
        continue;
      }

      const earn = st.incomePerSec * dt;
      if (Number.isFinite(earn) && earn > 0) {
        state.cash = economy.safeAdd(state.cash, earn);
        state.runEarned = economy.safeAdd(state.runEarned, earn);
        state.lifetimeEarned = economy.safeAdd(state.lifetimeEarned, earn);
      }

      if (Number.isFinite(st.cycleExact) && st.cycleExact > 0) {
        realCycleAcc[id] = (realCycleAcc[id] || 0) + dt / st.cycleExact;
        const completed = Math.floor(realCycleAcc[id]);
        if (completed > 0) {
          realCycleAcc[id] -= completed;
          state.stats.lifetimeSales = (state.stats.lifetimeSales || 0) + completed;
          if (id === 'cay') {
            state.stats.lifetimeTeaSold = (state.stats.lifetimeTeaSold || 0) + completed;
            state.quests.dailyProgress.tea = (state.quests.dailyProgress.tea || 0) + completed;
          }
        }
      }

      if (Number.isFinite(st.visualCycle) && st.visualCycle > 0) {
        visualCycleAcc[id] = (visualCycleAcc[id] || 0) + dt / st.visualCycle;
        if (visualCycleAcc[id] >= 1) {
          visualCycleAcc[id] %= 1;
          if (!document.hidden) {
            scene.spawnSaleFloater(id, st.incomePerCycle);
            anyVisualSale = true;
          }
        }
        scene.setStationProgress(id, visualCycleAcc[id], st.isSeriSatis);
      }
    }

    if (anyVisualSale) {
      audio.playCoinSale(true);
    }

    // 4. Customer pool & scene animations
    if (!document.hidden) {
      scene.tick(dt);
    }

    // 5. Daily quest rollover check (every 15s)
    if (nowMs - lastDailyCheckMs >= 15000) {
      lastDailyCheckMs = nowMs;
      if (quests.ensureDailyDate(state)) {
        ui.showToast('Günlük görevler yenilendi!');
      }
    }

    // 6. Lightweight periodic scene sync (for event sprite ring & banner countdowns)
    if (evRes.spawned || evRes.expiredSprite || evRes.expiredBuff || nowMs - lastSceneSyncMs >= 100) {
      lastSceneSyncMs = nowMs;
      const snap = buildSnapshot();
      syncSceneFromSnapshot(snap);
      ui.renderThrottled(snap);
    }

    // 7. Periodic autosave (every 5000ms)
    autosaveAccMs += rawDeltaMs;
    if (autosaveAccMs >= AUTOSAVE_MS) {
      autosaveAccMs = 0;
      saveNowSilently();
    }
  }

  /* ================= Bootstrap ================= */

  function boot() {
    if (started) return;
    started = true;

    const now = Date.now();
    const loadRes = storage.loadGame();
    state = loadRes.state;
    resetCycleAccumulators();

    quests.ensureDailyDate(state, new Date(now));
    audio.init(Boolean(state.settings && state.settings.soundMuted));

    eventCtrl = eventsMod.createEventController();
    // Exposed for automated test inspection only (no debug UI buttons)
    Firin._activeEvents = eventCtrl;

    scene.init(document.getElementById('shop-scene'), {
      onSemaverTap: handleSemaverTap,
      onEventTap: handleEventTap,
    });

    ui.init({
      onBuyMode: handleBuyMode,
      onBuyStation: handleBuyStation,
      onBuyUpgrade: handleBuyUpgrade,
      onClaimQuest: handleClaimQuest,
      onOpenPrestige: handleOpenPrestige,
      onConfirmPrestige: handleConfirmPrestige,
      onToggleMute: handleToggleMute,
      onOpenSettings: handleOpenSettings,
      onSaveNow: handleSaveNow,
      onConfirmReset: handleConfirmReset,
      onClaimOffline: handleClaimOffline,
      onTabChange: handleTabChange,
      onUpgradeFilter: handleUpgradeFilter,
    });

    let offlineRes = { show: false, pendingOffline: null };
    if (loadRes.isNew) {
      state.lastExitAt = now;
    } else {
      offlineRes = stateMod.computeOffline(state, now);
    }

    if (loadRes.recovered) {
      ui.showToast('Kayıt okunamadı, yeni dükkân açıldı');
      ui.announce('Kayıt okunamadı, yeni dükkân açıldı');
    }

    // Gesture unlock safeguard & non-trapping Safari pinch guard:
    // Allow zooming back out whenever already zoomed in or pinching outward.
    const unlockHandler = () => audio.unlock();
    const isZoomedIn = () =>
      Boolean(window.visualViewport && window.visualViewport.scale > 1.01);
    document.addEventListener('pointerdown', unlockHandler, { passive: true });
    document.addEventListener('touchstart', unlockHandler, { passive: true });
    document.addEventListener('keydown', unlockHandler, { passive: true });
    document.addEventListener(
      'gesturestart',
      (e) => {
        if (isZoomedIn() || (e.scale && e.scale < 1)) return;
        e.preventDefault();
      },
      { passive: false }
    );
    document.addEventListener(
      'gesturechange',
      (e) => {
        if (isZoomedIn() || (e.scale && e.scale < 1)) return;
        e.preventDefault();
      },
      { passive: false }
    );

    storage.bindLifecycleSaves(
      () => state,
      () => {
        quests.ensureDailyDate(state);
      }
    );

    ui.setActiveTab('stations');
    refreshAll();

    if (offlineRes.show && offlineRes.pendingOffline) {
      ui.showOfflineModal(offlineRes.pendingOffline);
    }

    lastFrameMs = performance.now ? performance.now() : Date.now();
    lastDailyCheckMs = lastFrameMs;
    lastSceneSyncMs = lastFrameMs;
    rafId = window.requestAnimationFrame(onFrame);
  }

  Firin.main = Object.freeze({
    boot,
    getState: () => state,
    getSnapshot: buildSnapshot,
    isRunning: () => rafId !== null,
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
