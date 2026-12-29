(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const format = Firin.format;
  const economy = Firin.economy;
  const stateMod = Firin.state;
  const storage = Firin.storage;
  const eventsMod = Firin.events;
  const audio = Firin.audio;
  const scene = Firin.scene;
  const ui = Firin.ui;

  let state = null;
  let eventCtrl = null;
  let rafId = null;
  let lastFrameMs = 0;
  let renderAccMs = 0;
  let saveAccMs = 0;
  let wholesaleAccSec = 0;
  let cayciTapAccSec = 0;
  let modalPaused = false;
  let lastPhaseId = 'aksam';

  const prodAcc = Object.create(null);

  function resetAccumulators() {
    config.STATIONS.forEach((s) => {
      prodAcc[s.id] = 0;
    });
    cayciTapAccSec = 0;
    wholesaleAccSec = 0;
  }

  function refresh(force) {
    const activeEv = eventCtrl.getActive();
    const stats = economy.getDerivedStats(state, activeEv);

    let maxOvenHeat = 25;
    config.STATIONS.forEach((s) => {
      if (s.hasHeat && (state.levels[s.id] || 0) > 0) {
        maxOvenHeat = Math.max(maxOvenHeat, state.heat[s.id] || 0);
      }
    });

    scene.syncState({
      branchSign: stats.branch.signName,
      skyTop: stats.branch.skyTop,
      skyHorizon: stats.branch.skyHorizon,
      upgrades: state.upgrades,
      levels: state.levels,
      maxOvenHeat,
      powerOutage: stats.powerOutage,
      activeEvent: activeEv,
    });

    if (force) ui.forceRebuild();
    ui.render(state, stats);
  }

  function chooseCustomerOrder(stats) {
    const open = config.STATIONS.filter((s) => (state.levels[s.id] || 0) > 0);
    if (!open.length) return 'cay';
    const weights = open.map((s) => {
      const st = stats.stations[s.id];
      const favored = stats.phase.favored.indexOf(s.id) >= 0 ? 1.35 : 0.9;
      return Math.max(0.2, st.demandFactor * favored);
    });
    const sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < open.length; i++) {
      r -= weights[i];
      if (r <= 0) return open[i].id;
    }
    return open[0].id;
  }

  function completeSale(stationId, stats, opts) {
    const st = stats.stations[stationId];
    if (!st) return false;
    if (st.blockedByPower) return false;
    if (!economy.consumeRecipeStock(state, stationId)) return false;

    const cust = scene.findWaitingCustomerFor(stationId);
    const isVip = Boolean(cust && cust.isVip);
    let saleAmt = st.salePrice;
    let tip = 0;
    if (isVip) {
      tip = Math.round(saleAmt * 0.45);
    } else if (Math.random() < stats.tipChance) {
      tip = Math.round(saleAmt * (0.15 + Math.random() * 0.15));
    }

    stateMod.addRevenue(state, saleAmt + tip, tip > 0);
    state.today.sales += 1;
    state.stats.totalSales += 1;

    // Fiyat memnuniyeti etkisi
    stateMod.adjustReputation(state, st.repDelta * 0.45);

    if (cust) {
      scene.markCustomerServed(cust);
      state.today.happyServed += 1;
      stateMod.adjustReputation(state, isVip ? 0.08 : 0.025);
    }

    // Büyük Sipariş kontrolü
    const ordRes = eventCtrl.recordSale(stationId);
    if (ordRes && ordRes.completed) {
      stateMod.addRevenue(state, ordRes.reward, false);
      state.today.eventBonus += ordRes.reward;
      stateMod.adjustReputation(state, 0.25);
      ui.showToast(`Büyük Sipariş tamam! +${format.formatMoney(ordRes.reward)}`);
      audio.playEvent();
    }

    const total = saleAmt + tip;
    if (!(opts && opts.silentFloater)) {
      scene.showFloater(
        `+${total}₺`,
        tip > 0 ? 'tip' : 'sale'
      );
    }
    return true;
  }

  /* ================= Actions ================= */

  function handleSemaverTap() {
    if (state.paused || modalPaused) return;
    audio.unlock();
    const stats = economy.getDerivedStats(state, eventCtrl.getActive());
    if (!economy.hasRecipeStock(state, 'cay')) {
      audio.playBlocked();
      scene.showFloater('Çay stoku bitti!', 'warn', 0);
      ui.showToast('Çay & Şeker stoku bitti! Stok sekmesinden sipariş ver.', true);
      return;
    }
    completeSale('cay', stats);
    audio.playTeaPour();
    refresh(false);
  }

  function handleBuyStation(stationId) {
    audio.unlock();
    const res = stateMod.buyOrUpgradeStation(state, stationId);
    if (!res.ok) {
      audio.playBlocked();
      return;
    }
    audio.playPurchase();
    const name = config.STATION_MAP[stationId].name;
    ui.showToast(res.unlocked ? `${name} açıldı!` : `${name} Sv. ${res.level}!`);
    storage.saveGame(state);
    refresh(true);
  }

  function handleSetPrice(stationId, price) {
    stateMod.setStationPrice(state, stationId, price);
    storage.saveGame(state);
  }

  function handleCoolStation(stationId) {
    audio.unlock();
    if (stateMod.coolStation(state, stationId, 28)) {
      audio.playCoolDown();
      scene.showFloater('Soğutuldu', 'tip', 1);
      refresh(false);
    }
  }

  function handleBuyStock(matId, qty) {
    audio.unlock();
    const res = stateMod.buyStock(state, matId, qty);
    if (!res.ok) {
      audio.playBlocked();
      return;
    }
    audio.playPurchase();
    ui.showToast(`${config.MATERIAL_MAP[matId].shortName} +${res.qty} alındı (-${format.formatMoney(res.cost)})`);
    storage.saveGame(state);
    refresh(false);
  }

  function handleHireStaff(staffId) {
    audio.unlock();
    const res = stateMod.hireStaff(state, staffId);
    if (!res.ok) {
      audio.playBlocked();
      return;
    }
    audio.playPurchase();
    ui.showToast(`${config.STAFF_MAP[staffId].name} işe alındı!`);
    storage.saveGame(state);
    refresh(true);
  }

  function handleToggleRest(staffId) {
    audio.unlock();
    stateMod.toggleStaffRest(state, staffId);
    audio.playUiTap();
    storage.saveGame(state);
    refresh(true);
  }

  function handleBuyUpgrade(upgradeId) {
    audio.unlock();
    const res = stateMod.buyUpgrade(state, upgradeId);
    if (!res.ok) {
      audio.playBlocked();
      return;
    }
    audio.playPurchase();
    ui.showToast(`${res.cfg.name} kuruldu!`);
    storage.saveGame(state);
    refresh(true);
  }

  function handleClaimQuest(questId) {
    audio.unlock();
    const res = stateMod.claimQuest(state, questId);
    if (!res.ok) return;
    audio.playEvent();
    ui.showToast(`Ödül alındı: +${format.formatMoney(res.reward)}`);
    storage.saveGame(state);
    refresh(true);
  }

  function handlePrestige() {
    audio.unlock();
    const res = stateMod.executePrestige(state);
    if (!res.ok) return;
    state = res.state;
    eventCtrl.clear();
    scene.resetCustomers();
    resetAccumulators();
    audio.playDayEnd();
    ui.setActiveTab('stations');
    ui.showToast(`Yeni Şube: ${res.nextBranch.name}!`);
    storage.saveGame(state);
    refresh(true);
  }

  function handleEventClick() {
    const ev = eventCtrl.getActive();
    if (!ev || ev.id !== 'zabita') return;
    modalPaused = true;
    ui.showZabitaModal();
  }

  function handleZabitaChoice(choice) {
    audio.unlock();
    const res = eventCtrl.resolveZabita(state, choice);
    ui.hideZabitaModal();
    modalPaused = false;
    if (res) {
      ui.showToast(res.msg, !res.ok);
      if (res.ok) audio.playEvent();
      else audio.playAngryLeave();
    }
    storage.saveGame(state);
    refresh(false);
  }

  function handleDayContinue() {
    audio.unlock();
    if (state.dayReport && state.dayReport.status === 'bankrupt') {
      stateMod.restartCurrentDay(state);
      ui.showToast(`Gün ${state.day} yeniden başlatıldı`);
    } else {
      stateMod.startNextDay(state);
      ui.showToast(`Gün ${state.day} başladı (20:00)`);
    }
    eventCtrl.clear();
    scene.resetCustomers();
    resetAccumulators();
    ui.hideDayReportModal();
    modalPaused = false;
    storage.saveGame(state);
    refresh(true);
  }

  function handleToggleMute() {
    audio.unlock();
    state.settings.soundMuted = !state.settings.soundMuted;
    audio.setMuted(state.settings.soundMuted);
    if (!state.settings.soundMuted) audio.playUiTap();
    storage.saveGame(state);
    refresh(false);
  }

  function handleOpenSettings() {
    audio.unlock();
    audio.playUiTap();
    ui.showSettingsModal(state.paused);
  }

  function handleTogglePause() {
    state.paused = !state.paused;
    audio.playUiTap();
    ui.showSettingsModal(state.paused);
    refresh(false);
  }

  function handleReset() {
    audio.unlock();
    storage.setResetting(true);
    try {
      const keepMuted = Boolean(state.settings.soundMuted);
      storage.clearGame();
      state = stateMod.createInitialState(Date.now(), { soundMuted: keepMuted });
      eventCtrl.clear();
      scene.resetCustomers();
      resetAccumulators();
      modalPaused = false;
    } finally {
      storage.setResetting(false);
    }
    storage.saveGame(state);
    ui.hideSettingsModal();
    ui.hideDayReportModal();
    ui.hideZabitaModal();
    ui.setActiveTab('stations');
    refresh(true);
    ui.showToast('Oyun sıfırdan başlatıldı');
  }

  /* ================= Simulation Step ================= */

  function stepSimulation(dt) {
    if (state.paused || modalPaused) return;

    // 1. Oyun saati (180 sn = 20:00 -> 06:00)
    state.dayTimeSec = Math.min(config.DAY_DURATION_SEC, state.dayTimeSec + dt);
    const phase = config.getNightPhase(state.dayTimeSec);
    if (phase.id !== lastPhaseId) {
      lastPhaseId = phase.id;
      economy.rollWholesalePrices(state, phase.wholesaleMult);
      ui.showToast(`${phase.shortLabel}!`);
    }

    // 2. Toptancı fiyatları periyodik dalgalanma (her 35 sn)
    wholesaleAccSec += dt;
    if (wholesaleAccSec >= 35) {
      wholesaleAccSec = 0;
      economy.rollWholesalePrices(state, phase.wholesaleMult);
    }

    // 3. Rastgele olaylar
    const evRes = eventCtrl.tick(dt, state);
    if (evRes.spawned) {
      audio.playEvent();
      if (evRes.spawned.id === 'zabita') {
        modalPaused = true;
        ui.showZabitaModal();
      } else {
        ui.showToast(evRes.spawned.title, evRes.spawned.kind === 'hazard');
      }
    }

    const activeEv = eventCtrl.getActive();
    const stats = economy.getDerivedStats(state, activeEv);

    // 4. Personel yorgunluk / mola
    config.STAFF.forEach((p) => {
      const s = state.staff[p.id];
      if (!s || !s.hired) return;
      if (s.resting) {
        s.fatigue = Math.max(0, (s.fatigue || 0) - p.restRate * dt);
      } else {
        s.fatigue = Math.min(100, (s.fatigue || 0) + p.fatigueRate * dt);
      }
    });

    // 5. Çaycı otomatik semaver desteği
    if (stats.staffFx.autoTapPerSec > 0) {
      cayciTapAccSec += dt * stats.staffFx.autoTapPerSec;
      if (cayciTapAccSec >= 1) {
        cayciTapAccSec -= 1;
        if (completeSale('cay', stats)) audio.playCoinSale();
      }
    }

    // 6. Müşteri spawn
    let stimer = scene.getSpawnTimer() - dt * stats.customerDemandMult;
    if (stimer <= 0) {
      const orderItem = chooseCustomerOrder(stats);
      const isVip = Math.random() < stats.vipChance;
      const st = stats.stations[orderItem];
      const basePatience = (16 + Math.random() * 5) * stats.patienceMult * (st ? st.patienceFactor : 1);
      scene.spawnCustomer(orderItem, { isVip, patienceSec: Math.max(8, basePatience) });
      stimer = 3.2 + Math.random() * 1.4;
    }
    scene.setSpawnTimer(stimer);

    // 7. İstasyon üretimi, fırın ısısı ve yanma riski
    const hasUsta = stats.staffFx.heatControl > 0;
    config.STATIONS.forEach((cfg) => {
      const st = stats.stations[cfg.id];
      if (!st || st.level <= 0) return;

      const canRun = !st.blockedByPower && st.hasStock;
      if (cfg.hasHeat) {
        if (canRun) {
          state.heat[cfg.id] = Math.min(100, (state.heat[cfg.id] || 25) + st.heatRate * dt);
        } else {
          state.heat[cfg.id] = Math.max(22, (state.heat[cfg.id] || 25) - cfg.coolRate * dt);
        }
        // Usta aktifse 82+ derecede otomatik müdahale eder
        if (hasUsta && state.heat[cfg.id] >= 82) {
          state.heat[cfg.id] = Math.max(58, state.heat[cfg.id] - 24 * dt);
        }
        if (state.heat[cfg.id] >= 82 && canRun) {
          audio.playHeatWarning();
        }
        // 100° = tepsi yanar!
        if (state.heat[cfg.id] >= 100) {
          state.heat[cfg.id] = 48;
          economy.consumeRecipeStock(state, cfg.id);
          const loss = Math.round(st.salePrice * 0.8);
          state.today.burnedCount += 1;
          state.today.burnedLoss += loss;
          state.stats.burnedTotal += 1;
          stateMod.adjustReputation(state, -0.06);
          audio.playBurn();
          scene.showFloater(`${cfg.shortName} yandı!`, 'warn', 2);
          ui.showToast(`${cfg.name} aşırı ısındı, tepsi yandı!`, true);
        }
      }

      if (!canRun) return;
      prodAcc[cfg.id] = (prodAcc[cfg.id] || 0) + dt / st.cycleSec;
      if (prodAcc[cfg.id] >= 1) {
        prodAcc[cfg.id] -= 1;
        if (completeSale(cfg.id, stats)) {
          audio.playCoinSale();
        }
      }
    });

    // 8. Müşteri hareket & sabır
    scene.tickCustomers(dt, {
      onAngryLeave: () => {
        state.today.angryLeft += 1;
        state.stats.angryTotal += 1;
        stateMod.adjustReputation(state, -0.14);
        audio.playAngryLeave();
        scene.showFloater('Müşteri gitti ★-', 'warn', 3);
      },
    });

    // 9. Gün sonu (06:00)
    if (state.dayTimeSec >= config.DAY_DURATION_SEC) {
      const report = stateMod.settleEndOfDay(state, activeEv);
      modalPaused = true;
      audio.playDayEnd();
      ui.showDayReportModal(report);
      storage.saveGame(state);
      refresh(true);
    }
  }

  function onFrame(nowMs) {
    rafId = window.requestAnimationFrame(onFrame);
    if (!lastFrameMs) {
      lastFrameMs = nowMs;
      return;
    }
    const rawMs = Math.max(0, nowMs - lastFrameMs);
    lastFrameMs = nowMs;
    const dt = Math.min(0.1, rawMs / 1000);

    stepSimulation(dt);

    renderAccMs += rawMs;
    if (renderAccMs >= 160) {
      renderAccMs = 0;
      refresh(false);
    }

    saveAccMs += rawMs;
    if (saveAccMs >= 5000) {
      saveAccMs = 0;
      storage.saveGame(state);
    }
  }

  function boot() {
    const loadRes = storage.loadGame();
    state = loadRes.state;
    resetAccumulators();

    audio.init(Boolean(state.settings.soundMuted));
    eventCtrl = eventsMod.createEventController();
    lastPhaseId = config.getNightPhase(state.dayTimeSec).id;

    scene.init(document.getElementById('shop-scene'), {
      onSemaverTap: handleSemaverTap,
      onEventClick: handleEventClick,
    });

    ui.init({
      onBuyStation: handleBuyStation,
      onSetPrice: handleSetPrice,
      onCoolStation: handleCoolStation,
      onBuyStock: handleBuyStock,
      onHireStaff: handleHireStaff,
      onToggleRest: handleToggleRest,
      onBuyUpgrade: handleBuyUpgrade,
      onClaimQuest: handleClaimQuest,
      onPrestige: handlePrestige,
      onZabitaChoice: handleZabitaChoice,
      onDayContinue: handleDayContinue,
      onToggleMute: handleToggleMute,
      onOpenSettings: handleOpenSettings,
      onTogglePause: handleTogglePause,
      onCloseSettings: () => refresh(false),
      onReset: handleReset,
      onTabChange: () => {
        audio.unlock();
        audio.playUiTap();
        refresh(false);
      },
    });

    // Safe non-trapping pinch-out guard for iOS Safari
    const unlock = () => audio.unlock();
    const isZoomedIn = () => Boolean(window.visualViewport && window.visualViewport.scale > 1.01);
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('touchstart', unlock, { passive: true });
    document.addEventListener('gesturestart', (e) => {
      if (isZoomedIn() || (e.scale && e.scale < 1)) return;
      e.preventDefault();
    }, { passive: false });
    document.addEventListener('gesturechange', (e) => {
      if (isZoomedIn() || (e.scale && e.scale < 1)) return;
      e.preventDefault();
    }, { passive: false });

    // Save on page hide
    window.addEventListener('pagehide', () => storage.saveGame(state));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) storage.saveGame(state);
    });

    // Automated E2E verification hook (not surfaced in UI)
    Firin._debug = {
      getState: () => state,
      getEvent: () => eventCtrl.getActive(),
      advanceSeconds: (sec) => {
        const steps = Math.max(1, Math.ceil(sec / 0.1));
        const stepDt = sec / steps;
        for (let i = 0; i < steps; i++) {
          if (modalPaused) break;
          stepSimulation(stepDt);
        }
        refresh(false);
      },
      spawnEvent: (id) => {
        const ev = eventCtrl.spawnSpecific(id, state);
        refresh(false);
        return ev;
      },
    };

    ui.setActiveTab('stations');
    refresh(true);
    lastFrameMs = performance.now ? performance.now() : Date.now();
    rafId = window.requestAnimationFrame(onFrame);
  }

  Firin.main = Object.freeze({ boot, isRunning: () => rafId !== null });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
