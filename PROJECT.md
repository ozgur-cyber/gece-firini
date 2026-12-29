# Project: Gece Açık Mahalle Fırını & Çay Ocağı (Idle Tycoon)

## Overview
A warm, cozy, one-handed iPhone portrait (`390×844`) Turkish idle tycoon web game built with **zero build step**, **zero external image/audio/font/CDN files**, pure HTML/CSS/JS (classic `<script defer>` under `window.Firin`), inline SVG/CSS art, and procedural Web Audio API sound synthesis.

Original request: `/home/antigravity/.agents/teamwork/ORIGINAL_REQUEST.md` (every UI string in natural Turkish).

---

## Architecture

### Dependency Flow (Strict One-Way, Zero Circularity)
```text
config.js + format.js
        ↓
    economy.js
        ↓
     state.js
        ↓
storage.js / events.js / quests.js
        ↓
audio.js / scene.js / ui.js
        ↓
     main.js
```

All files use classic `<script defer>` wrapped in `(() => { 'use strict'; ... })();` attaching to `window.Firin` (works cleanly over both `http://` and `file://`; NO ES module imports).

### Code Layout
```text
/home/antigravity/
├── index.html          # Viewport meta, lang="tr", semantic shell (HUD, scene mount, drawer, 4 tabs, modals)
├── css/
│   ├── base.css        # Reset, WCAG-verified tokens, font stack w/ DejaVu Sans (₺), safe-area, touch-action rules
│   ├── scene.css       # Live SVG/CSS animations (steam, glow, walk bob, floaters, particles, Golden Simit)
│   └── ui.css          # HUD, bulk toggle, station/upgrade/quest/branch cards, bottom nav, modals, toasts
├── js/
│   ├── config.js       # Static tables: STATIONS, STAFF, MILESTONES, UPGRADES (20), BRANCHES (8+endless), EVENTS (4), QUEST_CHAINS (3), DAILY_QUESTS (3), CONSTANTS
│   ├── format.js       # Rollover-safe TR formatter (1.250₺, 125K₺, 1 Mn₺, 2,5 Mr₺, 2,5 Tr₺, 3,4 Kt₺), formatDuration, getLocalDateKey
│   ├── economy.js      # Pure math: computeBulkCost, computeMaxAffordable, getMilestoneProgress, getDerivedStats
│   ├── state.js        # createInitialState, sanitizeState, applyManualTap, buyStation, buyUpgrade, executePrestige, computeOffline, claimOffline
│   ├── storage.js      # gece_firini_save_v1 load/save/clear, corrupt recovery, lifecycle saves w/ isResetting guard
│   ├── events.js       # Random event scheduler, active buff & clickable sprite controller
│   ├── quests.js       # 3 sequential/endless chains + 3 daily goals + claim + badge counter
│   ├── audio.js        # Procedural Web Audio API SFX (8 recipes, compressor, cached noise, voice cap, cooldowns, mute)
│   ├── scene.js        # 10-layer inline SVG shop scene, decor tiers/flags, customer pool (<=8), floaters (<=18), particles (<=24), ripples (<=6)
│   ├── ui.js           # HUD, 4 tabs (Tezgâhlar, Yükseltmeler, Görevler, Şubeler), in-place throttled updates, modals, toasts
│   └── main.js         # rAF loop (dt <= 0.1s), 5s autosave, lifecycle hooks, event wiring, bootstrap
├── tests/              # E2E & unit test suite (owned by E2E Testing Track)
├── PROJECT.md          # This document
├── TEST_INFRA.md       # E2E test architecture (owned by E2E Testing Track)
└── TEST_READY.md       # Published when E2E suite is complete
```

---

## Feature Inventory
Every Step 0 Survey requirement (`ORIGINAL_REQUEST.md`) mapped to an assigned milestone:

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| F-01 | Manual tea tap & combo | Start at `0₺`, all stations Lv.0; `pointerdown` semaver tap earns `5₺` base (`3 taps` unlock Çay Ocağı), non-punishing Sıcak Dem Kombosu (`0–20` stacks, up to `×1.50`), passive auto-`₺/sn` synergy upgrades | M1, M2, M3 | survey_2/3 |
| F-02 | 4 production stations | `Çay Ocağı` (15₺, 1.12, 4₺/1.5s), `Simit Tezgâhı` (150₺, 1.13, 30₺/3.0s), `Poğaça & Börek Fırını` (1.800₺, 1.14, 210₺/5.5s), `Künefe & Tatlı Standı` (20.000₺, 1.15, 1.850₺/9.0s) | M1, M2, M3 | survey_2/3 |
| F-03 | Staff role evolution (`Çırak / Garson / Usta`) | 5th card in `Tezgâhlar` (`staff`, 350₺, 1.18); evolves `Çırak` (Lv.1) → `Garson` (Lv.25) → `Baş Usta` (Lv.50), boosts global auto speed + customer walk pace | M1, M2, M3 | survey_2/3 |
| F-04 | Station level progress bars | `[prevThreshold, nextThreshold]` fill bar & next milestone label; `"Seri Satış!"` pulse when exact cycle `< 0.30s` (revenue never clamped) | M1, M3 | survey_2/3 |
| F-05 | `1x / 10x / MAX` bulk buy | Closed-form geometric series `Math.ceil` cost & `Math.log1p` MAX with IEEE-754/NaN/negative guards; MAX shows `+1` & next cost disabled when unaffordable | M1, M3 | survey_2 |
| F-06 | Milestone multipliers | Stations: `10 (×2), 25 (×2), 50 (×3), 75 (×2), 100 (×3), 150 (×2), 200 (×3)...`; Staff speed: `×1.20 / 1.25 / 1.30 / 1.25 / 1.50...` | M1, M3 | survey_2 |
| F-07 | Upgrades tab (`Yükseltmeler`) | 20 upgrades across 4 categories (4 Manuel, 8 Tezgâh, 4 Ekip & Hız, 4 Dekor) with filter pills + collapsible `"Alınanlar (N/20)"` | M1, M3 | survey_2/3 |
| F-08 | Progressive visual shop decor | 4 `decor_*` upgrades (`decor_masa`, `decor_lamba`, `decor_ocak`, `decor_tabela`) + station/branch progression visibly transform the SVG scene (awning, geraniums, festoon lights, lantern, wooden tables/stools, 2nd stone oven, simit cart, rooftop branch sign, branch sky tint) | M2, M3 | survey_2/3 |
| F-09 | Random Events (`Sıcak Olaylar`) | 4 events (`altin_simit`, `gece_vardiyasi` 30s ×2 customer/income, `komsu_ikrami` 20s ×2 speed, `sabah_akini` 20s ×3 income/×2.5 customer); anti-spam rules; clickable floating Golden Simit & slim active event pill | M1, M2, M3 | survey_2/3 |
| F-10 | Quests (`Görevler`) | 3 always-active sequential/endless chains + 3 daily goals (`dailyDate`), claimable pinned top, `"Ödülü Al"` mint CTA, crimson count badge on tab | M1, M3 | survey_2/3 |
| F-11 | Prestige / Branches (`Şubeler`) | 8 Istanbul districts (`Ümraniye` → `Kadıköy` 2,5 Mn₺ → `Beşiktaş` → `Taksim` → `Galata` → `Nişantaşı` → `Bebek` → `Karaköy` + endless) keyed on `runEarned`; confirmation modal detailing reset vs kept items; permanent `branchMult` | M1, M3 | survey_2/3 |
| F-12 | Offline Earnings modal | `min 60s`, `cap 8h (28800s)`, `75%` efficiency using `baseAutoIPS` (excludes temp event buffs); clock-skew safe; `pendingOffline` double-claim guard; `"Sen yokken dükkân X₺ kazandı"` | M1, M3 | survey_2/3 |
| F-13 | Live top shop scene | Fixed midnight bakery SVG (`viewBox="0 0 390 270"`, `preserveAspectRatio="xMidYMax meet"`), semaver steam/pour bounce, glowing counters/oven fire, pooled walking/queuing customers (`<=8`) w/ speech bubbles, floating `"+15₺"` (`<=18`), particles (`<=24`), ripples (`<=6`), branch signboard | M2, M3 | survey_3 |
| F-14 | Web Audio API SFX + mute toggle | 8 procedural recipes (tea glass çın, coin manual/auto, purchase arpeggio, golden sparkle, quest/milestone bell, prestige fanfare, ui tap, blocked thud), master compressor, cached noise buffer, 12-voice cap, cooldowns, gesture unlock, persisted mute button in HUD | M2, M3 | survey_3 |
| F-15 | `localStorage` auto-save | `gece_firini_save_v1` (`schemaVersion: 1`), `5s` + `visibilitychange`/`pagehide`/`beforeunload` + post-action saves; `try/catch` + corrupt-JSON/negative/NaN sanitization; `isResetting` guard | M1, M3 | survey_1/2 |
| F-16 | Settings modal & `"Oyunu Sıfırla"` | Gear icon in HUD opens `Ayarlar` (sound toggle, save timestamp + `"Şimdi Kaydet"`, lifetime stats grid, about info, inline 2-step `"Oyunu Sıfırla"` confirmation — zero `window.confirm`, preserves `soundMuted`) | M3 | survey_2/3 |
| F-17 | iPhone portrait UX & layout | Locked `100dvh` (`100vh` fallback) shell, `env(safe-area-inset-*)`, `viewport-fit=cover`, `user-select: none`, proper `touch-action` layering (`manipulation` on root, `none` on `.hud`/`.shop-scene`/`.bottom-nav`, `pan-y` on `.tab-panel` and cards inside it), `"DejaVu Sans", "FreeSans"` font fallback for `₺`, `lang="tr"`, explicit Turkish uppercase literals, WCAG AA/AAA contrast, `prefers-reduced-motion` | M2, M3 | survey_1/3 |
| F-18 | Turkish number & duration formatting | `1.250₺`, `125K₺` (compact >=100K), `1 Mn₺` (rollover-safe — never `1000K₺`), `2,5 Mr₺`, `2,5 Tr₺`, `3,4 Kt₺`, comma decimals, `tabular-nums`, safe on `NaN/Infinity` | M1, M3 | survey_2 |

---

## Reconciled Design Rules (Mandatory Across All Milestones)
1. **Zero external assets**: No `http(s)://` images, fonts, audio, CDNs, or scripts anywhere in app code (only `http://www.w3.org/2000/svg` xmlns allowed).
2. **Font stack (for `₺` U+20BA support on Linux Chromium/WebKit & native iOS)**:
   `font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "DejaVu Sans", "FreeSans", "Helvetica Neue", Arial, sans-serif;`
3. **Turkish casing**: Always `<html lang="tr">` and explicit pre-cased uppercase Turkish strings in HTML/JS (`"ÜMRANİYE FIRINI"`, `"TEZGÂHLAR"`, `"SİMİT"`). Never depend on CSS `text-transform: uppercase` for `i/ı`.
4. **Touch scrolling vs locking**:
   - `html, body, .app-shell`: `touch-action: manipulation; overscroll-behavior: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;` (NEVER put `touch-action: none` on `html`, `body`, or `.app-shell`!)
   - `.hud`, `.shop-scene`, `.bottom-nav`, `.modal-backdrop`: `touch-action: none;`
   - `.tab-panel`: `overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; overscroll-behavior-y: contain; touch-action: pan-y;`
   - Cards & buttons inside `.tab-panel`: `touch-action: pan-y;`
   - Fixed buttons outside `.tab-panel` (`#btn-mute`, `#btn-settings`, `#hud-branch`, tabs): `touch-action: manipulation;`
   - Rapid tea tap (`#tap-semaver`): bind **`pointerdown`** only; card/tab/modal buttons: bind **`click`** only (never both!).
5. **WCAG Contrast**: Never put `#fff7e6` text directly on `#e11d48` (`4.41:1`). Reserve `#e11d48` for SVG tea liquid/visual glow only; use `#b91c1c` / `#be123c` / `#9f1239` for text-bearing crimson badges, pills, and reset buttons. Disabled text `#94a3b8` on `#1e293b` (`5.71:1`). Control border `#647ba8` (`3.50:1`).
6. **Reset Re-Save Guard**: `storage.js` MUST honor `isResetting` so `pagehide`/`visibilitychange` never write stale in-memory state back during `"Oyunu Sıfırla"`. Prefer in-place reset (remove key → re-create initial state preserving `soundMuted` → save fresh initial state → reset UI/scene/events) with `isResetting` guarding lifecycle saves.
7. **In-place DOM updates**: Do NOT destroy/rebuild card `innerHTML` on every frame. Build card DOM once per tab switch or structural change (unlock/branch reset), and patch values, progress bars, classes, and disabled states in place (~10–12 Hz + instant on user action).
8. **No animated `<feGaussianBlur>` SVG filters**: Use CSS radial-gradients & translucent ellipses + `transform`/`opacity` animations for 60fps mobile Safari WebKit.
9. **No test cheats in UI**: Do NOT render debug buttons in the game UI. Cleanly expose `window.Firin` modules (which tests may inspect/exercise alongside genuine UI interactions and `localStorage` seeding).

---

## Milestones

| # | Name | Scope & Owned Files | Dependencies | Status |
|---|------|---------------------|--------------|--------|
| **M1** | Core Engine, Economy, State, Storage, Events & Quests | `js/config.js`, `js/format.js`, `js/economy.js`, `js/state.js`, `js/storage.js`, `js/events.js`, `js/quests.js` | none | DONE (`14/14` core math pass) |
| **M2** | Shell, Midnight Bakery CSS, Live SVG Scene & Web Audio | `index.html`, `css/base.css`, `css/scene.css`, `css/ui.css`, `js/audio.js`, `js/scene.js` | none (contracts locked below) | DONE (Chromium/WebKit smoke pass) |
| **M3** | UI Renderers, 4 Tabs, Modals, Wiring & Main Loop | `js/ui.js`, `js/main.js` (+ any small integration tweaks to `index.html`/CSS if needed) | M1, M2 | DONE (`54/56` E2E — sole fail is test assertion `== 1234` vs live earning) |
| **E2E** | E2E Testing Track (`TEST_INFRA.md`, `tests/`, `TEST_READY.md`) | `TEST_INFRA.md`, `TEST_READY.md`, `tests/**` | none (parallel w/ M1–M3) | DONE (`TEST_READY.md` published) |
| **M4** | Final Milestone (Tier 1–4 E2E Pass + Tier 5 Hardening + Browser Screenshots) | Full app integration fixes + Chromium & WebKit `390×844` + `375×667` + `320×568` verification | M3, E2E (`TEST_READY.md`) | DONE (Wave 2 Gate PASS: `auditor` CLEAN, `14/14` math, `56/56` E2E, all challenger repros fixed) |

---

## Interface Contracts (`window.Firin.*`)

### `window.Firin.config`
- `STATIONS`: Array of 4 production stations (`id`: `'cay'|'simit'|'pogaca'|'kunefe'`, `name`, `subtitle`, `baseCost`, `growth`, `baseIncome`, `baseCycle`).
- `STAFF`: `{ id: 'staff', name: 'Çırak / Garson / Usta', subtitle, baseCost: 350, growth: 1.18, roles: [{ minLevel: 1, title: 'Çırak' }, { minLevel: 25, title: 'Garson' }, { minLevel: 50, title: 'Baş Usta' }] }`.
- `ALL_STATION_IDS`: `['cay', 'simit', 'pogaca', 'kunefe', 'staff']`.
- `MILESTONES`: Explicit table for station multipliers (`10:2, 25:2, 50:3, 75:2, 100:3, 150:2, 200:3, 250:2, 300:3`; alternating `2/3` every 50 above 300).
- `STAFF_MILESTONES`: `10:1.2, 25:1.25, 50:1.3, 75:1.25, 100:1.5, 150:1.5, 200:1.5` (`1.25` every 50 above 200).
- `UPGRADES`: 20 objects (`id`, `category`: `'tap'|'station'|'global'|'decor'`, `stationId?`, `name`, `desc`, `cost`, `req?`, `effect`).
- `BRANCHES`: 8 named Istanbul districts (`Ümraniye`, `Kadıköy`, `Beşiktaş`, `Taksim`, `Galata`, `Nişantaşı`, `Bebek`, `Karaköy`), plus `getBranchConfig(idx)` handling `8+` endless (`İstiklal Şubesi #N`).
- `EVENTS`: 4 event configs (`altin_simit`, `gece_vardiyasi`, `komsu_ikrami`, `sabah_akini`).
- `QUEST_CHAINS`, `DAILY_QUESTS`, `CONSTANTS` (`SAVE_KEY: 'gece_firini_save_v1'`, `SCHEMA_VERSION: 1`, `BASE_TAP_VALUE: 5`, `MAX_COMBO: 20`, `MAX_STATION_LEVEL: 9999`, `MIN_VISUAL_CYCLE: 0.30`, `MIN_OFFLINE_SEC: 60`, `MAX_OFFLINE_SEC: 28800`, `OFFLINE_EFFICIENCY: 0.75`).

### `window.Firin.format`
- `formatNumber(n, { compact = false } = {})` → rollover-safe string (`1.250`, `125K`, `1 Mn`, `2,5 Mr`, `2,5 Tr`, `3,4 Kt`, `1,2e18`, `'0'` on NaN/Infinity).
- `formatMoney(n, opts)` → `formatNumber(n, opts) + '₺'`.
- `formatDuration(sec)` → `'42 sn'`, `'12 dk'`, `'2 sa 15 dk'`, `'8 sa'`.
- `getLocalDateKey(date = new Date())` → `'YYYY-MM-DD'`.

### `window.Firin.economy`
- `computeBulkCost(baseCost, growth, currentLevel, count)` → integer `Math.ceil(...)` or `Infinity`.
- `computeMaxAffordable(baseCost, growth, currentLevel, cash)` → `{ count, cost }`.
- `getStationMilestoneMult(level)` → cumulative number.
- `getStaffMilestoneSpeedMult(level)` → cumulative number.
- `getStaffSpeedMult(staffLevel)` → number (`>= 1`).
- `getStaffRoleTitle(staffLevel)` → `'Ekip (Kilitli)' | 'Çırak' | 'Garson' | 'Baş Usta'`.
- `getMilestoneProgress(level, isStaff = false)` → `{ prev, next, ratio, nextMult, currentMult, locked }`.
- `getBuyQuote(state, stationId, mode)` → `{ count, cost, affordable, isFallbackOne }`.
- `getDecorFlags(state)` → `{ masa, lamba, ocak, tabela, tier }` (`tier` `0..5`).
- `getDerivedStats(state, activeBuff = null)` → `{ tapValue, baseAutoIPS, effectiveAutoIPS, globalValueMult, globalSpeedMult, totalSpeedMult, staffSpeedMult, customerSpeedFactor, branchMult, comboMult, eventIncomeMult, eventSpeedMult, eventCustomerMult, stations: { [id]: { level, cycleExact, visualCycle, isSeriSatis, incomePerCycle, incomePerSec, milestone } } }`.

### `window.Firin.state`
- `createInitialState(nowMs = Date.now(), preservedSettings = null)` → canonical state object (`cash: 0`, all levels `0`, `branchIndex: 0`, `lastExitAt: null`).
- `sanitizeState(raw)` → `{ state, recovered: boolean }`.
- `applyManualTap(state, activeBuff)` → `{ tapValue, comboCount, comboMult }`.
- `tickCombo(state, dtSec)` → decays combo gently after `1.8s` idle (`-1` every `0.4s`).
- `buyStation(state, stationId, mode)` → `{ ok, count, cost, milestonesHit: [{ threshold, mult, roleTitle? }] }`.
- `buyUpgrade(state, upgradeId)` → `{ ok, upgrade }`.
- `canPrestige(state)` → `{ ready, nextBranch, runEarned, threshold, ratio }`.
- `executePrestige(state)` → `{ ok, prevBranch, nextBranch }`.
- `computeOffline(state, nowMs = Date.now())` → `{ show: boolean, pendingOffline }`.
- `claimOffline(state)` → `{ ok, amount }`.
- `isUpgradeUnlocked(state, upgrade)` → boolean.
- `getUpgradeStatus(state, upgrade)` → `'bought' | 'affordable' | 'unlocked' | 'locked'`.

### `window.Firin.storage`
- `SAVE_KEY`: `'gece_firini_save_v1'`
- `loadGame()` → `{ state, isNew, recovered }`.
- `saveGame(state, nowMs = Date.now())` → boolean (respects `isResetting` flag!).
- `clearGame()` → clears `localStorage` entry cleanly.
- `setResetting(flag)` → guards lifecycle handlers during reset.
- `getLastSavedAt()` → timestamp ms or `null`.
- `bindLifecycleSaves(getState, onBeforeSave?)` → registers `visibilitychange`, `pagehide`, `beforeunload`.

### `window.Firin.events`
- `createEventController()` returning `{ tick(dtSec, state, hidden), forceSpawn(id, state?), catchActiveSprite(state, stats), getActiveState(), clear() }`.
- `getActiveState()` → `{ sprite: { id, title, remaining, duration } | null, buff: { id, title, remaining, duration, incomeMult, speedMult, customerMult } | null }`.

### `window.Firin.quests`
- `ensureDailyDate(state, now = new Date())` → resets daily progress/claimed if date changed.
- `getQuestViews(state, stats)` → array of 6 quest view objects (`id`, `slot`, `category`, `title`, `progress`, `target`, `ratio`, `reward`, `claimable`, `completed`, `isDaily`).
- `getClaimableCount(state, stats)` → `0..6`.
- `claimQuest(state, questId, stats)` → `{ ok, reward, title }`.

### `window.Firin.audio`
- `init(initialMuted = false)`
- `unlock()` (safe idempotent gesture unlock)
- `setMuted(bool)` / `isMuted()`
- `playTeaPour()`, `playCoinSale(isAuto = false)`, `playPurchase()`, `playMilestone()`, `playGoldenBonus()`, `playQuestClaim()`, `playPrestige()`, `playUiTap()`, `playBlocked()`.

### `window.Firin.scene`
- `init(rootEl, { onSemaverTap, onEventTap })`
- `syncState({ branchIndex, branchName, decor, levels, activeBuff, eventSprite, customerSpeedFactor, comboCount, tapValue, autoIPS })`
- `spawnTapFloater(amount, comboCount, clientX?, clientY?)`
- `spawnSaleFloater(stationId, amount)`
- `triggerStationPulse(stationId)`
- `triggerMilestoneFlash(stationId)`
- `spawnEventBurst(text, isGolden = true)`
- `setStationProgress(stationId, ratio, isSeriSatis)` *(optional visual cycle hint on SVG)*
- `tick(dtSec)` *(updates customer pool walking/queuing/serving/exiting, bounded <= 8)*
- `resetVisuals()`

### `window.Firin.ui`
- `init(handlers)` *(handlers: `onBuyMode`, `onBuyStation`, `onBuyUpgrade`, `onClaimQuest`, `onOpenPrestige`, `onConfirmPrestige`, `onToggleMute`, `onOpenSettings`, `onSaveNow`, `onConfirmReset`, `onClaimOffline`, `onTabChange`, `onUpgradeFilter`)*
- `renderAll(snapshot)` / `renderThrottled(snapshot)` *(in-place updates, preserves scroll & focus)*
- `setActiveTab(tabId)` (`'stations' | 'upgrades' | 'quests' | 'branches'`)
- `getActiveTab()`
- `showOfflineModal(pendingOffline)` / `hideOfflineModal()`
- `showPrestigeModal(info)` / `hidePrestigeModal()`
- `showSettingsModal(statsInfo)` / `hideSettingsModal()`
- `showToast(message)`
- `announce(message)` *(polite live region for major events)*

### Key DOM IDs (Stable Contract for CSS, JS & E2E Tests)
- Shell: `#app` (`.app-shell`), `#hud` (`.hud`), `#shop-scene` (`.shop-scene`), `#shop-svg`, `#panel-scroll` (`.tab-panel`), `#bottom-nav` (`.bottom-nav`)
- HUD: `#hud-money`, `#hud-rate`, `#hud-branch`, `#btn-mute`, `#btn-settings`
- Scene: `#sign-branch-text`, `#station-cay`, `#station-simit`, `#station-borek`, `#station-kunefe`, `#layer-staff`, `#layer-decor`, `#layer-customers`, `#tap-semaver`, `#pour-hint`, `#golden-simit`, `#event-banner`, `#scene-fx-layer`
- Bottom Nav Tabs: `#tab-stations`, `#tab-upgrades`, `#tab-quests`, `#tab-branches` (each with `role="tab"`, `aria-selected`, badge spans)
- Panels: `#panel-stations`, `#panel-upgrades`, `#panel-quests`, `#panel-branches`
- Bulk Toggle: `#bulk-1`, `#bulk-10`, `#bulk-max`
- Station Cards: `[data-station-id="cay|simit|pogaca|kunefe|staff"]`
- Modals: `#modal-offline`, `#modal-settings`, `#modal-prestige`, `#btn-claim-offline`, `#btn-save-now`, `#btn-reset-init`, `#btn-reset-confirm`, `#btn-reset-cancel`, `#btn-prestige-open`, `#btn-prestige-confirm`, `#btn-prestige-cancel`, `#toast-region`, `#sr-announcer`
