(() => {
  'use strict';

  window.Firin = window.Firin || {};

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_CUSTOMERS = 8;
  const MAX_FLOATERS = 18;
  const MAX_PARTICLES = 24;
  const MAX_RIPPLES = 6;
  const RING_CIRCUMFERENCE = 169.65; // 2 * pi * 27

  const QUEUE_SLOTS = [
    { x: 96, y: 246 },
    { x: 158, y: 248 },
    { x: 222, y: 246 },
    { x: 282, y: 249 }
  ];

  const COAT_COLORS = ['#64748b', '#9f4f3f', '#476b6b', '#7b5e7b', '#5b6f47', '#8a6845'];
  const SKIN_COLORS = ['#f2d1b3', '#e3b893', '#d9ab84', '#ecc6a4'];
  const HAT_COLORS = ['#2c1b0e', '#1e293b', '#7c2d12', '#475569'];

  // Map both economy ID ('pogaca') and SVG DOM ID ('borek') cleanly
  const STATION_ANCHORS = {
    cay:    { xPct: 0.21, yPct: 0.57, domId: 'station-cay', cycleId: 'cycle-cay' },
    simit:  { xPct: 0.39, yPct: 0.59, domId: 'station-simit', cycleId: 'cycle-simit' },
    pogaca: { xPct: 0.60, yPct: 0.57, domId: 'station-borek', cycleId: 'cycle-pogaca' },
    borek:  { xPct: 0.60, yPct: 0.57, domId: 'station-borek', cycleId: 'cycle-pogaca' },
    kunefe: { xPct: 0.82, yPct: 0.59, domId: 'station-kunefe', cycleId: 'cycle-kunefe' }
  };

  const STATION_ORDER_KEYS = ['cay', 'simit', 'pogaca', 'kunefe'];

  let sceneEl = null;
  let signTextEl = null;
  let customerLayer = null;
  let fxLayer = null;
  let tapSemaverEl = null;
  let pourHintEl = null;
  let pourHintTextEl = null;
  let comboBadgeEl = null;
  let eventSpriteEl = null;
  let eventRingEl = null;
  let eventBannerEl = null;
  let eventBannerTextEl = null;
  let eventBannerBarEl = null;
  let stationEls = {};
  let cycleEls = {};
  let staffEls = {};
  let decorEls = [];

  let floaterPool = [];
  let floaterIdx = 0;
  let particlePool = [];
  let particleIdx = 0;
  let ripplePool = [];
  let rippleIdx = 0;
  let customers = [];

  let spawnTimer = 0.8;
  let manualTapCount = 0;
  let hasActiveBanner = false;
  let currentLevels = { cay: 0, simit: 0, pogaca: 0, kunefe: 0, staff: 0 };
  let currentAutoIPS = 0;
  let currentTapValue = 5;
  let currentCustomerSpeed = 1;
  let currentEventCustomerMult = 1;
  let activeEventSpriteId = null;
  let lastSignText = 'ÜMRANİYE FIRINI';
  let handlers = { onSemaverTap: null, onEventTap: null };
  let initialized = false;

  function formatCompact(n) {
    if (window.Firin.format && typeof window.Firin.format.formatMoney === 'function') {
      return window.Firin.format.formatMoney(n, { compact: true });
    }
    const val = Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
    return val.toLocaleString('tr-TR') + '₺';
  }

  function formatTurkishUpper(str) {
    try {
      return String(str).toLocaleUpperCase('tr-TR');
    } catch (_) {
      return String(str).toUpperCase();
    }
  }

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function buildOrderIcon(itemType) {
    const g = createSvgEl('g', { class: 'order-item-icon' });
    if (itemType === 'cay') {
      g.appendChild(createSvgEl('path', {
        d: 'M-3.2 -3.8h6.4l-.8 3.2c-.2 1 .7 2 .7 3.1 0 1.3-1 2.2-3.1 2.2s-3.1-.9-3.1-2.2c0-1.1.9-2.1.7-3.1l-.8-3.2z',
        fill: '#e11d48',
        stroke: '#fff7e6',
        'stroke-width': '0.5'
      }));
    } else if (itemType === 'simit') {
      g.appendChild(createSvgEl('circle', {
        cx: 0, cy: 0, r: 3.4, fill: 'none', stroke: '#d97706', 'stroke-width': '2'
      }));
      g.appendChild(createSvgEl('circle', {
        cx: 0, cy: 0, r: 3.4, fill: 'none', stroke: '#fbbf24', 'stroke-width': '0.9'
      }));
    } else if (itemType === 'pogaca') {
      g.appendChild(createSvgEl('ellipse', {
        cx: 0, cy: 0.6, rx: 4.4, ry: 2.8, fill: '#f5a623', stroke: '#b45309', 'stroke-width': '0.6'
      }));
      g.appendChild(createSvgEl('path', {
        d: 'M-2.2 -0.2q2.2-1.8 4.4 0', fill: 'none', stroke: '#fff7e6', 'stroke-width': '0.6', opacity: '0.7'
      }));
    } else {
      // kunefe
      g.appendChild(createSvgEl('ellipse', {
        cx: 0, cy: 1.2, rx: 4.6, ry: 2.2, fill: '#d97706', stroke: '#ffcf6e', 'stroke-width': '0.6'
      }));
      g.appendChild(createSvgEl('circle', { cx: -1.4, cy: 0.8, r: 0.9, fill: '#4ade80' }));
      g.appendChild(createSvgEl('circle', { cx: 1.2, cy: 1.1, r: 0.9, fill: '#4ade80' }));
    }
    return g;
  }

  function buildCustomerNode(index) {
    const g = createSvgEl('g', {
      class: 'customer',
      transform: 'translate(420 248)'
    });

    const body = createSvgEl('g', { class: 'customer-body' });

    // Subtle ground shadow
    body.appendChild(createSvgEl('ellipse', {
      cx: 0, cy: 2, rx: 8.5, ry: 2.6, fill: '#060b1a', opacity: '0.52'
    }));

    // Legs
    body.appendChild(createSvgEl('rect', { x: -4.5, y: -9, width: 3.4, height: 10, rx: 1.2, fill: '#1e293b' }));
    body.appendChild(createSvgEl('rect', { x: 1.2, y: -9, width: 3.4, height: 10, rx: 1.2, fill: '#1e293b' }));

    // Cozy winter coat torso
    const coatColor = COAT_COLORS[index % COAT_COLORS.length];
    body.appendChild(createSvgEl('path', {
      d: 'M-8.5 -24q8.5-3.2 17 0l2 17h-21z',
      fill: coatColor
    }));
    // Warm scarf hint
    body.appendChild(createSvgEl('rect', {
      x: -6, y: -25.5, width: 12, height: 3.2, rx: 1.4,
      fill: index % 2 === 0 ? '#d97706' : '#9f1239'
    }));

    // Head
    const skin = SKIN_COLORS[index % SKIN_COLORS.length];
    body.appendChild(createSvgEl('circle', { cx: 0, cy: -31, r: 5.8, fill: skin }));
    // Hair / beanie / scarf cap
    const hat = HAT_COLORS[index % HAT_COLORS.length];
    if (index % 3 === 0) {
      body.appendChild(createSvgEl('path', {
        d: 'M-6.2 -32a6.2 6.2 0 0 1 12.4 0v2h-12.4z',
        fill: hat
      }));
    } else {
      body.appendChild(createSvgEl('path', {
        d: 'M-5.8 -32.2q5.8-6 11.6 0z',
        fill: hat
      }));
    }

    // Order speech bubble above head (outer g holds SVG translate, inner g runs CSS scale)
    const bubble = createSvgEl('g', { class: 'order-bubble', transform: 'translate(0, -49)' });
    const bubbleInner = createSvgEl('g', { class: 'order-bubble-inner' });
    bubbleInner.appendChild(createSvgEl('rect', {
      x: -8.5, y: -8, width: 17, height: 14.5, rx: 5,
      fill: '#fff7e6', stroke: '#f5a623', 'stroke-width': '1.2'
    }));
    bubbleInner.appendChild(createSvgEl('polygon', {
      points: '-2.5,6.2 2.5,6.2 0,9.5',
      fill: '#fff7e6'
    }));
    const iconHolder = createSvgEl('g', { class: 'order-icon-holder', transform: 'translate(0, -0.6)' });
    bubbleInner.appendChild(iconHolder);
    const check = createSvgEl('path', {
      class: 'order-check',
      d: 'M-3.5 -0.8l2.4 2.6 4.8-5',
      fill: 'none',
      stroke: '#059669',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    });
    bubbleInner.appendChild(check);
    bubble.appendChild(bubbleInner);

    body.appendChild(bubble);
    g.appendChild(body);
    return { el: g, bodyEl: body, iconHolder };
  }

  function initPools() {
    // 1. Pre-allocate 8 customer SVG nodes
    customers = [];
    if (customerLayer) {
      customerLayer.innerHTML = '';
      for (let i = 0; i < MAX_CUSTOMERS; i++) {
        const node = buildCustomerNode(i);
        customerLayer.appendChild(node.el);
        customers.push({
          el: node.el,
          bodyEl: node.bodyEl,
          iconHolder: node.iconHolder,
          state: 'idle',
          x: 420,
          y: 248,
          targetX: 220,
          targetY: 248,
          exitX: -36,
          slotIndex: -1,
          waitTimer: 0,
          serveTimer: 0,
          item: 'cay',
          dir: -1
        });
      }
    }

    // 2. Pre-allocate bounded HTML FX pools
    floaterPool = [];
    particlePool = [];
    ripplePool = [];
    if (fxLayer) {
      fxLayer.innerHTML = '';
      for (let i = 0; i < MAX_FLOATERS; i++) {
        const span = document.createElement('span');
        span.className = 'fx-floater';
        fxLayer.appendChild(span);
        floaterPool.push({ el: span, timer: null });
      }
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const dot = document.createElement('span');
        dot.className = 'fx-particle';
        fxLayer.appendChild(dot);
        particlePool.push({ el: dot, timer: null });
      }
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const ring = document.createElement('span');
        ring.className = 'fx-ripple';
        fxLayer.appendChild(ring);
        ripplePool.push({ el: ring, timer: null });
      }
    }
  }

  function getUnlockedItems() {
    const items = ['cay'];
    if (currentLevels.simit > 0) items.push('simit');
    if (currentLevels.pogaca > 0) items.push('pogaca');
    if (currentLevels.kunefe > 0) items.push('kunefe');
    return items;
  }

  function findFreeSlot() {
    const occupied = new Set();
    for (const c of customers) {
      if ((c.state === 'walking_in' || c.state === 'waiting' || c.state === 'served') && c.slotIndex >= 0) {
        occupied.add(c.slotIndex);
      }
    }
    const free = [];
    for (let i = 0; i < QUEUE_SLOTS.length; i++) {
      if (!occupied.has(i)) free.push(i);
    }
    if (free.length === 0) return -1;
    return free[Math.floor(Math.random() * free.length)];
  }

  function setCustomerClass(c) {
    c.el.classList.toggle('is-active', c.state !== 'idle');
    c.el.classList.toggle('is-walking', c.state === 'walking_in' || c.state === 'exiting');
    c.el.classList.toggle('is-waiting', c.state === 'waiting');
    c.el.classList.toggle('is-served', c.state === 'served');
  }

  function updateCustomerTransform(c) {
    const scaleX = c.dir > 0 ? -1 : 1;
    // Flip only body? Keeping order bubble readable: apply translate to outer g and flip coat via body if needed.
    c.el.setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`);
    void scaleX;
  }

  function spawnCustomer() {
    const slotIdx = findFreeSlot();
    if (slotIdx < 0) return;
    const c = customers.find((item) => item.state === 'idle');
    if (!c) return;

    const unlocked = getUnlockedItems();
    const chosen = unlocked[Math.floor(Math.random() * unlocked.length)];
    const slot = QUEUE_SLOTS[slotIdx];
    const fromRight = Math.random() < 0.78;

    c.state = 'walking_in';
    c.slotIndex = slotIdx;
    c.item = chosen;
    c.x = fromRight ? 412 : -28;
    c.y = slot.y + (Math.random() * 6 - 3);
    c.targetX = slot.x;
    c.targetY = slot.y;
    c.exitX = Math.random() < 0.65 ? -34 : 418;
    c.dir = c.targetX >= c.x ? 1 : -1;
    c.waitTimer = (currentEventCustomerMult > 1.2 ? 0.5 : 1.0) + Math.random() * 0.55;
    c.serveTimer = 0.42;

    c.iconHolder.innerHTML = '';
    c.iconHolder.appendChild(buildOrderIcon(chosen));

    setCustomerClass(c);
    updateCustomerTransform(c);
  }

  function playFloater(xPx, yPx, text, variant) {
    if (!floaterPool.length) return;
    const slot = floaterPool[floaterIdx];
    floaterIdx = (floaterIdx + 1) % floaterPool.length;
    const el = slot.el;

    if (slot.timer) clearTimeout(slot.timer);
    el.className = 'fx-floater';
    if (variant === 'golden') el.classList.add('is-golden');
    if (variant === 'mint') el.classList.add('is-mint');

    const fxWidth = fxLayer && fxLayer.clientWidth > 0 ? fxLayer.clientWidth : (sceneEl ? sceneEl.getBoundingClientRect().width : 390);
    const isGolden = variant === 'golden';
    const charWidth = isGolden ? 9.8 : 8.5;
    const estWidth = Math.ceil(Math.max(44, String(text || '').length * charWidth + 8) * 1.08);
    let x = Math.round(xPx);
    let dx = Math.round((Math.random() - 0.5) * 28);
    if (fxWidth > 0) {
      const minX = 8;
      const maxX = Math.max(minX, Math.floor(fxWidth - estWidth - 8));
      if (x < minX) x = minX;
      if (x > maxX) x = maxX;
      if (x + dx > maxX) dx = Math.max(-14, maxX - x);
      if (x + dx < minX) dx = Math.min(14, minX - x);
    }

    el.textContent = text;
    el.style.setProperty('--fx-x', `${x}px`);
    el.style.setProperty('--fx-y', `${Math.round(yPx)}px`);
    el.style.setProperty('--fx-dx', `${dx}px`);
    // Force clean restart without DOM churn
    void el.offsetWidth;
    el.classList.add('is-playing');
    slot.timer = setTimeout(() => {
      el.classList.remove('is-playing');
      slot.timer = null;
    }, 980);
  }

  function playParticles(xPx, yPx, count, colors) {
    if (!particlePool.length) return;
    for (let i = 0; i < count; i++) {
      const slot = particlePool[particleIdx];
      particleIdx = (particleIdx + 1) % particlePool.length;
      const el = slot.el;
      if (slot.timer) clearTimeout(slot.timer);

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const dist = 16 + Math.random() * 28;
      const dx = Math.round(Math.cos(angle) * dist);
      const dy = Math.round(Math.sin(angle) * dist - 8);
      const size = 4 + Math.floor(Math.random() * 4);
      const color = colors[i % colors.length];

      el.className = 'fx-particle';
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.background = color;
      el.style.setProperty('--px', `${Math.round(xPx)}px`);
      el.style.setProperty('--py', `${Math.round(yPx)}px`);
      el.style.setProperty('--pdx', `${dx}px`);
      el.style.setProperty('--pdy', `${dy}px`);
      void el.offsetWidth;
      el.classList.add('is-playing');
      slot.timer = setTimeout(() => {
        el.classList.remove('is-playing');
        slot.timer = null;
      }, 660);
    }
  }

  function playRipple(xPx, yPx) {
    if (!ripplePool.length) return;
    const slot = ripplePool[rippleIdx];
    rippleIdx = (rippleIdx + 1) % ripplePool.length;
    const el = slot.el;
    if (slot.timer) clearTimeout(slot.timer);

    el.className = 'fx-ripple';
    el.style.setProperty('--rx', `${Math.round(xPx)}px`);
    el.style.setProperty('--ry', `${Math.round(yPx)}px`);
    void el.offsetWidth;
    el.classList.add('is-playing');
    slot.timer = setTimeout(() => {
      el.classList.remove('is-playing');
      slot.timer = null;
    }, 420);
  }

  function sceneCoordsFromClient(clientX, clientY, fallbackXPct, fallbackYPct) {
    if (!sceneEl) return { x: 80, y: 150 };
    const rect = sceneEl.getBoundingClientRect();
    if (Number.isFinite(clientX) && Number.isFinite(clientY) && rect.width > 0 && rect.height > 0) {
      const rx = clientX - rect.left;
      const ry = clientY - rect.top;
      if (rx >= 0 && rx <= rect.width && ry >= 0 && ry <= rect.height) {
        return { x: rx, y: ry };
      }
    }
    return {
      x: rect.width * fallbackXPct,
      y: rect.height * fallbackYPct
    };
  }

  function updatePourHint() {
    if (!pourHintEl) return;
    if (pourHintTextEl) {
      pourHintTextEl.textContent = `Dokun: Çay Doldur (+${formatCompact(currentTapValue)})`;
    }
    const shouldHide = manualTapCount >= 5 || currentAutoIPS > 0 || hasActiveBanner;
    pourHintEl.classList.toggle('is-hidden', shouldHide);
  }

  function triggerSemaverPourAnim() {
    const el = stationEls.cay;
    if (!el) return;
    el.classList.remove('is-pouring');
    void el.getBoundingClientRect();
    el.classList.add('is-pouring');
    setTimeout(() => el.classList.remove('is-pouring'), 230);
  }

  function triggerStationPulse(stationId) {
    const info = STATION_ANCHORS[stationId];
    if (!info) return;
    const el = stationEls[info.domId === 'station-borek' ? 'pogaca' : stationId] || document.getElementById(info.domId);
    if (!el) return;
    el.classList.remove('is-pulsing');
    void el.getBoundingClientRect();
    el.classList.add('is-pulsing');
    setTimeout(() => el.classList.remove('is-pulsing'), 260);
  }

  function triggerMilestoneFlash(stationId) {
    const info = STATION_ANCHORS[stationId];
    if (!info) return;
    const el = document.getElementById(info.domId);
    if (!el) return;
    el.classList.remove('is-milestone-flash');
    void el.getBoundingClientRect();
    el.classList.add('is-milestone-flash');
    setTimeout(() => el.classList.remove('is-milestone-flash'), 560);

    if (sceneEl) {
      const rect = sceneEl.getBoundingClientRect();
      playParticles(rect.width * info.xPct, rect.height * info.yPct, 8, ['#ffcf6e', '#fde68a', '#34d399', '#fff7e6']);
    }
  }

  function spawnTapFloater(amount, comboCount, clientX, clientY) {
    const pos = sceneCoordsFromClient(clientX, clientY, 0.21, 0.56);
    const jitterX = (Math.random() - 0.5) * 34;
    const jitterY = (Math.random() - 0.5) * 12;
    const label = comboCount >= 10
      ? `+${formatCompact(amount)}!`
      : `+${formatCompact(amount)}`;
    playFloater(pos.x - 16 + jitterX, pos.y - 18 + jitterY, label, comboCount >= 10 ? 'golden' : 'amber');
    playParticles(pos.x, pos.y, 4, ['#ffcf6e', '#f5a623', '#fff7e6']);
    playRipple(pos.x, pos.y);
    triggerSemaverPourAnim();
  }

  function spawnSaleFloater(stationId, amount) {
    if (!sceneEl) return;
    const info = STATION_ANCHORS[stationId] || STATION_ANCHORS.cay;
    const rect = sceneEl.getBoundingClientRect();
    const jitterX = (Math.random() - 0.5) * 18;
    const x = rect.width * info.xPct + jitterX;
    const y = rect.height * info.yPct;
    playFloater(x - 14, y - 10, `+${formatCompact(amount)}`, stationId === 'kunefe' ? 'mint' : 'amber');
    playParticles(x, y + 6, 3, stationId === 'kunefe' ? ['#4ade80', '#ffcf6e', '#fff7e6'] : ['#ffcf6e', '#fbbf24']);
    triggerStationPulse(stationId);
  }

  function spawnEventBurst(text, isGolden = true) {
    if (!sceneEl) return;
    const rect = sceneEl.getBoundingClientRect();
    const cx = rect.width * 0.5;
    const cy = rect.height * 0.36;
    playFloater(cx - 46, cy - 10, text, isGolden ? 'golden' : 'mint');
    playParticles(
      cx,
      cy,
      12,
      isGolden ? ['#fde68a', '#fbbf24', '#ffcf6e', '#fff7e6'] : ['#6ee7b7', '#34d399', '#ffcf6e', '#fff7e6']
    );
  }

  function setStationProgress(stationId, ratio, isSeriSatis = false) {
    const key = stationId === 'borek' ? 'pogaca' : stationId;
    const bar = cycleEls[key];
    if (!bar) return;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    bar.style.transform = `scaleX(${clamped.toFixed(3)})`;
    bar.classList.toggle('is-seri', Boolean(isSeriSatis));
  }

  function syncState(snapshot = {}) {
    if (!initialized) return;

    const {
      branchIndex = 0,
      branchName = 'Ümraniye',
      decor = { masa: false, lamba: false, ocak: false, tabela: false, tier: 0 },
      levels = {},
      activeBuff = null,
      eventSprite = null,
      customerSpeedFactor = 1,
      comboCount = 0,
      tapValue = 5,
      autoIPS = 0
    } = snapshot;

    currentLevels = {
      cay: levels.cay || 0,
      simit: levels.simit || 0,
      pogaca: levels.pogaca || 0,
      kunefe: levels.kunefe || 0,
      staff: levels.staff || 0
    };
    currentAutoIPS = Number.isFinite(autoIPS) ? autoIPS : 0;
    currentTapValue = Number.isFinite(tapValue) ? tapValue : 5;
    currentCustomerSpeed = Math.max(0.7, Math.min(3.5, Number.isFinite(customerSpeedFactor) ? customerSpeedFactor : 1));
    currentEventCustomerMult = activeBuff && activeBuff.customerMult ? activeBuff.customerMult : 1;

    const hasSprite = Boolean(eventSprite && eventSprite.remaining > 0);
    hasActiveBanner = Boolean(activeBuff && activeBuff.remaining > 0);

    // Branch sky tint & signboard text
    if (sceneEl) {
      const idx = Math.max(0, Math.floor(branchIndex));
      sceneEl.setAttribute('data-branch', String(Math.min(idx, 7)));
      sceneEl.setAttribute('data-branch-endless', idx >= 8 ? 'true' : 'false');
      sceneEl.setAttribute('data-decor-tier', String(Math.max(0, Math.min(5, decor.tier || 0))));
      sceneEl.setAttribute('data-active-event', activeBuff && activeBuff.id ? activeBuff.id : '');
      sceneEl.classList.toggle('has-event-sprite', hasSprite);
    }

    if (signTextEl && branchName) {
      const cleanName = formatTurkishUpper(branchName);
      const nextSign =
        cleanName.includes('FIRIN') || cleanName.includes('ŞUBE') || cleanName.includes('#')
          ? cleanName
          : `${cleanName} FIRINI`;
      if (nextSign !== lastSignText) {
        lastSignText = nextSign;
        signTextEl.textContent = nextSign;
        signTextEl.removeAttribute('textLength');
        signTextEl.removeAttribute('lengthAdjust');
        signTextEl.setAttribute('font-size', '12.5');
        try {
          const w = signTextEl.getBBox().width;
          if (w > 194) {
            const scaledSize = Math.max(9.5, (12.5 * 194) / w);
            signTextEl.setAttribute('font-size', scaledSize.toFixed(2));
            if (signTextEl.getBBox().width > 194) {
              signTextEl.setAttribute('textLength', '194');
              signTextEl.setAttribute('lengthAdjust', 'spacingAndGlyphs');
            }
          }
        } catch (_) {}
      }
    }

    // Combo multiplier badge ("Sıcak Dem ×1,5")
    if (comboBadgeEl) {
      const safeCombo = Number.isFinite(comboCount) ? Math.max(0, Math.min(20, Math.floor(comboCount))) : 0;
      if (safeCombo >= 2) {
        const mult = 1 + 0.025 * safeCombo;
        const multStr = Number(mult.toFixed(2)).toString().replace('.', ',');
        comboBadgeEl.textContent = `Sıcak Dem ×${multStr}`;
        comboBadgeEl.hidden = false;
      } else {
        comboBadgeEl.hidden = true;
      }
    }

    // Station locked/active visuals (Çay Ocağı always lit as manual hero station)
    STATION_ORDER_KEYS.forEach((key) => {
      const el = stationEls[key];
      if (!el) return;
      const isLit = key === 'cay' || currentLevels[key] > 0;
      el.setAttribute('data-state', isLit ? 'active' : 'locked');
    });

    // Staff evolution visibility behind counter
    const staffLv = currentLevels.staff;
    if (staffEls.cirak) staffEls.cirak.classList.toggle('is-active', staffLv >= 1);
    if (staffEls.garson) staffEls.garson.classList.toggle('is-active', staffLv >= 25);
    if (staffEls.usta) staffEls.usta.classList.toggle('is-active', staffLv >= 50);

    // Cumulative decor flags + tier progression
    const tier = decor.tier || 0;
    for (const item of decorEls) {
      const flagName = item.getAttribute('data-decor-flag');
      const minTier = parseInt(item.getAttribute('data-decor-tier-min') || '99', 10);
      const visible = (flagName && Boolean(decor[flagName])) || tier >= minTier;
      item.classList.toggle('is-visible', visible);
    }

    // Active event buff banner
    if (eventBannerEl && eventBannerTextEl && eventBannerBarEl) {
      eventBannerEl.classList.toggle('has-event-sprite', hasSprite);
      if (hasActiveBanner) {
        const secs = Math.max(0, Math.ceil(activeBuff.remaining));
        const ratio = activeBuff.duration > 0 ? Math.max(0, Math.min(1, activeBuff.remaining / activeBuff.duration)) : 1;
        let bonusHint = '';
        if (activeBuff.customerMult > 1) bonusHint = `x${String(activeBuff.customerMult).replace('.', ',')} müşteri`;
        else if (activeBuff.speedMult > 1) bonusHint = `x${String(activeBuff.speedMult).replace('.', ',')} hız`;
        const bannerTitle = hasSprite ? (activeBuff.shortTitle || activeBuff.title) : activeBuff.title;
        eventBannerTextEl.textContent = bonusHint
          ? `${bannerTitle} • ${bonusHint} • ${secs} sn`
          : `${bannerTitle} • ${secs} sn`;
        eventBannerBarEl.style.setProperty('--event-ratio', ratio.toFixed(3));
        eventBannerEl.classList.toggle('is-warm', activeBuff.id === 'sabah_akini');
        eventBannerEl.classList.toggle('is-mint', activeBuff.id === 'komsu_ikrami');
        eventBannerEl.hidden = false;
      } else {
        eventBannerEl.hidden = true;
      }
    }

    // Clickable event sprite (Golden Simit / Komşu İkramı tray)
    if (eventSpriteEl) {
      if (hasSprite) {
        activeEventSpriteId = eventSprite.id || 'altin_simit';
        eventSpriteEl.setAttribute('data-event-id', activeEventSpriteId);
        eventSpriteEl.setAttribute('aria-label', `${eventSprite.title || 'Altın Simit'} bonusunu yakala!`);
        eventSpriteEl.hidden = false;
        if (eventRingEl) {
          const ratio = eventSprite.duration > 0 ? Math.max(0, Math.min(1, eventSprite.remaining / eventSprite.duration)) : 1;
          const offset = RING_CIRCUMFERENCE * (1 - ratio);
          eventRingEl.setAttribute('stroke-dashoffset', offset.toFixed(2));
        }
      } else {
        activeEventSpriteId = null;
        eventSpriteEl.hidden = true;
      }
    }

    updatePourHint();
  }

  function tick(dtSec) {
    if (!initialized || !customerLayer) return;
    const dt = Math.max(0, Math.min(0.1, Number.isFinite(dtSec) ? dtSec : 0));
    if (dt === 0) return;

    const paceMult = Math.min(3.2, currentCustomerSpeed * (currentEventCustomerMult > 1 ? 1.35 : 1));
    const walkSpeed = 58 * paceMult;

    // Spawn cadence ramps naturally as stations/staff unlock and events fire
    const unlockedCount = getUnlockedItems().length;
    const targetInterval = Math.max(
      0.42,
      (2.45 - (unlockedCount - 1) * 0.25) / Math.max(1, currentEventCustomerMult * (0.85 + paceMult * 0.2))
    );

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnCustomer();
      spawnTimer = targetInterval * (0.75 + Math.random() * 0.5);
    }

    for (const c of customers) {
      if (c.state === 'idle') continue;

      if (c.state === 'walking_in') {
        const dx = c.targetX - c.x;
        if (Math.abs(dx) <= walkSpeed * dt) {
          c.x = c.targetX;
          c.state = 'waiting';
          setCustomerClass(c);
        } else {
          c.x += Math.sign(dx) * walkSpeed * dt;
        }
        updateCustomerTransform(c);
      } else if (c.state === 'waiting') {
        c.waitTimer -= dt * paceMult;
        if (c.waitTimer <= 0) {
          c.state = 'served';
          setCustomerClass(c);
        }
      } else if (c.state === 'served') {
        c.serveTimer -= dt;
        if (c.serveTimer <= 0) {
          c.state = 'exiting';
          c.slotIndex = -1;
          c.dir = c.exitX >= c.x ? 1 : -1;
          setCustomerClass(c);
        }
      } else if (c.state === 'exiting') {
        const dx = c.exitX - c.x;
        if (Math.abs(dx) <= walkSpeed * dt * 1.15) {
          c.state = 'idle';
          c.slotIndex = -1;
          setCustomerClass(c);
        } else {
          c.x += Math.sign(dx) * walkSpeed * dt * 1.15;
          updateCustomerTransform(c);
        }
      }
    }
  }

  function resetVisuals() {
    manualTapCount = 0;
    spawnTimer = 0.6;
    activeEventSpriteId = null;
    hasActiveBanner = false;

    for (const c of customers) {
      c.state = 'idle';
      c.slotIndex = -1;
      c.x = 420;
      setCustomerClass(c);
      updateCustomerTransform(c);
    }

    for (const f of floaterPool) {
      if (f.timer) clearTimeout(f.timer);
      f.timer = null;
      f.el.classList.remove('is-playing');
    }
    for (const p of particlePool) {
      if (p.timer) clearTimeout(p.timer);
      p.timer = null;
      p.el.classList.remove('is-playing');
    }
    for (const r of ripplePool) {
      if (r.timer) clearTimeout(r.timer);
      r.timer = null;
      r.el.classList.remove('is-playing');
    }

    STATION_ORDER_KEYS.forEach((key) => setStationProgress(key, 0, false));
    if (sceneEl) sceneEl.classList.remove('has-event-sprite');
    if (eventBannerEl) {
      eventBannerEl.hidden = true;
      eventBannerEl.classList.remove('has-event-sprite');
    }
    if (eventSpriteEl) eventSpriteEl.hidden = true;
    if (comboBadgeEl) comboBadgeEl.hidden = true;
    updatePourHint();
  }

  function init(rootEl, opts = {}) {
    sceneEl = rootEl || document.getElementById('shop-scene');
    if (!sceneEl) return;

    handlers = {
      onSemaverTap: typeof opts.onSemaverTap === 'function' ? opts.onSemaverTap : null,
      onEventTap: typeof opts.onEventTap === 'function' ? opts.onEventTap : null
    };

    signTextEl = sceneEl.querySelector('#sign-branch-text');
    customerLayer = sceneEl.querySelector('#layer-customers');
    fxLayer = sceneEl.querySelector('#scene-fx-layer');
    tapSemaverEl = sceneEl.querySelector('#tap-semaver');
    pourHintEl = sceneEl.querySelector('#pour-hint');
    pourHintTextEl = sceneEl.querySelector('#pour-hint-text');
    comboBadgeEl = sceneEl.querySelector('#combo-badge');
    eventSpriteEl = sceneEl.querySelector('#golden-simit');
    eventRingEl = sceneEl.querySelector('#event-ring-progress');
    eventBannerEl = sceneEl.querySelector('#event-banner');
    eventBannerTextEl = sceneEl.querySelector('#event-banner-text');
    eventBannerBarEl = sceneEl.querySelector('#event-banner-bar');

    stationEls = {
      cay: sceneEl.querySelector('#station-cay'),
      simit: sceneEl.querySelector('#station-simit'),
      pogaca: sceneEl.querySelector('#station-borek'),
      kunefe: sceneEl.querySelector('#station-kunefe')
    };

    cycleEls = {
      cay: sceneEl.querySelector('#cycle-cay'),
      simit: sceneEl.querySelector('#cycle-simit'),
      pogaca: sceneEl.querySelector('#cycle-pogaca'),
      kunefe: sceneEl.querySelector('#cycle-kunefe')
    };

    staffEls = {
      cirak: sceneEl.querySelector('#staff-cirak'),
      garson: sceneEl.querySelector('#staff-garson'),
      usta: sceneEl.querySelector('#staff-usta')
    };

    decorEls = Array.from(sceneEl.querySelectorAll('.decor-item'));

    initPools();

    // CRITICAL: pointerdown ONLY on #tap-semaver (zero double-fire on touch!)
    if (tapSemaverEl) {
      tapSemaverEl.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        manualTapCount++;
        updatePourHint();
        if (handlers.onSemaverTap) {
          handlers.onSemaverTap(e);
        }
      });
    }

    // Standard click on floating event sprite (#golden-simit / #komsu-ikrami)
    if (eventSpriteEl) {
      eventSpriteEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!activeEventSpriteId) return;
        const spriteId = activeEventSpriteId;
        if (handlers.onEventTap) {
          handlers.onEventTap(spriteId, e);
        }
      });
    }

    initialized = true;
    // Start with one friendly cozy customer strolling in right away
    spawnCustomer();
  }

  window.Firin.scene = {
    init,
    syncState,
    spawnTapFloater,
    spawnSaleFloater,
    triggerStationPulse,
    triggerMilestoneFlash,
    spawnEventBurst,
    setStationProgress,
    tick,
    resetVisuals
  };
})();
