(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const format = Firin.format;
  const economy = Firin.economy;
  const stateMod = Firin.state;

  let activeTab = 'stations';
  let handlers = {};
  let resetArmed = false;
  const els = {};

  let stationKey = '';
  let tableKey = '';
  let staffKey = '';

  const q = (id) => document.getElementById(id);

  function showToast(msg, isWarn) {
    const region = els.toastRegion;
    if (!region) return;
    region.innerHTML = '';
    const t = document.createElement('div');
    t.className = 'toast' + (isWarn ? ' warn' : '');
    t.textContent = msg;
    region.appendChild(t);
    setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); }, 2100);
  }

  function setActiveTab(tab) {
    activeTab = tab;
    Object.keys(els.panes).forEach((k) => { els.panes[k].hidden = k !== tab; });
    els.navBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.tab === tab));
    if (els.tabPanel) els.tabPanel.scrollTop = 0;
  }

  function setBadge(el, count) {
    if (!el) return;
    el.hidden = count <= 0;
    if (count > 0) el.textContent = String(count);
  }

  function renderHud(state, stats, seatedCount, totalSeats, activeEv) {
    els.hudMoney.textContent = format.formatMoney(state.cash);
    els.hudMoney.classList.toggle('is-debt', state.cash < 0);
    els.btnBranchModal.textContent = `${stats.branch.name} · Rapor ▾`;
    els.hudClock.textContent = `Gün ${state.day} · ${format.formatClock(state.dayTimeSec)}`;
    els.hudRep.textContent = `★ ${format.formatStars(state.reputation)}`;
    els.btnMute.setAttribute('aria-pressed', state.settings.soundMuted ? 'true' : 'false');
    els.phasePill.textContent = stats.phase.shortLabel;
    els.seatPill.textContent = `Masa: ${seatedCount}/${totalSeats}`;

    if (activeEv) {
      els.eventBanner.hidden = false;
      let txt = `${activeEv.title} · ${Math.ceil(activeEv.remainingSec)} sn`;
      if (activeEv.id === 'big_order') {
        const parts = [];
        if (activeEv.targetSimit > 0) parts.push(`Simit ${activeEv.doneSimit}/${activeEv.targetSimit}`);
        parts.push(`Çay ${activeEv.doneCay}/${activeEv.targetCay}`);
        txt = `Büyük Sipariş (${parts.join(', ')}) · ${Math.ceil(activeEv.remainingSec)} sn`;
      } else if (activeEv.id === 'zabita') {
        txt = `Zabıta Denetimi! Dokun · ${Math.ceil(activeEv.remainingSec)} sn`;
      }
      els.eventBannerText.textContent = txt;
      els.eventBanner.classList.toggle('is-clickable', activeEv.id === 'zabita');
      const r = Math.max(0, Math.min(1, activeEv.remainingSec / Math.max(1, activeEv.durationSec)));
      els.eventBannerBar.style.transform = `scaleX(${r.toFixed(3)})`;
    } else {
      els.eventBanner.hidden = true;
    }

    const hot = config.STATIONS.filter((s) => s.hasHeat && state.levels[s.id] > 0 && state.heat[s.id] >= 78).length;
    const dirty = config.TABLES.filter((t) => state.tables[t.id].unlocked && state.tables[t.id].dirty).length;
    const lowStock = config.MATERIALS.filter((m) => state.stock[m.id] <= 8).length;
    const tired = config.STAFF.filter((p) => state.staff[p.id].hired && !state.staff[p.id].resting && state.staff[p.id].fatigue >= 80).length;
    setBadge(els.badges.stations, hot);
    setBadge(els.badges.tables, dirty);
    setBadge(els.badges.stock, lowStock);
    setBadge(els.badges.staff, tired);
  }

  /* ================= TAB 1: TEZGÂH ================= */
  function buildStations(state, stats) {
    const pane = els.panes.stations;
    pane.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'section-header';
    head.innerHTML = `<span class="section-title">Tezgâh &amp; Fırın</span><span class="section-hint">Gider: ${format.formatMoney(stats.dailyExpenses.total)}/gece</span>`;
    pane.appendChild(head);

    if (stats.powerOutage) {
      const b = document.createElement('div');
      b.className = 'info-banner is-danger';
      b.textContent = 'Elektrik kesildi! Sadece Çay Ocağı çalışıyor.';
      pane.appendChild(b);
    }

    config.STATIONS.forEach((cfg) => {
      const st = stats.stations[cfg.id];
      const card = document.createElement('div');
      card.className = 'card' + (st.level <= 0 ? ' is-locked' : '');
      card.dataset.station = cfg.id;
      const recipe = cfg.recipes.map((r) => config.MATERIAL_MAP[r.mat].shortName).join(' + ');

      card.innerHTML = `
        <div class="card-top">
          <div class="card-info">
            <div class="card-title-row">
              <span class="card-title">${cfg.name}</span>
              ${st.level > 0 ? `<span class="pill gold">Sv. ${st.level}</span>` : ''}
              <span class="pill" data-role="status"></span>
            </div>
            <div class="card-meta" data-role="meta">${format.formatMoney(st.salePrice)} · Vitrin: ${st.displayStock} ad · ${recipe}</div>
          </div>
          <button type="button" class="btn-action" data-role="buy">
            <span>${st.level === 0 ? 'Aç' : 'Yükselt'}</span>
            <span>${format.formatMoney(st.upgradeCost)}</span>
          </button>
        </div>
      `;
      card.querySelector('[data-role="buy"]').addEventListener('click', () => handlers.onBuyStation(cfg.id));

      if (st.level > 0) {
        const pRow = document.createElement('div');
        pRow.className = 'control-row';
        pRow.innerHTML = `
          <span class="control-label">Fiyat</span>
          <input type="range" class="price-slider" min="${cfg.minPrice}" max="${cfg.maxPrice}" step="1" value="${state.prices[cfg.id]}">
          <span class="price-val tabular" data-role="pv">${format.formatMoney(state.prices[cfg.id])}</span>
        `;
        const slider = pRow.querySelector('input');
        const pv = pRow.querySelector('[data-role="pv"]');
        slider.addEventListener('input', () => {
          pv.textContent = format.formatMoney(Number(slider.value));
          handlers.onSetPrice(cfg.id, Number(slider.value));
        });
        card.appendChild(pRow);

        if (cfg.hasHeat) {
          const hRow = document.createElement('div');
          hRow.className = 'control-row';
          hRow.innerHTML = `
            <span class="control-label" data-role="hl">Isı 30°</span>
            <div class="gauge-wrap"><div class="gauge-fill heat-safe" data-role="hf"></div></div>
            <button type="button" class="btn-action cool" style="min-height:28px;padding:3px 9px;font-size:11px;">Soğut</button>
          `;
          hRow.querySelector('button').addEventListener('click', () => handlers.onCoolStation(cfg.id));
          card.appendChild(hRow);
        }
      }
      pane.appendChild(card);
    });
  }

  function updateStations(state, stats) {
    const k = config.STATIONS.map((s) => state.levels[s.id]).join(',') + '|' + (stats.powerOutage ? 1 : 0);
    if (k !== stationKey) { stationKey = k; buildStations(state, stats); }

    config.STATIONS.forEach((cfg) => {
      const st = stats.stations[cfg.id];
      const card = els.panes.stations.querySelector(`.card[data-station="${cfg.id}"]`);
      if (!card) return;
      card.querySelector('[data-role="buy"]').disabled = state.cash < st.upgradeCost;
      const meta = card.querySelector('[data-role="meta"]');
      const recipe = cfg.recipes.map((r) => config.MATERIAL_MAP[r.mat].shortName).join(' + ');
      meta.textContent = `${format.formatMoney(st.salePrice)} · Vitrin: ${st.displayStock} ad · ${recipe}`;

      const status = card.querySelector('[data-role="status"]');
      if (st.level <= 0) { status.hidden = true; }
      else if (st.blockedByPower) { status.hidden = false; status.className = 'pill red'; status.textContent = 'Kesinti'; }
      else if (!st.hasStock) { status.hidden = false; status.className = 'pill red'; status.textContent = 'Stok Bitti'; }
      else if (cfg.hasHeat && st.heat >= 78) { status.hidden = false; status.className = 'pill red'; status.textContent = 'Çok Sıcak!'; }
      else { status.hidden = false; status.className = 'pill green'; status.textContent = 'Hazır'; }

      card.classList.toggle('is-warning', st.level > 0 && (!st.hasStock || st.heat >= 78 || st.blockedByPower));
      const hl = card.querySelector('[data-role="hl"]');
      const hf = card.querySelector('[data-role="hf"]');
      if (hl && hf) {
        const h = Math.round(st.heat);
        hl.textContent = `Isı ${h}°`;
        hf.style.width = `${Math.max(5, Math.min(100, h))}%`;
        hf.className = 'gauge-fill ' + (h >= 75 ? 'heat-warn' : 'heat-safe');
      }
    });
  }

  /* ================= TAB 2: MASALAR & DEKOR ================= */
  function buildTables(state) {
    const pane = els.panes.tables;
    pane.innerHTML = '';

    // 1. Dirty tables quick alert banner
    const dirtyBanner = document.createElement('div');
    dirtyBanner.dataset.role = 'dirty-banner';
    pane.appendChild(dirtyBanner);

    // 2. Furniture tier upgrade card
    const curTier = config.FURNITURE_TIERS[Math.min(state.furnitureTier - 1, config.FURNITURE_TIERS.length - 1)];
    const nextTier = config.FURNITURE_TIERS[state.furnitureTier];
    const fCard = document.createElement('div');
    fCard.className = 'card';
    fCard.innerHTML = `
      <div class="card-top">
        <div class="card-info">
          <div class="card-title-row">
            <span class="card-title">Mobilya: ${curTier.name}</span>
            <span class="pill gold">Sv. ${curTier.tier}/3</span>
          </div>
          <div class="card-meta">${nextTier ? `Sonraki: ${nextTier.name} — ${nextTier.desc}` : 'Tüm masalar en lüks seviyede!'}</div>
        </div>
        ${nextTier ? `<button type="button" class="btn-action" data-role="ft-btn"><span>Yükselt</span><span>${format.formatMoney(nextTier.cost)}</span></button>` : ''}
      </div>
    `;
    const ftBtn = fCard.querySelector('[data-role="ft-btn"]');
    if (ftBtn) ftBtn.addEventListener('click', () => handlers.onUpgradeFurniture());
    pane.appendChild(fCard);

    // 3. Tables list
    const tHead = document.createElement('div');
    tHead.className = 'section-header';
    tHead.innerHTML = `<span class="section-title">Masalar &amp; Localar</span><span class="section-hint">Kirli masaya dokun → Topla</span>`;
    pane.appendChild(tHead);

    config.TABLES.forEach((tCfg) => {
      const ts = state.tables[tCfg.id];
      const card = document.createElement('div');
      card.className = 'card' + (!ts.unlocked ? ' is-locked' : '');
      card.dataset.table = tCfg.id;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-info">
            <div class="card-title-row">
              <span class="card-title">${tCfg.name}</span>
              <span class="pill blue">${tCfg.seats} kişi</span>
              <span class="pill" data-role="t-status"></span>
            </div>
            <div class="card-meta">${tCfg.desc}</div>
          </div>
          ${!ts.unlocked
            ? `<button type="button" class="btn-action" data-role="t-buy"><span>Aç</span><span>${format.formatMoney(tCfg.cost)}</span></button>`
            : `<button type="button" class="btn-action secondary" data-role="t-clean" hidden>Temizle</button>`}
        </div>
      `;
      const buyBtn = card.querySelector('[data-role="t-buy"]');
      if (buyBtn) buyBtn.addEventListener('click', () => handlers.onBuyTable(tCfg.id));
      const cleanBtn = card.querySelector('[data-role="t-clean"]');
      if (cleanBtn) cleanBtn.addEventListener('click', () => handlers.onCleanTable(tCfg.id));
      pane.appendChild(card);
    });

    // 4. Comfort & Atmosphere Decor Upgrades
    const dHead = document.createElement('div');
    dHead.className = 'section-header';
    dHead.innerHTML = `<span class="section-title">Konfor &amp; Atmosfer</span>`;
    pane.appendChild(dHead);

    config.DECOR_UPGRADES.forEach((d) => {
      const owned = Boolean(state.decor[d.id]);
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.decor = d.id;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-info">
            <div class="card-title-row">
              <span class="card-title">${d.name}</span>
              ${owned ? '<span class="pill green">Kuruldu</span>' : ''}
            </div>
            <div class="card-meta">${d.desc}</div>
          </div>
          ${!owned ? `<button type="button" class="btn-action" data-role="d-buy"><span>Kur</span><span>${format.formatMoney(d.cost)}</span></button>` : ''}
        </div>
      `;
      const btn = card.querySelector('[data-role="d-buy"]');
      if (btn) btn.addEventListener('click', () => handlers.onBuyDecor(d.id));
      pane.appendChild(card);
    });
  }

  function updateTables(state) {
    const k = `${state.furnitureTier}|${config.TABLES.map((t) => (state.tables[t.id].unlocked ? 1 : 0)).join('')}|${Object.keys(state.decor).sort().join(',')}`;
    if (k !== tableKey) { tableKey = k; buildTables(state); }

    const dirtyCount = config.TABLES.filter((t) => state.tables[t.id].unlocked && state.tables[t.id].dirty).length;
    const db = els.panes.tables.querySelector('[data-role="dirty-banner"]');
    if (db) {
      db.className = dirtyCount > 0 ? 'info-banner is-danger' : 'info-banner';
      db.textContent = dirtyCount > 0
        ? `${dirtyCount} masa kirli! Sahnede masaya veya aşağıdan "Temizle"ye dokun.`
        : 'Tüm açık masalar temiz ve müşterilere hazır.';
    }

    const nextTier = config.FURNITURE_TIERS[state.furnitureTier];
    const ftBtn = els.panes.tables.querySelector('[data-role="ft-btn"]');
    if (ftBtn && nextTier) ftBtn.disabled = state.cash < nextTier.cost;

    config.TABLES.forEach((tCfg) => {
      const ts = state.tables[tCfg.id];
      const card = els.panes.tables.querySelector(`.card[data-table="${tCfg.id}"]`);
      if (!card) return;
      const buyBtn = card.querySelector('[data-role="t-buy"]');
      if (buyBtn) buyBtn.disabled = state.cash < tCfg.cost;
      const cleanBtn = card.querySelector('[data-role="t-clean"]');
      if (cleanBtn) cleanBtn.hidden = !ts.dirty;
      const st = card.querySelector('[data-role="t-status"]');
      if (st) {
        if (!ts.unlocked) { st.hidden = true; }
        else if (ts.dirty) { st.hidden = false; st.className = 'pill red'; st.textContent = 'Kirli!'; }
        else { st.hidden = false; st.className = 'pill green'; st.textContent = 'Hazır'; }
      }
      card.classList.toggle('is-warning', ts.unlocked && ts.dirty);
    });

    config.DECOR_UPGRADES.forEach((d) => {
      const btn = els.panes.tables.querySelector(`.card[data-decor="${d.id}"] [data-role="d-buy"]`);
      if (btn) btn.disabled = state.cash < d.cost;
    });
  }

  /* ================= TAB 3: STOK (TOPTANCI) ================= */
  function buildStock(state) {
    const pane = els.panes.stock;
    pane.innerHTML = '';
    const banner = document.createElement('div');
    banner.dataset.role = 'stock-banner';
    pane.appendChild(banner);

    config.MATERIALS.forEach((m) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.mat = m.id;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-info">
            <div class="card-title-row">
              <span class="card-title">${m.name}</span>
              <span class="pill" data-role="trend"></span>
            </div>
            <div class="card-meta" data-role="sm"></div>
          </div>
          <span class="pill gold tabular" data-role="up"></span>
        </div>
        <div class="control-row" style="border-top:0;padding-top:0;">
          <div class="gauge-wrap"><div class="gauge-fill stock" data-role="sf"></div></div>
        </div>
        <div class="btn-group">
          <button type="button" class="btn-action secondary" data-qty="10">+10</button>
          <button type="button" class="btn-action secondary" data-qty="25">+25</button>
          <button type="button" class="btn-action" data-qty="fill">Doldur</button>
        </div>
      `;
      card.querySelectorAll('button[data-qty]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const maxCap = economy.getMaxStock(state, m.id);
          const cur = state.stock[m.id] || 0;
          const qty = btn.dataset.qty === 'fill' ? Math.max(0, maxCap - cur) : Number(btn.dataset.qty);
          handlers.onBuyStock(m.id, qty);
        });
      });
      pane.appendChild(card);
    });
  }

  function updateStock(state, stats) {
    if (!els.panes.stock.querySelector('.card[data-mat]')) buildStock(state);
    const sb = els.panes.stock.querySelector('[data-role="stock-banner"]');
    if (sb) {
      const disc = stats.phase.id === 'sakin';
      sb.className = 'info-banner' + (disc ? ' is-discount' : '');
      sb.textContent = disc
        ? '23:00–02:00 Toptan İndirimi! Ucuzken vitrini doldur.'
        : 'Stok biterse cam vitrin boşalır ve müşteriler bekler.';
    }
    config.MATERIALS.forEach((m) => {
      const card = els.panes.stock.querySelector(`.card[data-mat="${m.id}"]`);
      if (!card) return;
      const maxCap = economy.getMaxStock(state, m.id);
      const cur = state.stock[m.id] || 0;
      const price = state.wholesalePrices[m.id] || m.basePrice;
      const trend = state.wholesaleTrends[m.id];

      card.querySelector('[data-role="sm"]').textContent = `Stok: ${cur} / ${maxCap}`;
      card.querySelector('[data-role="up"]').textContent = `${price}₺ / ad`;
      const tr = card.querySelector('[data-role="trend"]');
      tr.className = trend === 'down' ? 'pill green' : trend === 'up' ? 'pill red' : 'pill';
      tr.textContent = trend === 'down' ? '↓ Ucuz' : trend === 'up' ? '↑ Pahalı' : 'Normal';

      const sf = card.querySelector('[data-role="sf"]');
      sf.style.width = `${Math.max(0, Math.min(100, (cur / Math.max(1, maxCap)) * 100))}%`;
      sf.className = 'gauge-fill ' + (cur <= 8 ? 'stock-low' : 'stock');
      card.classList.toggle('is-warning', cur <= 8);

      card.querySelectorAll('button[data-qty]').forEach((btn) => {
        const space = Math.max(0, maxCap - cur);
        const qty = btn.dataset.qty === 'fill' ? space : Math.min(space, Number(btn.dataset.qty));
        const cost = Math.round(qty * price);
        btn.disabled = qty <= 0 || state.cash < cost;
        btn.innerHTML = qty > 0
          ? `<span>${btn.dataset.qty === 'fill' ? `Doldur (${qty})` : `+${qty}`}</span><span>${format.formatMoney(cost)}</span>`
          : `<span>Dolu</span><span>—</span>`;
      });
    });
  }

  /* ================= TAB 4: EKİP ================= */
  function buildStaff(state, stats) {
    const pane = els.panes.staff;
    pane.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'section-header';
    head.innerHTML = `<span class="section-title">Vardiya Ekibi</span><span class="section-hint" data-role="ws">Maaş: ${format.formatMoney(stats.dailyExpenses.wages)}/gece</span>`;
    pane.appendChild(head);

    config.STAFF.forEach((p) => {
      const s = state.staff[p.id];
      const card = document.createElement('div');
      card.className = 'card' + (!s.hired ? ' is-locked' : '');
      card.dataset.staff = p.id;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-info">
            <div class="card-title-row">
              <span class="card-title">${p.name}</span>
              <span class="pill blue">${p.role}</span>
            </div>
            <div class="card-meta">${p.desc}</div>
            <div class="card-meta" style="color:#fde68a;margin-top:3px;">Günlük maaş: ${format.formatMoney(p.dailyWage)}</div>
          </div>
          <button type="button" class="btn-action ${s.hired ? 'secondary' : ''}" data-role="s-btn">
            ${s.hired ? (s.resting ? 'Çağır' : 'Mola Ver') : `<span>İşe Al</span><span>${format.formatMoney(p.hireCost)}</span>`}
          </button>
        </div>
        ${s.hired ? `<div class="control-row"><span class="control-label" data-role="fl">Yorgunluk 0%</span><div class="gauge-wrap"><div class="gauge-fill fatigue" data-role="ff"></div></div></div>` : ''}
      `;
      card.querySelector('[data-role="s-btn"]').addEventListener('click', () => {
        if (!s.hired) handlers.onHireStaff(p.id);
        else handlers.onToggleRest(p.id);
      });
      pane.appendChild(card);
    });
  }

  function updateStaff(state, stats) {
    const k = config.STAFF.map((p) => (state.staff[p.id].hired ? (state.staff[p.id].resting ? 'R' : 'W') : '0')).join('');
    if (k !== staffKey) { staffKey = k; buildStaff(state, stats); }
    const ws = els.panes.staff.querySelector('[data-role="ws"]');
    if (ws) ws.textContent = `Maaş: ${format.formatMoney(stats.dailyExpenses.wages)}/gece`;

    config.STAFF.forEach((p) => {
      const s = state.staff[p.id];
      const card = els.panes.staff.querySelector(`.card[data-staff="${p.id}"]`);
      if (!card) return;
      if (!s.hired) card.querySelector('[data-role="s-btn"]').disabled = state.cash < p.hireCost;
      const fl = card.querySelector('[data-role="fl"]');
      const ff = card.querySelector('[data-role="ff"]');
      if (fl && ff) {
        const pct = Math.round(s.fatigue || 0);
        fl.textContent = s.resting ? `Molada · ${pct}%` : `Yorgunluk ${pct}%`;
        ff.style.width = `${Math.max(4, Math.min(100, pct))}%`;
        card.classList.toggle('is-warning', !s.resting && pct >= 80);
      }
    });
  }

  /* ================= MODALS ================= */
  function showBranchModal(state, stats) {
    const check = stateMod.canPrestige(state);
    const questsHtml = config.QUESTS.filter((qu) => !state.claimedQuests[qu.id]).slice(0, 4).map((qu) => {
      const val = stateMod.getQuestMetric(state, qu.metric);
      const ready = val >= qu.target;
      return `
        <div class="card" style="padding:8px 10px;">
          <div class="card-top">
            <div class="card-info">
              <div class="card-title" style="font-size:13px;">${qu.title}</div>
              <div class="card-meta">${qu.desc} (${Math.min(val, qu.target)}/${qu.target}) · +${format.formatMoney(qu.reward)}</div>
            </div>
            <button type="button" class="btn-action claim" data-claim-quest="${qu.id}" style="min-height:32px;padding:4px 9px;" ${ready ? '' : 'disabled'}>${ready ? 'Al!' : '…'}</button>
          </div>
        </div>
      `;
    }).join('');

    els.branchModalBody.innerHTML = `
      <div class="stats-grid">
        <div class="stat-box"><div class="stat-label">Bugün Ciro</div><div class="stat-value tabular">${format.formatMoney(state.today.revenue)}</div></div>
        <div class="stat-box"><div class="stat-label">Giderler (Gece Sonu)</div><div class="stat-value tabular">${format.formatMoney(stats.dailyExpenses.total)}</div></div>
        <div class="stat-box"><div class="stat-label">Oturan / Paket</div><div class="stat-value tabular">${state.today.dineIn} / ${state.today.takeaway}</div></div>
        <div class="stat-box"><div class="stat-label">Bahşiş / Yanan</div><div class="stat-value tabular">${format.formatMoney(state.today.tips)} / ${state.today.burnedCount}</div></div>
      </div>
      ${questsHtml ? `<div class="section-title" style="margin-top:4px;">Görevler</div>${questsHtml}` : ''}
      <div class="section-title" style="margin-top:4px;">Yeni Şube (Prestij)</div>
      <div class="card" style="padding:9px 10px;">
        ${check.maxReached
          ? `<div class="card-title">İstiklal Ana Şube</div><div class="card-meta">Tüm şubeler açık!</div>`
          : `<div class="card-top">
               <div class="card-info">
                 <div class="card-title">→ ${check.nextBranch.name} (${check.nextBranch.difficulty})</div>
                 <div class="card-meta">${check.nextBranch.profile} · Kira: ${format.formatMoney(check.nextBranch.baseRent)}</div>
                 <div class="card-meta">İlerleme: ${format.formatMoney(state.runEarned)} / ${format.formatMoney(check.required)}</div>
               </div>
               <button type="button" class="btn-action" id="btn-prestige-go" ${check.ready ? '' : 'disabled'}>Taşın</button>
             </div>`}
      </div>
    `;

    els.branchModalBody.querySelectorAll('[data-claim-quest]').forEach((btn) => {
      btn.addEventListener('click', () => handlers.onClaimQuest(btn.dataset.claimQuest));
    });
    const pBtn = els.branchModalBody.querySelector('#btn-prestige-go');
    if (pBtn) pBtn.addEventListener('click', () => handlers.onPrestige());
    els.modalBranch.hidden = false;
  }

  function showDayReportModal(report) {
    els.dayModalTitle.textContent =
      report.status === 'bankrupt' ? `İflas · Gün ${report.day}` :
      report.status === 'debt_warning' ? `Borç Uyarısı · Gün ${report.day}` :
      `Gün ${report.day} Bitti (06:00)`;
    els.btnDayContinue.textContent =
      report.status === 'bankrupt' ? 'Günü Tekrar Başlat (360₺)' : `Gün ${report.day + 1}'e Başla (20:00)`;

    els.dayModalBody.innerHTML = `
      <div class="report-row"><span>Servis (Masa ${report.dineIn} · Paket ${report.takeaway})</span><span class="pos">+${format.formatMoney(report.revenue)}</span></div>
      <div class="report-row"><span>Hammadde Harcaması</span><span class="neg">-${format.formatMoney(report.stockSpent)}</span></div>
      <div class="report-row"><span>Yanan Ürünler (${report.burnedCount})</span><span class="neg">-${format.formatMoney(report.burnedLoss)}</span></div>
      <div class="report-row"><span>Kira</span><span class="neg">-${format.formatMoney(report.rent)}</span></div>
      <div class="report-row"><span>Elektrik &amp; Doğalgaz</span><span class="neg">-${format.formatMoney(report.energy)}</span></div>
      <div class="report-row"><span>Personel Maaşları</span><span class="neg">-${format.formatMoney(report.wages)}</span></div>
      <div class="report-row total"><span>Kasa Durumu</span><span class="${report.cashAfter >= 0 ? 'pos' : 'neg'}">${format.formatMoney(report.cashAfter)}</span></div>
      <div class="card-meta" style="text-align:center;">Sinirlenip giden: ${report.angryLeft} · İtibar: ★ ${format.formatStars(report.reputation)}</div>
    `;
    els.modalDay.hidden = false;
  }

  function render(state, stats, seatedCount, totalSeats, activeEv) {
    renderHud(state, stats, seatedCount, totalSeats, activeEv);
    if (activeTab === 'stations') updateStations(state, stats);
    else if (activeTab === 'tables') updateTables(state);
    else if (activeTab === 'stock') updateStock(state, stats);
    else if (activeTab === 'staff') updateStaff(state, stats);
  }

  function init(opts) {
    handlers = opts || {};
    els.hudMoney = q('hud-money');
    els.btnBranchModal = q('btn-branch-modal');
    els.hudClock = q('hud-clock');
    els.hudRep = q('hud-rep');
    els.phasePill = q('phase-pill');
    els.seatPill = q('seat-pill');
    els.eventBanner = q('event-banner');
    els.eventBannerText = q('event-banner-text');
    els.eventBannerBar = q('event-banner-bar');
    els.btnMute = q('btn-mute');
    els.btnSettings = q('btn-settings');
    els.tabPanel = q('tab-panel');
    els.panes = {
      stations: q('pane-stations'),
      tables: q('pane-tables'),
      stock: q('pane-stock'),
      staff: q('pane-staff'),
    };
    els.badges = {
      stations: q('badge-stations'),
      tables: q('badge-tables'),
      stock: q('badge-stock'),
      staff: q('badge-staff'),
    };
    els.navBtns = Array.from(document.querySelectorAll('.nav-btn[data-tab]'));
    els.modalDay = q('modal-day');
    els.dayModalTitle = q('day-modal-title');
    els.dayModalBody = q('day-modal-body');
    els.btnDayContinue = q('btn-day-continue');
    els.modalBranch = q('modal-branch');
    els.branchModalBody = q('branch-modal-body');
    els.btnBranchClose = q('btn-branch-close');
    els.modalZabita = q('modal-zabita');
    els.btnZabitaClean = q('btn-zabita-clean');
    els.btnZabitaRisk = q('btn-zabita-risk');
    els.modalSettings = q('modal-settings');
    els.settingsStatus = q('settings-status');
    els.btnTogglePause = q('btn-toggle-pause');
    els.btnResetArm = q('btn-reset-arm');
    els.btnResetConfirm = q('btn-reset-confirm');
    els.btnSettingsClose = q('btn-settings-close');
    els.toastRegion = q('toast-region');

    els.navBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveTab(btn.dataset.tab);
        handlers.onTabChange && handlers.onTabChange(btn.dataset.tab);
      });
    });
    els.btnMute.addEventListener('click', () => handlers.onToggleMute && handlers.onToggleMute());
    els.btnSettings.addEventListener('click', () => handlers.onOpenSettings && handlers.onOpenSettings());
    els.btnBranchModal.addEventListener('click', () => handlers.onOpenBranchModal && handlers.onOpenBranchModal());
    els.btnBranchClose.addEventListener('click', () => { els.modalBranch.hidden = true; });
    els.eventBanner.addEventListener('click', () => handlers.onEventClick && handlers.onEventClick());
    els.btnDayContinue.addEventListener('click', () => handlers.onDayContinue && handlers.onDayContinue());
    els.btnZabitaClean.addEventListener('click', () => handlers.onZabitaChoice && handlers.onZabitaChoice('clean'));
    els.btnZabitaRisk.addEventListener('click', () => handlers.onZabitaChoice && handlers.onZabitaChoice('risk'));
    els.btnTogglePause.addEventListener('click', () => handlers.onTogglePause && handlers.onTogglePause());
    els.btnSettingsClose.addEventListener('click', () => { els.modalSettings.hidden = true; });
    els.btnResetArm.addEventListener('click', () => {
      resetArmed = true;
      els.btnResetArm.hidden = true;
      els.btnResetConfirm.hidden = false;
    });
    els.btnResetConfirm.addEventListener('click', () => {
      if (resetArmed && handlers.onReset) handlers.onReset();
    });
  }

  Firin.ui = Object.freeze({
    init,
    render,
    setActiveTab,
    forceRebuild: () => { stationKey = ''; tableKey = ''; staffKey = ''; },
    showToast,
    showBranchModal,
    hideBranchModal: () => { els.modalBranch.hidden = true; },
    showDayReportModal,
    hideDayReportModal: () => { els.modalDay.hidden = true; },
    showZabitaModal: () => { els.modalZabita.hidden = false; },
    hideZabitaModal: () => { els.modalZabita.hidden = true; },
    showSettingsModal: (paused) => {
      resetArmed = false;
      els.btnResetArm.hidden = false;
      els.btnResetConfirm.hidden = true;
      els.btnTogglePause.textContent = paused ? 'Oyunu Sürdür' : 'Oyunu Duraklat';
      els.settingsStatus.textContent = paused ? 'Oyun duraklatıldı.' : 'Oyun çalışıyor. Otomatik kayıt aktif (v3).';
      els.modalSettings.hidden = false;
    },
    hideSettingsModal: () => { els.modalSettings.hidden = true; },
  });
})();
