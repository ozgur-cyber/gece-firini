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
  let stationStructKey = '';
  let staffStructKey = '';
  let shopStructKey = '';

  function q(id) {
    return document.getElementById(id);
  }

  function showToast(msg, isWarn) {
    const region = els.toastRegion;
    if (!region) return;
    // Asla birden fazla toast üst üste binmesin: mevcut toast'u değiştir
    region.innerHTML = '';
    const t = document.createElement('div');
    t.className = 'toast' + (isWarn ? ' warn' : '');
    t.textContent = msg;
    region.appendChild(t);
    setTimeout(() => {
      if (t.parentNode) t.parentNode.removeChild(t);
    }, 2200);
  }

  function setActiveTab(tab) {
    activeTab = tab;
    Object.keys(els.panes).forEach((k) => {
      els.panes[k].hidden = k !== tab;
    });
    els.navBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === tab);
    });
    if (els.tabPanel) els.tabPanel.scrollTop = 0;
  }

  function setBadge(el, count) {
    if (!el) return;
    if (count > 0) {
      el.hidden = false;
      el.textContent = String(count);
    } else {
      el.hidden = true;
    }
  }

  function renderHudAndBadges(state, stats) {
    els.hudMoney.textContent = format.formatMoney(state.cash);
    els.hudMoney.classList.toggle('is-debt', state.cash < 0);
    els.hudBranch.textContent = stats.branch.name + (state.debtDays > 0 ? ' · BORÇ' : '');
    els.hudClock.textContent = `Gün ${state.day} · ${format.formatClock(state.dayTimeSec)}`;
    els.hudRep.textContent = `★ ${format.formatStars(state.reputation)}`;
    els.btnMute.setAttribute('aria-pressed', state.settings.soundMuted ? 'true' : 'false');
    els.btnMute.setAttribute('aria-label', state.settings.soundMuted ? 'Sesi aç' : 'Sesi kapat');
    if (els.phasePill) {
      els.phasePill.textContent = stats.phase.shortLabel;
    }

    // Tab alert badges
    let hotCount = 0;
    config.STATIONS.forEach((s) => {
      if (s.hasHeat && (state.levels[s.id] || 0) > 0 && (state.heat[s.id] || 0) >= 78) hotCount++;
    });
    let lowStockCount = 0;
    config.MATERIALS.forEach((m) => {
      if ((state.stock[m.id] || 0) <= 8) lowStockCount++;
    });
    let tiredStaffCount = 0;
    config.STAFF.forEach((p) => {
      const s = state.staff[p.id];
      if (s && s.hired && !s.resting && (s.fatigue || 0) >= 80) tiredStaffCount++;
    });
    let shopBadge = 0;
    config.QUESTS.forEach((qu) => {
      if (!state.claimedQuests[qu.id] && stateMod.getQuestMetric(state, qu.metric) >= qu.target) shopBadge++;
    });
    if (stateMod.canPrestige(state).ready) shopBadge++;

    setBadge(els.badges.stations, hotCount);
    setBadge(els.badges.stock, lowStockCount);
    setBadge(els.badges.staff, tiredStaffCount);
    setBadge(els.badges.shop, shopBadge);
  }

  /* ================= TAB 1: TEZGÂH ================= */
  function buildStationsPane(state, stats) {
    const pane = els.panes.stations;
    pane.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'section-header';
    header.innerHTML = `
      <span class="section-title">Tezgâh &amp; Fırınlar</span>
      <span class="section-hint">Tahmini gider: ${format.formatMoney(stats.dailyExpenses.total)}/gece</span>
    `;
    pane.appendChild(header);

    if (stats.powerOutage) {
      const b = document.createElement('div');
      b.className = 'info-banner is-danger';
      b.textContent = 'Elektrik kesildi! Sadece Çay Ocağı ve hazır/soğuk ürünler çalışıyor.';
      pane.appendChild(b);
    }

    config.STATIONS.forEach((cfg) => {
      const st = stats.stations[cfg.id];
      const card = document.createElement('div');
      card.className = 'card' + (st.level <= 0 ? ' is-locked' : '');
      card.dataset.station = cfg.id;

      const recipeText = cfg.recipes
        .map((r) => config.MATERIAL_MAP[r.mat].shortName)
        .join(' + ');

      const top = document.createElement('div');
      top.className = 'card-top';

      const info = document.createElement('div');
      info.className = 'card-info';
      const titleRow = document.createElement('div');
      titleRow.className = 'card-title-row';
      titleRow.innerHTML = `<span class="card-title">${cfg.name}</span>`;
      if (st.level > 0) {
        titleRow.innerHTML += `<span class="pill gold">Sv. ${st.level}</span>`;
      }
      const statusPill = document.createElement('span');
      statusPill.className = 'pill';
      statusPill.dataset.role = 'status';
      titleRow.appendChild(statusPill);
      info.appendChild(titleRow);

      const meta = document.createElement('div');
      meta.className = 'card-meta';
      meta.dataset.role = 'meta';
      meta.textContent = st.unlockedByUpgrade
        ? `${format.formatMoney(st.salePrice)} · ${st.cycleSec.toFixed(1)} sn · Stok: ${recipeText}`
        : `Açmak için Dükkân sekmesinden ekipmanı al`;
      info.appendChild(meta);
      top.appendChild(info);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-action';
      btn.dataset.role = 'buy';
      if (!st.unlockedByUpgrade) {
        btn.disabled = true;
        btn.textContent = 'Kilitli';
      } else {
        btn.innerHTML = `<span>${st.level === 0 ? 'Aç' : 'Yükselt'}</span><span>${format.formatMoney(st.upgradeCost)}</span>`;
        btn.addEventListener('click', () => handlers.onBuyStation && handlers.onBuyStation(cfg.id));
      }
      top.appendChild(btn);
      card.appendChild(top);

      if (st.level > 0) {
        // Satış Fiyatı sürgüsü
        const priceRow = document.createElement('div');
        priceRow.className = 'control-row';
        const lbl = document.createElement('span');
        lbl.className = 'control-label';
        lbl.textContent = 'Fiyat';
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'price-slider';
        slider.min = String(cfg.minPrice);
        slider.max = String(cfg.maxPrice);
        slider.step = '1';
        slider.value = String(state.prices[cfg.id] || cfg.basePrice);
        const val = document.createElement('span');
        val.className = 'price-val tabular';
        val.dataset.role = 'price-val';
        val.textContent = format.formatMoney(state.prices[cfg.id] || cfg.basePrice);
        slider.addEventListener('input', () => {
          const p = Number(slider.value);
          val.textContent = format.formatMoney(p);
          if (handlers.onSetPrice) handlers.onSetPrice(cfg.id, p);
        });
        priceRow.appendChild(lbl);
        priceRow.appendChild(slider);
        priceRow.appendChild(val);
        card.appendChild(priceRow);

        // Isı göstergesi & soğutma butonu (sıcak fırınlar)
        if (cfg.hasHeat) {
          const heatRow = document.createElement('div');
          heatRow.className = 'control-row';
          const hLbl = document.createElement('span');
          hLbl.className = 'control-label';
          hLbl.dataset.role = 'heat-lbl';
          hLbl.textContent = `Isı ${Math.round(state.heat[cfg.id] || 0)}°`;

          const gw = document.createElement('div');
          gw.className = 'gauge-wrap';
          const gf = document.createElement('div');
          gf.className = 'gauge-fill heat-safe';
          gf.dataset.role = 'heat-fill';
          gw.appendChild(gf);

          const coolBtn = document.createElement('button');
          coolBtn.type = 'button';
          coolBtn.className = 'btn-action cool';
          coolBtn.style.minHeight = '30px';
          coolBtn.style.padding = '4px 9px';
          coolBtn.style.fontSize = '11px';
          coolBtn.textContent = 'Soğut';
          coolBtn.addEventListener('click', () => handlers.onCoolStation && handlers.onCoolStation(cfg.id));

          heatRow.appendChild(hLbl);
          heatRow.appendChild(gw);
          heatRow.appendChild(coolBtn);
          card.appendChild(heatRow);
        }
      }

      pane.appendChild(card);
    });
  }

  function updateStationsPane(state, stats) {
    const key =
      config.STATIONS.map((s) => `${state.levels[s.id] || 0}:${state.upgrades[s.requiresUpgrade] ? 1 : 0}`).join('|') +
      '|' +
      (stats.powerOutage ? '1' : '0');
    if (key !== stationStructKey) {
      stationStructKey = key;
      buildStationsPane(state, stats);
    }

    const cards = els.panes.stations.querySelectorAll('.card[data-station]');
    cards.forEach((card) => {
      const id = card.dataset.station;
      const st = stats.stations[id];
      if (!st) return;

      const buyBtn = card.querySelector('[data-role="buy"]');
      if (buyBtn && st.unlockedByUpgrade) {
        buyBtn.disabled = state.cash < st.upgradeCost;
      }

      const status = card.querySelector('[data-role="status"]');
      if (status) {
        if (st.level <= 0) {
          status.hidden = true;
        } else if (st.blockedByPower) {
          status.hidden = false;
          status.className = 'pill red';
          status.textContent = 'Elektrik Yok';
        } else if (!st.hasStock) {
          status.hidden = false;
          status.className = 'pill red';
          status.textContent = 'Stok Bitti';
        } else if (st.cfg.hasHeat && st.heat >= 78) {
          status.hidden = false;
          status.className = 'pill red';
          status.textContent = 'Çok Sıcak!';
        } else {
          status.hidden = false;
          status.className = 'pill green';
          status.textContent = 'Çalışıyor';
        }
      }

      card.classList.toggle('is-warning', st.level > 0 && (!st.hasStock || st.heat >= 78 || st.blockedByPower));

      const meta = card.querySelector('[data-role="meta"]');
      if (meta && st.unlockedByUpgrade) {
        const recipeText = st.cfg.recipes
          .map((r) => config.MATERIAL_MAP[r.mat].shortName)
          .join(' + ');
        meta.textContent = `${format.formatMoney(st.salePrice)} · ${st.cycleSec.toFixed(1)} sn · Stok: ${recipeText}`;
      }

      const hLbl = card.querySelector('[data-role="heat-lbl"]');
      const hFill = card.querySelector('[data-role="heat-fill"]');
      if (hLbl && hFill) {
        const h = Math.round(state.heat[id] || 0);
        hLbl.textContent = `Isı ${h}°`;
        hFill.style.width = `${Math.max(5, Math.min(100, h))}%`;
        hFill.className = 'gauge-fill ' + (h >= 75 ? 'heat-warn' : 'heat-safe');
      }
    });
  }

  /* ================= TAB 2: STOK (TOPTANCI) ================= */
  function buildStockPane(state, stats) {
    const pane = els.panes.stock;
    pane.innerHTML = '';

    const isDiscount = stats.phase.id === 'sakin';
    const banner = document.createElement('div');
    banner.className = 'info-banner' + (isDiscount ? ' is-discount' : '');
    banner.innerHTML = isDiscount
      ? `<span>23:00–02:00 Toptan İndirimi!</span><span>Ucuzken stokla</span>`
      : `<span>Toptancı fiyatları gün içinde dalgalanır</span><span>23:00 indirim</span>`;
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
            <div class="card-meta" data-role="stock-meta"></div>
          </div>
          <span class="pill gold tabular" data-role="unit-price"></span>
        </div>
        <div class="control-row" style="border-top:0;padding-top:0;">
          <div class="gauge-wrap"><div class="gauge-fill stock" data-role="stock-fill"></div></div>
        </div>
        <div class="btn-group">
          <button type="button" class="btn-action secondary" data-qty="10">+10 Al</button>
          <button type="button" class="btn-action secondary" data-qty="25">+25 Al</button>
          <button type="button" class="btn-action" data-qty="fill">Doldur</button>
        </div>
      `;

      card.querySelectorAll('button[data-qty]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.qty;
          const maxCap = economy.getMaxStock(state, m.id);
          const cur = state.stock[m.id] || 0;
          const qty = mode === 'fill' ? Math.max(0, maxCap - cur) : Number(mode);
          if (handlers.onBuyStock) handlers.onBuyStock(m.id, qty);
        });
      });

      pane.appendChild(card);
    });
  }

  function updateStockPane(state, stats) {
    if (!els.panes.stock.querySelector('.card[data-mat]')) {
      buildStockPane(state, stats);
    }
    const banner = els.panes.stock.querySelector('.info-banner');
    if (banner) {
      const isDiscount = stats.phase.id === 'sakin';
      banner.className = 'info-banner' + (isDiscount ? ' is-discount' : '');
      banner.innerHTML = isDiscount
        ? `<span>23:00–02:00 Toptan İndirimi!</span><span>Ucuzken stokla</span>`
        : `<span>Toptancı fiyatları gün içinde dalgalanır</span><span>23:00 indirim</span>`;
    }

    config.MATERIALS.forEach((m) => {
      const card = els.panes.stock.querySelector(`.card[data-mat="${m.id}"]`);
      if (!card) return;
      const maxCap = economy.getMaxStock(state, m.id);
      const cur = state.stock[m.id] || 0;
      const price = state.wholesalePrices[m.id] || m.basePrice;
      const trend = state.wholesaleTrends[m.id] || 'flat';

      const meta = card.querySelector('[data-role="stock-meta"]');
      if (meta) meta.textContent = `Stok: ${cur} / ${maxCap} porsiyon`;

      const unitEl = card.querySelector('[data-role="unit-price"]');
      if (unitEl) unitEl.textContent = `${price}₺ / ad`;

      const trendEl = card.querySelector('[data-role="trend"]');
      if (trendEl) {
        if (trend === 'down') {
          trendEl.className = 'pill green';
          trendEl.textContent = '↓ Ucuz';
        } else if (trend === 'up') {
          trendEl.className = 'pill red';
          trendEl.textContent = '↑ Pahalı';
        } else {
          trendEl.className = 'pill';
          trendEl.textContent = 'Normal';
        }
      }

      const fill = card.querySelector('[data-role="stock-fill"]');
      if (fill) {
        const pct = Math.max(0, Math.min(100, (cur / Math.max(1, maxCap)) * 100));
        fill.style.width = `${pct}%`;
        fill.className = 'gauge-fill ' + (cur <= 8 ? 'stock-low' : 'stock');
      }

      card.classList.toggle('is-warning', cur <= 8);

      card.querySelectorAll('button[data-qty]').forEach((btn) => {
        const mode = btn.dataset.qty;
        const space = Math.max(0, maxCap - cur);
        const qty = mode === 'fill' ? space : Math.min(space, Number(mode));
        const cost = Math.round(qty * price);
        btn.disabled = qty <= 0 || state.cash < cost;
        btn.innerHTML =
          mode === 'fill'
            ? `<span>Doldur (${qty})</span><span>${qty > 0 ? format.formatMoney(cost) : 'Dolu'}</span>`
            : `<span>+${qty || Number(mode)}</span><span>${qty > 0 ? format.formatMoney(cost) : 'Dolu'}</span>`;
      });
    });
  }

  /* ================= TAB 3: EKİP ================= */
  function buildStaffPane(state, stats) {
    const pane = els.panes.staff;
    pane.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'section-header';
    header.innerHTML = `
      <span class="section-title">Vardiya Ekibi</span>
      <span class="section-hint" data-role="wage-sum">Maaş: ${format.formatMoney(stats.dailyExpenses.wages)}/gece</span>
    `;
    pane.appendChild(header);

    config.STAFF.forEach((p) => {
      const s = state.staff[p.id];
      const card = document.createElement('div');
      card.className = 'card' + (!s.hired ? ' is-locked' : '');
      card.dataset.staff = p.id;

      const top = document.createElement('div');
      top.className = 'card-top';
      top.innerHTML = `
        <div class="card-info">
          <div class="card-title-row">
            <span class="card-title">${p.name}</span>
            <span class="pill blue">${p.role}</span>
          </div>
          <div class="card-meta">${p.desc}</div>
          <div class="card-meta" style="margin-top:4px;color:#fde68a;">Günlük maaş: ${format.formatMoney(p.dailyWage)}</div>
        </div>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-action' + (s.hired ? ' secondary' : '');
      btn.dataset.role = 'staff-btn';
      if (!s.hired) {
        btn.innerHTML = `<span>İşe Al</span><span>${format.formatMoney(p.hireCost)}</span>`;
        btn.addEventListener('click', () => handlers.onHireStaff && handlers.onHireStaff(p.id));
      } else {
        btn.textContent = s.resting ? 'Göreve Çağır' : 'Mola Ver';
        btn.addEventListener('click', () => handlers.onToggleRest && handlers.onToggleRest(p.id));
      }
      top.appendChild(btn);
      card.appendChild(top);

      if (s.hired) {
        const fRow = document.createElement('div');
        fRow.className = 'control-row';
        fRow.innerHTML = `
          <span class="control-label" data-role="fat-lbl">Yorgunluk 0%</span>
          <div class="gauge-wrap"><div class="gauge-fill fatigue" data-role="fat-fill"></div></div>
        `;
        card.appendChild(fRow);
      }

      pane.appendChild(card);
    });
  }

  function updateStaffPane(state, stats) {
    const key = config.STAFF.map((p) => (state.staff[p.id].hired ? (state.staff[p.id].resting ? 'R' : 'W') : '0')).join('');
    if (key !== staffStructKey) {
      staffStructKey = key;
      buildStaffPane(state, stats);
    }

    const wageSum = els.panes.staff.querySelector('[data-role="wage-sum"]');
    if (wageSum) wageSum.textContent = `Maaş: ${format.formatMoney(stats.dailyExpenses.wages)}/gece`;

    config.STAFF.forEach((p) => {
      const s = state.staff[p.id];
      const card = els.panes.staff.querySelector(`.card[data-staff="${p.id}"]`);
      if (!card) return;
      const btn = card.querySelector('[data-role="staff-btn"]');
      if (btn && !s.hired) btn.disabled = state.cash < p.hireCost;

      const fLbl = card.querySelector('[data-role="fat-lbl"]');
      const fFill = card.querySelector('[data-role="fat-fill"]');
      if (fLbl && fFill) {
        const pct = Math.round(s.fatigue || 0);
        fLbl.textContent = s.resting ? `Molada · ${pct}%` : `Yorgunluk ${pct}%`;
        fFill.style.width = `${Math.max(4, Math.min(100, pct))}%`;
        card.classList.toggle('is-warning', !s.resting && pct >= 80);
      }
    });
  }

  /* ================= TAB 4: DÜKKÂN ================= */
  function buildShopPane(state, stats) {
    const pane = els.panes.shop;
    pane.innerHTML = '';

    // Canlı Özet Kartı
    const sumCard = document.createElement('div');
    sumCard.className = 'card';
    sumCard.innerHTML = `
      <div class="section-title">Bugünkü Durum · ${stats.branch.name}</div>
      <div class="stats-grid">
        <div class="stat-box"><div class="stat-label">Ciro</div><div class="stat-value tabular" data-role="st-rev">0₺</div></div>
        <div class="stat-box"><div class="stat-label">Sabit Giderler</div><div class="stat-value tabular" data-role="st-exp">0₺</div></div>
        <div class="stat-box"><div class="stat-label">İtibar</div><div class="stat-value tabular" data-role="st-rep">★ 3,4</div></div>
        <div class="stat-box"><div class="stat-label">Satış / Yanma</div><div class="stat-value tabular" data-role="st-sb">0 / 0</div></div>
      </div>
    `;
    pane.appendChild(sumCard);

    // Ekipman Yükseltmeleri
    const uHead = document.createElement('div');
    uHead.className = 'section-header';
    uHead.innerHTML = `<span class="section-title">Ekipman Yükseltmeleri</span>`;
    pane.appendChild(uHead);

    config.UPGRADES.forEach((u) => {
      const owned = Boolean(state.upgrades[u.id]);
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.upgrade = u.id;
      const top = document.createElement('div');
      top.className = 'card-top';
      top.innerHTML = `
        <div class="card-info">
          <div class="card-title-row">
            <span class="card-title">${u.name}</span>
            ${owned ? '<span class="pill green">Kuruldu</span>' : ''}
          </div>
          <div class="card-meta">${u.desc}</div>
        </div>
      `;
      if (!owned) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-action';
        btn.dataset.role = 'up-btn';
        btn.innerHTML = `<span>Kur</span><span>${format.formatMoney(u.cost)}</span>`;
        btn.addEventListener('click', () => handlers.onBuyUpgrade && handlers.onBuyUpgrade(u.id));
        top.appendChild(btn);
      }
      card.appendChild(top);
      pane.appendChild(card);
    });

    // Mini Hedefler / Görevler
    const qHead = document.createElement('div');
    qHead.className = 'section-header';
    qHead.innerHTML = `<span class="section-title">Hedefler &amp; Ödüller</span>`;
    pane.appendChild(qHead);

    config.QUESTS.forEach((qu) => {
      if (state.claimedQuests[qu.id]) return;
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.quest = qu.id;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-info">
            <div class="card-title">${qu.title}</div>
            <div class="card-meta">${qu.desc} · Ödül: ${format.formatMoney(qu.reward)}</div>
          </div>
          <button type="button" class="btn-action claim" data-role="q-btn" disabled>Ödül</button>
        </div>
        <div class="control-row" style="border-top:0;padding-top:0;">
          <div class="gauge-wrap"><div class="gauge-fill quest" data-role="q-fill"></div></div>
          <span class="control-label tabular" data-role="q-prog">0/${qu.target}</span>
        </div>
      `;
      card.querySelector('[data-role="q-btn"]').addEventListener('click', () => {
        if (handlers.onClaimQuest) handlers.onClaimQuest(qu.id);
      });
      pane.appendChild(card);
    });

    // Şube / Prestij
    const pHead = document.createElement('div');
    pHead.className = 'section-header';
    pHead.innerHTML = `<span class="section-title">Yeni Şube (Prestij)</span>`;
    pane.appendChild(pHead);

    const check = stateMod.canPrestige(state);
    const pCard = document.createElement('div');
    pCard.className = 'card';
    if (check.maxReached) {
      pCard.innerHTML = `
        <div class="card-title">İstiklal Ana Şube</div>
        <div class="card-meta">Tüm şubeleri açtın! Gece vardiyasının efsanesi oldun.</div>
      `;
    } else {
      const nb = check.nextBranch;
      pCard.innerHTML = `
        <div class="card-top">
          <div class="card-info">
            <div class="card-title-row">
              <span class="card-title">→ ${nb.name}</span>
              <span class="pill gold">${nb.difficulty}</span>
            </div>
            <div class="card-meta">${nb.profile}</div>
            <div class="card-meta" style="margin-top:3px;">Kira: ${format.formatMoney(nb.baseRent)} · Hedef ciro: ${format.formatMoney(check.required)}</div>
          </div>
          <button type="button" class="btn-action" data-role="prestige-btn" disabled>Taşın</button>
        </div>
        <div class="control-row" style="border-top:0;padding-top:0;">
          <div class="gauge-wrap"><div class="gauge-fill" data-role="p-fill"></div></div>
          <span class="control-label tabular" data-role="p-prog"></span>
        </div>
      `;
      pCard.querySelector('[data-role="prestige-btn"]').addEventListener('click', () => {
        if (handlers.onPrestige) handlers.onPrestige();
      });
    }
    pane.appendChild(pCard);
  }

  function updateShopPane(state, stats) {
    const key =
      Object.keys(state.upgrades).sort().join(',') +
      '|' +
      Object.keys(state.claimedQuests).sort().join(',') +
      '|' +
      state.branchIndex;
    if (key !== shopStructKey) {
      shopStructKey = key;
      buildShopPane(state, stats);
    }

    const revEl = els.panes.shop.querySelector('[data-role="st-rev"]');
    const expEl = els.panes.shop.querySelector('[data-role="st-exp"]');
    const repEl = els.panes.shop.querySelector('[data-role="st-rep"]');
    const sbEl = els.panes.shop.querySelector('[data-role="st-sb"]');
    if (revEl) revEl.textContent = format.formatMoney(state.today.revenue);
    if (expEl) expEl.textContent = format.formatMoney(stats.dailyExpenses.total);
    if (repEl) repEl.textContent = `★ ${format.formatStars(state.reputation)}`;
    if (sbEl) sbEl.textContent = `${state.today.sales} / ${state.today.burnedCount}`;

    config.UPGRADES.forEach((u) => {
      const btn = els.panes.shop.querySelector(`.card[data-upgrade="${u.id}"] [data-role="up-btn"]`);
      if (btn) btn.disabled = state.cash < u.cost;
    });

    config.QUESTS.forEach((qu) => {
      const card = els.panes.shop.querySelector(`.card[data-quest="${qu.id}"]`);
      if (!card) return;
      const val = stateMod.getQuestMetric(state, qu.metric);
      const pct = Math.max(0, Math.min(100, (val / qu.target) * 100));
      const fill = card.querySelector('[data-role="q-fill"]');
      const prog = card.querySelector('[data-role="q-prog"]');
      const btn = card.querySelector('[data-role="q-btn"]');
      if (fill) fill.style.width = `${pct}%`;
      if (prog) prog.textContent = `${val >= qu.target ? qu.target : val}/${qu.target}`;
      if (btn) {
        btn.disabled = val < qu.target;
        btn.textContent = val >= qu.target ? 'Al!' : 'Kilitli';
      }
    });

    const check = stateMod.canPrestige(state);
    if (!check.maxReached) {
      const pFill = els.panes.shop.querySelector('[data-role="p-fill"]');
      const pProg = els.panes.shop.querySelector('[data-role="p-prog"]');
      const pBtn = els.panes.shop.querySelector('[data-role="prestige-btn"]');
      if (pFill) pFill.style.width = `${Math.round(check.progress * 100)}%`;
      if (pProg) pProg.textContent = `${format.formatMoney(state.runEarned)} / ${format.formatMoney(check.required)}`;
      if (pBtn) pBtn.disabled = !check.ready;
    }
  }

  function showDayReportModal(report) {
    const title = els.dayModalTitle;
    const body = els.dayModalBody;
    const btn = els.btnDayContinue;

    if (report.status === 'bankrupt') {
      title.textContent = `İflas · Gün ${report.day}`;
      btn.textContent = 'Günü Tekrar Başlat (280₺)';
    } else if (report.status === 'debt_warning') {
      title.textContent = `Borç Uyarısı · Gün ${report.day}`;
      btn.textContent = 'Toparlamaya Çalış (Yeni Gece)';
    } else {
      title.textContent = `Gün ${report.day} Bitti (06:00)`;
      btn.textContent = `Gün ${report.day + 1}'e Başla (20:00)`;
    }

    body.innerHTML = `
      <div class="report-row"><span>Satış Geliri (${report.sales} adet)</span><span class="pos">+${format.formatMoney(report.revenue)}</span></div>
      <div class="report-row"><span>Hammadde Harcaması</span><span class="neg">-${format.formatMoney(report.stockSpent)}</span></div>
      <div class="report-row"><span>Yanan Ürünler (${report.burnedCount})</span><span class="neg">-${format.formatMoney(report.burnedLoss)}</span></div>
      <div class="report-row"><span>Kira</span><span class="neg">-${format.formatMoney(report.rent)}</span></div>
      <div class="report-row"><span>Elektrik &amp; Doğalgaz</span><span class="neg">-${format.formatMoney(report.energy)}</span></div>
      <div class="report-row"><span>Personel Maaşları</span><span class="neg">-${format.formatMoney(report.wages)}</span></div>
      <div class="report-row total"><span>Kasa Durumu</span><span class="${report.cashAfter >= 0 ? 'pos' : 'neg'}">${format.formatMoney(report.cashAfter)}</span></div>
      <div class="card-meta" style="text-align:center;">
        ${
          report.status === 'debt_warning'
            ? 'Kasan eksiye düştü! Bir gece içinde artıya çıkmazsan dükkân iflas eder.'
            : report.status === 'bankrupt'
            ? 'İki gece üst üste borçta kaldın. Bu günü temiz sermaye ile yeniden dene.'
            : `Memnun ayrılan: ${report.happyServed} · Sinirlenip giden: ${report.angryLeft} · İtibar: ★ ${format.formatStars(report.reputation)}`
        }
      </div>
    `;
    els.modalDay.hidden = false;
  }

  function hideDayReportModal() {
    els.modalDay.hidden = true;
  }

  function showZabitaModal() {
    els.modalZabita.hidden = false;
  }

  function hideZabitaModal() {
    els.modalZabita.hidden = true;
  }

  function showSettingsModal(paused) {
    resetArmed = false;
    els.btnResetConfirm.hidden = true;
    els.btnResetArm.hidden = false;
    els.btnTogglePause.textContent = paused ? 'Oyunu Sürdür' : 'Oyunu Duraklat';
    els.settingsStatus.textContent = paused
      ? 'Oyun duraklatıldı. Süre ve müşteri sabrı bekliyor.'
      : 'Oyun çalışıyor. İlerleme otomatik kaydedilir (v2).';
    els.modalSettings.hidden = false;
  }

  function hideSettingsModal() {
    els.modalSettings.hidden = true;
  }

  function render(state, stats) {
    renderHudAndBadges(state, stats);
    if (activeTab === 'stations') updateStationsPane(state, stats);
    else if (activeTab === 'stock') updateStockPane(state, stats);
    else if (activeTab === 'staff') updateStaffPane(state, stats);
    else if (activeTab === 'shop') updateShopPane(state, stats);
  }

  function forceRebuild() {
    stationStructKey = '';
    staffStructKey = '';
    shopStructKey = '';
  }

  function init(opts) {
    handlers = opts || {};
    els.hudMoney = q('hud-money');
    els.hudBranch = q('hud-branch');
    els.hudClock = q('hud-clock');
    els.hudRep = q('hud-rep');
    els.phasePill = q('phase-pill');
    els.btnMute = q('btn-mute');
    els.btnSettings = q('btn-settings');
    els.tabPanel = q('tab-panel');
    els.panes = {
      stations: q('pane-stations'),
      stock: q('pane-stock'),
      staff: q('pane-staff'),
      shop: q('pane-shop'),
    };
    els.badges = {
      stations: q('badge-stations'),
      stock: q('badge-stock'),
      staff: q('badge-staff'),
      shop: q('badge-shop'),
    };
    els.navBtns = Array.from(document.querySelectorAll('.nav-btn[data-tab]'));
    els.modalDay = q('modal-day');
    els.dayModalTitle = q('day-modal-title');
    els.dayModalBody = q('day-modal-body');
    els.btnDayContinue = q('btn-day-continue');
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
        if (handlers.onTabChange) handlers.onTabChange(btn.dataset.tab);
      });
    });

    els.btnMute.addEventListener('click', () => handlers.onToggleMute && handlers.onToggleMute());
    els.btnSettings.addEventListener('click', () => handlers.onOpenSettings && handlers.onOpenSettings());
    els.btnDayContinue.addEventListener('click', () => handlers.onDayContinue && handlers.onDayContinue());
    els.btnZabitaClean.addEventListener('click', () => handlers.onZabitaChoice && handlers.onZabitaChoice('clean'));
    els.btnZabitaRisk.addEventListener('click', () => handlers.onZabitaChoice && handlers.onZabitaChoice('risk'));
    els.btnTogglePause.addEventListener('click', () => handlers.onTogglePause && handlers.onTogglePause());
    els.btnSettingsClose.addEventListener('click', () => {
      hideSettingsModal();
      if (handlers.onCloseSettings) handlers.onCloseSettings();
    });
    els.btnResetArm.addEventListener('click', () => {
      resetArmed = true;
      els.btnResetArm.hidden = true;
      els.btnResetConfirm.hidden = false;
    });
    els.btnResetConfirm.addEventListener('click', () => {
      if (!resetArmed) return;
      if (handlers.onReset) handlers.onReset();
    });
  }

  Firin.ui = Object.freeze({
    init,
    render,
    setActiveTab,
    forceRebuild,
    showToast,
    showDayReportModal,
    hideDayReportModal,
    showZabitaModal,
    hideZabitaModal,
    showSettingsModal,
    hideSettingsModal,
  });
})();
