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

  const COATS = ['#475569', '#9e4747', '#3f6e68', '#73537a', '#556e43', '#8c6239', '#3b4e70', '#a16207'];
  const SKINS = ['#f0cfb2', '#e0b38d', '#d3a37e', '#e9c3a2'];
  const HATS = ['#231710', '#1e293b', '#6b2c1a', '#3e4c5e', '#4f3a29'];

  let state = null;
  let eventCtrl = null;
  let rafId = null;
  let lastFrameMs = 0;
  let renderAccMs = 0;
  let saveAccMs = 0;
  let wholesaleAccSec = 0;
  let spawnTimer = 1.1;
  let prepTimer = 0;
  let modalPaused = false;
  let lastPhaseId = 'aksam';
  let nextActorId = 1;

  let customers = [];
  let staffActors = [];

  function syncStaffActors() {
    const aliveIds = new Set();
    config.STAFF.forEach((p, idx) => {
      const s = state.staff[p.id];
      if (!s || !s.hired || s.resting) return;
      aliveIds.add(p.id);
      if (!staffActors.find((a) => a.staffId === p.id)) {
        const spots = {
          usta: { x: 100, y: 186 },
          cayci: { x: 140, y: 186 },
          garson: { x: 204, y: 186 },
          cirak: { x: 248, y: 186 },
        };
        const spot = spots[p.id] || { x: 140 + idx * 36, y: 186 };
        const homeX = spot.x;
        const homeY = spot.y;
        staffActors.push({
          id: 900 + idx,
          staffId: p.id,
          x: homeX,
          y: homeY,
          homeX,
          homeY,
          targetX: homeX,
          targetY: homeY,
          cleaningTableId: null,
          cleanTimer: 0,
          isWalking: false,
          coat: p.shirt,
          apron: p.apron,
          skin: '#e9c3a2',
          hat: '#1e293b',
          scale: 0.94,
          state: 'staff',
        });
      }
    });
    staffActors = staffActors.filter((a) => aliveIds.has(a.staffId));
  }

  function getSeatStatus() {
    let totalSeats = 0;
    let occupiedSeats = 0;
    config.TABLES.forEach((t) => {
      if (!state.tables[t.id].unlocked) return;
      totalSeats += t.seats;
    });
    customers.forEach((c) => {
      if (c.tableId && (c.state === 'walking_seat' || c.state === 'eating')) {
        occupiedSeats++;
      }
    });
    return { occupiedSeats, totalSeats };
  }

  function findFreeSeat() {
    const taken = new Set(
      customers
        .filter((c) => c.tableId && (c.state === 'walking_seat' || c.state === 'eating'))
        .map((c) => `${c.tableId}:${c.seatIdx}`)
    );
    for (let i = 0; i < config.TABLES.length; i++) {
      const t = config.TABLES[i];
      const ts = state.tables[t.id];
      if (!ts.unlocked || ts.dirty) continue;
      for (let s = 0; s < t.seats; s++) {
        if (!taken.has(`${t.id}:${s}`)) {
          const off = t.seatOffsets[s] || { dx: 0, dy: 0 };
          return { tableId: t.id, seatIdx: s, x: t.x + off.dx, y: t.y + off.dy, cfg: t };
        }
      }
    }
    return null;
  }

  function pickOrderItem(stats) {
    const open = config.STATIONS.filter((s) => (state.levels[s.id] || 0) > 0);
    if (!open.length) return 'cay';
    const weights = open.map((s) => {
      const st = stats.stations[s.id];
      const fav = stats.phase.favored.indexOf(s.id) >= 0 ? 1.35 : 0.9;
      return Math.max(0.2, st.demandFactor * fav);
    });
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < open.length; i++) {
      r -= weights[i];
      if (r <= 0) return open[i].id;
    }
    return open[0].id;
  }

  function spawnCustomer(stats) {
    const queued = customers.filter((c) => c.state === 'walking_queue' || c.state === 'queuing');
    if (queued.length >= scene.QUEUE_SLOTS.length) return null;

    const usedSlots = new Set(queued.map((c) => c.queueSlot));
    let slot = 0;
    while (usedSlots.has(slot) && slot < scene.QUEUE_SLOTS.length) slot++;
    if (slot >= scene.QUEUE_SLOTS.length) return null;

    const fromRight = Math.random() > 0.45;
    const isVip = Math.random() < stats.vipChance;
    const wantDineIn = Math.random() < 0.64; // ~64% masada oturmak ister, ~36% paket!
    const item1 = pickOrderItem(stats);
    const hasSecond = Math.random() < 0.42 && item1 !== 'cay' && (state.levels.cay || 0) > 0;
    const item2 = hasSecond ? 'cay' : null;
    const st1 = stats.stations[item1];
    const maxPat = Math.max(12, (20 + Math.random() * 6) * stats.patienceMult * (st1 ? st1.patienceFactor : 1));

    const c = {
      id: nextActorId++,
      x: fromRight ? 406 : -18,
      y: 392 + Math.random() * 14,
      targetX: scene.QUEUE_SLOTS[slot].x,
      targetY: scene.QUEUE_SLOTS[slot].y,
      queueSlot: slot,
      tableId: null,
      seatIdx: -1,
      orderItem: item1,
      orderItem2: item2,
      wantDineIn,
      isVip,
      hasBag: false,
      stockMissing: false,
      state: 'walking_queue', // walking_queue | queuing | waiting_seat | walking_seat | eating | leaving_happy | leaving_angry
      isWalking: true,
      patience: maxPat,
      maxPatience: maxPat,
      eatTimer: 0,
      scale: isVip ? 1.05 : 0.88 + Math.random() * 0.14,
      coat: isVip ? '#6d28d9' : COATS[Math.floor(Math.random() * COATS.length)],
      skin: SKINS[Math.floor(Math.random() * SKINS.length)],
      hat: isVip ? '#d97706' : HATS[Math.floor(Math.random() * HATS.length)],
    };
    customers.push(c);
    return c;
  }

  function moveToward(actor, tx, ty, speed, dt) {
    const dx = tx - actor.x;
    const dy = ty - actor.y;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;
    if (dist <= step) {
      actor.x = tx;
      actor.y = ty;
      actor.isWalking = false;
      return true;
    }
    actor.x += (dx / dist) * step;
    actor.y += (dy / dist) * step;
    actor.isWalking = true;
    return false;
  }

  function leaveHappy(c, withBag) {
    c.state = 'leaving_happy';
    c.hasBag = Boolean(withBag);
    c.tableId = null;
    c.seatIdx = -1;
    c.targetX = Math.random() > 0.5 ? 416 : -26;
    c.targetY = 398;
    c.isWalking = true;
  }

  function leaveAngry(c) {
    c.state = 'leaving_angry';
    c.tableId = null;
    c.seatIdx = -1;
    c.targetX = Math.random() > 0.5 ? 416 : -26;
    c.targetY = 398;
    c.isWalking = true;
    state.today.angryLeft += 1;
    state.stats.angryTotal += 1;
    stateMod.adjustReputation(state, -0.14);
    audio.playAngryLeave();
    scene.addFloater('Müşteri gitti', Math.min(340, Math.max(50, c.x)), c.y - 36, '#fda4af');
  }

  function completeOrderPayment(c, stats, tableCfg) {
    const st1 = stats.stations[c.orderItem];
    const st2 = c.orderItem2 ? stats.stations[c.orderItem2] : null;
    const bill = (st1 ? st1.salePrice : 15) + (st2 ? st2.salePrice : 0);
    const tipChance = stats.baseTipChance + (tableCfg && tableCfg.tipBonus ? tableCfg.tipBonus : 0);
    let tip = 0;
    if (c.isVip) tip = Math.round(bill * 0.45);
    else if (Math.random() < tipChance) tip = Math.round(bill * (0.15 + Math.random() * 0.14));

    if (tableCfg) {
      // Dine-in: ana hesap kasaya, küçük bahşiş masada toplanmayı bekleyebilir
      stateMod.addRevenue(state, bill, 0);
      state.tables[tableCfg.id].tipsPending += tip;
      state.today.dineIn += 1;
      scene.addFloater(`+${bill}₺`, tableCfg.x, tableCfg.y - tableCfg.h / 2 - 28, '#ffe29a');
    } else {
      stateMod.addRevenue(state, bill + tip, tip);
      state.today.takeaway += 1;
      scene.addFloater(`+${bill + tip}₺`, 278, 108, tip > 0 ? '#86efac' : '#ffe29a');
    }
    state.today.served += 1;
    state.stats.servedTotal += 1;
    stateMod.adjustReputation(state, c.isVip ? 0.08 : 0.025);
    if (st1) stateMod.adjustReputation(state, st1.repDelta * 0.4);
    audio.playSale();

    // Big order event tracking
    const r1 = eventCtrl.recordSale(c.orderItem);
    const r2 = c.orderItem2 ? eventCtrl.recordSale(c.orderItem2) : null;
    const done = r1 || r2;
    if (done && done.completed) {
      stateMod.addRevenue(state, done.reward, 0);
      state.today.eventBonus += done.reward;
      ui.showToast(`Büyük Sipariş tamam! +${format.formatMoney(done.reward)}`);
      audio.playEvent();
    }
  }

  function stepSimulation(dt) {
    if (state.paused || modalPaused) return;

    // 1. Gece saati & saat dilimi
    state.dayTimeSec = Math.min(config.DAY_DURATION_SEC, state.dayTimeSec + dt);
    const phase = config.getNightPhase(state.dayTimeSec);
    if (phase.id !== lastPhaseId) {
      lastPhaseId = phase.id;
      economy.rollWholesalePrices(state, phase.wholesaleMult);
      ui.showToast(`${phase.shortLabel}!`);
    }

    wholesaleAccSec += dt;
    if (wholesaleAccSec >= 35) {
      wholesaleAccSec = 0;
      economy.rollWholesalePrices(state, phase.wholesaleMult);
    }

    // 2. Olaylar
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

    // 3. Personel yorgunluğu & yürüyen temizlik AI
    config.STAFF.forEach((p) => {
      const s = state.staff[p.id];
      if (!s || !s.hired) return;
      s.fatigue = s.resting
        ? Math.max(0, s.fatigue - p.restRate * dt)
        : Math.min(100, s.fatigue + p.fatigueRate * dt);
    });
    syncStaffActors();

    staffActors.forEach((a) => {
      const pCfg = config.STAFF_MAP[a.staffId];
      if (!pCfg || !pCfg.autoClean) return;
      if (!a.cleaningTableId) {
        const dirtyT = config.TABLES.find((t) => state.tables[t.id].unlocked && state.tables[t.id].dirty);
        if (dirtyT) {
          a.cleaningTableId = dirtyT.id;
          a.targetX = dirtyT.x;
          a.targetY = dirtyT.y + 18;
        } else {
          moveToward(a, a.homeX, a.homeY, 64, dt);
        }
      } else {
        const ts = state.tables[a.cleaningTableId];
        if (!ts || !ts.dirty) {
          a.cleaningTableId = null;
          return;
        }
        if (moveToward(a, a.targetX, a.targetY, 72, dt)) {
          a.cleanTimer += dt;
          if (a.cleanTimer >= 1.1) {
            a.cleanTimer = 0;
            handleCleanTable(a.cleaningTableId, true);
            a.cleaningTableId = null;
          }
        }
      }
    });

    // 4. Fırın ısısı & yanma riski (yalnızca açık fırınlar)
    const hasUsta = stats.heatControl > 0;
    config.STATIONS.forEach((cfg) => {
      if (!cfg.hasHeat) return;
      const st = stats.stations[cfg.id];
      if (!st || st.level <= 0) return;
      const active = !st.blockedByPower && st.hasStock;
      state.heat[cfg.id] = active
        ? Math.min(100, state.heat[cfg.id] + st.heatRate * dt)
        : Math.max(24, state.heat[cfg.id] - cfg.coolRate * dt);
      if (hasUsta && state.heat[cfg.id] >= 80) {
        state.heat[cfg.id] = Math.max(56, state.heat[cfg.id] - 24 * dt);
      }
      if (state.heat[cfg.id] >= 82 && active) audio.playHeatWarning();
      if (state.heat[cfg.id] >= 100) {
        state.heat[cfg.id] = 46;
        economy.consumeRecipeStock(state, cfg.id);
        const loss = Math.round(st.salePrice * 0.75);
        state.today.burnedCount += 1;
        state.today.burnedLoss += loss;
        state.stats.burnedTotal += 1;
        stateMod.adjustReputation(state, -0.06);
        audio.playBurn();
        scene.addFloater(`${cfg.shortName} yandı!`, 70, 86, '#fda4af');
        ui.showToast(`${cfg.name} aşırı ısındı, tepsi yandı!`, true);
      }
    });

    // 5. Müşteri spawn
    spawnTimer -= dt * stats.customerDemandMult;
    if (spawnTimer <= 0) {
      spawnCustomer(stats);
      spawnTimer = 2.6 + Math.random() * 1.4;
    }

    // 6. Kasa / Tezgâh sipariş hazırlama (kuyruğun en önündeki müşteri)
    const front = customers
      .filter((c) => c.state === 'queuing')
      .sort((a, b) => a.queueSlot - b.queueSlot)[0];

    if (front) {
      const st1 = stats.stations[front.orderItem];
      const st2 = front.orderItem2 ? stats.stations[front.orderItem2] : null;
      const can1 = st1 && st1.hasStock && !st1.blockedByPower;
      const can2 = !st2 || (st2.hasStock && !st2.blockedByPower);
      front.stockMissing = !(can1 && can2);
      if (can1 && can2) {
        prepTimer += dt;
        const needed = Math.max(0.8, st1.prepSec * 0.75);
        if (prepTimer >= needed) {
          prepTimer = 0;
          economy.consumeRecipeStock(state, front.orderItem);
          if (st2) economy.consumeRecipeStock(state, front.orderItem2);
          audio.playTeaClink();

          if (!front.wantDineIn) {
            completeOrderPayment(front, stats, null);
            leaveHappy(front, true);
          } else {
            const seat = findFreeSeat();
            if (seat) {
              front.tableId = seat.tableId;
              front.seatIdx = seat.seatIdx;
              front.targetX = seat.x;
              front.targetY = seat.y;
              front.state = 'walking_seat';
              front.isWalking = true;
            } else {
              // Boş masa yok! Ayakta beklesin (sabır azalır!)
              front.state = 'waiting_seat';
              front.targetX = 195 + (Math.random() * 44 - 22);
              front.targetY = 304 + (Math.random() * 16 - 8);
              front.patience = Math.min(front.patience, 10.5);
            }
          }
        }
      }
    } else {
      prepTimer = 0;
    }

    // 7. Tüm müşteri durum geçişleri
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      if (c.state === 'walking_queue') {
        if (moveToward(c, c.targetX, c.targetY, 68, dt)) {
          c.state = 'queuing';
        }
      } else if (c.state === 'queuing') {
        c.patience -= dt * (c.stockMissing ? 1.35 : 0.75);
        if (c.patience <= 0) leaveAngry(c);
      } else if (c.state === 'waiting_seat') {
        moveToward(c, c.targetX, c.targetY, 58, dt);
        const seat = findFreeSeat();
        if (seat) {
          c.tableId = seat.tableId;
          c.seatIdx = seat.seatIdx;
          c.targetX = seat.x;
          c.targetY = seat.y;
          c.state = 'walking_seat';
          c.isWalking = true;
        } else {
          c.patience -= dt * 1.1;
          if (c.patience <= 0) leaveAngry(c);
        }
      } else if (c.state === 'walking_seat') {
        if (moveToward(c, c.targetX, c.targetY, 66, dt)) {
          c.state = 'eating';
          c.isWalking = false;
          c.eatTimer = 5.5 + Math.random() * 2.5;
        }
      } else if (c.state === 'eating') {
        c.eatTimer -= dt;
        if (c.eatTimer <= 0) {
          const tCfg = config.TABLE_MAP[c.tableId];
          if (tCfg) {
            completeOrderPayment(c, stats, tCfg);
            state.tables[tCfg.id].dirty = true;
            state.tables[tCfg.id].dirtyPlates += 1;
          }
          leaveHappy(c, false);
        }
      } else {
        if (moveToward(c, c.targetX, c.targetY, 78, dt)) {
          customers.splice(i, 1);
        }
      }
    }

    // 8. Gün sonu (06:00)
    if (state.dayTimeSec >= config.DAY_DURATION_SEC) {
      const report = stateMod.settleEndOfDay(state, activeEv);
      modalPaused = true;
      audio.playDayEnd();
      ui.showDayReportModal(report);
      storage.saveGame(state);
      refreshUI(true);
    }
  }

  function handleCleanTable(tableId, byStaff) {
    const res = stateMod.cleanTable(state, tableId);
    if (!res.ok) return;
    const tCfg = config.TABLE_MAP[tableId];
    audio.playClean();
    if (tCfg) {
      scene.addSparkles(tCfg.x, tCfg.y - 6, '#86efac');
      scene.addFloater(
        res.tip > 0 ? `Temiz! +${res.tip}₺` : 'Temiz!',
        tCfg.x,
        tCfg.y - 26,
        '#86efac'
      );
    }
    if (!byStaff) storage.saveGame(state);
    refreshUI(false);
  }

  function refreshUI(force) {
    const activeEv = eventCtrl.getActive();
    const stats = economy.getDerivedStats(state, activeEv);
    const { occupiedSeats, totalSeats } = getSeatStatus();
    if (force) ui.forceRebuild();
    ui.render(state, stats, occupiedSeats, totalSeats, activeEv);
  }

  function onFrame(nowMs) {
    rafId = window.requestAnimationFrame(onFrame);
    if (!lastFrameMs) { lastFrameMs = nowMs; return; }
    const rawMs = Math.max(0, nowMs - lastFrameMs);
    lastFrameMs = nowMs;
    const dt = Math.min(0.1, rawMs / 1000);

    stepSimulation(dt);
    const activeEv = eventCtrl.getActive();
    const stats = economy.getDerivedStats(state, activeEv);
    scene.renderFrame(dt, state, stats, customers, staffActors, activeEv);

    renderAccMs += rawMs;
    if (renderAccMs >= 160) {
      renderAccMs = 0;
      refreshUI(false);
    }
    saveAccMs += rawMs;
    if (saveAccMs >= 5000) {
      saveAccMs = 0;
      storage.saveGame(state);
    }
  }

  function boot() {
    state = storage.loadGame().state;
    audio.init(state.settings.soundMuted);
    eventCtrl = eventsMod.createEventController();
    lastPhaseId = config.getNightPhase(state.dayTimeSec).id;
    syncStaffActors();

    scene.init(document.getElementById('scene-canvas'), {
      onTableTap: (tableId) => {
        audio.unlock();
        if (state.tables[tableId] && state.tables[tableId].dirty) {
          handleCleanTable(tableId, false);
        }
      },
    });

    ui.init({
      onBuyStation: (id) => {
        audio.unlock();
        const res = stateMod.buyOrUpgradeStation(state, id);
        if (!res.ok) { audio.playBlocked(); return; }
        audio.playPurchase();
        ui.showToast(`${config.STATION_MAP[id].name} ${res.unlocked ? 'açıldı!' : `Sv. ${res.level}!`}`);
        storage.saveGame(state);
        refreshUI(true);
      },
      onSetPrice: (id, price) => { stateMod.setStationPrice(state, id, price); storage.saveGame(state); },
      onCoolStation: (id) => {
        audio.unlock();
        if (stateMod.coolStation(state, id, 28)) {
          audio.playCool();
          scene.addFloater('Soğutuldu', 66, 86, '#7dd3fc');
          refreshUI(false);
        }
      },
      onBuyTable: (id) => {
        audio.unlock();
        const res = stateMod.buyTable(state, id);
        if (!res.ok) { audio.playBlocked(); return; }
        audio.playPurchase();
        ui.showToast(`${config.TABLE_MAP[id].name} açıldı!`);
        storage.saveGame(state);
        refreshUI(true);
      },
      onUpgradeFurniture: () => {
        audio.unlock();
        const res = stateMod.upgradeFurniture(state);
        if (!res.ok) { audio.playBlocked(); return; }
        audio.playEvent();
        ui.showToast(`Mobilyalar yenilendi: ${res.tier.name}!`);
        storage.saveGame(state);
        refreshUI(true);
      },
      onBuyDecor: (id) => {
        audio.unlock();
        const res = stateMod.buyDecor(state, id);
        if (!res.ok) { audio.playBlocked(); return; }
        audio.playPurchase();
        ui.showToast(`${res.cfg.name} kuruldu!`);
        storage.saveGame(state);
        refreshUI(true);
      },
      onCleanTable: (id) => { audio.unlock(); handleCleanTable(id, false); },
      onBuyStock: (id, qty) => {
        audio.unlock();
        const res = stateMod.buyStock(state, id, qty);
        if (!res.ok) { audio.playBlocked(); return; }
        audio.playPurchase();
        ui.showToast(`${config.MATERIAL_MAP[id].shortName} +${res.qty} (-${format.formatMoney(res.cost)})`);
        storage.saveGame(state);
        refreshUI(false);
      },
      onHireStaff: (id) => {
        audio.unlock();
        const res = stateMod.hireStaff(state, id);
        if (!res.ok) { audio.playBlocked(); return; }
        syncStaffActors();
        audio.playPurchase();
        ui.showToast(`${res.cfg.name} işe alındı!`);
        storage.saveGame(state);
        refreshUI(true);
      },
      onToggleRest: (id) => {
        audio.unlock();
        stateMod.toggleStaffRest(state, id);
        syncStaffActors();
        audio.playUiTap();
        storage.saveGame(state);
        refreshUI(true);
      },
      onOpenBranchModal: () => {
        audio.unlock();
        audio.playUiTap();
        ui.showBranchModal(state, economy.getDerivedStats(state, eventCtrl.getActive()));
      },
      onClaimQuest: (id) => {
        audio.unlock();
        const res = stateMod.claimQuest(state, id);
        if (!res.ok) return;
        audio.playEvent();
        ui.showToast(`Ödül alındı: +${format.formatMoney(res.reward)}`);
        storage.saveGame(state);
        ui.showBranchModal(state, economy.getDerivedStats(state, eventCtrl.getActive()));
        refreshUI(false);
      },
      onPrestige: () => {
        audio.unlock();
        const res = stateMod.executePrestige(state);
        if (!res.ok) return;
        state = res.state;
        customers = [];
        staffActors = [];
        eventCtrl.clear();
        ui.hideBranchModal();
        ui.setActiveTab('stations');
        audio.playDayEnd();
        ui.showToast(`Yeni Şube: ${res.nextBranch.name}!`);
        storage.saveGame(state);
        refreshUI(true);
      },
      onEventClick: () => {
        const ev = eventCtrl.getActive();
        if (ev && ev.id === 'zabita') { modalPaused = true; ui.showZabitaModal(); }
      },
      onZabitaChoice: (ch) => {
        audio.unlock();
        const res = eventCtrl.resolveZabita(state, ch);
        ui.hideZabitaModal();
        modalPaused = false;
        if (res) { ui.showToast(res.msg, !res.ok); res.ok ? audio.playEvent() : audio.playAngryLeave(); }
        storage.saveGame(state);
        refreshUI(false);
      },
      onDayContinue: () => {
        audio.unlock();
        if (state.dayReport && state.dayReport.status === 'bankrupt') stateMod.restartCurrentDay(state);
        else stateMod.startNextDay(state);
        customers = [];
        eventCtrl.clear();
        ui.hideDayReportModal();
        modalPaused = false;
        storage.saveGame(state);
        refreshUI(true);
      },
      onToggleMute: () => {
        audio.unlock();
        state.settings.soundMuted = !state.settings.soundMuted;
        audio.setMuted(state.settings.soundMuted);
        if (!state.settings.soundMuted) audio.playUiTap();
        storage.saveGame(state);
        refreshUI(false);
      },
      onOpenSettings: () => { audio.unlock(); ui.showSettingsModal(state.paused); },
      onTogglePause: () => { state.paused = !state.paused; ui.showSettingsModal(state.paused); },
      onReset: () => {
        audio.unlock();
        storage.setResetting(true);
        try {
          const keepMuted = state.settings.soundMuted;
          storage.clearGame();
          state = stateMod.createInitialState(Date.now(), { soundMuted: keepMuted });
          customers = [];
          staffActors = [];
          eventCtrl.clear();
          modalPaused = false;
        } finally {
          storage.setResetting(false);
        }
        storage.saveGame(state);
        ui.hideSettingsModal();
        ui.hideDayReportModal();
        ui.hideZabitaModal();
        ui.setActiveTab('stations');
        refreshUI(true);
        ui.showToast('Oyun sıfırdan başlatıldı');
      },
      onTabChange: () => { audio.unlock(); audio.playUiTap(); refreshUI(false); },
    });

    // Non-trapping Safari pinch-out guard
    const unlock = () => audio.unlock();
    const isZoomedIn = () => Boolean(window.visualViewport && window.visualViewport.scale > 1.01);
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('touchstart', unlock, { passive: true });
    document.addEventListener('gesturestart', (e) => { if (!isZoomedIn() && (!e.scale || e.scale >= 1)) e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturechange', (e) => { if (!isZoomedIn() && (!e.scale || e.scale >= 1)) e.preventDefault(); }, { passive: false });

    window.addEventListener('pagehide', () => storage.saveGame(state));
    document.addEventListener('visibilitychange', () => { if (document.hidden) storage.saveGame(state); });

    // Start with 2 cozy arriving customers right away so scene is immediately alive!
    const initStats = economy.getDerivedStats(state, null);
    spawnCustomer(initStats);
    spawnTimer = 1.6;

    // Automated E2E inspection hook
    Firin._debug = {
      getState: () => state,
      getCustomers: () => customers,
      getStaffActors: () => staffActors,
      advanceSeconds: (sec) => {
        const steps = Math.max(1, Math.ceil(sec / 0.1));
        const d = sec / steps;
        for (let i = 0; i < steps; i++) {
          if (modalPaused) break;
          stepSimulation(d);
        }
        const ev = eventCtrl.getActive();
        const st = economy.getDerivedStats(state, ev);
        scene.renderFrame(0.016, state, st, customers, staffActors, ev);
        refreshUI(false);
      },
    };

    ui.setActiveTab('stations');
    refreshUI(true);
    lastFrameMs = performance.now ? performance.now() : Date.now();
    rafId = window.requestAnimationFrame(onFrame);
  }

  Firin.main = Object.freeze({ boot });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
