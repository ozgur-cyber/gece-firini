(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function getStationUpgradeCost(stationId, currentLevel) {
    const st = config.STATION_MAP[stationId];
    if (!st) return 0;
    const lvl = Math.max(0, Math.floor(currentLevel || 0));
    if (lvl === 0) return st.unlockCost;
    return Math.round(st.upgradeBaseCost * Math.pow(st.upgradeGrowth, lvl - 1));
  }

  function getMaxStock(state, matId) {
    const mat = config.MATERIAL_MAP[matId];
    if (!mat) return 100;
    const mult = state.upgrades && state.upgrades.stok_depo ? 1.6 : 1.0;
    return Math.round(mat.maxStock * mult);
  }

  function hasRecipeStock(state, stationId) {
    const st = config.STATION_MAP[stationId];
    if (!st) return false;
    for (let i = 0; i < st.recipes.length; i++) {
      const req = st.recipes[i];
      if ((state.stock[req.mat] || 0) < req.qty) return false;
    }
    return true;
  }

  function consumeRecipeStock(state, stationId) {
    const st = config.STATION_MAP[stationId];
    if (!st) return false;
    if (!hasRecipeStock(state, stationId)) return false;
    for (let i = 0; i < st.recipes.length; i++) {
      const req = st.recipes[i];
      state.stock[req.mat] = Math.max(0, (state.stock[req.mat] || 0) - req.qty);
    }
    return true;
  }

  function getPriceRatio(state, stationId) {
    const st = config.STATION_MAP[stationId];
    if (!st) return 1;
    const price = state.prices[stationId] || st.basePrice;
    return price / st.basePrice;
  }

  // Fiyat esnekliği: ucuz = sürümden kazanır + itibar +, pahalı = kâr marjı + ama müşteri memnuniyeti -
  function getPriceEffects(state, stationId) {
    const ratio = getPriceRatio(state, stationId);
    const demandFactor = clamp(Math.pow(1 / ratio, 1.35), 0.48, 1.55);
    const repDelta = clamp((1 - ratio) * 0.055, -0.05, 0.032);
    const patienceFactor = clamp(1 + (1 - ratio) * 0.35, 0.72, 1.25);
    return { ratio, demandFactor, repDelta, patienceFactor };
  }

  function getStaffEffects(state) {
    let speedBonus = 0;
    let patienceBonus = 0;
    let tipBonus = 0;
    let caySpeedBonus = 0;
    let ovenSpeedBonus = 0;
    let autoTapPerSec = 0;
    let heatControl = 0;
    let dailyWages = 0;
    let activeCount = 0;
    let totalCount = 0;

    for (let i = 0; i < config.STAFF.length; i++) {
      const p = config.STAFF[i];
      const s = state.staff[p.id];
      if (!s || !s.hired) continue;
      totalCount++;
      dailyWages += p.dailyWage;
      if (s.resting) continue;

      activeCount++;
      // Yorgun çalışan yavaşlar (100 = tam yorgun -> %55 verim)
      const fatigue = clamp(s.fatigue || 0, 0, 100);
      const eff = fatigue >= 85 ? 0.52 : fatigue >= 60 ? 0.75 : 1.0;

      speedBonus += (p.speedBonus || 0) * eff;
      patienceBonus += (p.patienceBonus || 0) * eff;
      tipBonus += (p.tipBonus || 0) * eff;
      caySpeedBonus += (p.caySpeedBonus || 0) * eff;
      ovenSpeedBonus += (p.ovenSpeedBonus || 0) * eff;
      autoTapPerSec += (p.autoTapPerSec || 0) * eff;
      heatControl = Math.max(heatControl, (p.heatControl || 0) * eff);
    }

    return {
      speedMult: 1 + speedBonus,
      patienceMult: 1 + patienceBonus,
      tipBonus,
      caySpeedMult: 1 + caySpeedBonus,
      ovenSpeedMult: 1 + ovenSpeedBonus,
      autoTapPerSec,
      heatControl,
      dailyWages,
      activeCount,
      totalCount,
    };
  }

  function getDerivedStats(state, activeEvent) {
    const branch = config.getBranchConfig(state.branchIndex);
    const phase = config.getNightPhase(state.dayTimeSec);
    const staffFx = getStaffEffects(state);

    const hasCiftDemlik = Boolean(state.upgrades && state.upgrades.cift_demlik);
    const hasTabela = Boolean(state.upgrades && state.upgrades.tabela_isigi);
    const hasPos = Boolean(state.upgrades && state.upgrades.otomatik_kasa);
    const hasTasFirin = Boolean(state.upgrades && state.upgrades.tas_firin);

    const powerOutage = Boolean(activeEvent && activeEvent.id === 'power_outage');
    const eventDemandMult = activeEvent && activeEvent.demandMult ? activeEvent.demandMult : 1;

    // İtibar (1.0 - 5.0 yıldız): talep, bahşiş ve VIP şansını doğrudan etkiler
    const rep = clamp(state.reputation || 3.4, 1.0, 5.0);
    const repDemandMult = 0.55 + (rep - 1.0) * 0.22; // 1★ -> 0.55x, 3★ -> 0.99x, 5★ -> 1.43x
    const tipChance = clamp(0.08 + (rep - 2.0) * 0.11 + staffFx.tipBonus + (hasPos ? 0.12 : 0), 0.05, 0.72);
    const vipChance = clamp((rep - 2.6) * 0.09, 0.02, 0.28);

    const customerDemandMult =
      branch.demandMult *
      phase.demandMult *
      repDemandMult *
      (hasTabela ? 1.25 : 1.0) *
      eventDemandMult;

    const patienceMult = branch.patienceMult * phase.patienceMult * staffFx.patienceMult;

    const dailyExpenses = {
      rent: Math.round(branch.baseRent * (1 + (state.day - 1) * 0.04)),
      energy: Math.round(branch.baseEnergy * (hasTasFirin ? 0.92 : 1.0) * (1 + getUnlockedStationCount(state) * 0.1)),
      wages: staffFx.dailyWages,
    };
    dailyExpenses.total = dailyExpenses.rent + dailyExpenses.energy + dailyExpenses.wages;

    const stations = Object.create(null);
    for (let i = 0; i < config.STATIONS.length; i++) {
      const cfg = config.STATIONS[i];
      const level = state.levels[cfg.id] || 0;
      const unlockedByUpgrade = !cfg.requiresUpgrade || Boolean(state.upgrades && state.upgrades[cfg.requiresUpgrade]);
      const priceFx = getPriceEffects(state, cfg.id);
      const speedFromLevel = level > 0 ? 1 + (level - 1) * 0.12 : 1;
      const upgradeSpeed =
        (hasPos ? 1.18 : 1.0) *
        (cfg.id === 'cay' ? staffFx.caySpeedMult * (hasCiftDemlik ? 1.35 : 1.0) : 1.0) *
        (cfg.hasHeat ? staffFx.ovenSpeedMult * (hasTasFirin ? 1.2 : 1.0) : 1.0);

      const cycleSec = Math.max(
        1.15,
        cfg.baseCycleSec / (speedFromLevel * staffFx.speedMult * upgradeSpeed)
      );

      const salePrice = Math.round((state.prices[cfg.id] || cfg.basePrice) * branch.revenueMult);
      const heatRate =
        cfg.hasHeat
          ? cfg.heatRate *
            phase.heatMult *
            (hasTasFirin ? 0.65 : 1.0) *
            (1 - staffFx.heatControl)
          : 0;

      const blockedByPower = powerOutage && cfg.needsPower;
      const hasStock = hasRecipeStock(state, cfg.id);

      stations[cfg.id] = {
        cfg,
        level,
        unlockedByUpgrade,
        salePrice,
        basePrice: cfg.basePrice,
        priceRatio: priceFx.ratio,
        demandFactor: priceFx.demandFactor,
        repDelta: priceFx.repDelta,
        patienceFactor: priceFx.patienceFactor,
        cycleSec,
        heatRate,
        heat: state.heat[cfg.id] || 0,
        blockedByPower,
        hasStock,
        upgradeCost: getStationUpgradeCost(cfg.id, level),
      };
    }

    return {
      branch,
      phase,
      staffFx,
      powerOutage,
      customerDemandMult,
      patienceMult,
      tipChance,
      vipChance,
      dailyExpenses,
      stations,
    };
  }

  function getUnlockedStationCount(state) {
    let count = 0;
    for (let i = 0; i < config.STATIONS.length; i++) {
      if ((state.levels[config.STATIONS[i].id] || 0) > 0) count++;
    }
    return count;
  }

  function rollWholesalePrices(state, phaseMult) {
    const mult = Number.isFinite(phaseMult) ? phaseMult : 1.0;
    for (let i = 0; i < config.MATERIALS.length; i++) {
      const m = config.MATERIALS[i];
      // Gün içinde dalgalanma: %72 - %132 arası x saat dilimi çarpanı
      const swing = 0.78 + Math.random() * 0.48;
      const price = Math.max(2, Math.round(m.basePrice * mult * swing));
      const prev = state.wholesalePrices[m.id] || m.basePrice;
      state.wholesalePrices[m.id] = price;
      state.wholesaleTrends[m.id] = price < prev ? 'down' : price > prev ? 'up' : 'flat';
    }
  }

  Firin.economy = Object.freeze({
    clamp,
    getStationUpgradeCost,
    getMaxStock,
    hasRecipeStock,
    consumeRecipeStock,
    getPriceEffects,
    getStaffEffects,
    getDerivedStats,
    getUnlockedStationCount,
    rollWholesalePrices,
  });
})();
