(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const C = config.CONSTANTS;

  function safeAdd(a, b) {
    const sa = Number.isFinite(a) ? a : 0;
    const sb = Number.isFinite(b) ? b : 0;
    const sum = sa + sb;
    if (!Number.isFinite(sum)) return sum < 0 ? 0 : Number.MAX_VALUE;
    return sum < 0 ? 0 : sum;
  }

  function computeBulkCost(baseCost, growth, currentLevel, count) {
    if (!Number.isFinite(count) || count <= 0) return 0;
    if (
      !Number.isFinite(baseCost) ||
      baseCost < 0 ||
      !Number.isFinite(growth) ||
      growth <= 1 ||
      !Number.isFinite(currentLevel) ||
      currentLevel < 0
    ) {
      return Infinity;
    }

    const lvl = Math.floor(currentLevel);
    const cnt = Math.floor(count);
    if (cnt <= 0) return 0;

    const maxRemaining = Math.max(0, C.MAX_STATION_LEVEL - lvl);
    if (cnt > maxRemaining) return Infinity;

    const first = baseCost * Math.pow(growth, lvl);
    if (!Number.isFinite(first)) return Infinity;
    if (cnt === 1) {
      const eps1 = Math.min(1e-3, 1e-11 * Math.max(1, Math.abs(first)));
      return Math.ceil(first - eps1);
    }

    const raw = first * ((Math.pow(growth, cnt) - 1) / (growth - 1));
    if (!Number.isFinite(raw)) return Infinity;
    const eps = Math.min(1e-3, 1e-11 * Math.max(1, Math.abs(raw)));
    return Math.ceil(raw - eps);
  }

  function computeMaxAffordable(baseCost, growth, currentLevel, cash) {
    if (!Number.isFinite(cash) || cash <= 0) return { count: 0, cost: 0 };
    if (
      !Number.isFinite(baseCost) ||
      baseCost < 0 ||
      !Number.isFinite(growth) ||
      growth <= 1 ||
      !Number.isFinite(currentLevel) ||
      currentLevel < 0
    ) {
      return { count: 0, cost: 0 };
    }

    const lvl = Math.floor(currentLevel);
    if (lvl >= C.MAX_STATION_LEVEL) return { count: 0, cost: 0 };

    const maxRemaining = C.MAX_STATION_LEVEL - lvl;
    const firstCost = computeBulkCost(baseCost, growth, lvl, 1);
    if (!Number.isFinite(firstCost) || cash < firstCost) {
      return { count: 0, cost: 0 };
    }

    const rawFirst = baseCost * Math.pow(growth, lvl);
    const ratio = (cash * (growth - 1)) / rawFirst;
    let n = 0;

    if (Number.isFinite(ratio)) {
      n = Math.floor(Math.log1p(ratio) / Math.log(growth));
      if (!Number.isFinite(n) || n < 0) return { count: 0, cost: 0 };
      n = Math.min(n, maxRemaining);

      while (n > 0 && computeBulkCost(baseCost, growth, lvl, n) > cash) {
        n--;
      }
      let guard = 0;
      while (
        guard < 10 &&
        n < maxRemaining &&
        computeBulkCost(baseCost, growth, lvl, n + 1) <= cash
      ) {
        n++;
        guard++;
      }
    } else {
      let lo = 1;
      let hi = maxRemaining;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const midCost = computeBulkCost(baseCost, growth, lvl, mid);
        if (Number.isFinite(midCost) && midCost <= cash) {
          n = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
    }

    return {
      count: n,
      cost: n > 0 ? computeBulkCost(baseCost, growth, lvl, n) : 0,
    };
  }

  function getMilestoneThresholdMult(threshold, isStaff) {
    if (isStaff) {
      if (threshold <= 200) {
        return config.STAFF_MILESTONES[threshold] || 1.25;
      }
      return 1.25;
    }
    if (threshold <= 300) {
      return config.MILESTONES[threshold] || 2;
    }
    return Math.floor(threshold / 50) % 2 === 1 ? 2 : 3;
  }

  function getStationMilestoneMult(level) {
    const lvl = Number.isFinite(level) && level > 0 ? Math.floor(level) : 0;
    if (lvl < 10) return 1;

    let mult = 1;
    const baseThresholds = C.MILESTONE_THRESHOLDS;
    for (let i = 0; i < baseThresholds.length; i++) {
      const t = baseThresholds[i];
      if (lvl >= t) {
        mult *= config.MILESTONES[t];
      } else {
        return mult;
      }
    }

    for (let t = 350; t <= lvl; t += 50) {
      mult *= Math.floor(t / 50) % 2 === 1 ? 2 : 3;
      if (!Number.isFinite(mult)) return Number.MAX_VALUE;
    }
    return mult;
  }

  function getStaffMilestoneSpeedMult(level) {
    const lvl = Number.isFinite(level) && level > 0 ? Math.floor(level) : 0;
    if (lvl < 10) return 1;

    let mult = 1;
    const baseThresholds = [10, 25, 50, 75, 100, 150, 200];
    for (let i = 0; i < baseThresholds.length; i++) {
      const t = baseThresholds[i];
      if (lvl >= t) {
        mult *= config.STAFF_MILESTONES[t];
      } else {
        return mult;
      }
    }

    for (let t = 250; t <= lvl; t += 50) {
      mult *= 1.25;
      if (!Number.isFinite(mult)) return Number.MAX_VALUE;
    }
    return mult;
  }

  function getStaffSpeedMult(staffLevel) {
    const lvl = Number.isFinite(staffLevel) && staffLevel > 0 ? Math.floor(staffLevel) : 0;
    if (lvl <= 0) return 1.0;
    return (1.0 + C.STAFF_BASE_SPEED_PER_LEVEL * lvl) * getStaffMilestoneSpeedMult(lvl);
  }

  function getStaffRoleTitle(staffLevel) {
    const lvl = Number.isFinite(staffLevel) && staffLevel > 0 ? Math.floor(staffLevel) : 0;
    if (lvl <= 0) return 'Ekip (Kilitli)';
    if (lvl < 25) return 'Çırak';
    if (lvl < 50) return 'Garson';
    return 'Baş Usta';
  }

  function getMilestoneProgress(level, isStaff) {
    const staffFlag = Boolean(isStaff);
    const lvl = Number.isFinite(level) && level > 0 ? Math.floor(level) : 0;
    if (lvl <= 0) {
      return {
        prev: 0,
        next: 10,
        ratio: 0,
        nextMult: staffFlag ? 1.2 : 2,
        currentMult: 1,
        locked: true,
      };
    }

    let prev = 0;
    let next = 10;
    if (lvl < 300) {
      const thresholds = C.MILESTONE_THRESHOLDS;
      for (let i = 0; i < thresholds.length; i++) {
        const t = thresholds[i];
        if (lvl >= t) {
          prev = t;
        } else {
          next = t;
          break;
        }
      }
    } else {
      prev = Math.floor(lvl / 50) * 50;
      next = prev + 50;
    }

    const ratio = next > prev ? Math.max(0, Math.min(1, (lvl - prev) / (next - prev))) : 1;
    const nextMult = getMilestoneThresholdMult(next, staffFlag);
    const currentMult = staffFlag ? getStaffMilestoneSpeedMult(lvl) : getStationMilestoneMult(lvl);

    return { prev, next, ratio, nextMult, currentMult, locked: false };
  }

  function getCrossedMilestones(prevLevel, newLevel, isStaff) {
    const prev = Math.max(0, Math.floor(prevLevel || 0));
    const next = Math.max(prev, Math.floor(newLevel || 0));
    const hits = [];
    if (next <= prev) return hits;

    const baseThresholds = C.MILESTONE_THRESHOLDS;
    for (let i = 0; i < baseThresholds.length; i++) {
      const t = baseThresholds[i];
      if (t > prev && t <= next) {
        const entry = {
          threshold: t,
          mult: getMilestoneThresholdMult(t, Boolean(isStaff)),
        };
        if (isStaff) {
          if (t === 25) entry.roleTitle = 'Garson';
          else if (t === 50) entry.roleTitle = 'Baş Usta';
        }
        hits.push(entry);
      }
    }

    if (next > 300) {
      const start = Math.max(350, (Math.floor(prev / 50) + 1) * 50);
      for (let t = start; t <= next; t += 50) {
        hits.push({
          threshold: t,
          mult: getMilestoneThresholdMult(t, Boolean(isStaff)),
        });
      }
    }

    return hits;
  }

  function getBuyQuote(state, stationId, mode) {
    const cfg = config.STATION_MAP[stationId];
    if (!cfg || !state) {
      return { count: 0, cost: Infinity, affordable: false, isFallbackOne: false };
    }

    const currentLevel =
      state.levels && Number.isFinite(state.levels[stationId]) ? Math.max(0, Math.floor(state.levels[stationId])) : 0;
    const cash = Number.isFinite(state.cash) ? Math.max(0, state.cash) : 0;
    const effectiveMode = mode || (state.settings && state.settings.buyMode) || '1';

    if (effectiveMode === 'max') {
      const max = computeMaxAffordable(cfg.baseCost, cfg.growth, currentLevel, cash);
      if (max.count >= 1) {
        return { count: max.count, cost: max.cost, affordable: true, isFallbackOne: false };
      }
      const firstCost = computeBulkCost(cfg.baseCost, cfg.growth, currentLevel, 1);
      return { count: 1, cost: firstCost, affordable: false, isFallbackOne: true };
    }

    const count = effectiveMode === '10' ? 10 : 1;
    const cost = computeBulkCost(cfg.baseCost, cfg.growth, currentLevel, count);
    const affordable = Number.isFinite(cost) && cash >= cost;
    return { count, cost, affordable, isFallbackOne: false };
  }

  function getDecorFlags(state) {
    const bought = new Set(state && Array.isArray(state.boughtUpgrades) ? state.boughtUpgrades : []);
    const masa = bought.has('decor_masa');
    const lamba = bought.has('decor_lamba');
    const ocak = bought.has('decor_ocak');
    const tabela = bought.has('decor_tabela');
    const count = (masa ? 1 : 0) + (lamba ? 1 : 0) + (ocak ? 1 : 0) + (tabela ? 1 : 0);
    const tier = count === 4 && state && state.branchIndex >= 1 ? 5 : count;
    return { masa, lamba, ocak, tabela, tier };
  }

  function getDerivedStats(state, activeBuff) {
    const safeState = state || {};
    const levels = safeState.levels || {};
    const boughtList = Array.isArray(safeState.boughtUpgrades) ? safeState.boughtUpgrades : [];
    const boughtSet = new Set(boughtList);

    let flatTapBonus = 0;
    let tapMult = 1;
    let passiveSynergyPct = 0;
    let globalValueMult = 1;
    let globalSpeedMult = 1;
    const stationMults = { cay: 1, simit: 1, pogaca: 1, kunefe: 1 };

    boughtSet.forEach((id) => {
      const upg = config.UPGRADE_MAP[id];
      if (!upg || !upg.effect) return;
      const fx = upg.effect;
      if (fx.flatTapBonus) flatTapBonus += fx.flatTapBonus;
      if (fx.tapMult) tapMult *= fx.tapMult;
      if (fx.passiveSynergyPct) passiveSynergyPct += fx.passiveSynergyPct;
      if (fx.globalValueMult) globalValueMult *= fx.globalValueMult;
      if (fx.globalSpeedMult) globalSpeedMult *= fx.globalSpeedMult;
      if (fx.stationId && fx.stationMult && stationMults[fx.stationId] !== undefined) {
        stationMults[fx.stationId] *= fx.stationMult;
      }
    });

    const branchCfg = config.getBranchConfig(safeState.branchIndex || 0);
    const branchMult = branchCfg.mult;

    const staffLevel = Number.isFinite(levels.staff) ? Math.max(0, Math.floor(levels.staff)) : 0;
    const staffSpeedMult = getStaffSpeedMult(staffLevel);

    const eventIncomeMult =
      activeBuff && Number.isFinite(activeBuff.incomeMult) && activeBuff.incomeMult > 0 ? activeBuff.incomeMult : 1;
    const eventSpeedMult =
      activeBuff && Number.isFinite(activeBuff.speedMult) && activeBuff.speedMult > 0 ? activeBuff.speedMult : 1;
    const eventCustomerMult =
      activeBuff && Number.isFinite(activeBuff.customerMult) && activeBuff.customerMult > 0
        ? activeBuff.customerMult
        : 1;
    const tapEventMult =
      activeBuff && Number.isFinite(activeBuff.tapMult) && activeBuff.tapMult > 0 ? activeBuff.tapMult : 1;

    const baseTotalSpeedMult = staffSpeedMult * globalSpeedMult;
    const totalSpeedMult = baseTotalSpeedMult * eventSpeedMult;
    const customerSpeedFactor =
      Math.min(C.CUSTOMER_SPEED_MAX_BASE, 1 + C.CUSTOMER_SPEED_PER_STAFF_LEVEL * staffLevel) * eventCustomerMult;

    let baseAutoIPS = 0;
    let effectiveAutoIPS = 0;
    const stations = {};

    for (let i = 0; i < config.STATIONS.length; i++) {
      const s = config.STATIONS[i];
      const lvl = Number.isFinite(levels[s.id]) ? Math.max(0, Math.floor(levels[s.id])) : 0;
      const msMult = getStationMilestoneMult(lvl);
      const milestone = getMilestoneProgress(lvl, false);

      const baseCycleExact = s.baseCycle / baseTotalSpeedMult;
      const cycleExact = s.baseCycle / totalSpeedMult;
      const visualCycle = Math.max(C.MIN_VISUAL_CYCLE, cycleExact);
      const isSeriSatis = lvl > 0 && cycleExact < C.MIN_VISUAL_CYCLE;

      const baseIncomePerCycle =
        lvl <= 0 ? 0 : s.baseIncome * lvl * msMult * stationMults[s.id] * globalValueMult * branchMult;
      const clampedBaseIPCycle = Number.isFinite(baseIncomePerCycle) ? baseIncomePerCycle : Number.MAX_VALUE;
      const baseIncomePerSec = lvl <= 0 ? 0 : clampedBaseIPCycle / baseCycleExact;
      const clampedBaseIPS = Number.isFinite(baseIncomePerSec) ? baseIncomePerSec : Number.MAX_VALUE;

      const rawIncomePerCycle = clampedBaseIPCycle * eventIncomeMult;
      const incomePerCycle = Number.isFinite(rawIncomePerCycle) ? rawIncomePerCycle : Number.MAX_VALUE;
      const rawIncomePerSec = lvl <= 0 ? 0 : incomePerCycle / cycleExact;
      const incomePerSec = Number.isFinite(rawIncomePerSec) ? rawIncomePerSec : Number.MAX_VALUE;

      baseAutoIPS = safeAdd(baseAutoIPS, clampedBaseIPS);
      effectiveAutoIPS = safeAdd(effectiveAutoIPS, incomePerSec);

      stations[s.id] = {
        level: lvl,
        cycleExact,
        visualCycle,
        isSeriSatis,
        incomePerCycle,
        incomePerSec,
        milestone,
      };
    }

    const comboCount = Number.isFinite(safeState.comboCount)
      ? Math.max(0, Math.min(C.MAX_COMBO, Math.floor(safeState.comboCount)))
      : 0;
    const comboMult = 1 + C.COMBO_STEP * comboCount;

    const rawBasePart =
      (C.BASE_TAP_VALUE + flatTapBonus) * tapMult * globalValueMult * branchMult * eventIncomeMult * tapEventMult;
    const basePart = Number.isFinite(rawBasePart) ? rawBasePart : Number.MAX_VALUE;
    const synergyPart = passiveSynergyPct > 0 && Number.isFinite(effectiveAutoIPS) ? passiveSynergyPct * effectiveAutoIPS : 0;
    const rawTap = safeAdd(basePart, synergyPart) * comboMult;
    const tapValue = Number.isFinite(rawTap) ? Math.max(1, Math.round(rawTap)) : Number.MAX_VALUE;

    return {
      tapValue,
      baseAutoIPS,
      effectiveAutoIPS,
      globalValueMult,
      globalSpeedMult,
      totalSpeedMult,
      staffSpeedMult,
      staffRoleTitle: getStaffRoleTitle(staffLevel),
      staffMilestone: getMilestoneProgress(staffLevel, true),
      customerSpeedFactor,
      branchMult,
      comboMult,
      eventIncomeMult,
      eventSpeedMult,
      eventCustomerMult,
      stations,
    };
  }

  Firin.economy = Object.freeze({
    safeAdd,
    computeBulkCost,
    computeMaxAffordable,
    getMilestoneThresholdMult,
    getStationMilestoneMult,
    getStaffMilestoneSpeedMult,
    getStaffSpeedMult,
    getStaffRoleTitle,
    getMilestoneProgress,
    getCrossedMilestones,
    getBuyQuote,
    getDecorFlags,
    getDerivedStats,
  });
})();
