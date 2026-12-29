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
    const tables = Object.create(null);
    const decor = Object.create(null);
    const claimedQuests = Object.create(null);

    config.STATIONS.forEach((s) => {
      levels[s.id] = s.id === 'cay' || s.id === 'simit' ? 1 : 0;
      prices[s.id] = s.basePrice;
      heat[s.id] = 30;
    });

    config.MATERIALS.forEach((m) => {
      stock[m.id] = m.startStock;
      wholesalePrices[m.id] = m.basePrice;
      wholesaleTrends[m.id] = 'flat';
    });

    config.STAFF.forEach((p) => {
      staff[p.id] = { hired: false, fatigue: 0, resting: false };
    });

    config.TABLES.forEach((t, idx) => {
      tables[t.id] = {
        unlocked: idx === 0, // Başlangıçta 2 kişilik dış mekân masası açık!
        dirty: false,
        dirtyPlates: 0,
        tipsPending: 0,
      };
    });

    const state = {
      schemaVersion: 3,
      cash: 420,
      day: 1,
      dayTimeSec: 0,
      reputation: 3.6,
      debtDays: 0,
      branchIndex,
      totalPrestiges,
      runEarned: 0,
      lifetimeEarned,
      furnitureTier: 1, // 1: Plastik tabure, 2: Ahşap sandalye, 3: Minderli loca
      levels,
      prices,
      heat,
      stock,
      wholesalePrices,
      wholesaleTrends,
      staff,
      tables,
      decor,
      claimedQuests,
      paused: false,
      dayReport: null,
      today: {
        revenue: 0,
        served: 0,
        takeaway: 0,
        dineIn: 0,
        tips: 0,
        stockSpent: 0,
        burnedCount: 0,
        burnedLoss: 0,
        angryLeft: 0,
        eventPenalty: 0,
        eventBonus: 0,
      },
      stats: {
        servedTotal: 0,
        tablesCleaned: 0,
        daysCompleted: 0,
        burnedTotal: 0,
        angryTotal: 0,
      },
      settings: { soundMuted: keepMuted },
      lastExitAt: now,
    };

    economy.rollWholesalePrices(state, 1.0);
    return state;
  }

  function resetToday(state) {
    state.today = {
      revenue: 0, served: 0, takeaway: 0, dineIn: 0, tips: 0,
      stockSpent: 0, burnedCount: 0, burnedLoss: 0, angryLeft: 0,
      eventPenalty: 0, eventBonus: 0,
    };
  }

  function addRevenue(state, amount, tipAmount) {
    const val = Math.round(amount || 0);
    if (val <= 0) return;
    state.cash = Math.round(state.cash + val);
    state.runEarned = Math.round(state.runEarned + val);
    state.lifetimeEarned = Math.round(state.lifetimeEarned + val);
    state.today.revenue += val;
    if (tipAmount > 0) state.today.tips += Math.round(tipAmount);
  }

  function adjustReputation(state, delta) {
    state.reputation = economy.clamp((state.reputation || 3.6) + delta, 1.0, 5.0);
  }

  function buyOrUpgradeStation(state, stationId) {
    const cfg = config.STATION_MAP[stationId];
    if (!cfg) return { ok: false };
    const lvl = state.levels[stationId] || 0;
    const cost = economy.getStationUpgradeCost(stationId, lvl);
    if (state.cash < cost) return { ok: false, cost };
    state.cash -= cost;
    state.levels[stationId] = lvl + 1;
    return { ok: true, unlocked: lvl === 0, level: lvl + 1, cost };
  }

  function buyTable(state, tableId) {
    const cfg = config.TABLE_MAP[tableId];
    const t = state.tables[tableId];
    if (!cfg || !t || t.unlocked) return { ok: false };
    if (state.cash < cfg.cost) return { ok: false, cost: cfg.cost };
    state.cash -= cfg.cost;
    t.unlocked = true;
    t.dirty = false;
    t.dirtyPlates = 0;
    return { ok: true, tableId, cost: cfg.cost };
  }

  function upgradeFurniture(state) {
    const nextIdx = state.furnitureTier; // 1 -> index 1 (tier 2)
    if (nextIdx >= config.FURNITURE_TIERS.length) return { ok: false };
    const tierCfg = config.FURNITURE_TIERS[nextIdx];
    if (state.cash < tierCfg.cost) return { ok: false, cost: tierCfg.cost };
    state.cash -= tierCfg.cost;
    state.furnitureTier = tierCfg.tier;
    return { ok: true, tier: tierCfg };
  }

  function buyDecor(state, decorId) {
    const cfg = config.DECOR_MAP[decorId];
    if (!cfg || state.decor[decorId]) return { ok: false };
    if (state.cash < cfg.cost) return { ok: false, cost: cfg.cost };
    state.cash -= cfg.cost;
    state.decor[decorId] = true;
    return { ok: true, cfg };
  }

  function cleanTable(state, tableId) {
    const t = state.tables[tableId];
    if (!t || !t.unlocked || !t.dirty) return { ok: false };
    t.dirty = false;
    t.dirtyPlates = 0;
    const tip = t.tipsPending || 0;
    t.tipsPending = 0;
    state.stats.tablesCleaned += 1;
    if (tip > 0) addRevenue(state, tip, tip);
    adjustReputation(state, 0.02);
    return { ok: true, tip };
  }

  function setStationPrice(state, stationId, price) {
    const cfg = config.STATION_MAP[stationId];
    if (!cfg) return false;
    state.prices[stationId] = Math.round(economy.clamp(price, cfg.minPrice, cfg.maxPrice));
    return true;
  }

  function coolStation(state, stationId, amount) {
    const cfg = config.STATION_MAP[stationId];
    if (!cfg || !cfg.hasHeat) return false;
    state.heat[stationId] = Math.max(22, (state.heat[stationId] || 30) - (amount || 28));
    return true;
  }

  function buyStock(state, matId, qty) {
    const m = config.MATERIAL_MAP[matId];
    if (!m) return { ok: false };
    const maxCap = economy.getMaxStock(state, matId);
    const space = Math.max(0, maxCap - (state.stock[matId] || 0));
    const buyQty = Math.min(space, Math.max(0, Math.floor(qty)));
    if (buyQty <= 0) return { ok: false };
    const unitPrice = state.wholesalePrices[matId] || m.basePrice;
    const cost = Math.round(buyQty * unitPrice);
    if (state.cash < cost) return { ok: false, cost };
    state.cash -= cost;
    state.stock[matId] += buyQty;
    state.today.stockSpent += cost;
    return { ok: true, qty: buyQty, cost };
  }

  function hireStaff(state, staffId) {
    const cfg = config.STAFF_MAP[staffId];
    const s = state.staff[staffId];
    if (!cfg || !s || s.hired) return { ok: false };
    if (state.cash < cfg.hireCost) return { ok: false, cost: cfg.hireCost };
    state.cash -= cfg.hireCost;
    s.hired = true;
    s.fatigue = 0;
    s.resting = false;
    return { ok: true, cfg };
  }

  function toggleStaffRest(state, staffId) {
    const s = state.staff[staffId];
    if (!s || !s.hired) return false;
    s.resting = !s.resting;
    return true;
  }

  function getQuestMetric(state, metric) {
    if (metric === 'servedTotal') return state.stats.servedTotal || 0;
    if (metric === 'tablesCleaned') return state.stats.tablesCleaned || 0;
    if (metric === 'tablesUnlocked') return config.TABLES.filter((t) => state.tables[t.id].unlocked).length;
    if (metric === 'staffCount') return config.STAFF.filter((p) => state.staff[p.id].hired).length;
    if (metric === 'furnitureTier') return state.furnitureTier || 1;
    if (metric === 'daysCompleted') return state.stats.daysCompleted || 0;
    return 0;
  }

  function claimQuest(state, questId) {
    const q = config.QUESTS.find((x) => x.id === questId);
    if (!q || state.claimedQuests[questId]) return { ok: false };
    if (getQuestMetric(state, q.metric) < q.target) return { ok: false };
    state.claimedQuests[questId] = true;
    addRevenue(state, q.reward, 0);
    return { ok: true, reward: q.reward, quest: q };
  }

  function settleEndOfDay(state, activeEvent) {
    const stats = economy.getDerivedStats(state, activeEvent);
    const exp = stats.dailyExpenses;
    state.cash = Math.round(state.cash - exp.total);
    state.stats.daysCompleted += 1;

    let status = 'ok';
    if (state.cash < 0) {
      state.debtDays += 1;
      status = state.debtDays >= 2 ? 'bankrupt' : 'debt_warning';
    } else {
      state.debtDays = 0;
    }

    state.dayReport = {
      day: state.day,
      revenue: state.today.revenue,
      served: state.today.served,
      dineIn: state.today.dineIn,
      takeaway: state.today.takeaway,
      tips: state.today.tips,
      stockSpent: state.today.stockSpent,
      burnedCount: state.today.burnedCount,
      burnedLoss: state.today.burnedLoss,
      angryLeft: state.today.angryLeft,
      rent: exp.rent,
      energy: exp.energy,
      wages: exp.wages,
      totalExpenses: exp.total,
      cashAfter: state.cash,
      reputation: state.reputation,
      status,
    };
    return state.dayReport;
  }

  function startNextDay(state) {
    state.day += 1;
    state.dayTimeSec = 0;
    state.dayReport = null;
    resetToday(state);
    config.STAFF.forEach((p) => {
      if (state.staff[p.id].hired) {
        state.staff[p.id].fatigue = Math.max(0, state.staff[p.id].fatigue - 38);
      }
    });
    config.STATIONS.forEach((s) => { state.heat[s.id] = 28; });
    economy.rollWholesalePrices(state, 1.0);
  }

  function restartCurrentDay(state) {
    state.cash = 360;
    state.debtDays = 0;
    state.dayTimeSec = 0;
    state.dayReport = null;
    state.reputation = Math.max(2.8, state.reputation);
    resetToday(state);
    config.MATERIALS.forEach((m) => {
      state.stock[m.id] = Math.max(state.stock[m.id], Math.round(m.startStock * 0.7));
    });
    config.STATIONS.forEach((s) => { state.heat[s.id] = 28; });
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
      ready: state.runEarned >= req,
      maxReached: false,
      nextBranch,
      required: req,
      progress: Math.min(1, state.runEarned / Math.max(1, req)),
    };
  }

  function executePrestige(state) {
    const check = canPrestige(state);
    if (!check.ready || !check.nextBranch) return { ok: false };
    const nextIdx = state.branchIndex + 1;
    const fresh = createInitialState(Date.now(), {
      soundMuted: state.settings.soundMuted,
      branchIndex: nextIdx,
      totalPrestiges: state.totalPrestiges + 1,
      lifetimeEarned: state.lifetimeEarned,
    });
    fresh.cash = 520 + nextIdx * 200;
    return { ok: true, state: fresh, nextBranch: check.nextBranch };
  }

  Firin.state = Object.freeze({
    createInitialState,
    resetToday,
    addRevenue,
    adjustReputation,
    buyOrUpgradeStation,
    buyTable,
    upgradeFurniture,
    buyDecor,
    cleanTable,
    setStationPrice,
    coolStation,
    buyStock,
    hireStaff,
    toggleStaffRest,
    getQuestMetric,
    claimQuest,
    settleEndOfDay,
    startNextDay,
    restartCurrentDay,
    canPrestige,
    executePrestige,
  });
})();
