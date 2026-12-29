(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function getStationUpgradeCost(stationId, currentLevel) {
    const st = config.STATION_MAP[stationId];
    if (!st) return 0;
    const lvl = Math.max(0, Math.floor(currentLevel || 0));
    if (lvl === 0) return st.unlockCost;
    return Math.round(st.upgradeBaseCost * Math.pow(st.upgradeGrowth, lvl - 1));
  }

  function getMaxStock(state, matId) {
    const m = config.MATERIAL_MAP[matId];
    if (!m) return 100;
    const mult = state.decor && state.decor.depo_raf ? 1.5 : 1.0;
    return Math.round(m.maxStock * mult);
  }

  function hasRecipeStock(state, stationId) {
    const st = config.STATION_MAP[stationId];
    if (!st) return false;
    for (let i = 0; i < st.recipes.length; i++) {
      const r = st.recipes[i];
      if ((state.stock[r.mat] || 0) < r.qty) return false;
    }
    return true;
  }

  function consumeRecipeStock(state, stationId) {
    if (!hasRecipeStock(state, stationId)) return false;
    const st = config.STATION_MAP[stationId];
    for (let i = 0; i < st.recipes.length; i++) {
      const r = st.recipes[i];
      state.stock[r.mat] = Math.max(0, (state.stock[r.mat] || 0) - r.qty);
    }
    return true;
  }

  function getProductDisplayStock(state, stationId) {
    const st = config.STATION_MAP[stationId];
    if (!st) return 0;
    let min = Infinity;
    for (let i = 0; i < st.recipes.length; i++) {
      const r = st.recipes[i];
      min = Math.min(min, Math.floor((state.stock[r.mat] || 0) / r.qty));
    }
    return Number.isFinite(min) ? min : 0;
  }

  function getPriceEffects(state, stationId) {
    const st = config.STATION_MAP[stationId];
    if (!st) return { ratio: 1, demandFactor: 1, repDelta: 0, patienceFactor: 1 };
    const price = state.prices[stationId] || st.basePrice;
    const ratio = price / st.basePrice;
    return {
      ratio,
      demandFactor: clamp(Math.pow(1 / ratio, 1.3), 0.5, 1.5),
      repDelta: clamp((1 - ratio) * 0.055, -0.05, 0.032),
      patienceFactor: clamp(1 + (1 - ratio) * 0.35, 0.72, 1.25),
    };
  }

  function getDerivedStats(state, activeEvent) {
    const branch = config.getBranchConfig(state.branchIndex);
    const phase = config.getNightPhase(state.dayTimeSec);
    const fTier = config.FURNITURE_TIERS[clamp((state.furnitureTier || 1) - 1, 0, config.FURNITURE_TIERS.length - 1)];

    let prepBonus = 0;
    let heatControl = 0;
    let dailyWages = 0;
    let activeCleaners = 0;
    config.STAFF.forEach((p) => {
      const s = state.staff[p.id];
      if (!s || !s.hired) return;
      dailyWages += p.dailyWage;
      if (s.resting) return;
      const eff = s.fatigue >= 85 ? 0.55 : s.fatigue >= 60 ? 0.78 : 1.0;
      prepBonus += (p.prepSpeed || 0) * eff;
      if (p.heatControl) heatControl = Math.max(heatControl, p.heatControl * eff);
      if (p.autoClean) activeCleaners++;
    });

    let decorTip = fTier.tipBonus || 0;
    let decorPatience = fTier.patienceBonus || 0;
    let decorDemand = 0;
    config.DECOR_UPGRADES.forEach((d) => {
      if (!state.decor || !state.decor[d.id]) return;
      decorTip += d.tipBonus || 0;
      decorPatience += d.patienceBonus || 0;
      decorDemand += d.demandBonus || 0;
      if (d.prepBonus) prepBonus += d.prepBonus;
    });

    const powerOutage = Boolean(activeEvent && activeEvent.id === 'power_outage');
    const eventDemand = activeEvent && activeEvent.demandMult ? activeEvent.demandMult : 1.0;

    const rep = clamp(state.reputation || 3.6, 1.0, 5.0);
    const repDemand = 0.58 + (rep - 1.0) * 0.22;
    const customerDemandMult = branch.demandMult * phase.demandMult * repDemand * (1 + decorDemand) * eventDemand;
    const patienceMult = branch.patienceMult * phase.patienceMult * (1 + decorPatience);
    const baseTipChance = clamp(0.10 + (rep - 2.0) * 0.1 + decorTip, 0.06, 0.75);
    const vipChance = clamp((rep - 2.6) * 0.085, 0.02, 0.26);
    const prepSpeedMult = 1 + prepBonus;

    const openStationsCount = config.STATIONS.filter((s) => (state.levels[s.id] || 0) > 0).length;
    const openTablesCount = config.TABLES.filter((t) => state.tables && state.tables[t.id] && state.tables[t.id].unlocked).length;

    const dailyExpenses = {
      rent: Math.round(branch.baseRent * (1 + (state.day - 1) * 0.04) + Math.max(0, openTablesCount - 1) * 24),
      energy: Math.round(branch.baseEnergy * (1 + openStationsCount * 0.09)),
      wages: dailyWages,
    };
    dailyExpenses.total = dailyExpenses.rent + dailyExpenses.energy + dailyExpenses.wages;

    const stations = Object.create(null);
    config.STATIONS.forEach((cfg) => {
      const level = state.levels[cfg.id] || 0;
      const pFx = getPriceEffects(state, cfg.id);
      const lvlSpeed = level > 0 ? 1 + (level - 1) * 0.14 : 1;
      const prepSec = Math.max(0.85, cfg.prepSec / (lvlSpeed * prepSpeedMult));
      const salePrice = Math.round((state.prices[cfg.id] || cfg.basePrice) * branch.revenueMult);
      const heatRate = cfg.hasHeat ? cfg.heatRate * phase.heatMult * (1 - heatControl) : 0;
      const hasStock = hasRecipeStock(state, cfg.id);
      const blockedByPower = powerOutage && cfg.needsPower;

      stations[cfg.id] = {
        cfg,
        level,
        salePrice,
        demandFactor: pFx.demandFactor,
        repDelta: pFx.repDelta,
        patienceFactor: pFx.patienceFactor,
        prepSec,
        heatRate,
        heat: state.heat[cfg.id] || 28,
        hasStock,
        displayStock: getProductDisplayStock(state, cfg.id),
        blockedByPower,
        upgradeCost: getStationUpgradeCost(cfg.id, level),
      };
    });

    return {
      branch,
      phase,
      fTier,
      prepSpeedMult,
      heatControl,
      activeCleaners,
      powerOutage,
      customerDemandMult,
      patienceMult,
      baseTipChance,
      vipChance,
      dailyExpenses,
      stations,
      openTablesCount,
    };
  }

  function rollWholesalePrices(state, phaseMult) {
    const mult = Number.isFinite(phaseMult) ? phaseMult : 1.0;
    config.MATERIALS.forEach((m) => {
      const swing = 0.78 + Math.random() * 0.46;
      const price = Math.max(2, Math.round(m.basePrice * mult * swing));
      const prev = state.wholesalePrices[m.id] || m.basePrice;
      state.wholesalePrices[m.id] = price;
      state.wholesaleTrends[m.id] = price < prev ? 'down' : price > prev ? 'up' : 'flat';
    });
  }

  Firin.economy = Object.freeze({
    clamp,
    getStationUpgradeCost,
    getMaxStock,
    hasRecipeStock,
    consumeRecipeStock,
    getProductDisplayStock,
    getPriceEffects,
    getDerivedStats,
    rollWholesalePrices,
  });
})();
