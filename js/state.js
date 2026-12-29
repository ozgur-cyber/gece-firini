(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const economy = Firin.economy;

  function createInitialState(nowMs, opts) {
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    const keepMuted = Boolean(opts && opts.soundMuted);
    const branchIndex = Math.max(0, Math.floor((opts && opts.branchIndex) || 0));
    const totalPrestiges = Math.max(0, Math.floor((opts && opts.totalPrestiges) || 0));
    const lifetimeEarned = Math.max(0, Math.round((opts && opts.lifetimeEarned) || 0));

    const levels = Object.create(null);
    const prices = Object.create(null);
    const heat = Object.create(null);
    const stock = Object.create(null);
    const wholesalePrices = Object.create(null);
    const wholesaleTrends = Object.create(null);
    const staff = Object.create(null);
    const upgrades = Object.create(null);
    const claimedQuests = Object.create(null);

    config.STATIONS.forEach((s) => {
      levels[s.id] = s.id === 'cay' ? 1 : 0;
      prices[s.id] = s.basePrice;
      heat[s.id] = 28;
    });

    config.MATERIALS.forEach((m) => {
      stock[m.id] = m.startStock;
      wholesalePrices[m.id] = m.basePrice;
      wholesaleTrends[m.id] = 'flat';
    });

    config.STAFF.forEach((p) => {
      staff[p.id] = { hired: false, fatigue: 0, resting: false };
    });

    const state = {
      schemaVersion: 2,
      cash: 320,
      day: 1,
      dayTimeSec: 0, // 0..180 (20:00..06:00)
      reputation: 3.4, // 1.0..5.0
      debtDays: 0, // 1 = uyarı, 2 = iflas
      branchIndex,
      totalPrestiges,
      runEarned: 0,
      lifetimeEarned,
      levels,
      prices,
      heat,
      stock,
      wholesalePrices,
      wholesaleTrends,
      staff,
      upgrades,
      claimedQuests,
      paused: false,
      dayReport: null, // Gün sonu özeti
      today: {
        revenue: 0,
        sales: 0,
        tips: 0,
        stockSpent: 0,
        burnedCount: 0,
        burnedLoss: 0,
        angryLeft: 0,
        happyServed: 0,
        eventBonus: 0,
        eventPenalty: 0,
      },
      stats: {
        totalSales: 0,
        daysCompleted: 0,
        burnedTotal: 0,
        angryTotal: 0,
        bestDayRevenue: 0,
      },
      settings: {
        soundMuted: keepMuted,
      },
      lastExitAt: now,
    };

    economy.rollWholesalePrices(state, 1.0);
    return state;
  }

  function resetToday(state) {
    state.today = {
      revenue: 0,
      sales: 0,
      tips: 0,
      stockSpent: 0,
      burnedCount: 0,
      burnedLoss: 0,
      angryLeft: 0,
      happyServed: 0,
      eventBonus: 0,
      eventPenalty: 0,
    };
  }

  function addRevenue(state, amount, isTip) {
    const val = Math.round(amount || 0);
    if (val <= 0) return;
    state.cash = Math.round(state.cash + val);
    state.runEarned = Math.round(state.runEarned + val);
    state.lifetimeEarned = Math.round(state.lifetimeEarned + val);
    state.today.revenue += val;
    if (isTip) state.today.tips += val;
  }

  function adjustReputation(state, delta) {
    state.reputation = economy.clamp((state.reputation || 3.4) + delta, 1.0, 5.0);
  }

  function buyOrUpgradeStation(state, stationId) {
    const cfg = config.STATION_MAP[stationId];
    if (!cfg) return { ok: false };
    if (cfg.requiresUpgrade && !state.upgrades[cfg.requiresUpgrade]) return { ok: false, reason: 'upgrade' };

    const lvl = state.levels[stationId] || 0;
    const cost = economy.getStationUpgradeCost(stationId, lvl);
    if (state.cash < cost) return { ok: false, reason: 'cash', cost };

    state.cash = Math.round(state.cash - cost);
    state.levels[stationId] = lvl + 1;
    return { ok: true, stationId, level: lvl + 1, cost, unlocked: lvl === 0 };
  }

  function setStationPrice(state, stationId, newPrice) {
    const cfg = config.STATION_MAP[stationId];
    if (!cfg) return false;
    const clamped = Math.round(economy.clamp(newPrice, cfg.minPrice, cfg.maxPrice));
    state.prices[stationId] = clamped;
    return true;
  }

  function coolStation(state, stationId, amount) {
    const cfg = config.STATION_MAP[stationId];
    if (!cfg || !cfg.hasHeat) return false;
    const cur = state.heat[stationId] || 0;
    state.heat[stationId] = Math.max(20, cur - (amount || 26));
    return true;
  }

  function buyStock(state, matId, qty) {
    const mat = config.MATERIAL_MAP[matId];
    if (!mat) return { ok: false };
    const maxCap = economy.getMaxStock(state, matId);
    const cur = state.stock[matId] || 0;
    const space = Math.max(0, maxCap - cur);
    const buyQty = Math.min(space, Math.max(0, Math.floor(qty)));
    if (buyQty <= 0) return { ok: false, reason: 'full' };

    const unitPrice = state.wholesalePrices[matId] || mat.basePrice;
    const cost = Math.round(buyQty * unitPrice);
    if (state.cash < cost) return { ok: false, reason: 'cash', cost };

    state.cash = Math.round(state.cash - cost);
    state.stock[matId] = cur + buyQty;
    state.today.stockSpent += cost;
    return { ok: true, matId, qty: buyQty, cost };
  }

  function hireStaff(state, staffId) {
    const cfg = config.STAFF_MAP[staffId];
    if (!cfg) return { ok: false };
    const cur = state.staff[staffId];
    if (cur && cur.hired) return { ok: false, reason: 'hired' };
    if (state.cash < cfg.hireCost) return { ok: false, reason: 'cash', cost: cfg.hireCost };

    state.cash = Math.round(state.cash - cfg.hireCost);
    state.staff[staffId] = { hired: true, fatigue: 0, resting: false };
    return { ok: true, staffId, cost: cfg.hireCost };
  }

  function toggleStaffRest(state, staffId) {
    const s = state.staff[staffId];
    if (!s || !s.hired) return false;
    s.resting = !s.resting;
    return true;
  }

  function buyUpgrade(state, upgradeId) {
    const cfg = config.UPGRADE_MAP[upgradeId];
    if (!cfg) return { ok: false };
    if (state.upgrades[upgradeId]) return { ok: false, reason: 'owned' };
    if (state.cash < cfg.cost) return { ok: false, reason: 'cash', cost: cfg.cost };

    state.cash = Math.round(state.cash - cfg.cost);
    state.upgrades[upgradeId] = true;
    return { ok: true, upgradeId, cost: cfg.cost, cfg };
  }

  function getQuestMetric(state, metric) {
    if (metric === 'totalSales') return state.stats.totalSales || 0;
    if (metric === 'simitLevel') return state.levels.simit || 0;
    if (metric === 'pogacaLevel') return state.levels.pogaca || 0;
    if (metric === 'daysCompleted') return state.stats.daysCompleted || 0;
    if (metric === 'reputation') return Number((state.reputation || 3.4).toFixed(1));
    if (metric === 'runEarned') return state.runEarned || 0;
    if (metric === 'staffCount') {
      let c = 0;
      config.STAFF.forEach((p) => {
        if (state.staff[p.id] && state.staff[p.id].hired) c++;
      });
      return c;
    }
    return 0;
  }

  function claimQuest(state, questId) {
    const q = config.QUESTS.find((x) => x.id === questId);
    if (!q || state.claimedQuests[questId]) return { ok: false };
    if (getQuestMetric(state, q.metric) < q.target) return { ok: false };

    state.claimedQuests[questId] = true;
    addRevenue(state, q.reward, false);
    return { ok: true, reward: q.reward, quest: q };
  }

  function settleEndOfDay(state, activeEvent) {
    const stats = economy.getDerivedStats(state, activeEvent);
    const expenses = stats.dailyExpenses;
    const prevCash = state.cash;
    const netProfit = state.today.revenue - state.today.stockSpent - state.today.burnedLoss - state.today.eventPenalty - expenses.total;

    state.cash = Math.round(state.cash - expenses.total);
    state.stats.daysCompleted = (state.stats.daysCompleted || 0) + 1;
    if (state.today.revenue > (state.stats.bestDayRevenue || 0)) {
      state.stats.bestDayRevenue = state.today.revenue;
    }

    let status = 'ok'; // 'ok' | 'debt_warning' | 'bankrupt'
    if (state.cash < 0) {
      state.debtDays = (state.debtDays || 0) + 1;
      status = state.debtDays >= 2 ? 'bankrupt' : 'debt_warning';
    } else {
      state.debtDays = 0;
    }

    const report = {
      day: state.day,
      revenue: state.today.revenue,
      sales: state.today.sales,
      tips: state.today.tips,
      stockSpent: state.today.stockSpent,
      burnedCount: state.today.burnedCount,
      burnedLoss: state.today.burnedLoss,
      angryLeft: state.today.angryLeft,
      happyServed: state.today.happyServed,
      rent: expenses.rent,
      energy: expenses.energy,
      wages: expenses.wages,
      totalExpenses: expenses.total,
      netProfit,
      cashBefore: prevCash,
      cashAfter: state.cash,
      reputation: state.reputation,
      status,
    };

    state.dayReport = report;
    return report;
  }

  function startNextDay(state) {
    state.day += 1;
    state.dayTimeSec = 0;
    state.dayReport = null;
    resetToday(state);
    // Gece arası personelin biraz dinlenmesi
    config.STAFF.forEach((p) => {
      if (state.staff[p.id] && state.staff[p.id].hired) {
        state.staff[p.id].fatigue = Math.max(0, (state.staff[p.id].fatigue || 0) - 35);
      }
    });
    // Fırınların gece arası soğuması
    config.STATIONS.forEach((s) => {
      state.heat[s.id] = 26;
    });
    economy.rollWholesalePrices(state, 1.0);
  }

  function restartCurrentDay(state) {
    // İflas durumunda aynı günü temiz küçük sermaye ile tekrar başlat
    state.cash = 280;
    state.debtDays = 0;
    state.dayTimeSec = 0;
    state.dayReport = null;
    state.reputation = Math.max(2.6, state.reputation);
    resetToday(state);
    config.MATERIALS.forEach((m) => {
      state.stock[m.id] = Math.max(state.stock[m.id] || 0, Math.round(m.startStock * 0.65));
    });
    config.STATIONS.forEach((s) => {
      state.heat[s.id] = 26;
    });
    economy.rollWholesalePrices(state, 0.9);
  }

  function canPrestige(state) {
    const nextIdx = (state.branchIndex || 0) + 1;
    if (nextIdx >= config.BRANCHES.length) {
      return { ready: false, maxReached: true, nextBranch: null, required: 0, progress: 1 };
    }
    const nextBranch = config.BRANCHES[nextIdx];
    const req = nextBranch.requiredEarned;
    return {
      ready: (state.runEarned || 0) >= req,
      maxReached: false,
      nextBranch,
      required: req,
      progress: Math.min(1, (state.runEarned || 0) / Math.max(1, req)),
    };
  }

  function executePrestige(state) {
    const check = canPrestige(state);
    if (!check.ready || !check.nextBranch) return { ok: false };
    const nextIdx = (state.branchIndex || 0) + 1;
    const fresh = createInitialState(Date.now(), {
      soundMuted: state.settings.soundMuted,
      branchIndex: nextIdx,
      totalPrestiges: (state.totalPrestiges || 0) + 1,
      lifetimeEarned: state.lifetimeEarned || 0,
    });
    // Yeni şubeye geçerken küçük başlangıç bonusu
    fresh.cash = 420 + nextIdx * 180;
    return { ok: true, state: fresh, nextBranch: check.nextBranch };
  }

  Firin.state = Object.freeze({
    createInitialState,
    resetToday,
    addRevenue,
    adjustReputation,
    buyOrUpgradeStation,
    setStationPrice,
    coolStation,
    buyStock,
    hireStaff,
    toggleStaffRest,
    buyUpgrade,
    getQuestMetric,
    claimQuest,
    settleEndOfDay,
    startNextDay,
    restartCurrentDay,
    canPrestige,
    executePrestige,
  });
})();
