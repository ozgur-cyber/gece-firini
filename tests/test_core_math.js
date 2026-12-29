#!/usr/bin/env node
'use strict';

/**
 * Pure Node.js Core Engine, Economy, State, Storage, Events & Quests Test Suite
 *
 * Loads js/config.js, js/format.js, js/economy.js, js/state.js,
 * js/storage.js, js/events.js, and js/quests.js inside an isolated Node vm
 * context with mocked window, localStorage, and document lifecycle hooks.
 *
 * Authoritative specs:
 *   - PROJECT.md (§ Feature Inventory F-01..F-18, § Interface Contracts)
 *   - .agents/teamwork/explorer_survey_2/handoff.md
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const CORE_FILES = [
  'js/config.js',
  'js/format.js',
  'js/economy.js',
  'js/state.js',
  'js/storage.js',
  'js/events.js',
  'js/quests.js',
];

function createMockStorage({ throwOnGet = false, throwOnSet = false } = {}) {
  const store = new Map();
  return {
    _store: store,
    getItem(key) {
      if (throwOnGet) throw new Error('Storage access denied');
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, val) {
      if (throwOnSet) throw new Error('QuotaExceededError');
      store.set(String(key), String(val));
    },
    removeItem(key) {
      if (throwOnSet) throw new Error('Storage access denied');
      store.delete(String(key));
    },
    clear() {
      store.clear();
    },
  };
}

function createEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      if (!listeners.has(type)) return;
      listeners.set(type, listeners.get(type).filter((f) => f !== fn));
    },
    dispatchEvent(evt) {
      const list = listeners.get(evt.type) || [];
      for (const fn of list) fn(evt);
    },
  };
}

function loadSandbox({ storageOpts = {}, randomFn = Math.random, fixedNowMs = 1798500880000 } = {}) {
  const localStorage = createMockStorage(storageOpts);
  const windowTarget = createEventTarget();
  const docTarget = createEventTarget();

  const windowObj = Object.assign(windowTarget, {
    Firin: {},
    localStorage,
    console,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Infinity,
    NaN,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    setTimeout,
    clearTimeout,
  });

  const documentObj = Object.assign(docTarget, {
    hidden: false,
    visibilityState: 'visible',
  });

  // Override Math.random only when caller provides a stub
  const sandboxMath = Object.create(Math);
  sandboxMath.random = randomFn;

  const sandbox = {
    window: windowObj,
    globalThis: windowObj,
    localStorage,
    document: documentObj,
    console,
    Math: sandboxMath,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Set,
    Map,
    Infinity,
    NaN,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    setTimeout,
    clearTimeout,
  };
  windowObj.window = windowObj;
  windowObj.document = documentObj;
  windowObj.Math = sandboxMath;

  const ctx = vm.createContext(sandbox);
  for (const rel of CORE_FILES) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) {
      throw new Error(`Missing required core module: ${full}`);
    }
    const code = fs.readFileSync(full, 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }

  return {
    Firin: windowObj.Firin,
    window: windowObj,
    document: documentObj,
    localStorage,
    fixedNowMs,
    setRandom(fn) {
      sandboxMath.random = fn;
    },
  };
}

function approxEqual(actual, expected, eps = 1e-6, msg = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg ? msg + ': ' : ''}expected ${expected} (±${eps}), got ${actual}`
  );
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// ============================================================================
// 1. Config invariants (F-02, F-03, F-06, F-07, F-09, F-11)
// ============================================================================

test('config: static tables match authoritative specs', () => {
  const { Firin } = loadSandbox();
  const { config } = Firin;

  assert.equal(config.STATIONS.length, 4);
  assert.deepEqual(Array.from(config.ALL_STATION_IDS), ['cay', 'simit', 'pogaca', 'kunefe', 'staff']);

  const byId = Object.fromEntries(config.STATIONS.map((s) => [s.id, s]));
  assert.equal(byId.cay.baseCost, 15);
  assert.equal(byId.cay.growth, 1.12);
  assert.equal(byId.cay.baseIncome, 4);
  assert.equal(byId.cay.baseCycle, 1.5);

  assert.equal(byId.simit.baseCost, 150);
  assert.equal(byId.simit.growth, 1.13);
  assert.equal(byId.simit.baseIncome, 30);
  assert.equal(byId.simit.baseCycle, 3.0);

  assert.equal(byId.pogaca.baseCost, 1800);
  assert.equal(byId.pogaca.growth, 1.14);
  assert.equal(byId.pogaca.baseIncome, 210);
  assert.equal(byId.pogaca.baseCycle, 5.5);

  assert.equal(byId.kunefe.baseCost, 20000);
  assert.equal(byId.kunefe.growth, 1.15);
  assert.equal(byId.kunefe.baseIncome, 1850);
  assert.equal(byId.kunefe.baseCycle, 9.0);

  assert.equal(config.STAFF.id, 'staff');
  assert.equal(config.STAFF.baseCost, 350);
  assert.equal(config.STAFF.growth, 1.18);

  assert.equal(config.UPGRADES.length, 20);
  const catCounts = { tap: 0, station: 0, global: 0, decor: 0 };
  for (const u of config.UPGRADES) catCounts[u.category]++;
  assert.deepEqual(catCounts, { tap: 4, station: 8, global: 4, decor: 4 });

  assert.equal(config.EVENTS.length, 4);
  assert.equal(config.BRANCHES.length, 8);
  assert.equal(config.CONSTANTS.SAVE_KEY, 'gece_firini_save_v1');
  assert.equal(config.CONSTANTS.SCHEMA_VERSION, 1);
  assert.equal(config.CONSTANTS.BASE_TAP_VALUE, 5);
  assert.equal(config.CONSTANTS.MAX_COMBO, 20);
  assert.equal(config.CONSTANTS.MAX_STATION_LEVEL, 9999);
  assert.equal(config.CONSTANTS.MIN_OFFLINE_SEC, 60);
  assert.equal(config.CONSTANTS.MAX_OFFLINE_SEC, 28800);
  assert.equal(config.CONSTANTS.OFFLINE_EFFICIENCY, 0.75);
});

// ============================================================================
// 2. Manual tea tap + Sıcak Dem Kombosu + synergy upgrades (F-01)
// ============================================================================

test('manual tap: initial state, 3 taps unlock Cay Ocagi, combo cap & gentle decay', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const st = Firin.state.createInitialState(fixedNowMs);

  assert.equal(st.cash, 0);
  assert.equal(st.runEarned, 0);
  assert.equal(st.lifetimeEarned, 0);
  assert.equal(st.branchIndex, 0);
  assert.equal(st.lastExitAt, null);
  for (const id of Firin.config.ALL_STATION_IDS) assert.equal(st.levels[id], 0);

  let total = 0;
  for (let i = 0; i < 3; i++) {
    const r = Firin.state.applyManualTap(st, null);
    total += r.tapValue;
    assert.ok(r.tapValue >= 5);
  }
  assert.equal(total, 15);
  assert.equal(st.cash, 15);
  assert.equal(st.runEarned, 15);
  assert.equal(st.lifetimeEarned, 15);
  assert.equal(st.stats.runTaps, 3);
  assert.equal(st.stats.lifetimeTaps, 3);
  assert.equal(st.stats.lifetimeTeaSold, 3);
  assert.equal(st.stats.lifetimeSales, 3);
  assert.equal(st.quests.dailyProgress.tea, 3);

  // Reach combo cap (20) and verify excess taps clamp at 20 (x1.50)
  for (let i = 0; i < 30; i++) {
    const r = Firin.state.applyManualTap(st, null);
    assert.ok(r.comboCount <= 20, `combo exceeded 20: ${r.comboCount}`);
    if (r.comboCount === 20) {
      approxEqual(r.comboMult, 1.5, 1e-6, 'max comboMult');
      assert.equal(r.tapValue, Math.round(5 * 1.5)); // 8₺
    }
  }

  // Decay: stays full within 1.8s idle grace
  Firin.state.tickCombo(st, 1.0);
  const after1s = Firin.economy.getDerivedStats(st, null);
  approxEqual(after1s.comboMult, 1.5, 1e-6, 'combo unchanged at 1.0s idle');

  // After crossing 1.8s grace + 0.4s step, decays gently by 1 stack at a time
  Firin.state.tickCombo(st, 0.85); // total 1.85s idle -> begins decay
  Firin.state.tickCombo(st, 0.4);
  const afterDecay = Firin.economy.getDerivedStats(st, null);
  assert.ok(afterDecay.comboMult < 1.5 && afterDecay.comboMult >= 1.0, `unexpected decayed comboMult ${afterDecay.comboMult}`);

  // Long idle drains cleanly to 0 without going negative
  Firin.state.tickCombo(st, 20.0);
  const afterLong = Firin.economy.getDerivedStats(st, null);
  approxEqual(afterLong.comboMult, 1.0, 1e-6, 'combo floored at 1.0');
});

test('manual tap: synergy upgrades add % of auto IPS with zero circularity', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const st = Firin.state.createInitialState(fixedNowMs);
  st.levels.kunefe = 10; // substantial auto income
  st.levels.cay = 15;
  st.boughtUpgrades = ['tap_bardak', 'tap_demlik', 'tap_semaver', 'tap_usta_eli'];

  const statsNoBuff = Firin.economy.getDerivedStats(st, null);
  assert.ok(statsNoBuff.baseAutoIPS > 0);
  // Base part = 5 * 2 (bardak) * 2.5 (demlik) * 2 (semaver) = 50
  // Synergy part = (0.02 + 0.03) * effectiveAutoIPS
  const expected = Math.max(1, Math.round(50 + 0.05 * statsNoBuff.effectiveAutoIPS));
  assert.equal(statsNoBuff.tapValue, expected);

  // Calling getDerivedStats repeatedly is pure & deterministic (zero circularity)
  const statsAgain = Firin.economy.getDerivedStats(st, null);
  assert.equal(statsAgain.tapValue, statsNoBuff.tapValue);
  assert.equal(statsAgain.effectiveAutoIPS, statsNoBuff.effectiveAutoIPS);

  // Active gece_vardiyasi (x2 income) multiplies BOTH basePart and effectiveAutoIPS once
  const buff = { id: 'gece_vardiyasi', incomeMult: 2, speedMult: 1, customerMult: 2 };
  const statsBuff = Firin.economy.getDerivedStats(st, buff);
  approxEqual(statsBuff.effectiveAutoIPS, statsNoBuff.effectiveAutoIPS * 2, 1e-5, 'buff doubles autoIPS');
  const expectedBuffTap = Math.max(1, Math.round(50 * 2 + 0.05 * statsBuff.effectiveAutoIPS));
  assert.equal(statsBuff.tapValue, expectedBuffTap);
});

// ============================================================================
// 3. Stations, Staff Role Evolution & "Seri Satış!" Non-Clamping (F-02, F-03, F-04)
// ============================================================================

test('stations: base Lv.1 cycles, incomes, and reference cumulative costs', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const { economy, config } = Firin;

  const refCosts = [
    ['cay', 15, 1.12, { 1: 15, 10: 264, 25: 2001, 50: 36001 }],
    ['simit', 150, 1.13, { 1: 150, 10: 2763, 25: 23343, 50: 518927 }],
    ['pogaca', 1800, 1.14, { 1: 1800, 10: 34808, 25: 327368 }],
    ['kunefe', 20000, 1.15, { 1: 20000, 10: 406075 }],
    ['staff', 350, 1.18, { 1: 350, 10: 8233, 25: 119912 }],
  ];
  for (const [id, base, r, table] of refCosts) {
    for (const [countStr, expectedCost] of Object.entries(table)) {
      const c = economy.computeBulkCost(base, r, 0, Number(countStr));
      assert.equal(c, expectedCost, `${id} Lv0->${countStr} cost mismatch`);
    }
  }

  const st = Firin.state.createInitialState(fixedNowMs);
  st.levels.cay = 1;
  st.levels.simit = 1;
  st.levels.pogaca = 1;
  st.levels.kunefe = 1;
  const stats = economy.getDerivedStats(st, null);

  approxEqual(stats.stations.cay.incomePerSec, 4 / 1.5, 1e-6, 'cay Lv1 IPS');
  approxEqual(stats.stations.simit.incomePerSec, 30 / 3.0, 1e-6, 'simit Lv1 IPS');
  approxEqual(stats.stations.pogaca.incomePerSec, 210 / 5.5, 1e-6, 'pogaca Lv1 IPS');
  approxEqual(stats.stations.kunefe.incomePerSec, 1850 / 9.0, 1e-6, 'kunefe Lv1 IPS');
  approxEqual(
    stats.baseAutoIPS,
    4 / 1.5 + 30 / 3.0 + 210 / 5.5 + 1850 / 9.0,
    1e-6,
    'total Lv1 baseAutoIPS'
  );
  assert.ok(config.STATIONS.length === 4);
});

test('staff: role evolution and Seri Satis non-clamped revenue', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const { economy } = Firin;

  assert.equal(economy.getStaffRoleTitle(0), 'Ekip (Kilitli)');
  assert.equal(economy.getStaffRoleTitle(1), 'Çırak');
  assert.equal(economy.getStaffRoleTitle(24), 'Çırak');
  assert.equal(economy.getStaffRoleTitle(25), 'Garson');
  assert.equal(economy.getStaffRoleTitle(49), 'Garson');
  assert.equal(economy.getStaffRoleTitle(50), 'Baş Usta');
  assert.equal(economy.getStaffRoleTitle(200), 'Baş Usta');

  // Speed mult formula
  approxEqual(economy.getStaffSpeedMult(0), 1.0, 1e-6);
  approxEqual(economy.getStaffSpeedMult(10), (1 + 0.3) * 1.2, 1e-6);
  approxEqual(economy.getStaffSpeedMult(25), (1 + 0.75) * 1.5, 1e-6);
  approxEqual(economy.getStaffSpeedMult(50), (1 + 1.5) * 1.95, 1e-6);

  // Trigger Seri Satis (cycleExact < 0.30s) on cay without clamping revenue
  const st = Firin.state.createInitialState(fixedNowMs);
  st.levels.cay = 10;
  st.levels.staff = 50; // speed ~4.875x -> cay cycle = 1.5 / 4.875 = ~0.3077
  const buff = { id: 'komsu_ikrami', incomeMult: 1, speedMult: 2, customerMult: 1 };
  const stats = economy.getDerivedStats(st, buff);
  const cay = stats.stations.cay;

  assert.ok(cay.cycleExact < 0.30, `expected cycleExact < 0.30, got ${cay.cycleExact}`);
  approxEqual(cay.visualCycle, 0.30, 1e-6, 'visualCycle clamped to 0.30');
  assert.equal(cay.isSeriSatis, true, 'isSeriSatis must be true when cycleExact < 0.30');
  // Revenue MUST equal exact incomePerCycle / cycleExact (never clamped to 0.30s!)
  approxEqual(cay.incomePerSec, cay.incomePerCycle / cay.cycleExact, 1e-5, 'revenue not clamped');
  assert.ok(stats.customerSpeedFactor <= 2.2 * 1 + 1e-6, 'customerSpeedFactor capped');
});

// ============================================================================
// 4. Bulk Buy Math Edge Cases (F-05)
// ============================================================================

test('bulk buy: computeBulkCost & computeMaxAffordable edge cases', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const { computeBulkCost, computeMaxAffordable, getBuyQuote } = Firin.economy;

  // Invalid inputs
  assert.equal(computeBulkCost(15, 1.12, -1, 1), Infinity);
  assert.equal(computeBulkCost(15, 1.12, NaN, 1), Infinity);
  assert.equal(computeBulkCost(15, 1.12, 0, 0), 0);
  assert.equal(computeBulkCost(15, 1.12, 0, -5), 0);
  assert.equal(computeBulkCost(15, 1.12, 0, NaN), 0);
  assert.equal(computeBulkCost(15, 1.12, 9999, 1), Infinity);
  assert.equal(computeBulkCost(15, 1.12, 9995, 10), Infinity);

  const cases = [0, -5, NaN, Infinity, 14.9, 15, 15.1, 263, 264, 265, 1e6, 1e15, 1e30];
  for (const cash of cases) {
    const res = computeMaxAffordable(15, 1.12, 0, cash);
    assert.ok(Number.isInteger(res.count) && res.count >= 0, `bad count for cash=${cash}: ${res.count}`);
    assert.ok(Number.isFinite(res.cost) && res.cost >= 0, `bad cost for cash=${cash}: ${res.cost}`);
    assert.ok(res.count <= 9999, `exceeded MAX_STATION_LEVEL for cash=${cash}`);

    if (!Number.isFinite(cash) || cash < 15) {
      assert.equal(res.count, 0, `expected 0 for cash=${cash}`);
      assert.equal(res.cost, 0, `expected cost 0 for cash=${cash}`);
    } else {
      assert.ok(res.cost <= cash, `overspent for cash=${cash}: ${res.cost} > ${cash}`);
      if (res.count < 9999) {
        const nextCost = computeBulkCost(15, 1.12, 0, res.count + 1);
        assert.ok(nextCost > cash, `underbought for cash=${cash}: count=${res.count}, nextCost=${nextCost}`);
      }
    }
  }

  // Exact boundary checks
  assert.equal(computeMaxAffordable(15, 1.12, 0, 14.9).count, 0);
  assert.equal(computeMaxAffordable(15, 1.12, 0, 15).count, 1);
  assert.equal(computeMaxAffordable(15, 1.12, 0, 15.1).count, 1);
  assert.equal(computeMaxAffordable(15, 1.12, 0, 263).count, 9);
  assert.equal(computeMaxAffordable(15, 1.12, 0, 264).count, 10);
  assert.equal(computeMaxAffordable(15, 1.12, 0, 265).count, 10);

  // Near MAX_STATION_LEVEL
  const nearMax = computeMaxAffordable(15, 1.0001, 9990, 1e30);
  assert.equal(nearMax.count, 9);
  assert.equal(computeMaxAffordable(15, 1.12, 9999, 1e30).count, 0);

  // Quote fallback in MAX mode when unaffordable
  const st = Firin.state.createInitialState(fixedNowMs);
  st.cash = 10;
  const qMax = getBuyQuote(st, 'cay', 'max');
  assert.equal(qMax.count, 1);
  assert.equal(qMax.cost, 15);
  assert.equal(qMax.affordable, false);
  assert.equal(qMax.isFallbackOne, true);

  st.cash = 264;
  const q10 = getBuyQuote(st, 'cay', '10');
  assert.equal(q10.count, 10);
  assert.equal(q10.cost, 264);
  assert.equal(q10.affordable, true);
  assert.equal(q10.isFallbackOne, false);
});

// ============================================================================
// 5. Milestones & Progress Ratios (F-06)
// ============================================================================

test('milestones: cumulative multipliers & progress ratios at all checkpoints', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const { getStationMilestoneMult, getStaffMilestoneSpeedMult, getMilestoneProgress } = Firin.economy;

  const stationMultExpected = {
    0: 1, 1: 1, 9: 1, 10: 2, 14: 2, 25: 4, 50: 12, 75: 24, 100: 72, 150: 144, 200: 432, 250: 864, 300: 2592,
  };
  for (const [lvl, exp] of Object.entries(stationMultExpected)) {
    approxEqual(getStationMilestoneMult(Number(lvl)), exp, 1e-6, `station mult at Lv.${lvl}`);
  }
  assert.equal(getStationMilestoneMult(349), 2592);
  assert.ok(getStationMilestoneMult(350) === 2592 * 2 || getStationMilestoneMult(350) === 2592 * 3);

  const staffMultExpected = {
    0: 1, 1: 1, 9: 1, 10: 1.2, 25: 1.5, 50: 1.95, 75: 2.4375, 100: 3.65625, 150: 5.484375, 200: 8.2265625,
  };
  for (const [lvl, exp] of Object.entries(staffMultExpected)) {
    approxEqual(getStaffMilestoneSpeedMult(Number(lvl)), exp, 1e-6, `staff mult at Lv.${lvl}`);
  }

  // Progress ratio checks
  const levels = [0, 1, 9, 10, 14, 25, 50, 75, 100, 150, 200, 300, 349];
  for (const lvl of levels) {
    const p = getMilestoneProgress(lvl, false);
    assert.ok(p.ratio >= 0 && p.ratio <= 1, `ratio out of range at Lv.${lvl}: ${p.ratio}`);
    assert.ok(p.next > lvl, `next threshold ${p.next} not > ${lvl}`);
    if (lvl === 0) assert.equal(p.locked, true);
    else assert.equal(p.locked, false);
  }
  assert.equal(getMilestoneProgress(14, false).prev, 10);
  assert.equal(getMilestoneProgress(14, false).next, 25);
  assert.equal(getMilestoneProgress(14, false).nextMult, 2);
  assert.equal(getMilestoneProgress(25, false).nextMult, 3);
  assert.equal(getMilestoneProgress(349, false).prev, 300);
  assert.equal(getMilestoneProgress(349, false).next, 350);

  // Buying across milestones emits milestonesHit
  const st = Firin.state.createInitialState(fixedNowMs);
  st.cash = 100000;
  const buyRes = Firin.state.buyStation(st, 'cay', '10');
  assert.equal(buyRes.ok, true);
  assert.equal(buyRes.count, 10);
  assert.equal(buyRes.cost, 264);
  assert.equal(st.levels.cay, 10);
  assert.ok(buyRes.milestonesHit.length >= 1);
  assert.equal(buyRes.milestonesHit[0].threshold, 10);
  assert.equal(buyRes.milestonesHit[0].mult, 2);

  // Staff promotion emitted at Lv.25
  st.cash = 1e6;
  st.levels.staff = 20;
  const staffBuy = Firin.state.buyStation(st, 'staff', '10');
  assert.equal(staffBuy.ok, true);
  assert.ok(staffBuy.milestonesHit.some((m) => m.threshold === 25 && m.roleTitle === 'Garson'));
});

// ============================================================================
// 6. Turkish Number & Duration Formatter (F-18)
// ============================================================================

test('format: Turkish numbers, rollover safety, NaN/Infinity, durations & date key', () => {
  const { Firin } = loadSandbox();
  const { format } = Firin;

  assert.equal(format.formatMoney(0), '0₺');
  assert.equal(format.formatMoney(15), '15₺');
  assert.equal(format.formatMoney(1250), '1.250₺');
  assert.equal(format.formatMoney(99999, { compact: true }), '99.999₺');
  assert.equal(format.formatMoney(100000, { compact: true }), '100K₺');
  // CRITICAL: Rollover bug check — must promote to 1 Mn₺, NEVER 1000K₺
  assert.equal(format.formatMoney(999999, { compact: true }), '1 Mn₺');
  assert.equal(format.formatMoney(999999, { compact: false }), '999.999₺');
  assert.equal(format.formatMoney(1.5e6), '1,5 Mn₺');
  assert.equal(format.formatMoney(2.5e9), '2,5 Mr₺');
  assert.equal(format.formatMoney(2.5e12), '2,5 Tr₺');
  assert.equal(format.formatMoney(3.4e15), '3,4 Kt₺');

  // Scientific fallback above 1e18 uses comma decimal
  const sci = format.formatMoney(1e18);
  assert.match(sci, /^1(?:,0)?e\+?18₺$/, `unexpected 1e18 format: ${sci}`);

  assert.equal(format.formatMoney(NaN), '0₺');
  assert.equal(format.formatMoney(Infinity), '0₺');
  assert.equal(format.formatMoney(-Infinity), '0₺');

  assert.equal(format.formatDuration(0), '0 sn');
  assert.equal(format.formatDuration(42), '42 sn');
  assert.equal(format.formatDuration(60), '1 dk');
  assert.equal(format.formatDuration(720), '12 dk');
  assert.equal(format.formatDuration(8100), '2 sa 15 dk');
  assert.equal(format.formatDuration(28800), '8 sa');
  assert.equal(format.formatDuration(-10), '0 sn');

  const d = new Date(2026, 11, 5); // Dec 5, 2026 local
  assert.equal(format.getLocalDateKey(d), '2026-12-05');
});

// ============================================================================
// 7. Upgrades & Decor Flags (F-07, F-08)
// ============================================================================

test('upgrades: unlock, purchase, duplicate guard, stat effects & decor flags', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const st = Firin.state.createInitialState(fixedNowMs);
  const byId = Object.fromEntries(Firin.config.UPGRADES.map((u) => [u.id, u]));

  // tap_bardak has no requirement -> unlocked, not affordable at 0₺
  assert.equal(Firin.state.isUpgradeUnlocked(st, byId.tap_bardak), true);
  assert.equal(Firin.state.getUpgradeStatus(st, byId.tap_bardak), 'unlocked');
  assert.equal(Firin.state.buyUpgrade(st, 'tap_bardak').ok, false);

  // Affordable & purchase
  st.cash = 100;
  assert.equal(Firin.state.getUpgradeStatus(st, byId.tap_bardak), 'affordable');
  const r1 = Firin.state.buyUpgrade(st, 'tap_bardak');
  assert.equal(r1.ok, true);
  assert.equal(st.cash, 25);
  assert.equal(Firin.state.getUpgradeStatus(st, byId.tap_bardak), 'bought');
  assert.equal(st.stats.totalUpgradesBought, 1);

  // Duplicate purchase rejected
  st.cash = 1000;
  assert.equal(Firin.state.buyUpgrade(st, 'tap_bardak').ok, false);
  assert.equal(st.cash, 1000);

  // Locked requirement check (decor_masa requires cay >= 5)
  assert.equal(Firin.state.isUpgradeUnlocked(st, byId.decor_masa), false);
  assert.equal(Firin.state.getUpgradeStatus(st, byId.decor_masa), 'locked');
  assert.equal(Firin.state.buyUpgrade(st, 'decor_masa').ok, false);

  // Decor flags start false & tier 0
  let df = Firin.economy.getDecorFlags(st);
  assert.equal(df.masa, false);
  assert.equal(df.lamba, false);
  assert.equal(df.ocak, false);
  assert.equal(df.tabela, false);
  assert.equal(df.tier, 0);

  // Unlock & buy all 4 decor upgrades
  st.levels.cay = 5;
  st.levels.simit = 5;
  st.levels.pogaca = 5;
  st.levels.kunefe = 1;
  st.cash = 1e7;

  const beforeIps = Firin.economy.getDerivedStats(st, null).baseAutoIPS;
  assert.equal(Firin.state.buyUpgrade(st, 'decor_masa').ok, true);
  assert.equal(Firin.state.buyUpgrade(st, 'decor_lamba').ok, true);
  assert.equal(Firin.state.buyUpgrade(st, 'decor_ocak').ok, true);
  assert.equal(Firin.state.buyUpgrade(st, 'decor_tabela').ok, true);

  df = Firin.economy.getDecorFlags(st);
  assert.equal(df.masa, true);
  assert.equal(df.lamba, true);
  assert.equal(df.ocak, true);
  assert.equal(df.tabela, true);
  assert.ok(df.tier >= 4 && df.tier <= 5);

  const afterIps = Firin.economy.getDerivedStats(st, null).baseAutoIPS;
  approxEqual(afterIps, beforeIps * 1.15 * 1.25 * 1.35 * 1.5, 1e-4, 'all 4 decor multipliers stack');
});

// ============================================================================
// 8. Random Events (F-09)
// ============================================================================

test('events: weighting, anti-spam, hidden pause, buff expiry & golden simit catch', () => {
  const { Firin, fixedNowMs, setRandom } = loadSandbox();
  const st = Firin.state.createInitialState(fixedNowMs);
  st.levels.cay = 10;

  // Test weight configuration
  const weights = Object.fromEntries(Firin.config.EVENTS.map((e) => [e.id, e.weight]));
  assert.equal(weights.altin_simit, 35);
  assert.equal(weights.gece_vardiyasi, 30);
  assert.equal(weights.komsu_ikrami, 20);
  assert.equal(weights.sabah_akini, 15);

  // Force deterministic spawn of altin_simit
  const ctrl = Firin.events.createEventController();
  assert.equal(ctrl.getActiveState().sprite, null);
  assert.equal(ctrl.getActiveState().buff, null);

  // Hidden pause: advancing 100s while hidden MUST NOT spawn anything
  ctrl.tick(100, st, true);
  assert.equal(ctrl.getActiveState().sprite, null);
  assert.equal(ctrl.getActiveState().buff, null);

  // Visible tick past 50s MUST spawn first event
  ctrl.tick(51, st, false);
  const firstActive = ctrl.getActiveState();
  assert.ok(firstActive.sprite || firstActive.buff, 'expected event spawn after 51s visible');
  ctrl.clear();

  // Golden simit catch reward
  ctrl.forceSpawn('altin_simit', st);
  const stats = Firin.economy.getDerivedStats(st, null);
  const expectedReward = Math.round(Math.max(120 * stats.branchMult, stats.baseAutoIPS * 45));
  const beforeCash = st.cash;
  const caught = ctrl.catchActiveSprite(st, stats);
  assert.ok(caught && caught.reward === expectedReward, `expected golden reward ${expectedReward}, got ${JSON.stringify(caught)}`);
  assert.equal(st.cash, beforeCash + expectedReward);
  assert.equal(st.stats.lifetimeEventsCaught, 1);
  assert.equal(st.quests.dailyProgress.events, 1);
  assert.equal(ctrl.getActiveState().sprite, null);

  // Double catch does nothing (returns null or { ok: false, reward: 0 })
  const doubleCatch = ctrl.catchActiveSprite(st, stats);
  assert.ok(doubleCatch === null || (doubleCatch.ok === false && doubleCatch.reward === 0), `double catch should fail, got ${JSON.stringify(doubleCatch)}`);

  // Buff activation & expiration (gece_vardiyasi = 30s)
  ctrl.forceSpawn('gece_vardiyasi', st);
  const gv = ctrl.getActiveState().buff;
  assert.ok(gv && gv.id === 'gece_vardiyasi');
  assert.equal(gv.incomeMult, 2);
  assert.equal(gv.customerMult, 2);
  ctrl.tick(29, st, false);
  assert.ok(ctrl.getActiveState().buff !== null, 'buff should remain active at 29s');
  ctrl.tick(2, st, false);
  assert.equal(ctrl.getActiveState().buff, null, 'buff should expire after 30s');

  // komsu_ikrami sprite -> catch activates 20s x2 speed buff
  ctrl.forceSpawn('komsu_ikrami', st);
  const kiCatch = ctrl.catchActiveSprite(st, stats);
  assert.ok(kiCatch);
  const kiBuff = ctrl.getActiveState().buff;
  assert.ok(kiBuff && kiBuff.id === 'komsu_ikrami' && kiBuff.speedMult === 2);
  ctrl.tick(21, st, false);
  assert.equal(ctrl.getActiveState().buff, null);

  // Anti-spam: no back-to-back repeat across repeated spawns (with simit >= 1 for full pool)
  st.levels.simit = 1;
  let callIdx = 0;
  const seq = [0.05, 0.99, 0.05, 0.45, 0.72, 0.95, 0.1, 0.3, 0.6, 0.85, 0.2, 0.5];
  setRandom(() => seq[callIdx++ % seq.length]);
  const ctrl2 = Firin.events.createEventController();
  let lastId = null;
  for (let i = 0; i < 8; i++) {
    ctrl2.tick(100, st, false);
    const active = ctrl2.getActiveState();
    const curId = (active.sprite && active.sprite.id) || (active.buff && active.buff.id);
    assert.ok(curId, `iteration ${i} failed to spawn event`);
    if (lastId) assert.notEqual(curId, lastId, `back-to-back repeat of ${curId}`);
    lastId = curId;
    ctrl2.clear();
  }
});

// ============================================================================
// 9. Quests & Daily Rollover (F-10)
// ============================================================================

test('quests: 3 chains + 3 dailies, claim idempotency, branchMult scaling & daily rollover', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const st = Firin.state.createInitialState(fixedNowMs);
  Firin.quests.ensureDailyDate(st, new Date(2026, 11, 28));

  let stats = Firin.economy.getDerivedStats(st, null);
  let views = Firin.quests.getQuestViews(st, stats);
  assert.equal(views.length, 6);
  assert.equal(Firin.quests.getClaimableCount(st, stats), 0);

  // Complete first sales quest (10 çay doldur -> 50₺)
  st.stats.runTaps = 10;
  st.stats.lifetimeTaps = 10;
  stats = Firin.economy.getDerivedStats(st, null);
  views = Firin.quests.getQuestViews(st, stats);
  const firstSales = views.find((q) => q.slot === 'sales' || q.id === views[0].id);
  assert.ok(firstSales.claimable, 'expected first sales quest claimable');
  assert.equal(Firin.quests.getClaimableCount(st, stats), 1);

  const beforeCash = st.cash;
  const c1 = Firin.quests.claimQuest(st, firstSales.id, stats);
  assert.equal(c1.ok, true);
  assert.equal(c1.reward, 50);
  assert.equal(st.cash, beforeCash + 50);
  assert.equal(st.quests.salesChainIndex, 1);

  // Claim idempotency: claiming same quest id immediately fails
  assert.equal(Firin.quests.claimQuest(st, firstSales.id, stats).ok, false);
  assert.equal(st.cash, beforeCash + 50);

  // Reward scaling with branchMult (Kadıköy = x2.5)
  st.branchIndex = 1;
  st.stats.lifetimeTeaSold = 50; // 2nd sales quest base 250 -> 625₺
  stats = Firin.economy.getDerivedStats(st, null);
  views = Firin.quests.getQuestViews(st, stats);
  const secondSales = views.find((q) => q.claimable && q.target === 50);
  assert.ok(secondSales, 'expected 50 çay sat quest claimable');
  const c2 = Firin.quests.claimQuest(st, secondSales.id, stats);
  assert.equal(c2.ok, true);
  assert.equal(c2.reward, Math.round(250 * 2.5));

  // Daily goal completion & date rollover preserves chain index
  st.quests.dailyProgress.tea = 100;
  stats = Firin.economy.getDerivedStats(st, null);
  views = Firin.quests.getQuestViews(st, stats);
  const dailyTea = views.find((q) => q.isDaily && q.claimable);
  assert.ok(dailyTea, 'expected daily tea goal claimable');
  assert.equal(Firin.quests.claimQuest(st, dailyTea.id, stats).ok, true);
  assert.equal(st.quests.dailyClaimed.tea, true);

  // Next calendar day resets dailies, keeps chain indices
  Firin.quests.ensureDailyDate(st, new Date(2026, 11, 29));
  assert.equal(st.quests.dailyDate, '2026-12-29');
  assert.equal(st.quests.dailyProgress.tea, 0);
  assert.equal(st.quests.dailyClaimed.tea, false);
  assert.equal(st.quests.salesChainIndex, 2);

  // Endless quest tier beyond fixed chain steps
  st.quests.salesChainIndex = 6;
  st.stats.lifetimeSales = 1e6;
  views = Firin.quests.getQuestViews(st, stats);
  assert.equal(views.length, 6);
  const endlessSales = views.find((q) => !q.isDaily && q.target >= 15000);
  assert.ok(endlessSales, 'expected endless sales tier quest');
});

// ============================================================================
// 10. Prestige / Branches (F-11)
// ============================================================================

test('prestige: 8+ districts, runEarned threshold (not cash), reset vs persist invariants', () => {
  const { Firin, fixedNowMs } = loadSandbox();
  const st = Firin.state.createInitialState(fixedNowMs);

  const expectedDistricts = ['Ümraniye', 'Kadıköy', 'Beşiktaş', 'Taksim', 'Galata', 'Nişantaşı', 'Bebek', 'Karaköy'];
  expectedDistricts.forEach((name, idx) => {
    assert.ok(Firin.config.getBranchConfig(idx).name.includes(name), `branch ${idx} mismatch`);
  });

  // Endless branch 8+
  const b8 = Firin.config.getBranchConfig(8);
  assert.ok(b8 && b8.mult > 550 && b8.threshold > 2.5e12);
  assert.ok(b8.name.includes('İstiklal Şubesi #'));

  // Not ready below 2.5M runEarned
  st.runEarned = 2499999;
  st.cash = 2499999;
  assert.equal(Firin.state.canPrestige(st).ready, false);
  assert.equal(Firin.state.executePrestige(st).ok, false);

  // Ready based on runEarned EVEN WHEN cash === 0!
  st.runEarned = 2500000;
  st.lifetimeEarned = 2500000;
  st.cash = 0;
  st.levels.cay = 40;
  st.levels.simit = 20;
  st.boughtUpgrades = ['tap_bardak', 'decor_masa', 'decor_lamba'];
  st.stats.lifetimeTaps = 123;
  st.quests.salesChainIndex = 2;
  st.settings.soundMuted = true;

  const check = Firin.state.canPrestige(st);
  assert.equal(check.ready, true);
  assert.equal(check.threshold, 2500000);
  assert.ok(check.nextBranch.name.includes('Kadıköy'));

  const res = Firin.state.executePrestige(st);
  assert.equal(res.ok, true);
  assert.equal(st.branchIndex, 1);
  assert.equal(st.totalPrestiges, 1);

  // Reset invariants
  assert.equal(st.cash, 0);
  assert.equal(st.runEarned, 0);
  for (const id of Firin.config.ALL_STATION_IDS) assert.equal(st.levels[id], 0);
  assert.equal(st.boughtUpgrades.length, 0);
  const df = Firin.economy.getDecorFlags(st);
  assert.equal(df.masa, false);
  assert.equal(df.lamba, false);

  // Persist invariants
  assert.equal(st.lifetimeEarned, 2500000);
  assert.equal(st.stats.lifetimeTaps, 123);
  assert.equal(st.quests.salesChainIndex, 2);
  assert.equal(st.settings.soundMuted, true);

  // Permanent branchMult applied immediately
  const postStats = Firin.economy.getDerivedStats(st, null);
  approxEqual(postStats.branchMult, 2.5, 1e-6);
  assert.equal(postStats.tapValue, Math.round(5 * 2.5));
});

// ============================================================================
// 11. Offline Earnings (F-12)
// ============================================================================

test('offline: first launch, 30s skip, 60s show, 12h cap, clock skew, temp buff exclusion, double-claim guard', () => {
  const { Firin, fixedNowMs } = loadSandbox();

  // First launch (lastExitAt === null)
  const fresh = Firin.state.createInitialState(fixedNowMs);
  fresh.levels.cay = 10;
  assert.equal(fresh.lastExitAt, null);
  assert.equal(Firin.state.computeOffline(fresh, fixedNowMs).show, false);

  // 30s elapsed -> skip
  const st30 = Firin.state.createInitialState(fixedNowMs);
  st30.levels.cay = 10;
  st30.lastExitAt = fixedNowMs - 30 * 1000;
  assert.equal(Firin.state.computeOffline(st30, fixedNowMs).show, false);

  // 60s elapsed -> show exact 75% of baseAutoIPS * 60
  const st60 = Firin.state.createInitialState(fixedNowMs);
  st60.levels.cay = 10;
  st60.lastExitAt = fixedNowMs - 60 * 1000;
  const baseIPS = Firin.economy.getDerivedStats(st60, null).baseAutoIPS;
  const r60 = Firin.state.computeOffline(st60, fixedNowMs);
  assert.equal(r60.show, true);
  assert.equal(r60.pendingOffline.cappedSec, 60);
  assert.equal(r60.pendingOffline.isCapped, false);
  assert.equal(r60.pendingOffline.amount, Math.floor(baseIPS * 60 * 0.75));

  // 12h (43200s) -> capped at 28800s (8h)
  const st12h = Firin.state.createInitialState(fixedNowMs);
  st12h.levels.cay = 10;
  st12h.lastExitAt = fixedNowMs - 12 * 3600 * 1000;
  const r12h = Firin.state.computeOffline(st12h, fixedNowMs);
  assert.equal(r12h.show, true);
  assert.equal(r12h.pendingOffline.cappedSec, 28800);
  assert.equal(r12h.pendingOffline.isCapped, true);
  assert.equal(r12h.pendingOffline.amount, Math.floor(baseIPS * 28800 * 0.75));

  // Clock skew backward (-300s) -> skip safely
  const stSkew = Firin.state.createInitialState(fixedNowMs);
  stSkew.levels.cay = 10;
  stSkew.lastExitAt = fixedNowMs + 300 * 1000;
  assert.equal(Firin.state.computeOffline(stSkew, fixedNowMs).show, false);

  // Zero autoIPS -> skip even after 1h
  const stZero = Firin.state.createInitialState(fixedNowMs);
  stZero.lastExitAt = fixedNowMs - 3600 * 1000;
  assert.equal(Firin.state.computeOffline(stZero, fixedNowMs).show, false);

  // Double-claim guard: pendingOffline survives repeated computeOffline, claimOffline succeeds once
  const rAgain = Firin.state.computeOffline(st60, fixedNowMs + 3600 * 1000);
  assert.equal(rAgain.show, true);
  assert.equal(rAgain.pendingOffline.amount, r60.pendingOffline.amount);
  const c1 = Firin.state.claimOffline(st60);
  assert.equal(c1.ok, true);
  assert.equal(c1.amount, r60.pendingOffline.amount);
  assert.equal(st60.cash, r60.pendingOffline.amount);
  assert.equal(st60.pendingOffline, null);
  const c2 = Firin.state.claimOffline(st60);
  assert.equal(c2.ok, false);
  assert.equal(c2.amount, 0);
  assert.equal(st60.cash, r60.pendingOffline.amount);
});

// ============================================================================
// 12. Storage Save/Load, Corrupt Recovery & isResetting Guard (F-15, F-16)
// ============================================================================

test('storage: roundtrip, corrupt JSON, sanitization, wrong schemaVersion, isResetting guard & errors', () => {
  const { Firin, localStorage, document, window, fixedNowMs } = loadSandbox();
  const { storage } = Firin;

  // Fresh storage -> isNew: true
  const freshLoad = storage.loadGame();
  assert.equal(freshLoad.isNew, true);
  assert.equal(freshLoad.recovered, false);

  // Roundtrip save/load
  const st = Firin.state.createInitialState(fixedNowMs);
  st.cash = 1420;
  st.levels.cay = 12;
  st.boughtUpgrades = ['tap_bardak', 'decor_masa'];
  st.branchIndex = 2;
  st.settings.soundMuted = true;
  assert.equal(storage.saveGame(st, fixedNowMs), true);
  assert.equal(storage.getLastSavedAt(), fixedNowMs);

  const loaded = storage.loadGame();
  assert.equal(loaded.isNew, false);
  assert.equal(loaded.recovered, false);
  assert.equal(loaded.state.cash, 1420);
  assert.equal(loaded.state.levels.cay, 12);
  assert.equal(loaded.state.branchIndex, 2);
  assert.equal(loaded.state.settings.soundMuted, true);

  // Corrupted JSON recovers cleanly
  localStorage.setItem(storage.SAVE_KEY, '{bad json');
  const bad = storage.loadGame();
  assert.equal(bad.recovered, true);
  assert.equal(bad.state.cash, 0);

  // Negative/NaN/wrong types & tampered branchMultiplier sanitized
  localStorage.setItem(
    storage.SAVE_KEY,
    JSON.stringify({
      schemaVersion: 1,
      cash: -50,
      runEarned: 'NaN',
      lifetimeEarned: -10,
      branchIndex: 1,
      branchMultiplier: 999999,
      levels: { cay: 'abc', simit: 999999, pogaca: -3, kunefe: 2.7, staff: 4 },
      boughtUpgrades: ['tap_bardak', 'tap_bardak', 'not_real_id'],
      pendingOffline: { amount: -100 },
      settings: { soundMuted: true, buyMode: '999x' },
    })
  );
  const san = storage.loadGame();
  assert.equal(san.state.cash, 0);
  assert.equal(san.state.runEarned, 0);
  assert.equal(san.state.levels.cay, 0);
  assert.equal(san.state.levels.simit, 9999);
  assert.equal(san.state.levels.pogaca, 0);
  assert.equal(san.state.levels.kunefe, 2);
  assert.deepEqual(Array.from(san.state.boughtUpgrades), ['tap_bardak']);
  assert.equal(san.state.pendingOffline, null);
  assert.equal(san.state.settings.buyMode, '1');
  assert.equal(san.state.settings.soundMuted, true);
  approxEqual(Firin.economy.getDerivedStats(san.state, null).branchMult, 2.5, 1e-6, 'branchMult derived, never trusted from save');

  // Wrong schemaVersion does not crash
  localStorage.setItem(storage.SAVE_KEY, JSON.stringify({ schemaVersion: 999, cash: 500 }));
  const wrongVer = storage.loadGame();
  assert.ok(wrongVer.state && Number.isFinite(wrongVer.state.cash));

  // isResetting guard blocks saveGame AND lifecycle hooks
  let current = st;
  storage.bindLifecycleSaves(() => current);
  storage.clearGame();
  storage.setResetting(true);
  assert.equal(storage.saveGame(current, fixedNowMs + 1000), false);
  document.hidden = true;
  document.dispatchEvent({ type: 'visibilitychange' });
  window.dispatchEvent({ type: 'pagehide' });
  window.dispatchEvent({ type: 'beforeunload' });
  assert.equal(localStorage.getItem(storage.SAVE_KEY), null, 'lifecycle save must NOT re-save while resetting');

  // Reset preserves soundMuted
  const resetState = Firin.state.createInitialState(fixedNowMs + 2000, { soundMuted: true });
  assert.equal(resetState.cash, 0);
  assert.equal(resetState.settings.soundMuted, true);
  storage.setResetting(false);
  assert.equal(storage.saveGame(resetState, fixedNowMs + 2000), true);
  assert.equal(storage.loadGame().state.cash, 0);
  assert.equal(storage.loadGame().state.settings.soundMuted, true);

  // Blocked/throwing localStorage fails gracefully without exceptions
  const broken = loadSandbox({ storageOpts: { throwOnGet: true, throwOnSet: true } });
  const brLoad = broken.Firin.storage.loadGame();
  assert.ok(brLoad.state && brLoad.state.cash === 0);
  assert.equal(broken.Firin.storage.saveGame(brLoad.state, fixedNowMs), false);
});

// ============================================================================
// Runner
// ============================================================================

let passed = 0;
let failed = 0;

for (const t of tests) {
  try {
    t.fn();
    console.log(`PASS  ${t.name}`);
    passed++;
  } catch (err) {
    failed++;
    console.error(`FAIL  ${t.name}`);
    console.error(`      ${err && err.stack ? err.stack.split('\n').slice(0, 4).join('\n      ') : err}`);
  }
}

console.log(`\nSummary: ${passed} passed, ${failed} failed, ${tests.length} total`);
process.exit(failed > 0 ? 1 : 0);
