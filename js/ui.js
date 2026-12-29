(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const format = Firin.format;
  const economy = Firin.economy;
  const stateMod = Firin.state;

  const TAB_IDS = ['stations', 'upgrades', 'quests', 'branches'];
  const UPGRADE_FILTERS = [
    { key: 'all', label: 'Tümü' },
    { key: 'tap', label: 'Manuel' },
    { key: 'station', label: 'Tezgâh' },
    { key: 'global', label: 'Ekip' },
    { key: 'decor', label: 'Dekor' },
  ];

  const CATEGORY_LABELS = {
    tap: 'Manuel',
    station: 'Tezgâh',
    global: 'Ekip & Hız',
    decor: 'Dekor',
  };

  const BRANCH_SUBTITLES = [
    'İlk sıcak mahalle fırınımız',
    'Vapur çıkışı gece simitçisi',
    'Çarşıda hiç sönmeyen çay ocağı',
    'İstiklal ışıkları altında sabahlayan fırın',
    'Taş kule gölgesinde bakır semaver',
    'Şık vitrin, sıcak şampanya ışığı',
    'Boğaz gecesinde tatlı esinti',
    'Rıhtım ışıkları, efsane gece fırını',
  ];

  const STATION_DESC = {
    cay: 'Taze demli ince belli çay',
    simit: 'Çıtır, bol susamlı gece simidi',
    pogaca: 'Taş fırından sıcak tepsi',
    kunefe: 'Fıstıklı, şerbetli bakır tava',
  };

  const SVG_ICONS = {
    cay:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<rect x="7" y="13" width="12" height="12" rx="2.5" fill="#d97706" stroke="#ffcf6e" stroke-width="1.2"/>' +
      '<rect x="10" y="20" width="6" height="3.5" rx="0.8" fill="#9f1239"/>' +
      '<ellipse cx="13" cy="10.5" rx="5.5" ry="3" fill="#b45309" stroke="#ffcf6e" stroke-width="1"/>' +
      '<path d="M19 17h3.5l1 3" stroke="#ffcf6e" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M21 20h5.5l-.7 2.8c-.2.9.5 1.7.5 2.6 0 1.2-.9 2-2.4 2s-2.4-.8-2.4-2c0-.9.7-1.7.5-2.6L21 20z" fill="#e11d48" stroke="#fff7e6" stroke-width="0.9"/>' +
      '<path d="M11 6.5q-1.5-2.5.8-4.5" stroke="#fff7e6" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>' +
      '<path d="M15.2 6.8q1.4-2.3-.5-4.3" stroke="#fde68a" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>' +
      '</svg>',
    simit:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<circle cx="16" cy="16" r="9.5" stroke="#b45309" stroke-width="5.6"/>' +
      '<circle cx="16" cy="16" r="9.5" stroke="#f5a623" stroke-width="3.4"/>' +
      '<circle cx="16" cy="16" r="9.5" stroke="#fde68a" stroke-width="1.1" stroke-dasharray="2 3"/>' +
      '<circle cx="11" cy="8.5" r="1" fill="#fff7e6"/>' +
      '<circle cx="21" cy="8.5" r="1" fill="#fff7e6"/>' +
      '<circle cx="24.5" cy="17" r="1" fill="#fff7e6"/>' +
      '<circle cx="16" cy="25.5" r="1" fill="#fff7e6"/>' +
      '<circle cx="7.5" cy="17" r="1" fill="#fff7e6"/>' +
      '</svg>',
    pogaca:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<path d="M4 25V15a12 10 0 0 1 24 0v10z" fill="#7c2d12" stroke="#f5a623" stroke-width="1.3"/>' +
      '<path d="M9 25v-6a7 6 0 0 1 14 0v6z" fill="#1f0d06"/>' +
      '<path d="M11.5 24q2.5-6.5 4.5-2 2.2-5 4.5 2z" fill="#ffcf6e"/>' +
      '<rect x="6" y="23.5" width="20" height="3.2" rx="1.2" fill="#f5a623"/>' +
      '<path d="M13 6.5q-1.5-2.5 1-4" stroke="#fff7e6" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>' +
      '<path d="M19 6.5q1.5-2.5-1-4" stroke="#fde68a" stroke-width="1.2" stroke-linecap="round" opacity="0.75"/>' +
      '</svg>',
    kunefe:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<ellipse cx="16" cy="20" rx="12" ry="5" fill="#f5a623" stroke="#ffcf6e" stroke-width="1.2"/>' +
      '<ellipse cx="16" cy="18.2" rx="9.5" ry="3.3" fill="#d97706"/>' +
      '<ellipse cx="16" cy="17.8" rx="8" ry="2.5" fill="#fbbf24"/>' +
      '<circle cx="12.5" cy="17.4" r="1.2" fill="#4ade80"/>' +
      '<circle cx="16" cy="18.5" r="1.1" fill="#4ade80"/>' +
      '<circle cx="19.5" cy="17.4" r="1.2" fill="#4ade80"/>' +
      '<circle cx="15.5" cy="16.8" r="0.9" fill="#86efac"/>' +
      '<path d="M12 11.5q-1.5-3 1-5" stroke="#fff7e6" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>' +
      '<path d="M19.5 11.5q1.5-3-1-5" stroke="#fde68a" stroke-width="1.3" stroke-linecap="round" opacity="0.8"/>' +
      '</svg>',
    staff:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<circle cx="12" cy="8.5" r="3.4" fill="#fff7e6"/>' +
      '<circle cx="16" cy="7.2" r="3.8" fill="#fff7e6"/>' +
      '<circle cx="20" cy="8.5" r="3.4" fill="#fff7e6"/>' +
      '<rect x="10.5" y="10" width="11" height="4" rx="1" fill="#f1e8d6"/>' +
      '<circle cx="16" cy="17" r="4.2" fill="#e8c3a0"/>' +
      '<path d="M8.5 27c.8-4.5 3.6-6.5 7.5-6.5s6.7 2 7.5 6.5z" fill="#7dd3fc" stroke="#fff7e6" stroke-width="1"/>' +
      '</svg>',
    tap:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<path d="M10 8h12l-1.5 6.2c-.4 1.8.8 3.3.8 5.2 0 3-2.3 5.2-5.3 5.2s-5.3-2.2-5.3-5.2c0-1.9 1.2-3.4.8-5.2L10 8z" fill="#e11d48" stroke="#fff7e6" stroke-width="1.3"/>' +
      '<path d="M8.5 26.5h15" stroke="#ffcf6e" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="24" cy="7" r="2" fill="#fde68a"/>' +
      '</svg>',
    global:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<circle cx="16" cy="16" r="10.5" fill="#101a33" stroke="#f5a623" stroke-width="1.6"/>' +
      '<path d="M17.5 8.5 11 17.5h5l-1.5 6 6.5-9h-5z" fill="#ffcf6e" stroke="#f5a623" stroke-width="0.9" stroke-linejoin="round"/>' +
      '</svg>',
    decor:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<line x1="16" y1="3.5" x2="16" y2="8.5" stroke="#f5a623" stroke-width="1.6"/>' +
      '<path d="M11 9.5h10l-2-3h-6z" fill="#b45309"/>' +
      '<rect x="10.5" y="9.5" width="11" height="12.5" rx="4" fill="#ffcf6e" stroke="#b45309" stroke-width="1.4"/>' +
      '<rect x="13.5" y="12.5" width="5" height="6.5" rx="1.4" fill="#fff7e6"/>' +
      '<path d="M11.5 22h9l-4.5 5z" fill="#b45309"/>' +
      '</svg>',
    quest_sales:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<circle cx="16" cy="16" r="10" fill="#2c1b0e" stroke="#fbbf24" stroke-width="1.8"/>' +
      '<path d="M16 9.5v13M12.5 13c0-1.4 1.5-2.2 3.5-2.2s3.5.8 3.5 2.2c0 2.8-7 1.6-7 4.8 0 1.4 1.6 2.4 3.5 2.4s3.5-.9 3.5-2.2" stroke="#ffcf6e" stroke-width="1.8" stroke-linecap="round"/>' +
      '</svg>',
    quest_level:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<circle cx="16" cy="16" r="10" fill="#101a33" stroke="#7dd3fc" stroke-width="1.6"/>' +
      '<path d="m11 16 5-5 5 5M11 21l5-5 5 5" stroke="#ffcf6e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>',
    quest_milestone:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<path d="M16 5.5 19.1 12l7 .9-5.1 4.9 1.3 6.9L16 21.3l-6.3 3.4 1.3-6.9-5.1-4.9 7-.9z" fill="#fbbf24" stroke="#fde68a" stroke-width="1.1" stroke-linejoin="round"/>' +
      '</svg>',
    quest_daily:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<rect x="6" y="7.5" width="20" height="18" rx="3" fill="#101a33" stroke="#34d399" stroke-width="1.6"/>' +
      '<line x1="6" y1="13" x2="26" y2="13" stroke="#34d399" stroke-width="1.5"/>' +
      '<path d="M12 19.5l2.7 2.7 5.5-5.5" stroke="#6ee7b7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>',
    branch:
      '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<path d="M5 26h22" stroke="#f5a623" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M7 26V13l5-3.5V26" fill="#3a2417" stroke="#ffcf6e" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M13.5 26V14.5h11.5V26" fill="#192647" stroke="#f5a623" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<rect x="16.5" y="17.5" width="2.4" height="2.4" fill="#ffcf6e"/>' +
      '<rect x="20.2" y="17.5" width="2.4" height="2.4" fill="#ffcf6e"/>' +
      '<rect x="16.5" y="21.2" width="2.4" height="2.4" fill="#fde68a"/>' +
      '<rect x="20.2" y="21.2" width="2.4" height="2.4" fill="#fde68a"/>' +
      '</svg>',
    check:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M20 6 9 17l-5-5"/>' +
      '</svg>',
    chevron:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m6 9 6 6 6-6"/>' +
      '</svg>',
  };

  let handlers = {};
  let activeTab = 'stations';
  let upgradeFilter = 'all';
  let lastFocusedEl = null;
  let toastTimer = null;
  let lastSnapshot = null;
  let lastThrottledAt = 0;

  let els = {};
  const stationRefs = Object.create(null);
  let upgradeRefs = null;
  let upgradesStructKey = '';
  let boughtDetailsOpen = false;

  let questRefs = null;
  let questsStructKey = '';

  let branchRefs = null;
  let branchesStructKey = '';

  function formatMult(val) {
    if (!Number.isFinite(val) || val <= 0) return '×1';
    if (val >= 1000) return '×' + format.formatNumber(val);
    const rounded = Math.round(val * 100) / 100;
    const str = Number.isInteger(rounded)
      ? String(rounded)
      : String(Number(rounded.toFixed(2))).replace('.', ',');
    return '×' + str;
  }

  function formatLastSaved(tsMs) {
    if (!tsMs || !Number.isFinite(tsMs)) return 'Henüz kaydedilmedi';
    const diffSec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000));
    if (diffSec < 5) return 'Son kayıt: Az önce';
    if (diffSec < 3600) return 'Son kayıt: ' + format.formatDuration(diffSec) + ' önce';
    const d = new Date(tsMs);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return 'Son kayıt: ' + hh + ':' + mm + ':' + ss;
  }

  function getUpgradeReqText(upgrade) {
    if (!upgrade || !upgrade.req) return '';
    const stationCfg = config.STATION_MAP[upgrade.req.station];
    const name = stationCfg
      ? upgrade.req.station === 'staff'
        ? 'Ekip'
        : stationCfg.name
      : upgrade.req.station;
    return name + ' Sv. ' + upgrade.req.minLevel + ' gerekir';
  }

  function getUpgradeIconSvg(upgrade) {
    if (!upgrade) return SVG_ICONS.global;
    if (upgrade.category === 'station' && upgrade.stationId && SVG_ICONS[upgrade.stationId]) {
      return SVG_ICONS[upgrade.stationId];
    }
    return SVG_ICONS[upgrade.category] || SVG_ICONS.global;
  }

  function getQuestIconSvg(q) {
    if (!q) return SVG_ICONS.quest_milestone;
    if (q.isDaily) return SVG_ICONS.quest_daily;
    if (q.slot === 'sales') return SVG_ICONS.quest_sales;
    if (q.slot === 'level') return SVG_ICONS.quest_level;
    return SVG_ICONS.quest_milestone;
  }

  function setText(el, val) {
    if (el && el.textContent !== val) {
      el.textContent = val;
    }
  }

  function makeEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /* ================= Stations Tab (Built Once, Patched In-Place) ================= */

  function buildStationCard(cfg, isStaff) {
    const card = makeEl('article', 'station-card is-locked');
    card.setAttribute('data-station-id', cfg.id);

    const icon = makeEl('div', 'station-icon');
    icon.innerHTML = SVG_ICONS[cfg.id] || SVG_ICONS.cay;

    const body = makeEl('div', 'station-body');

    const rowTop = makeEl('div', 'station-row-top');
    const nameEl = makeEl('span', 'station-name', cfg.name);
    const levelPill = makeEl('span', 'level-pill', 'Sv. 0');
    rowTop.appendChild(nameEl);
    rowTop.appendChild(levelPill);

    let seriBadge = null;
    if (!isStaff) {
      seriBadge = makeEl('span', 'seri-badge', 'Seri Satış!');
      seriBadge.hidden = true;
      rowTop.appendChild(seriBadge);
    }

    const metaEl = makeEl('div', isStaff ? 'station-meta is-staff' : 'station-meta', STATION_DESC[cfg.id] || cfg.subtitle);

    let rolePills = null;
    if (isStaff) {
      const strip = makeEl('div', 'staff-role-strip');
      strip.style.display = 'flex';
      strip.style.gap = '4px';
      strip.style.flexWrap = 'wrap';
      strip.style.marginTop = '1px';
      rolePills = config.STAFF.roles.map((r) => {
        const pill = makeEl('span', 'level-pill', r.title);
        pill.style.fontSize = '9.5px';
        pill.style.padding = '1px 5px';
        pill.setAttribute('data-min-level', String(r.minLevel));
        strip.appendChild(pill);
        return { minLevel: r.minLevel, title: r.title, el: pill };
      });
      body.appendChild(rowTop);
      body.appendChild(strip);
      body.appendChild(metaEl);
    } else {
      body.appendChild(rowTop);
      body.appendChild(metaEl);
    }

    const track = makeEl('div', 'milestone-track');
    const fill = makeEl('div', 'milestone-fill');
    track.appendChild(fill);

    const msLabel = makeEl('div', 'milestone-label', 'Sv. 0 / 10 · Sonraki: ×2');

    body.appendChild(track);
    body.appendChild(msLabel);

    const buyBtn = makeEl('button', 'buy-btn');
    buyBtn.type = 'button';
    buyBtn.setAttribute('data-buy-station', cfg.id);
    const btnAction = makeEl('span', 'buy-btn-action', 'Kilidi Aç');
    const btnCost = makeEl('span', 'buy-btn-cost', '0₺');
    buyBtn.appendChild(btnAction);
    buyBtn.appendChild(btnCost);

    buyBtn.addEventListener('click', () => {
      if (buyBtn.disabled) return;
      if (typeof handlers.onBuyStation === 'function') {
        handlers.onBuyStation(cfg.id);
      }
    });

    card.appendChild(icon);
    card.appendChild(body);
    card.appendChild(buyBtn);

    return {
      id: cfg.id,
      isStaff,
      card,
      levelPill,
      seriBadge,
      metaEl,
      rolePills,
      fill,
      msLabel,
      buyBtn,
      btnAction,
      btnCost,
      flashTimer: null,
    };
  }

  function buildStationsDOM() {
    if (!els.stationsList || !els.staffList) return;
    els.stationsList.innerHTML = '';
    els.staffList.innerHTML = '';

    for (let i = 0; i < config.STATIONS.length; i++) {
      const cfg = config.STATIONS[i];
      const ref = buildStationCard(cfg, false);
      stationRefs[cfg.id] = ref;
      els.stationsList.appendChild(ref.card);
    }

    const staffRef = buildStationCard(config.STAFF, true);
    stationRefs.staff = staffRef;
    els.staffList.appendChild(staffRef.card);
  }

  function patchStations(snapshot) {
    const { state, stats } = snapshot;
    const mode = (state.settings && state.settings.buyMode) || '1';

    for (let i = 0; i < els.bulkBtns.length; i++) {
      const b = els.bulkBtns[i];
      const isActive = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-active', isActive);
      b.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }

    let lockedAffordableExists = false;

    for (let i = 0; i < config.ALL_STATION_IDS.length; i++) {
      const id = config.ALL_STATION_IDS[i];
      const ref = stationRefs[id];
      if (!ref) continue;

      const lvl = Math.max(0, Math.floor((state.levels && state.levels[id]) || 0));
      const quote = economy.getBuyQuote(state, id, mode);
      const isLocked = lvl <= 0;

      if (isLocked && quote.affordable && !quote.isFallbackOne) {
        lockedAffordableExists = true;
      }

      ref.card.classList.toggle('is-locked', isLocked);
      ref.card.classList.toggle('is-affordable', quote.affordable && !quote.isFallbackOne);

      setText(ref.levelPill, 'Sv. ' + lvl);

      if (ref.isStaff) {
        if (isLocked) {
          setText(ref.metaEl, 'Tüm otomatik üretim ve satış hızını artırır');
        } else {
          setText(ref.metaEl, stats.staffRoleTitle + ' · Hız ' + formatMult(stats.staffSpeedMult));
        }

        if (ref.rolePills) {
          let activeRoleIdx = -1;
          for (let r = 0; r < ref.rolePills.length; r++) {
            if (lvl >= ref.rolePills[r].minLevel) activeRoleIdx = r;
          }
          for (let r = 0; r < ref.rolePills.length; r++) {
            const p = ref.rolePills[r].el;
            const isRoleActive = r === activeRoleIdx;
            const isUnlockedRole = r <= activeRoleIdx;
            if (isRoleActive) {
              p.style.background = 'var(--amber-main)';
              p.style.borderColor = 'var(--amber-bright)';
              p.style.color = 'var(--text-on-amber)';
            } else if (isUnlockedRole) {
              p.style.background = '#101a33';
              p.style.borderColor = 'var(--border-warm)';
              p.style.color = 'var(--amber-bright)';
            } else {
              p.style.background = '#0d162b';
              p.style.borderColor = 'rgba(148, 163, 184, 0.25)';
              p.style.color = 'var(--text-muted)';
            }
          }
        }

        const ms = stats.staffMilestone;
        ref.fill.style.width = (ms.ratio * 100).toFixed(1) + '%';
        if (ms.locked) {
          setText(ref.msLabel, 'Sv. 0 / 10 · Sonraki: Hız ' + formatMult(ms.nextMult));
        } else {
          setText(ref.msLabel, 'Sv. ' + lvl + ' / ' + ms.next + ' · Sonraki: Hız ' + formatMult(ms.nextMult));
        }
      } else {
        const stStats = stats.stations[id];
        if (ref.seriBadge) {
          ref.seriBadge.hidden = !stStats.isSeriSatis;
        }
        if (isLocked) {
          const baseCfg = config.STATION_MAP[id];
          setText(ref.metaEl, '+' + format.formatMoney(baseCfg.baseIncome) + ' / ' + String(baseCfg.baseCycle).replace('.', ',') + ' sn');
        } else {
          const rateTxt = '+' + format.formatMoney(stStats.incomePerSec) + '/sn';
          const cycleTxt = stStats.isSeriSatis
            ? 'Seri Satış!'
            : (stStats.cycleExact < 10 ? stStats.cycleExact.toFixed(1).replace('.', ',') : Math.round(stStats.cycleExact)) + ' sn';
          setText(ref.metaEl, rateTxt + ' · ' + cycleTxt);
        }

        const ms = stStats.milestone;
        ref.fill.style.width = (ms.ratio * 100).toFixed(1) + '%';
        setText(ref.msLabel, 'Sv. ' + lvl + ' / ' + ms.next + ' · Sonraki: ' + formatMult(ms.nextMult));
      }

      const maxedOut = lvl >= config.CONSTANTS.MAX_STATION_LEVEL;
      if (maxedOut) {
        ref.buyBtn.disabled = true;
        setText(ref.btnAction, 'MAKS');
        setText(ref.btnCost, '—');
      } else {
        const canBuy = quote.affordable && !quote.isFallbackOne && quote.count > 0;
        ref.buyBtn.disabled = !canBuy;
        let actionLabel;
        if (isLocked && quote.count === 1 && !quote.isFallbackOne) {
          actionLabel = 'Kilidi Aç (+1)';
        } else if (quote.isFallbackOne) {
          actionLabel = '+1 Al';
        } else {
          actionLabel = '+' + quote.count + ' Al';
        }
        setText(ref.btnAction, actionLabel);
        setText(ref.btnCost, Number.isFinite(quote.cost) ? format.formatMoney(quote.cost, { compact: true }) : '—');
      }
    }

    if (els.badgeStations) {
      els.badgeStations.hidden = !lockedAffordableExists;
    }
  }

  /* ================= Upgrades Tab (Structural Key + In-Place Patch) ================= */

  function computeUpgradesViewModel(state) {
    const unpurchased = [];
    const bought = [];
    let affordableCount = 0;

    for (let i = 0; i < config.UPGRADES.length; i++) {
      const upg = config.UPGRADES[i];
      const status = stateMod.getUpgradeStatus(state, upg);
      if (status === 'affordable') affordableCount++;

      const passesFilter = upgradeFilter === 'all' || upg.category === upgradeFilter;
      if (status === 'bought') {
        bought.push({ upg, status });
      } else if (passesFilter) {
        unpurchased.push({ upg, status });
      }
    }

    // Sort: affordable first, unlocked second, locked last; ascending cost within group
    const rank = { affordable: 0, unlocked: 1, locked: 2 };
    unpurchased.sort((a, b) => {
      const rDiff = rank[a.status] - rank[b.status];
      if (rDiff !== 0) return rDiff;
      return a.upg.cost - b.upg.cost;
    });

    const allBoughtCount = bought.length;
    const boughtFiltered = upgradeFilter === 'all'
      ? bought
      : bought.filter((item) => item.upg.category === upgradeFilter);

    const structKey =
      upgradeFilter +
      '|' +
      unpurchased.map((x) => x.upg.id + ':' + (x.status === 'locked' ? 'L' : 'U')).join(',') +
      '|' +
      boughtFiltered.map((x) => x.upg.id).join(',') +
      '|' +
      allBoughtCount;

    return { unpurchased, boughtFiltered, allBoughtCount, affordableCount, structKey };
  }

  function buildUpgradeCard(upg, isBought) {
    const card = makeEl('article', isBought ? 'upgrade-card is-bought' : 'upgrade-card');
    card.setAttribute('data-upgrade-id', upg.id);

    const icon = makeEl('div', 'station-icon');
    icon.innerHTML = getUpgradeIconSvg(upg);

    const body = makeEl('div', 'station-body');
    const tag = makeEl('span', 'upgrade-tag', CATEGORY_LABELS[upg.category] || 'Geliştirme');
    tag.style.alignSelf = 'flex-start';
    const nameEl = makeEl('div', 'upgrade-name', upg.name);
    const descEl = makeEl('div', 'upgrade-desc', upg.desc);
    const reqEl = makeEl('div', 'upgrade-req', getUpgradeReqText(upg));
    reqEl.hidden = true;

    body.appendChild(tag);
    body.appendChild(nameEl);
    body.appendChild(descEl);
    body.appendChild(reqEl);

    card.appendChild(icon);
    card.appendChild(body);

    let buyBtn = null;
    let btnAction = null;
    let btnCost = null;

    if (isBought) {
      const doneBadge = makeEl('span', 'branch-item-badge');
      doneBadge.style.display = 'inline-flex';
      doneBadge.style.alignItems = 'center';
      doneBadge.style.gap = '4px';
      doneBadge.style.color = 'var(--text-positive)';
      doneBadge.innerHTML = SVG_ICONS.check + '<span>Alındı</span>';
      card.appendChild(doneBadge);
    } else {
      buyBtn = makeEl('button', 'buy-btn');
      buyBtn.type = 'button';
      buyBtn.setAttribute('data-buy-upgrade', upg.id);
      btnAction = makeEl('span', 'buy-btn-action', 'Satın Al');
      btnCost = makeEl('span', 'buy-btn-cost', format.formatMoney(upg.cost, { compact: true }));
      buyBtn.appendChild(btnAction);
      buyBtn.appendChild(btnCost);

      buyBtn.addEventListener('click', () => {
        if (buyBtn.disabled) return;
        if (typeof handlers.onBuyUpgrade === 'function') {
          handlers.onBuyUpgrade(upg.id);
        }
      });
      card.appendChild(buyBtn);
    }

    return { id: upg.id, upg, card, reqEl, buyBtn, btnAction, btnCost };
  }

  function rebuildUpgradesDOM(vm) {
    if (!els.upgradesContainer) return;
    if (upgradeRefs && upgradeRefs.detailsEl) {
      boughtDetailsOpen = upgradeRefs.detailsEl.open;
    }

    els.upgradesContainer.innerHTML = '';
    const filterBar = makeEl('div', 'filter-bar');
    filterBar.setAttribute('role', 'group');
    filterBar.setAttribute('aria-label', 'Yükseltme kategorileri');

    const filterBtns = UPGRADE_FILTERS.map((f) => {
      const btn = makeEl('button', 'filter-pill' + (upgradeFilter === f.key ? ' is-active' : ''), f.label);
      btn.type = 'button';
      btn.setAttribute('data-filter', f.key);
      btn.setAttribute('aria-pressed', upgradeFilter === f.key ? 'true' : 'false');
      btn.addEventListener('click', () => {
        if (upgradeFilter === f.key) return;
        upgradeFilter = f.key;
        upgradesStructKey = '';
        if (typeof handlers.onUpgradeFilter === 'function') {
          handlers.onUpgradeFilter(f.key);
        }
        if (lastSnapshot) patchUpgrades(lastSnapshot);
      });
      filterBar.appendChild(btn);
      return btn;
    });

    els.upgradesContainer.appendChild(filterBar);

    const cardsById = Object.create(null);
    const listWrap = makeEl('div', 'card-stack');

    if (vm.allBoughtCount >= config.UPGRADES.length) {
      const empty = makeEl(
        'div',
        'empty-state',
        'Harika! Tüm yükseltmeleri (' + config.UPGRADES.length + '/' + config.UPGRADES.length + ') satın aldın. Yeni şube açarak daha büyük kalıcı çarpanlar kazanabilirsin!'
      );
      listWrap.appendChild(empty);
    } else if (vm.unpurchased.length === 0) {
      const emptyCat = makeEl(
        'div',
        'empty-state',
        'Bu kategoride alınacak yükseltme kalmadı.'
      );
      listWrap.appendChild(emptyCat);
    } else {
      for (let i = 0; i < vm.unpurchased.length; i++) {
        const ref = buildUpgradeCard(vm.unpurchased[i].upg, false);
        cardsById[ref.id] = ref;
        listWrap.appendChild(ref.card);
      }
    }

    els.upgradesContainer.appendChild(listWrap);

    let detailsEl = null;
    if (vm.boughtFiltered.length > 0 || vm.allBoughtCount > 0) {
      detailsEl = makeEl('details', 'bought-section');
      detailsEl.open = boughtDetailsOpen;
      const summary = makeEl('summary');
      const summaryText = makeEl('span', '', 'Alınanlar (' + vm.allBoughtCount + '/' + config.UPGRADES.length + ')');
      const chev = makeEl('span');
      chev.innerHTML = SVG_ICONS.chevron;
      summary.appendChild(summaryText);
      summary.appendChild(chev);
      detailsEl.appendChild(summary);
      detailsEl.addEventListener('toggle', () => {
        boughtDetailsOpen = detailsEl.open;
      });

      const boughtStack = makeEl('div', 'card-stack');
      for (let i = 0; i < vm.boughtFiltered.length; i++) {
        const ref = buildUpgradeCard(vm.boughtFiltered[i].upg, true);
        boughtStack.appendChild(ref.card);
      }
      if (vm.boughtFiltered.length === 0) {
        boughtStack.appendChild(makeEl('div', 'empty-state', 'Bu kategoride henüz alınan yükseltme yok.'));
      }
      detailsEl.appendChild(boughtStack);
      els.upgradesContainer.appendChild(detailsEl);
    }

    upgradeRefs = { filterBtns, cardsById, detailsEl };
    upgradesStructKey = vm.structKey;
  }

  function patchUpgrades(snapshot) {
    const vm = computeUpgradesViewModel(snapshot.state);

    if (els.badgeUpgrades) {
      els.badgeUpgrades.hidden = vm.affordableCount <= 0;
    }

    // Skip DOM mutation completely if tab is hidden (badge still stays live!)
    if (activeTab !== 'upgrades' && upgradeRefs) {
      return;
    }

    if (!upgradeRefs || upgradesStructKey !== vm.structKey) {
      rebuildUpgradesDOM(vm);
    }

    for (let i = 0; i < vm.unpurchased.length; i++) {
      const { upg, status } = vm.unpurchased[i];
      const ref = upgradeRefs && upgradeRefs.cardsById[upg.id];
      if (!ref) continue;

      const isAffordable = status === 'affordable';
      const isLocked = status === 'locked';

      ref.card.classList.toggle('is-affordable', isAffordable);
      ref.card.classList.toggle('is-locked', isLocked);
      ref.reqEl.hidden = !isLocked;

      if (ref.buyBtn) {
        ref.buyBtn.disabled = !isAffordable;
        setText(ref.btnAction, isLocked ? 'Kilitli' : 'Al');
        setText(ref.btnCost, format.formatMoney(upg.cost, { compact: true }));
      }
    }
  }

  /* ================= Quests Tab (Structural Key + In-Place Patch) ================= */

  function sortQuestViews(views) {
    return views.slice().sort((a, b) => {
      const rank = (q) => (q.claimable ? 0 : q.completed ? 2 : 1);
      const rDiff = rank(a) - rank(b);
      if (rDiff !== 0) return rDiff;
      if (a.isDaily !== b.isDaily) return a.isDaily ? 1 : -1;
      return b.ratio - a.ratio;
    });
  }

  function buildQuestCard(q) {
    const card = makeEl('article', 'quest-card');
    card.setAttribute('data-quest-id', q.id);

    const icon = makeEl('div', 'station-icon');
    icon.innerHTML = getQuestIconSvg(q);

    const body = makeEl('div', 'quest-body');
    const titleEl = makeEl('div', 'quest-title', q.title);
    const metaEl = makeEl('div', 'quest-meta', q.category + ' · Ödül: +' + format.formatMoney(q.reward, { compact: true }));
    const track = makeEl('div', 'quest-track');
    const fill = makeEl('div', 'quest-fill');
    track.appendChild(fill);
    const progText = makeEl('div', 'quest-progress-text', '0 / 1');

    body.appendChild(titleEl);
    body.appendChild(metaEl);
    body.appendChild(track);
    body.appendChild(progText);

    const btn = makeEl('button', 'claim-btn');
    btn.type = 'button';
    btn.setAttribute('data-claim-quest', q.id);
    const btnMain = makeEl('span', 'claim-btn-main', '');
    const btnSub = makeEl('span', 'claim-btn-reward', '');
    btn.appendChild(btnMain);
    btn.appendChild(btnSub);

    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      if (typeof handlers.onClaimQuest === 'function') {
        handlers.onClaimQuest(q.id);
      }
    });

    card.appendChild(icon);
    card.appendChild(body);
    card.appendChild(btn);

    return { id: q.id, card, titleEl, metaEl, fill, progText, btn, btnMain, btnSub };
  }

  function rebuildQuestsDOM(sorted, structKey) {
    if (!els.questsContainer) return;
    els.questsContainer.innerHTML = '';

    const summary = makeEl('div', 'quest-summary');
    const summaryLeft = makeEl('span', '', 'Zincir & Günlük Görevler');
    const summaryRight = makeEl('span', 'level-pill', '0 hazır');
    summaryRight.style.flexShrink = '0';
    summaryRight.style.whiteSpace = 'nowrap';
    summary.appendChild(summaryLeft);
    summary.appendChild(summaryRight);
    els.questsContainer.appendChild(summary);

    const stack = makeEl('div', 'card-stack');
    const cardsById = Object.create(null);
    for (let i = 0; i < sorted.length; i++) {
      const ref = buildQuestCard(sorted[i]);
      cardsById[ref.id] = ref;
      stack.appendChild(ref.card);
    }
    els.questsContainer.appendChild(stack);

    questRefs = { summaryRight, cardsById };
    questsStructKey = structKey;
  }

  function patchQuests(snapshot) {
    const views = snapshot.questViews || [];
    let claimableCount = 0;
    for (let i = 0; i < views.length; i++) {
      if (views[i].claimable) claimableCount++;
    }

    if (els.badgeQuests) {
      els.badgeQuests.hidden = claimableCount <= 0;
      setText(els.badgeQuests, claimableCount > 9 ? '9+' : String(claimableCount));
    }

    if (activeTab !== 'quests' && questRefs) {
      return;
    }

    const sorted = sortQuestViews(views);
    const structKey = sorted
      .map((q) => q.id + ':' + (q.claimable ? 'C' : q.completed ? 'D' : 'P'))
      .join('|');

    if (!questRefs || questsStructKey !== structKey) {
      rebuildQuestsDOM(sorted, structKey);
    }

    if (questRefs.summaryRight) {
      setText(questRefs.summaryRight, claimableCount > 0 ? claimableCount + ' ödül hazır' : 'Aktif: ' + sorted.filter((q) => !q.completed).length);
      questRefs.summaryRight.style.color = claimableCount > 0 ? 'var(--text-positive)' : 'var(--amber-bright)';
      questRefs.summaryRight.style.borderColor = claimableCount > 0 ? 'var(--cta-claim)' : 'rgba(100, 123, 168, 0.45)';
    }

    for (let i = 0; i < sorted.length; i++) {
      const q = sorted[i];
      const ref = questRefs.cardsById[q.id];
      if (!ref) continue;

      ref.card.classList.toggle('is-claimable', q.claimable);
      ref.card.classList.toggle('is-completed', q.completed);

      setText(ref.titleEl, q.title);
      setText(ref.metaEl, q.category + ' · Ödül: +' + format.formatMoney(q.reward, { compact: true }));
      ref.fill.style.width = (q.ratio * 100).toFixed(1) + '%';

      const pStr = format.formatNumber(Math.min(q.progress, q.target), { compact: q.target >= 1e5 });
      const tStr = format.formatNumber(q.target, { compact: q.target >= 1e5 });
      setText(ref.progText, pStr + ' / ' + tStr);

      if (q.claimable) {
        ref.btn.disabled = false;
        setText(ref.btnMain, 'Ödülü Al');
        setText(ref.btnSub, '+' + format.formatMoney(q.reward, { compact: true }));
      } else if (q.completed) {
        ref.btn.disabled = true;
        if (ref.btnMain.getAttribute('data-state') !== 'done') {
          ref.btnMain.setAttribute('data-state', 'done');
          ref.btnMain.innerHTML = '<span style="display:inline-flex;align-items:center;gap:4px;">' + SVG_ICONS.check + 'Alındı</span>';
        }
        setText(ref.btnSub, '');
      } else {
        ref.btn.disabled = true;
        if (ref.btnMain.getAttribute('data-state') === 'done') {
          ref.btnMain.removeAttribute('data-state');
        }
        setText(ref.btnMain, pStr + ' / ' + tStr);
        setText(ref.btnSub, '+' + format.formatMoney(q.reward, { compact: true }));
      }
    }
  }

  /* ================= Branches / Prestige Tab ================= */

  function rebuildBranchesDOM(branchIndex) {
    if (!els.branchesContainer) return;
    els.branchesContainer.innerHTML = '';

    const hero = makeEl('div', 'branch-hero');
    const label = makeEl('div', 'branch-hero-label', 'MEVCUT ŞUBE');
    const nameEl = makeEl('div', 'branch-hero-name', '');
    const multEl = makeEl('div', 'branch-hero-mult', '');

    const track = makeEl('div', 'milestone-track');
    const fill = makeEl('div', 'milestone-fill');
    track.appendChild(fill);

    const progText = makeEl('div', 'branch-progress-text', '');

    const compare = makeEl('div', 'prestige-compare');
    const resetBox = makeEl('div', 'prestige-box');
    resetBox.innerHTML = '<strong>Sıfırlanacaklar</strong><span>Nakit para, tezgâh seviyeleri, çalışanlar, yükseltmeler ve dekor.</span>';
    const keepBox = makeEl('div', 'prestige-box');
    keepBox.innerHTML = '<strong>Korunacaklar</strong><span>Kalıcı Şube Çarpanı, toplam kazanç, görevler ve ayarlar.</span>';
    compare.appendChild(resetBox);
    compare.appendChild(keepBox);

    const ctaBtn = makeEl('button', 'prestige-cta', 'Yeni Şube Aç');
    ctaBtn.id = 'btn-prestige-open';
    ctaBtn.type = 'button';
    ctaBtn.addEventListener('click', () => {
      if (ctaBtn.disabled) return;
      if (typeof handlers.onOpenPrestige === 'function') {
        handlers.onOpenPrestige();
      }
    });

    hero.appendChild(label);
    hero.appendChild(nameEl);
    hero.appendChild(multEl);
    hero.appendChild(track);
    hero.appendChild(progText);
    hero.appendChild(compare);
    hero.appendChild(ctaBtn);
    els.branchesContainer.appendChild(hero);

    const divider = makeEl('div', 'section-divider', 'İSTANBUL ŞUBELERİ');
    els.branchesContainer.appendChild(divider);

    const list = makeEl('div', 'card-stack');
    const listIndices = [0, 1, 2, 3, 4, 5, 6, 7];
    if (branchIndex >= 7) {
      if (branchIndex >= 8) {
        listIndices.push(branchIndex);
      }
      listIndices.push(branchIndex + 1);
    }

    const items = [];
    for (let i = 0; i < listIndices.length; i++) {
      const idx = listIndices[i];
      const bCfg = config.getBranchConfig(idx);
      const item = makeEl('article', 'branch-item');
      item.setAttribute('data-branch-index', String(idx));
      if (idx === branchIndex) item.classList.add('is-current');
      else if (idx < branchIndex) item.classList.add('is-unlocked');

      const icon = makeEl('div', 'station-icon');
      icon.innerHTML = SVG_ICONS.branch;

      const body = makeEl('div', 'station-body');
      const bName = makeEl('div', 'branch-item-name', bCfg.name + (idx < 8 ? ' Fırını' : ''));
      const subText = idx < BRANCH_SUBTITLES.length ? BRANCH_SUBTITLES[idx] : bCfg.theme;
      const bDesc = makeEl('div', 'branch-item-desc', subText);
      body.appendChild(bName);
      body.appendChild(bDesc);

      const badge = makeEl('span', 'branch-item-badge', formatMult(bCfg.mult));
      if (idx < branchIndex) {
        badge.style.color = 'var(--text-positive)';
      }

      item.appendChild(icon);
      item.appendChild(body);
      item.appendChild(badge);
      list.appendChild(item);
      items.push({ idx, item, badge, bCfg });
    }

    els.branchesContainer.appendChild(list);

    branchRefs = { nameEl, multEl, fill, progText, ctaBtn, items };
    branchesStructKey = String(branchIndex);
  }

  function patchBranches(snapshot) {
    const { state, prestige } = snapshot;
    const currentIdx = Math.max(0, Math.floor(state.branchIndex || 0));
    const currentBranch = config.getBranchConfig(currentIdx);
    const nextBranch = prestige.nextBranch;

    if (els.badgeBranches) {
      els.badgeBranches.hidden = !prestige.ready;
    }
    if (els.hudBranch) {
      els.hudBranch.classList.toggle('is-ready', prestige.ready);
    }
    if (els.hudBranchDot) {
      els.hudBranchDot.hidden = !prestige.ready;
    }

    if (activeTab !== 'branches' && branchRefs) {
      return;
    }

    if (!branchRefs || branchesStructKey !== String(currentIdx)) {
      rebuildBranchesDOM(currentIdx);
    }

    setText(branchRefs.nameEl, currentBranch.name + (currentIdx < 8 ? ' Fırını' : ''));
    setText(
      branchRefs.multEl,
      'Kalıcı Çarpan: ' + formatMult(currentBranch.mult) + ' → ' + formatMult(nextBranch.mult)
    );
    branchRefs.fill.style.width = (prestige.ratio * 100).toFixed(1) + '%';

    const earnedTxt = format.formatMoney(prestige.runEarned, { compact: true });
    const threshTxt = format.formatMoney(prestige.threshold, { compact: true });
    if (prestige.ready) {
      setText(branchRefs.progText, earnedTxt + ' / ' + threshTxt + ' · ' + nextBranch.name + ' açılmaya hazır!');
      branchRefs.ctaBtn.disabled = false;
      setText(branchRefs.ctaBtn, 'Yeni Şube Aç (' + nextBranch.name + ')');
    } else {
      const missing = Math.max(0, prestige.threshold - prestige.runEarned);
      setText(branchRefs.progText, 'Bu şube kazancı: ' + earnedTxt + ' / ' + threshTxt);
      branchRefs.ctaBtn.disabled = true;
      setText(branchRefs.ctaBtn, format.formatMoney(missing, { compact: true }) + ' daha kazan');
    }
  }

  /* ================= HUD ================= */

  function patchHud(snapshot) {
    const { state, stats } = snapshot;
    const branchCfg = config.getBranchConfig(state.branchIndex || 0);

    setText(els.hudMoney, format.formatMoney(state.cash, { compact: true }));
    if (stats.effectiveAutoIPS > 0) {
      setText(els.hudRate, '+' + format.formatMoney(stats.effectiveAutoIPS, { compact: true }) + '/sn');
    } else {
      setText(els.hudRate, 'Dokunarak başla!');
    }
    setText(els.hudBranchText, branchCfg.name);

    const isMuted = Boolean(state.settings && state.settings.soundMuted);
    if (els.btnMute) {
      els.btnMute.classList.toggle('is-muted', isMuted);
      els.btnMute.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
      els.btnMute.setAttribute('aria-label', isMuted ? 'Sesi aç' : 'Sesi kapat');
    }
    if (els.btnSettingsSound) {
      els.btnSettingsSound.setAttribute('aria-pressed', isMuted ? 'false' : 'true');
      setText(els.btnSettingsSound, isMuted ? 'Kapalı' : 'Açık');
    }
  }

  /* ================= Tabs ================= */

  function setActiveTab(tabId) {
    const valid = TAB_IDS.indexOf(tabId) >= 0 ? tabId : 'stations';
    activeTab = valid;

    for (let i = 0; i < TAB_IDS.length; i++) {
      const id = TAB_IDS[i];
      const tabBtn = els.tabs[id];
      const panel = els.panels[id];
      const isActive = id === valid;
      if (tabBtn) {
        tabBtn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      }
      if (panel) {
        panel.hidden = !isActive;
      }
    }

    if (els.panelScroll) {
      els.panelScroll.scrollTop = 0;
    }

    if (lastSnapshot) {
      if (valid === 'stations') patchStations(lastSnapshot);
      else if (valid === 'upgrades') patchUpgrades(lastSnapshot);
      else if (valid === 'quests') patchQuests(lastSnapshot);
      else if (valid === 'branches') patchBranches(lastSnapshot);
    }
  }

  function getActiveTab() {
    return activeTab;
  }

  /* ================= Modals ================= */

  function openModal(backdropEl, focusTarget) {
    if (!backdropEl) return;
    if (document.activeElement && typeof document.activeElement.focus === 'function') {
      lastFocusedEl = document.activeElement;
    }
    backdropEl.hidden = false;
    if (focusTarget && typeof focusTarget.focus === 'function') {
      setTimeout(() => focusTarget.focus(), 20);
    }
  }

  function closeModal(backdropEl) {
    if (!backdropEl) return;
    backdropEl.hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      try {
        lastFocusedEl.focus();
      } catch (_) {}
      lastFocusedEl = null;
    }
  }

  function showOfflineModal(pendingOffline) {
    if (!els.modalOffline || !pendingOffline) return;
    const amtStr = format.formatMoney(pendingOffline.amount);
    const durStr = format.formatDuration(pendingOffline.cappedSec || pendingOffline.elapsedSec);
    setText(els.offlineMessage, 'Sen yokken dükkân ' + amtStr + ' kazandı!');
    setText(els.offlineAmount, amtStr);
    setText(
      els.offlineDuration,
      durStr + ' uzaktaydın' + (pendingOffline.isCapped ? ' (8 sa sınırı)' : '') + ' · Verimlilik: %75'
    );
    if (els.offlineCapNote) {
      els.offlineCapNote.textContent = pendingOffline.isCapped
        ? 'Çevrimdışı kazanç en fazla 8 saat sınırı ile hesaplanır.'
        : 'Dükkân sen yokken %75 verimle çalışmaya devam etti.';
    }
    openModal(els.modalOffline, els.btnClaimOffline);
  }

  function hideOfflineModal() {
    closeModal(els.modalOffline);
  }

  function showPrestigeModal(info) {
    if (!els.modalPrestige || !info) return;
    const prevName = info.prevBranch.name;
    const nextName = info.nextBranch.name;
    setText(els.prestigeRoute, prevName + ' → ' + nextName);
    setText(
      els.prestigeMultChange,
      'Kalıcı Şube Çarpanı: ' + formatMult(info.prevBranch.mult) + ' → ' + formatMult(info.nextBranch.mult)
    );
    openModal(els.modalPrestige, els.btnPrestigeCancel);
  }

  function hidePrestigeModal() {
    closeModal(els.modalPrestige);
  }

  function populateSettingsStats(statsInfo) {
    if (!els.settingsStats || !statsInfo) return;
    const s = statsInfo.state;
    const st = s.stats || {};
    const cells = [
      { label: 'Toplam Kazanç', val: format.formatMoney(s.lifetimeEarned, { compact: true }) },
      { label: 'Toplam Satış', val: format.formatNumber(st.lifetimeSales || 0, { compact: true }) },
      { label: 'Çay Sayısı', val: format.formatNumber(st.lifetimeTeaSold || 0, { compact: true }) },
      { label: 'Altın Simit / Olay', val: format.formatNumber(st.lifetimeEventsCaught || 0) },
      { label: 'Açılan Şube', val: String((s.branchIndex || 0) + 1) },
      { label: 'Prestij Sayısı', val: String(s.totalPrestiges || 0) },
    ];

    els.settingsStats.innerHTML = '';
    for (let i = 0; i < cells.length; i++) {
      const cell = makeEl('div', 'stat-cell');
      cell.appendChild(makeEl('div', 'stat-cell-label', cells[i].label));
      cell.appendChild(makeEl('div', 'stat-cell-val', cells[i].val));
      els.settingsStats.appendChild(cell);
    }

    const isMuted = Boolean(s.settings && s.settings.soundMuted);
    if (els.btnSettingsSound) {
      els.btnSettingsSound.setAttribute('aria-pressed', isMuted ? 'false' : 'true');
      setText(els.btnSettingsSound, isMuted ? 'Kapalı' : 'Açık');
    }
    setText(els.settingsLastSaved, formatLastSaved(statsInfo.lastSavedAt));
  }

  function showSettingsModal(statsInfo) {
    if (!els.modalSettings) return;
    if (els.resetConfirmBox) els.resetConfirmBox.hidden = true;
    if (els.btnResetInit) els.btnResetInit.hidden = false;
    populateSettingsStats(statsInfo);
    openModal(els.modalSettings, els.btnSettingsClose);
  }

  function updateSettingsSavedAt(tsMs) {
    setText(els.settingsLastSaved, formatLastSaved(tsMs));
  }

  function hideSettingsModal() {
    if (els.resetConfirmBox) els.resetConfirmBox.hidden = true;
    if (els.btnResetInit) els.btnResetInit.hidden = false;
    closeModal(els.modalSettings);
  }

  /* ================= Toast & Announcer ================= */

  function showToast(message) {
    if (!els.toastRegion || !message) return;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    els.toastRegion.innerHTML = '';
    const toast = makeEl('div', 'toast', message);
    els.toastRegion.appendChild(toast);
    toastTimer = setTimeout(() => {
      if (els.toastRegion) els.toastRegion.innerHTML = '';
      toastTimer = null;
    }, 2400);
  }

  function announce(message) {
    if (!els.srAnnouncer || !message) return;
    els.srAnnouncer.textContent = '';
    setTimeout(() => {
      if (els.srAnnouncer) els.srAnnouncer.textContent = message;
    }, 30);
  }

  function flashStationCard(stationId) {
    const ref = stationRefs[stationId];
    if (!ref || !ref.card) return;
    if (ref.flashTimer) clearTimeout(ref.flashTimer);
    ref.card.classList.remove('is-milestone-flash');
    void ref.card.offsetWidth;
    ref.card.classList.add('is-milestone-flash');
    ref.flashTimer = setTimeout(() => {
      ref.card.classList.remove('is-milestone-flash');
      ref.flashTimer = null;
    }, 450);
  }

  /* ================= Render Entrypoints ================= */

  function renderAll(snapshot) {
    if (!snapshot) return;
    lastSnapshot = snapshot;
    lastThrottledAt = performance.now ? performance.now() : Date.now();
    patchHud(snapshot);
    patchStations(snapshot);
    patchUpgrades(snapshot);
    patchQuests(snapshot);
    patchBranches(snapshot);
  }

  function renderThrottled(snapshot) {
    if (!snapshot) return;
    lastSnapshot = snapshot;
    const now = performance.now ? performance.now() : Date.now();
    if (now - lastThrottledAt < 95) return;
    lastThrottledAt = now;
    patchHud(snapshot);
    patchStations(snapshot);
    patchUpgrades(snapshot);
    patchQuests(snapshot);
    patchBranches(snapshot);
  }

  /* ================= Init & Event Binding ================= */

  function init(opts) {
    handlers = opts || {};

    els = {
      hudMoney: document.getElementById('hud-money'),
      hudRate: document.getElementById('hud-rate'),
      hudBranch: document.getElementById('hud-branch'),
      hudBranchText: document.getElementById('hud-branch-text'),
      hudBranchDot: document.getElementById('hud-branch-dot'),
      btnMute: document.getElementById('btn-mute'),
      btnSettings: document.getElementById('btn-settings'),
      panelScroll: document.getElementById('panel-scroll'),
      stationsList: document.getElementById('stations-list'),
      staffList: document.getElementById('staff-list'),
      upgradesContainer: document.getElementById('upgrades-container'),
      questsContainer: document.getElementById('quests-container'),
      branchesContainer: document.getElementById('branches-container'),
      bulkBtns: [
        document.getElementById('bulk-1'),
        document.getElementById('bulk-10'),
        document.getElementById('bulk-max'),
      ].filter(Boolean),
      tabs: {
        stations: document.getElementById('tab-stations'),
        upgrades: document.getElementById('tab-upgrades'),
        quests: document.getElementById('tab-quests'),
        branches: document.getElementById('tab-branches'),
      },
      panels: {
        stations: document.getElementById('panel-stations'),
        upgrades: document.getElementById('panel-upgrades'),
        quests: document.getElementById('panel-quests'),
        branches: document.getElementById('panel-branches'),
      },
      badgeStations: document.getElementById('badge-stations'),
      badgeUpgrades: document.getElementById('badge-upgrades'),
      badgeQuests: document.getElementById('badge-quests'),
      badgeBranches: document.getElementById('badge-branches'),
      modalOffline: document.getElementById('modal-offline'),
      offlineMessage: document.getElementById('offline-message'),
      offlineAmount: document.getElementById('offline-amount'),
      offlineDuration: document.getElementById('offline-duration'),
      offlineCapNote: document.getElementById('offline-cap-note'),
      btnClaimOffline: document.getElementById('btn-claim-offline'),
      modalSettings: document.getElementById('modal-settings'),
      btnSettingsClose: document.getElementById('btn-settings-close'),
      btnSettingsSound: document.getElementById('btn-settings-sound'),
      settingsLastSaved: document.getElementById('settings-last-saved'),
      btnSaveNow: document.getElementById('btn-save-now'),
      settingsStats: document.getElementById('settings-stats'),
      btnResetInit: document.getElementById('btn-reset-init'),
      resetConfirmBox: document.getElementById('reset-confirm-box'),
      btnResetConfirm: document.getElementById('btn-reset-confirm'),
      btnResetCancel: document.getElementById('btn-reset-cancel'),
      modalPrestige: document.getElementById('modal-prestige'),
      btnPrestigeClose: document.getElementById('btn-prestige-close'),
      prestigeRoute: document.getElementById('prestige-route'),
      prestigeMultChange: document.getElementById('prestige-mult-change'),
      btnPrestigeConfirm: document.getElementById('btn-prestige-confirm'),
      btnPrestigeCancel: document.getElementById('btn-prestige-cancel'),
      toastRegion: document.getElementById('toast-region'),
      srAnnouncer: document.getElementById('sr-announcer'),
    };

    buildStationsDOM();

    // HUD controls (click only)
    if (els.hudBranch) {
      els.hudBranch.addEventListener('click', () => {
        setActiveTab('branches');
        if (typeof handlers.onTabChange === 'function') handlers.onTabChange('branches');
      });
    }
    if (els.btnMute) {
      els.btnMute.addEventListener('click', () => {
        if (typeof handlers.onToggleMute === 'function') handlers.onToggleMute();
      });
    }
    if (els.btnSettings) {
      els.btnSettings.addEventListener('click', () => {
        if (typeof handlers.onOpenSettings === 'function') handlers.onOpenSettings();
      });
    }

    // Bulk buy buttons (click only)
    for (let i = 0; i < els.bulkBtns.length; i++) {
      const btn = els.bulkBtns[i];
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-mode');
        if (typeof handlers.onBuyMode === 'function') handlers.onBuyMode(mode);
      });
    }

    // Bottom navigation tabs (click only)
    for (let i = 0; i < TAB_IDS.length; i++) {
      const id = TAB_IDS[i];
      const tabBtn = els.tabs[id];
      if (!tabBtn) continue;
      tabBtn.addEventListener('click', () => {
        if (activeTab === id) return;
        setActiveTab(id);
        if (typeof handlers.onTabChange === 'function') handlers.onTabChange(id);
      });
    }

    // Offline modal
    if (els.btnClaimOffline) {
      els.btnClaimOffline.addEventListener('click', () => {
        if (typeof handlers.onClaimOffline === 'function') handlers.onClaimOffline();
      });
    }

    // Settings modal
    if (els.btnSettingsClose) {
      els.btnSettingsClose.addEventListener('click', () => hideSettingsModal());
    }
    if (els.modalSettings) {
      els.modalSettings.addEventListener('click', (e) => {
        if (e.target === els.modalSettings) hideSettingsModal();
      });
    }
    if (els.btnSettingsSound) {
      els.btnSettingsSound.addEventListener('click', () => {
        if (typeof handlers.onToggleMute === 'function') handlers.onToggleMute();
      });
    }
    if (els.btnSaveNow) {
      els.btnSaveNow.addEventListener('click', () => {
        if (typeof handlers.onSaveNow === 'function') handlers.onSaveNow();
      });
    }
    if (els.btnResetInit) {
      els.btnResetInit.addEventListener('click', () => {
        els.btnResetInit.hidden = true;
        if (els.resetConfirmBox) els.resetConfirmBox.hidden = false;
      });
    }
    if (els.btnResetCancel) {
      els.btnResetCancel.addEventListener('click', () => {
        if (els.resetConfirmBox) els.resetConfirmBox.hidden = true;
        if (els.btnResetInit) els.btnResetInit.hidden = false;
      });
    }
    if (els.btnResetConfirm) {
      els.btnResetConfirm.addEventListener('click', () => {
        if (typeof handlers.onConfirmReset === 'function') handlers.onConfirmReset();
      });
    }

    // Prestige modal
    if (els.btnPrestigeClose) {
      els.btnPrestigeClose.addEventListener('click', () => hidePrestigeModal());
    }
    if (els.btnPrestigeCancel) {
      els.btnPrestigeCancel.addEventListener('click', () => hidePrestigeModal());
    }
    if (els.modalPrestige) {
      els.modalPrestige.addEventListener('click', (e) => {
        if (e.target === els.modalPrestige) hidePrestigeModal();
      });
    }
    if (els.btnPrestigeConfirm) {
      els.btnPrestigeConfirm.addEventListener('click', () => {
        if (typeof handlers.onConfirmPrestige === 'function') handlers.onConfirmPrestige();
      });
    }

    // Escape closes active dismissible modal
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (els.modalSettings && !els.modalSettings.hidden) {
        hideSettingsModal();
      } else if (els.modalPrestige && !els.modalPrestige.hidden) {
        hidePrestigeModal();
      }
    });
  }

  Firin.ui = Object.freeze({
    init,
    renderAll,
    renderThrottled,
    setActiveTab,
    getActiveTab,
    showOfflineModal,
    hideOfflineModal,
    showPrestigeModal,
    hidePrestigeModal,
    showSettingsModal,
    updateSettingsSavedAt,
    hideSettingsModal,
    showToast,
    announce,
    flashStationCard,
  });
})();
