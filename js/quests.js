(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const format = Firin.format;
  const economy = Firin.economy;

  function ensureDailyDate(state, now) {
    if (!state || !state.quests) return false;
    const today = format.getLocalDateKey(now instanceof Date ? now : new Date());
    if (state.quests.dailyDate !== today) {
      state.quests.dailyDate = today;
      state.quests.dailyProgress = { tea: 0, events: 0, levels: 0 };
      state.quests.dailyClaimed = { tea: false, events: false, levels: false };
      return true;
    }
    return false;
  }

  function getDecorOwnedCount(state) {
    const bought = state && Array.isArray(state.boughtUpgrades) ? state.boughtUpgrades : [];
    const seen = new Set();
    let count = 0;
    for (let i = 0; i < bought.length; i++) {
      const id = bought[i];
      if (!seen.has(id) && id.indexOf('decor_') === 0 && config.UPGRADE_MAP[id]) {
        seen.add(id);
        count++;
      }
    }
    return count;
  }

  function getMinProductionLevel(state) {
    const levels = state && state.levels ? state.levels : {};
    let minLvl = Infinity;
    for (let i = 0; i < config.PRODUCTION_STATION_IDS.length; i++) {
      const id = config.PRODUCTION_STATION_IDS[i];
      const lvl = Number.isFinite(levels[id]) ? Math.max(0, Math.floor(levels[id])) : 0;
      if (lvl < minLvl) minLvl = lvl;
    }
    return Number.isFinite(minLvl) ? minLvl : 0;
  }

  function evalMetric(state, step) {
    const st = state && state.stats ? state.stats : {};
    const lvls = state && state.levels ? state.levels : {};
    switch (step.metric) {
      case 'taps':
        return Math.max(st.runTaps || 0, st.lifetimeTaps || 0);
      case 'teaSold':
        return st.lifetimeTeaSold || 0;
      case 'totalSales':
        return st.lifetimeSales || 0;
      case 'stationLevel':
        return lvls[step.stationId] || 0;
      case 'allProductionLevel':
        return getMinProductionLevel(state);
      case 'totalUpgradesBought':
        return st.totalUpgradesBought || 0;
      case 'lifetimeEventsCaught':
        return st.lifetimeEventsCaught || 0;
      case 'lifetimeEarned':
        return state && Number.isFinite(state.lifetimeEarned) ? state.lifetimeEarned : 0;
      case 'decorOwned':
        return getDecorOwnedCount(state);
      default:
        return 0;
    }
  }

  function makeView(id, slot, category, title, progress, target, reward, completed, isDaily, unreachable) {
    const safeProgress = Math.max(0, Number.isFinite(progress) ? progress : 0);
    const isUnreachable = Boolean(unreachable) || !Number.isFinite(target) || target > Number.MAX_VALUE;
    const safeTarget = isUnreachable ? Number.MAX_VALUE : Math.max(1, target);
    const safeReward = Math.max(0, Number.isFinite(reward) ? Math.round(reward) : 0);
    const ratio = completed ? 1 : isUnreachable ? 0 : Math.max(0, Math.min(1, safeProgress / safeTarget));
    const claimable = !completed && !isUnreachable && safeProgress >= safeTarget;
    return {
      id,
      slot,
      category,
      title,
      progress: safeProgress,
      target: safeTarget,
      ratio,
      reward: safeReward,
      claimable,
      completed: Boolean(completed),
      isDaily: Boolean(isDaily),
    };
  }

  function getBaseAutoIPS(state, stats) {
    if (stats && Number.isFinite(stats.baseAutoIPS)) return Math.max(0, stats.baseAutoIPS);
    return state ? economy.getDerivedStats(state, null).baseAutoIPS : 0;
  }

  function buildSalesChainView(state, branchMult, baseAutoIPS) {
    const idx = Math.max(0, Math.floor((state.quests && state.quests.salesChainIndex) || 0));
    const chain = config.QUEST_CHAINS.sales;
    if (idx < chain.length) {
      const step = chain[idx];
      const progress = evalMetric(state, step);
      const reward = Math.round(step.baseReward * branchMult);
      return makeView(step.id, 'sales', 'Satış', step.title, progress, step.target, reward, false, false, false);
    }
    const rawTarget = 5000 * Math.pow(3, idx - (chain.length - 1));
    const unreachable = !Number.isFinite(rawTarget);
    const target = unreachable ? Number.MAX_VALUE : rawTarget;
    const progress = (state.stats && state.stats.lifetimeSales) || 0;
    const rawReward = Math.max(180000 * branchMult, baseAutoIPS * 60);
    const reward = Number.isFinite(rawReward) ? Math.round(rawReward) : Number.MAX_VALUE;
    return makeView(
      'sales_' + idx,
      'sales',
      'Satış',
      format.formatNumber(target) + ' ürün sat',
      progress,
      target,
      reward,
      false,
      false,
      unreachable
    );
  }

  function buildLevelChainView(state, branchMult, baseAutoIPS) {
    const idx = Math.max(0, Math.floor((state.quests && state.quests.levelChainIndex) || 0));
    const chain = config.QUEST_CHAINS.level;
    if (idx < chain.length) {
      const step = chain[idx];
      const progress = evalMetric(state, step);
      const reward = Math.round(step.baseReward * branchMult);
      return makeView(step.id, 'level', 'Tezgâh', step.title, progress, step.target, reward, false, false, false);
    }
    const targetLvl = 50 + (idx - chain.length) * 25;
    const progress = getMinProductionLevel(state);
    const rawReward = Math.max(500000 * branchMult, baseAutoIPS * 90);
    const reward = Number.isFinite(rawReward) ? Math.round(rawReward) : Number.MAX_VALUE;
    return makeView(
      'level_' + idx,
      'level',
      'Tezgâh',
      'Tüm tezgâhları ' + targetLvl + '. seviyeye çıkar',
      progress,
      targetLvl,
      reward,
      false,
      false,
      false
    );
  }

  function buildMilestoneChainView(state, branchMult) {
    const idx = Math.max(0, Math.floor((state.quests && state.quests.milestoneChainIndex) || 0));
    const chain = config.QUEST_CHAINS.milestone;
    if (idx < chain.length) {
      const step = chain[idx];
      const progress = evalMetric(state, step);
      const reward = Math.round(step.baseReward * branchMult);
      return makeView(step.id, 'milestone', 'Başarı', step.title, progress, step.target, reward, false, false, false);
    }
    const rawTarget = 1e6 * Math.pow(10, idx - (chain.length - 1));
    const unreachable = !Number.isFinite(rawTarget);
    const target = unreachable ? Number.MAX_VALUE : rawTarget;
    const progress = Number.isFinite(state.lifetimeEarned) ? state.lifetimeEarned : 0;
    const rawReward = target * 0.08;
    const reward = !unreachable && Number.isFinite(rawReward) ? Math.round(rawReward) : 0;
    return makeView(
      'ms_' + idx,
      'milestone',
      'Başarı',
      format.formatMoney(target) + ' toplam kazanca ulaş',
      progress,
      target,
      reward,
      false,
      false,
      unreachable
    );
  }

  function getQuestViews(state, stats) {
    if (!state) return [];
    const branchMult = config.getBranchConfig(state.branchIndex || 0).mult;
    const baseAutoIPS = getBaseAutoIPS(state, stats);

    const views = [
      buildSalesChainView(state, branchMult, baseAutoIPS),
      buildLevelChainView(state, branchMult, baseAutoIPS),
      buildMilestoneChainView(state, branchMult),
    ];

    const dp = (state.quests && state.quests.dailyProgress) || {};
    const dc = (state.quests && state.quests.dailyClaimed) || {};

    for (let i = 0; i < config.DAILY_QUESTS.length; i++) {
      const dq = config.DAILY_QUESTS[i];
      const progress = Number.isFinite(dp[dq.key]) ? dp[dq.key] : 0;
      const completed = Boolean(dc[dq.key]);
      const reward = Math.round(Math.max(dq.minBase * branchMult, baseAutoIPS * dq.autoSeconds));
      views.push(makeView(dq.id, dq.id, 'Günlük', dq.title, progress, dq.target, reward, completed, true));
    }

    return views;
  }

  function getClaimableCount(state, stats) {
    const views = getQuestViews(state, stats);
    let count = 0;
    for (let i = 0; i < views.length; i++) {
      if (views[i].claimable) count++;
    }
    return count;
  }

  function claimQuest(state, questId, stats) {
    if (!state || !questId) {
      return { ok: false, reward: 0, title: '' };
    }
    const views = getQuestViews(state, stats);
    let target = null;
    for (let i = 0; i < views.length; i++) {
      if (views[i].id === questId) {
        target = views[i];
        break;
      }
    }
    if (!target || !target.claimable || target.completed) {
      return { ok: false, reward: 0, title: '' };
    }

    if (target.slot === 'sales') {
      state.quests.salesChainIndex = (state.quests.salesChainIndex || 0) + 1;
    } else if (target.slot === 'level') {
      state.quests.levelChainIndex = (state.quests.levelChainIndex || 0) + 1;
    } else if (target.slot === 'milestone') {
      state.quests.milestoneChainIndex = (state.quests.milestoneChainIndex || 0) + 1;
    } else if (target.isDaily) {
      for (let i = 0; i < config.DAILY_QUESTS.length; i++) {
        const dq = config.DAILY_QUESTS[i];
        if (dq.id === target.id) {
          state.quests.dailyClaimed[dq.key] = true;
          break;
        }
      }
    } else {
      return { ok: false, reward: 0, title: '' };
    }

    state.cash = economy.safeAdd(state.cash, target.reward);
    state.runEarned = economy.safeAdd(state.runEarned, target.reward);
    state.lifetimeEarned = economy.safeAdd(state.lifetimeEarned, target.reward);

    return { ok: true, reward: target.reward, title: target.title };
  }

  Firin.quests = Object.freeze({
    ensureDailyDate,
    getQuestViews,
    getClaimableCount,
    claimQuest,
  });
})();
