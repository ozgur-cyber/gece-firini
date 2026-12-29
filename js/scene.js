(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Kesinlikle üst üste binmeyen maksimum 4 yüzen yazı şeridi (tabelanın altında)
  const MAX_FLOATERS = 4;
  const FLOATER_LANES = [
    { x: 18, y: 50 },
    { x: 39, y: 46 },
    { x: 61, y: 49 },
    { x: 82, y: 46 },
  ];

  const QUEUE_SLOTS = [
    { x: 76, y: 214 },
    { x: 132, y: 216 },
    { x: 188, y: 214 },
    { x: 244, y: 216 },
    { x: 300, y: 214 },
  ];

  const COAT_COLORS = ['#4c6382', '#9e4747', '#3f6e68', '#73537a', '#556e43', '#8c6239', '#3b4e70'];
  const SKIN_COLORS = ['#f0cfb2', '#e0b38d', '#d3a37e', '#e9c3a2'];
  const HAT_COLORS = ['#231710', '#1e293b', '#6b2c1a', '#3e4c5e', '#4f3a29'];

  let sceneEl = null;
  let customerLayer = null;
  let fxLayer = null;
  let signTextEl = null;
  let ovenGlowEl = null;
  let outageEl = null;
  let bannerEl = null;
  let bannerTextEl = null;
  let bannerBarEl = null;
  let tapSemaverEl = null;
  let pourHintEl = null;
  let floaterEls = [];
  let floaterTimers = [];
  let nextLaneIdx = 0;

  let customers = [];
  let nextCustId = 1;
  let spawnTimer = 1.6;
  let onSemaverTap = null;
  let onEventClick = null;

  function createSvg(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    }
    return el;
  }

  function formatItemBadge(itemId) {
    if (itemId === 'cay') return { bg: '#e11d48', label: 'Ç' };
    if (itemId === 'simit') return { bg: '#f59e0b', label: 'S' };
    if (itemId === 'pogaca') return { bg: '#d97706', label: 'P' };
    if (itemId === 'borek') return { bg: '#ea580c', label: 'B' };
    if (itemId === 'kunefe') return { bg: '#16a34a', label: 'K' };
    if (itemId === 'soguk') return { bg: '#0284c7', label: 'İ' };
    return { bg: '#ca8a04', label: 'T' };
  }

  function initFloaterPool() {
    floaterEls = [];
    floaterTimers = [];
    if (!fxLayer) return;
    fxLayer.innerHTML = '';
    for (let i = 0; i < MAX_FLOATERS; i++) {
      const el = document.createElement('div');
      el.className = 'scene-floater';
      el.style.left = FLOATER_LANES[i].x + '%';
      el.style.top = FLOATER_LANES[i].y + '%';
      fxLayer.appendChild(el);
      floaterEls.push(el);
      floaterTimers.push(null);
    }
  }

  function showFloater(text, variant, laneHint) {
    if (!floaterEls.length) return;
    // Önce boş şerit bul, yoksa en eskisini sırayla kullan (asla 4'ten fazla değil)
    let idx = -1;
    if (Number.isInteger(laneHint) && laneHint >= 0 && laneHint < MAX_FLOATERS) {
      idx = laneHint;
    } else {
      for (let i = 0; i < MAX_FLOATERS; i++) {
        if (!floaterEls[i].classList.contains('is-active')) {
          idx = i;
          break;
        }
      }
      if (idx === -1) {
        idx = nextLaneIdx;
        nextLaneIdx = (nextLaneIdx + 1) % MAX_FLOATERS;
      }
    }

    const el = floaterEls[idx];
    if (floaterTimers[idx]) {
      clearTimeout(floaterTimers[idx]);
      floaterTimers[idx] = null;
    }
    el.className = 'scene-floater ' + (variant || 'sale');
    el.textContent = text;
    // Clean CSS reflow for snappy re-trigger
    void el.offsetWidth;
    el.classList.add('is-active');

    floaterTimers[idx] = setTimeout(() => {
      el.classList.remove('is-active');
      floaterTimers[idx] = null;
    }, 860);
  }

  function buildCustomerElement(c) {
    const g = createSvg('g', {
      class: 'customer' + (c.isVip ? ' is-vip' : ''),
      transform: `translate(${c.x}, ${c.y}) scale(${c.scale})`,
    });

    // Soft ground shadow
    g.appendChild(createSvg('ellipse', {
      cx: 0, cy: 2, rx: 10, ry: 3.4, fill: 'rgba(4,8,20,0.48)',
    }));

    const body = createSvg('g', { class: 'cust-body' });
    // Legs
    body.appendChild(createSvg('rect', { x: -4.5, y: -11, width: 3.2, height: 11, rx: 1.4, fill: '#172033' }));
    body.appendChild(createSvg('rect', { x: 1.3, y: -11, width: 3.2, height: 11, rx: 1.4, fill: '#172033' }));
    // Coat
    body.appendChild(createSvg('path', {
      d: 'M-8 -10 L-6.5 -27 Q0 -30 6.5 -27 L8 -10 Z',
      fill: c.coat,
      stroke: c.isVip ? '#ffcf6e' : 'rgba(255,255,255,0.12)',
      'stroke-width': c.isVip ? '1.3' : '0.6',
    }));
    // Scarf accent
    body.appendChild(createSvg('rect', { x: -5.5, y: -28.5, width: 11, height: 3.2, rx: 1.5, fill: c.isVip ? '#ffcf6e' : '#cbd5e1', opacity: '0.85' }));
    // Head
    body.appendChild(createSvg('circle', { cx: 0, cy: -34.5, r: 6.2, fill: c.skin }));
    // Hair/Hat
    body.appendChild(createSvg('path', {
      d: 'M-6.4 -35 Q0 -43.5 6.4 -35 Z',
      fill: c.hat,
    }));

    // Order bubble
    const badge = formatItemBadge(c.orderItem);
    const bubble = createSvg('g', { class: 'cust-bubble', transform: 'translate(0, -52)' });
    bubble.appendChild(createSvg('rect', {
      x: -9, y: -9, width: 18, height: 16, rx: 5,
      fill: '#0e1730', stroke: c.isVip ? '#ffcf6e' : 'rgba(255,247,230,0.45)', 'stroke-width': '1',
    }));
    bubble.appendChild(createSvg('circle', { cx: -4, cy: -1, r: 3.5, fill: badge.bg }));
    const txt = createSvg('text', {
      x: 3.5, y: 2.2, 'text-anchor': 'middle', 'font-size': '8.2', 'font-weight': '800', fill: '#fff7e6',
    });
    txt.textContent = badge.label;
    bubble.appendChild(txt);
    body.appendChild(bubble);

    // Patience bar above bubble
    const barBg = createSvg('rect', {
      x: -11, y: -65, width: 22, height: 3.6, rx: 1.8, fill: 'rgba(6,11,26,0.85)',
    });
    const barFill = createSvg('rect', {
      class: 'cust-patience-fill',
      x: -10.5, y: -64.5, width: 21, height: 2.6, rx: 1.3, fill: '#4ade80',
    });
    body.appendChild(barBg);
    body.appendChild(barFill);

    g.appendChild(body);
    c.el = g;
    c.barFill = barFill;
    c.bubble = bubble;
    return g;
  }

  function spawnCustomer(orderItem, opts) {
    if (!customerLayer) return null;
    const usedSlots = new Set(customers.filter((c) => c.state === 'walking' || c.state === 'waiting').map((c) => c.slotIndex));
    let slotIndex = -1;
    for (let i = 0; i < QUEUE_SLOTS.length; i++) {
      if (!usedSlots.has(i)) {
        slotIndex = i;
        break;
      }
    }
    if (slotIndex === -1) return null; // Sıra dolu!

    const slot = QUEUE_SLOTS[slotIndex];
    const fromRight = Math.random() > 0.32;
    const isVip = Boolean(opts && opts.isVip);
    const maxPatience = (opts && opts.patienceSec) || 18;
    const c = {
      id: nextCustId++,
      orderItem,
      isVip,
      slotIndex,
      x: fromRight ? 404 : -24,
      y: slot.y,
      targetX: slot.x,
      scale: isVip ? 1.06 : 0.88 + Math.random() * 0.16,
      coat: isVip ? '#6d28d9' : COAT_COLORS[Math.floor(Math.random() * COAT_COLORS.length)],
      skin: SKIN_COLORS[Math.floor(Math.random() * SKIN_COLORS.length)],
      hat: isVip ? '#d97706' : HAT_COLORS[Math.floor(Math.random() * HAT_COLORS.length)],
      state: 'walking', // walking | waiting | leaving_happy | leaving_angry
      patience: maxPatience,
      maxPatience,
      served: false,
      el: null,
      barFill: null,
      bubble: null,
    };

    const el = buildCustomerElement(c);
    customerLayer.appendChild(el);
    customers.push(c);
    return c;
  }

  function markCustomerServed(cust) {
    if (!cust) return;
    cust.served = true;
    cust.state = 'leaving_happy';
    cust.targetX = cust.x > 190 ? 415 : -30;
    if (cust.el) cust.el.classList.add('is-happy');
    if (cust.bubble) cust.bubble.style.opacity = '0';
  }

  function markCustomerAngry(cust) {
    if (!cust) return;
    cust.state = 'leaving_angry';
    cust.targetX = cust.x > 190 ? 415 : -30;
    if (cust.el) cust.el.classList.add('is-angry');
    if (cust.bubble) cust.bubble.style.opacity = '0';
  }

  function tickCustomers(dt, callbacks) {
    let angryCount = 0;
    const speed = 58;
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      if (c.state === 'walking') {
        const dx = c.targetX - c.x;
        const step = speed * dt;
        if (Math.abs(dx) <= step) {
          c.x = c.targetX;
          c.state = 'waiting';
          if (c.el) c.el.classList.add('is-waiting');
        } else {
          c.x += Math.sign(dx) * step;
        }
      } else if (c.state === 'waiting') {
        c.patience -= dt;
        const ratio = Math.max(0, Math.min(1, c.patience / c.maxPatience));
        if (c.barFill) {
          c.barFill.setAttribute('width', (21 * ratio).toFixed(1));
          const col = ratio > 0.55 ? '#4ade80' : ratio > 0.28 ? '#fbbf24' : '#f43f5e';
          c.barFill.setAttribute('fill', col);
        }
        if (c.patience <= 0) {
          markCustomerAngry(c);
          angryCount++;
          if (callbacks && callbacks.onAngryLeave) callbacks.onAngryLeave(c);
        }
      } else {
        const dx = c.targetX - c.x;
        c.x += Math.sign(dx || 1) * (speed * 1.15) * dt;
        if (c.x < -36 || c.x > 426) {
          if (c.el && c.el.parentNode) c.el.parentNode.removeChild(c.el);
          customers.splice(i, 1);
          continue;
        }
      }

      if (c.el) {
        c.el.setAttribute('transform', `translate(${c.x.toFixed(1)}, ${c.y.toFixed(1)}) scale(${c.scale.toFixed(2)})`);
      }
    }
    return angryCount;
  }

  function findWaitingCustomerFor(itemId) {
    // Önce en sabırsız müşteriyi seç
    let best = null;
    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      if (c.state !== 'waiting' && c.state !== 'walking') continue;
      if (c.orderItem !== itemId) continue;
      if (!best || c.patience < best.patience) best = c;
    }
    return best;
  }

  function resetCustomers() {
    for (let i = 0; i < customers.length; i++) {
      if (customers[i].el && customers[i].el.parentNode) {
        customers[i].el.parentNode.removeChild(customers[i].el);
      }
    }
    customers = [];
  }

  function syncState(opts) {
    if (!sceneEl) return;
    if (signTextEl && opts.branchSign) {
      signTextEl.textContent = opts.branchSign;
    }
    if (opts.skyTop) sceneEl.style.setProperty('--scene-sky-top', opts.skyTop);
    if (opts.skyHorizon) sceneEl.style.setProperty('--scene-sky-horizon', opts.skyHorizon);

    // Ekipman dekor görünürlüğü
    const up = opts.upgrades || {};
    sceneEl.classList.toggle('has-cift-demlik', Boolean(up.cift_demlik));
    sceneEl.classList.toggle('has-tabela-isigi', Boolean(up.tabela_isigi));
    sceneEl.classList.toggle('has-soguk-dolap', Boolean(up.soguk_dolap));
    sceneEl.classList.toggle('has-tas-firin', Boolean(up.tas_firin));
    sceneEl.classList.toggle('has-kahvalti', Boolean(up.kahvalti_tabagi));
    sceneEl.classList.toggle('has-pos', Boolean(up.otomatik_kasa));

    // İstasyon açık/kapalı
    const lv = opts.levels || {};
    sceneEl.classList.toggle('open-simit', (lv.simit || 0) > 0);
    sceneEl.classList.toggle('open-pogaca', (lv.pogaca || 0) > 0 || (lv.borek || 0) > 0);
    sceneEl.classList.toggle('open-kunefe', (lv.kunefe || 0) > 0);

    // Fırın kor ateşi yoğunluğu
    const maxHeat = opts.maxOvenHeat || 25;
    const heatNorm = Math.max(0.18, Math.min(1, maxHeat / 100));
    if (ovenGlowEl) {
      ovenGlowEl.style.opacity = heatNorm.toFixed(2);
    }
    sceneEl.classList.toggle('oven-hot', maxHeat >= 78);

    // Elektrik kesintisi
    const outage = Boolean(opts.powerOutage);
    sceneEl.classList.toggle('is-power-outage', outage);
    if (outageEl) outageEl.hidden = !outage;

    // Aktif olay bandı
    const ev = opts.activeEvent;
    if (bannerEl) {
      if (ev) {
        bannerEl.hidden = false;
        let label = ev.title + ' · ' + Math.ceil(ev.remainingSec) + ' sn';
        if (ev.id === 'big_order') {
          const parts = [];
          if (ev.targetSimit > 0) parts.push(`Simit ${ev.doneSimit}/${ev.targetSimit}`);
          parts.push(`Çay ${ev.doneCay}/${ev.targetCay}`);
          label = `Büyük Sipariş (${parts.join(', ')}) · ${Math.ceil(ev.remainingSec)} sn`;
        } else if (ev.id === 'zabita') {
          label = `Zabıta Denetimi! Dokun · ${Math.ceil(ev.remainingSec)} sn`;
        }
        if (bannerTextEl) bannerTextEl.textContent = label;
        if (bannerBarEl) {
          const ratio = Math.max(0, Math.min(1, ev.remainingSec / Math.max(1, ev.durationSec)));
          bannerBarEl.style.transform = `scaleX(${ratio.toFixed(3)})`;
        }
        bannerEl.classList.toggle('is-clickable', ev.id === 'zabita');
      } else {
        bannerEl.hidden = true;
      }
    }
  }

  function hidePourHint() {
    if (pourHintEl) pourHintEl.classList.add('is-hidden');
  }

  function pulseSemaver() {
    const el = sceneEl && sceneEl.querySelector('#station-cay');
    if (!el) return;
    el.classList.remove('is-tapped');
    void el.offsetWidth;
    el.classList.add('is-tapped');
  }

  function init(rootEl, opts) {
    sceneEl = rootEl;
    if (!sceneEl) return;
    onSemaverTap = opts && opts.onSemaverTap;
    onEventClick = opts && opts.onEventClick;

    customerLayer = sceneEl.querySelector('#layer-customers');
    fxLayer = sceneEl.querySelector('#scene-fx-layer');
    signTextEl = sceneEl.querySelector('#sign-branch-text');
    ovenGlowEl = sceneEl.querySelector('#oven-ember-glow');
    outageEl = sceneEl.querySelector('#power-outage-overlay');
    bannerEl = sceneEl.querySelector('#event-banner');
    bannerTextEl = sceneEl.querySelector('#event-banner-text');
    bannerBarEl = sceneEl.querySelector('#event-banner-bar');
    tapSemaverEl = sceneEl.querySelector('#tap-semaver');
    pourHintEl = sceneEl.querySelector('#pour-hint');

    initFloaterPool();

    if (tapSemaverEl) {
      tapSemaverEl.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        hidePourHint();
        pulseSemaver();
        if (onSemaverTap) onSemaverTap(e);
      });
    }

    if (bannerEl) {
      bannerEl.addEventListener('click', () => {
        if (onEventClick) onEventClick();
      });
    }
  }

  Firin.scene = Object.freeze({
    init,
    syncState,
    showFloater,
    spawnCustomer,
    findWaitingCustomerFor,
    markCustomerServed,
    markCustomerAngry,
    tickCustomers,
    resetCustomers,
    hidePourHint,
    getActiveFloaterCount: () => floaterEls.filter((el) => el.classList.contains('is-active')).length,
    getQueueCount: () => customers.filter((c) => c.state === 'waiting' || c.state === 'walking').length,
    getSpawnTimer: () => spawnTimer,
    setSpawnTimer: (v) => { spawnTimer = v; },
    MAX_FLOATERS,
  });
})();
