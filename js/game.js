(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const audio = Firin.audio;
  const storage = Firin.storage;
  const renderer = Firin.renderer;

  const CUST_SHIRTS = ['#0ea5e9', '#f97316', '#a855f7', '#10b981', '#ec4899', '#eab308', '#6366f1'];
  const CUST_HATS = ['#7c2d12', '#1e293b', '#be123c', '#0f766e', '#92400e', '#4c1d95'];
  const SKINS = ['#fde2c4', '#f1c29b', '#e2ad84'];

  let canvas = null;
  let ctx = null;
  let viewW = 390;
  let viewH = 844;
  let dpr = 1;
  let rafId = null;
  let lastMs = 0;
  let animTime = 0;
  let saveAcc = 0;

  let state = null;
  let player = null;
  let staffActors = [];
  let customers = [];
  let nextActorId = 1;

  let trays = {
    oven1: 3, // Starts stocked so first pickup is instant!
    oven2: 0,
    semaver: 3,
    counterSimit: 1,
    counterCay: 1,
    winSimit: 0,
  };
  let oven1Timer = 0;
  let oven2Timer = 0;
  let semaverTimer = 0;
  let custSpawnTimer = 0.8;
  let winSpawnTimer = 1.6;
  let serveTimer = 0;
  let winServeTimer = 0;
  let pickupCooldown = 0;
  let dropCooldown = 0;
  let padDrainAcc = 0;

  let counter = { cashPile: 0 };
  let windowState = { cashPile: 0 };
  let tables = {};
  let popScales = {};
  let flyingItems = [];
  let particles = [];
  let floaters = [];

  const cam = { x: 280, y: 360, zoom: 0.78 };
  const joystick = { active: false, pointerId: null, startX: 0, startY: 0, curX: 0, curY: 0, dx: 0, dy: 0 };
  const keys = Object.create(null);

  // DOM refs
  const els = {};
  let resetArmed = false;

  function initWorldObjects() {
    player = {
      id: 0,
      x: 198,
      y: 368,
      vx: 0,
      vy: 0,
      isWalking: false,
      isChef: true,
      shirt: '#ef4444',
      apron: '#ffffff',
      skin: '#fde2c4',
      scale: 1.06,
      stack: [],
      state: 'player',
    };
    staffActors = [];
    customers = [];
    tables = {};
    popScales = {};
    config.TABLES.forEach((t) => {
      tables[t.id] = { dirty: false, cleanProgress: 0, tipCash: 0 };
      popScales[t.id] = 1;
    });
    popScales.oven1 = 1;
    popScales.oven2 = 1;
    popScales.semaver = 1;
    popScales.window = 1;
    counter.cashPile = 0;
    windowState.cashPile = 0;
    trays = { oven1: 4, oven2: 0, semaver: 3, counterSimit: 1, counterCay: 1, winSimit: 0 };
    flyingItems = [];
    particles = [];
    floaters = [];
    syncStaffActors();
  }

  function getSpeed() {
    const vals = config.CHAR_UPGRADES.speed.values;
    return vals[Math.min(vals.length - 1, state.upgrades.speed || 0)];
  }
  function getCap() {
    const vals = config.CHAR_UPGRADES.capacity.values;
    return vals[Math.min(vals.length - 1, state.upgrades.capacity || 0)];
  }
  function getIncomeMult() {
    const vals = config.CHAR_UPGRADES.income.values;
    const upMult = vals[Math.min(vals.length - 1, state.upgrades.income || 0)];
    const brMult = config.BRANCHES[state.branchIndex].mult;
    return upMult * brMult;
  }

  function syncStaffActors() {
    Object.keys(config.STAFF_DEFS).forEach((id, i) => {
      if (!state.unlocked.staff[id]) return;
      if (staffActors.find((a) => a.staffId === id)) return;
      const def = config.STAFF_DEFS[id];
      const home = {
        cirak: { x: 185, y: 268 },
        garson: { x: 205, y: 380 },
        kasiyer: { x: 398, y: 294 },
        cayci: { x: 334, y: 268 },
      }[id] || { x: 220 + i * 30, y: 290 };
      staffActors.push({
        id: 500 + i,
        staffId: id,
        x: home.x,
        y: home.y,
        homeX: home.x,
        homeY: home.y,
        vx: 0,
        vy: 0,
        isWalking: false,
        shirt: def.shirt,
        hat: def.hat,
        apron: def.apron,
        skin: '#fde2c4',
        scale: 0.96,
        stack: [],
        state: 'staff',
        speed: def.speed,
        actionCd: 0,
        targetTableId: null,
      });
    });
  }

  function addFloater(text, x, y, color) {
    for (let i = floaters.length - 1; i >= 0; i--) {
      if (Math.hypot(floaters[i].x - x, floaters[i].y - y) < 38) floaters.splice(i, 1);
    }
    if (floaters.length >= 4) floaters.shift();
    floaters.push({ text, x, y, life: 0.9, maxLife: 0.9, color: color || '#16a34a' });
  }

  function addConfetti(x, y, color, count) {
    const palette = [color || '#f59e0b', '#22c55e', '#3b82f6', '#ef4444', '#facc15'];
    for (let i = 0; i < (count || 14); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 48 + Math.random() * 90;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 28,
        r: 3 + Math.random() * 3,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        color: palette[i % palette.length],
      });
    }
  }

  function showToast(msg) {
    if (!els.toastRegion) return;
    els.toastRegion.innerHTML = '';
    const d = document.createElement('div');
    d.className = 'toast-pill';
    d.textContent = msg;
    els.toastRegion.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 2000);
  }

  function isPadVisible(pad) {
    if ((state.padPaid[pad.id] || 0) >= pad.cost) return false;
    if (pad.requires && (state.padPaid[pad.requires] || 0) < config.PADS.find((x) => x.id === pad.requires).cost) {
      return false;
    }
    return true;
  }

  function completePad(pad) {
    state.padPaid[pad.id] = pad.cost;
    const t = pad.target;
    if (t.kind === 'table') {
      state.unlocked.tables[t.id] = true;
      popScales[t.id] = 1.4;
    } else if (t.kind === 'station') {
      state.unlocked.stations[t.id] = true;
      popScales[t.id] = 1.4;
      trays[t.id] = 3;
    } else if (t.kind === 'window') {
      state.unlocked.window = true;
      popScales.window = 1.4;
      trays.winSimit = 2;
    } else if (t.kind === 'staff') {
      state.unlocked.staff[t.id] = true;
      syncStaffActors();
    } else if (t.kind === 'upgrade' && t.id === 'speed') {
      state.upgrades.speed = Math.min(config.CHAR_UPGRADES.speed.costs.length, (state.upgrades.speed || 0) + 1);
    }
    audio.playUnlockFanfare();
    addConfetti(pad.x, pad.y, pad.color, 20);
    addFloater(`${pad.title}!`, pad.x, pad.y - 34, pad.color);
    showToast(`${pad.title} açıldı!`);
    storage.save(state);
    updateHud();
  }

  function addCashAndXp(amt) {
    const val = Math.max(1, Math.round(amt));
    state.cash += val;
    state.totalEarned += val;
    state.stats.collected += val;

    // Smooth branch progression check
    const curBranch = config.BRANCHES[state.branchIndex];
    if (state.branchIndex < config.BRANCHES.length - 1 && state.totalEarned >= curBranch.xpTarget) {
      state.branchIndex += 1;
      const nb = config.BRANCHES[state.branchIndex];
      audio.playUnlockFanfare();
      addConfetti(player.x, player.y - 20, '#facc15', 22);
      showToast(`Yeni Şube: ${nb.name}! (×${nb.mult.toFixed(2)})`);
    }
    if (els.cashPill) {
      els.cashPill.classList.remove('pop');
      void els.cashPill.offsetWidth;
      els.cashPill.classList.add('pop');
    }
  }

  function moveActor(actor, tx, ty, speed, dt) {
    const dx = tx - actor.x;
    const dy = ty - actor.y;
    const d = Math.hypot(dx, dy);
    if (d <= speed * dt) {
      actor.x = tx;
      actor.y = ty;
      actor.vx = 0;
      actor.vy = 0;
      actor.isWalking = false;
      return true;
    }
    actor.vx = (dx / d) * speed;
    actor.vy = (dy / d) * speed;
    actor.x += actor.vx * dt;
    actor.y += actor.vy * dt;
    actor.isWalking = true;
    return false;
  }

  function findFreeSeat() {
    const taken = new Set(
      customers
        .filter((c) => c.tableId && (c.state === 'to_seat' || c.state === 'eating'))
        .map((c) => `${c.tableId}:${c.seatIdx}`)
    );
    for (let i = 0; i < config.TABLES.length; i++) {
      const t = config.TABLES[i];
      if (!state.unlocked.tables[t.id] || tables[t.id].dirty) continue;
      for (let s = 0; s < t.seats.length; s++) {
        if (!taken.has(`${t.id}:${s}`)) {
          return { tableId: t.id, seatIdx: s, x: t.x + t.seats[s].dx, y: t.y + t.seats[s].dy, cfg: t };
        }
      }
    }
    return null;
  }

  function spawnCustomer(isWindow) {
    if (isWindow) {
      const q = customers.filter((c) => c.state === 'to_win' || c.state === 'win_queuing');
      if (q.length >= config.TAKEAWAY_WINDOW.queueSlots.length) return;
      const used = new Set(q.map((c) => c.queueSlot));
      const slot = used.has(0) ? 1 : 0;
      const slotPt = config.TAKEAWAY_WINDOW.queueSlots[slot];
      customers.push({
        id: nextActorId++,
        x: 550,
        y: 660,
        targetX: slotPt.x,
        targetY: slotPt.y,
        queueSlot: slot,
        orderType: 'simit',
        orderQty: 1 + (Math.random() < 0.45 ? 1 : 0),
        state: 'to_win',
        isWalking: true,
        shirt: CUST_SHIRTS[Math.floor(Math.random() * CUST_SHIRTS.length)],
        hat: CUST_HATS[Math.floor(Math.random() * CUST_HATS.length)],
        skin: SKINS[Math.floor(Math.random() * SKINS.length)],
        scale: 0.94,
      });
      return;
    }

    const q = customers.filter((c) => c.state === 'to_queue' || c.state === 'queuing');
    if (q.length >= config.COUNTER.queueSlots.length) return;
    const used = new Set(q.map((c) => c.queueSlot));
    let slot = 0;
    while (used.has(slot) && slot < config.COUNTER.queueSlots.length) slot++;
    if (slot >= config.COUNTER.queueSlots.length) return;
    const slotPt = config.COUNTER.queueSlots[slot];
    const orderType = Math.random() < 0.56 ? 'simit' : 'cay';
    customers.push({
      id: nextActorId++,
      x: 340 + Math.random() * 80,
      y: 690,
      targetX: slotPt.x,
      targetY: slotPt.y,
      queueSlot: slot,
      orderType,
      orderQty: 1 + (Math.random() < 0.35 ? 1 : 0),
      wantDineIn: Math.random() < 0.62,
      tableId: null,
      seatIdx: -1,
      hasBag: false,
      eatTimer: 0,
      state: 'to_queue',
      isWalking: true,
      shirt: CUST_SHIRTS[Math.floor(Math.random() * CUST_SHIRTS.length)],
      hat: CUST_HATS[Math.floor(Math.random() * CUST_HATS.length)],
      skin: SKINS[Math.floor(Math.random() * SKINS.length)],
      scale: 0.94 + Math.random() * 0.08,
    });
  }

  function step(dt) {
    animTime += dt;

    // 1. Pop bounce decay
    Object.keys(popScales).forEach((k) => {
      if (popScales[k] > 1) popScales[k] = Math.max(1, popScales[k] - dt * 1.8);
    });

    // 2. Player movement (dynamic joystick OR WASD/arrows)
    let ix = 0;
    let iy = 0;
    if (joystick.active) {
      const dx = joystick.curX - joystick.startX;
      const dy = joystick.curY - joystick.startY;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const mag = Math.min(1, d / 32);
        ix = (dx / d) * mag;
        iy = (dy / d) * mag;
      }
    } else {
      if (keys.ArrowLeft || keys.KeyA) ix -= 1;
      if (keys.ArrowRight || keys.KeyD) ix += 1;
      if (keys.ArrowUp || keys.KeyW) iy -= 1;
      if (keys.ArrowDown || keys.KeyS) iy += 1;
      const d = Math.hypot(ix, iy);
      if (d > 1) { ix /= d; iy /= d; }
    }
    const speed = getSpeed();
    player.vx = ix * speed;
    player.vy = iy * speed;
    player.x = Math.max(config.WORLD.floorMinX, Math.min(config.WORLD.floorMaxX, player.x + player.vx * dt));
    player.y = Math.max(config.WORLD.floorMinY, Math.min(config.WORLD.floorMaxY, player.y + player.vy * dt));
    player.isWalking = Math.hypot(player.vx, player.vy) > 8;
    if (player.isWalking && els.joyHint && !els.joyHint.hidden) {
      els.joyHint.hidden = true;
    }

    // 3. Station auto-production (NO burning, smooth rewarding rhythm!)
    const prodBoost = state.unlocked.staff.cayci ? 1.38 : 1.0;
    oven1Timer += dt;
    if (oven1Timer >= config.STATIONS.oven1.produceSec) {
      oven1Timer = 0;
      if (trays.oven1 < config.STATIONS.oven1.maxStack) trays.oven1++;
    }
    if (state.unlocked.stations.oven2) {
      oven2Timer += dt;
      if (oven2Timer >= config.STATIONS.oven2.produceSec) {
        oven2Timer = 0;
        if (trays.oven2 < config.STATIONS.oven2.maxStack) trays.oven2++;
      }
    }
    semaverTimer += dt * prodBoost;
    if (semaverTimer >= config.STATIONS.semaver.produceSec) {
      semaverTimer = 0;
      if (trays.semaver < config.STATIONS.semaver.maxStack) trays.semaver++;
    }

    // 4. Player auto-pickup stacks near trays
    pickupCooldown = Math.max(0, pickupCooldown - dt);
    const cap = getCap();
    if (pickupCooldown <= 0 && player.stack.length < cap) {
      const checks = [
        { key: 'oven1', type: 'simit', x: config.STATIONS.oven1.trayX, y: config.STATIONS.oven1.trayY },
        { key: 'oven2', type: 'simit', x: config.STATIONS.oven2.trayX, y: config.STATIONS.oven2.trayY, req: () => state.unlocked.stations.oven2 },
        { key: 'semaver', type: 'cay', x: config.STATIONS.semaver.trayX, y: config.STATIONS.semaver.trayY },
      ];
      for (let i = 0; i < checks.length; i++) {
        const ch = checks[i];
        if (ch.req && !ch.req()) continue;
        if (trays[ch.key] > 0 && Math.hypot(player.x - ch.x, player.y - ch.y) < 56) {
          trays[ch.key]--;
          player.stack.push(ch.type);
          flyingItems.push({ kind: ch.type, x0: ch.x, y0: ch.y, x1: player.x, y1: player.y - 26, t: 0, dur: 0.16 });
          audio.playPickup(player.stack.length);
          pickupCooldown = 0.11;
          break;
        }
      }
    }

    // 5. Player auto-drop stacks at Counter OR Takeaway Window
    dropCooldown = Math.max(0, dropCooldown - dt);
    if (dropCooldown <= 0 && player.stack.length > 0) {
      if (Math.hypot(player.x - config.COUNTER.dropX, player.y - config.COUNTER.dropY) < 62) {
        const item = player.stack.pop();
        if (item === 'simit') trays.counterSimit++;
        else trays.counterCay++;
        flyingItems.push({ kind: item, x0: player.x, y0: player.y - 26, x1: config.COUNTER.x - 20, y1: config.COUNTER.y, t: 0, dur: 0.14 });
        audio.playDrop();
        dropCooldown = 0.085;
      } else if (
        state.unlocked.window &&
        Math.hypot(player.x - config.TAKEAWAY_WINDOW.dropX, player.y - config.TAKEAWAY_WINDOW.dropY) < 56
      ) {
        const idx = player.stack.lastIndexOf('simit');
        if (idx >= 0) {
          player.stack.splice(idx, 1);
          trays.winSimit++;
          flyingItems.push({ kind: 'simit', x0: player.x, y0: player.y - 26, x1: config.TAKEAWAY_WINDOW.x, y1: config.TAKEAWAY_WINDOW.y, t: 0, dur: 0.14 });
          audio.playDrop();
          dropCooldown = 0.09;
        }
      }
    }

    // 6. Cash pile magnet sweep!
    if (counter.cashPile > 0 && Math.hypot(player.x - config.COUNTER.cashX, player.y - config.COUNTER.cashY) < 54) {
      const amt = counter.cashPile;
      counter.cashPile = 0;
      addCashAndXp(amt);
      audio.playCoin();
      for (let i = 0; i < Math.min(5, Math.ceil(amt / 20)); i++) {
        flyingItems.push({ kind: 'cash', x0: config.COUNTER.cashX, y0: config.COUNTER.cashY, x1: player.x, y1: player.y - 20, t: -i * 0.03, dur: 0.22 });
      }
      addFloater(`+${amt}₺`, config.COUNTER.cashX, config.COUNTER.cashY - 24, '#16a34a');
    }
    if (windowState.cashPile > 0 && Math.hypot(player.x - config.TAKEAWAY_WINDOW.cashX, player.y - config.TAKEAWAY_WINDOW.cashY) < 54) {
      const amt = windowState.cashPile;
      windowState.cashPile = 0;
      addCashAndXp(amt);
      audio.playCoin();
      addFloater(`+${amt}₺`, config.TAKEAWAY_WINDOW.cashX, config.TAKEAWAY_WINDOW.cashY - 24, '#16a34a');
    }

    // 7. Dirty table cleaning & tip collection (walk close for 0.8s!)
    config.TABLES.forEach((tCfg) => {
      if (!state.unlocked.tables[tCfg.id]) return;
      const ts = tables[tCfg.id];
      const nearPlayer = Math.hypot(player.x - tCfg.x, player.y - tCfg.y) < 70;
      if (ts.tipCash > 0 && nearPlayer) {
        const amt = ts.tipCash;
        ts.tipCash = 0;
        addCashAndXp(amt);
        audio.playCoin();
        addFloater(`+${amt}₺`, tCfg.x + 18, tCfg.y - 22, '#16a34a');
      }
      if (ts.dirty) {
        if (nearPlayer) {
          ts.cleanProgress += dt / 0.72;
          if (ts.cleanProgress >= 1) {
            ts.dirty = false;
            ts.cleanProgress = 0;
            state.stats.cleaned += 1;
            audio.playClean();
            addConfetti(tCfg.x, tCfg.y - 6, '#22c55e', 8);
            addFloater('Temiz!', tCfg.x, tCfg.y - 28, '#14b8a6');
          }
        } else if (!staffActors.some((s) => s.targetTableId === tCfg.id)) {
          ts.cleanProgress = Math.max(0, ts.cleanProgress - dt * 0.6);
        }
      }
    });

    // 8. Floor Unlock Pads cash drain!
    let onAnyPad = false;
    config.PADS.forEach((pad) => {
      if (!isPadVisible(pad)) return;
      const inside =
        Math.abs(player.x - pad.x) < pad.w / 2 + 12 &&
        Math.abs(player.y - pad.y) < pad.h / 2 + 12;
      if (!inside || state.cash <= 0) return;
      onAnyPad = true;
      padDrainAcc += dt;
      if (padDrainAcc >= 0.055) {
        padDrainAcc = 0;
        const rem = pad.cost - (state.padPaid[pad.id] || 0);
        const chunk = Math.min(rem, state.cash, Math.max(8, Math.ceil(pad.cost / 16)));
        if (chunk > 0) {
          state.cash -= chunk;
          state.padPaid[pad.id] = (state.padPaid[pad.id] || 0) + chunk;
          flyingItems.push({ kind: 'cash', x0: player.x, y0: player.y - 20, x1: pad.x, y1: pad.y, t: 0, dur: 0.18 });
          audio.playPadTick();
          if (state.padPaid[pad.id] >= pad.cost) {
            completePad(pad);
          }
        }
      }
    });
    if (!onAnyPad) padDrainAcc = 0;

    // 9. Autonomous Staff AI (real visible workers!)
    staffActors.forEach((a) => {
      a.actionCd = Math.max(0, a.actionCd - dt);
      if (a.staffId === 'cirak' || a.staffId === 'cayci') {
        const wantType = a.staffId === 'cayci' ? 'cay' : (trays.counterSimit <= trays.counterCay ? 'simit' : 'cay');
        const src = wantType === 'cay'
          ? { key: 'semaver', x: config.STATIONS.semaver.trayX, y: config.STATIONS.semaver.trayY }
          : (state.unlocked.stations.oven2 && trays.oven2 > trays.oven1
              ? { key: 'oven2', x: config.STATIONS.oven2.trayX, y: config.STATIONS.oven2.trayY }
              : { key: 'oven1', x: config.STATIONS.oven1.trayX, y: config.STATIONS.oven1.trayY });

        if (a.stack.length < 3 && trays[src.key] > 0 && a.stack.every((x) => x === wantType)) {
          if (moveActor(a, src.x, src.y + 18, a.speed, dt) && a.actionCd <= 0) {
            trays[src.key]--;
            a.stack.push(wantType);
            a.actionCd = 0.22;
          }
        } else if (a.stack.length > 0) {
          if (moveActor(a, config.COUNTER.dropX, config.COUNTER.dropY, a.speed, dt) && a.actionCd <= 0) {
            const it = a.stack.pop();
            if (it === 'simit') trays.counterSimit++;
            else trays.counterCay++;
            a.actionCd = 0.16;
          }
        } else {
          moveActor(a, a.homeX, a.homeY, a.speed * 0.7, dt);
        }
      } else if (a.staffId === 'garson') {
        const dirtyCfg = config.TABLES.find((t) => state.unlocked.tables[t.id] && tables[t.id].dirty);
        if (dirtyCfg) {
          a.targetTableId = dirtyCfg.id;
          if (moveActor(a, dirtyCfg.x, dirtyCfg.y + 28, a.speed, dt)) {
            const ts = tables[dirtyCfg.id];
            ts.cleanProgress += dt / 0.85;
            if (ts.cleanProgress >= 1) {
              ts.dirty = false;
              ts.cleanProgress = 0;
              if (ts.tipCash > 0) { addCashAndXp(ts.tipCash); ts.tipCash = 0; }
              state.stats.cleaned += 1;
              audio.playClean();
              addConfetti(dirtyCfg.x, dirtyCfg.y - 6, '#8b5cf6', 8);
              a.targetTableId = null;
            }
          }
        } else {
          a.targetTableId = null;
          moveActor(a, a.homeX, a.homeY, a.speed * 0.7, dt);
        }
      } else {
        // Kasiyer stands at counter speeding service!
        moveActor(a, a.homeX, a.homeY, a.speed, dt);
      }
    });

    // 10. Customer spawn & checkout flow (ZERO frustrating timers!)
    custSpawnTimer -= dt;
    if (custSpawnTimer <= 0) {
      spawnCustomer(false);
      custSpawnTimer = 2.6 + Math.random() * 1.1;
    }
    if (state.unlocked.window) {
      winSpawnTimer -= dt;
      if (winSpawnTimer <= 0) {
        spawnCustomer(true);
        winSpawnTimer = 3.6 + Math.random() * 1.4;
      }
    }

    // Main counter serve
    const front = customers
      .filter((c) => c.state === 'queuing')
      .sort((a, b) => a.queueSlot - b.queueSlot)[0];
    if (front) {
      const avail = front.orderType === 'simit' ? trays.counterSimit : trays.counterCay;
      if (avail >= front.orderQty) {
        const serveDur = state.unlocked.staff.kasiyer ? 0.52 : 0.9;
        serveTimer += dt;
        if (serveTimer >= serveDur) {
          serveTimer = 0;
          if (front.orderType === 'simit') trays.counterSimit -= front.orderQty;
          else trays.counterCay -= front.orderQty;
          const unit = front.orderType === 'simit' ? 20 : 15;
          const bill = Math.round(unit * front.orderQty * getIncomeMult());
          counter.cashPile += bill;
          state.stats.served += 1;
          audio.playDrop();

          const seat = front.wantDineIn ? findFreeSeat() : null;
          if (seat) {
            front.tableId = seat.tableId;
            front.seatIdx = seat.seatIdx;
            front.targetX = seat.x;
            front.targetY = seat.y;
            front.state = 'to_seat';
          } else {
            front.hasBag = true;
            front.state = 'leaving';
            front.targetX = 370 + Math.random() * 50;
            front.targetY = 700;
          }
        }
      }
    } else {
      serveTimer = 0;
    }

    // Takeaway window serve
    const wFront = customers
      .filter((c) => c.state === 'win_queuing')
      .sort((a, b) => a.queueSlot - b.queueSlot)[0];
    if (wFront && trays.winSimit >= wFront.orderQty) {
      winServeTimer += dt;
      if (winServeTimer >= 0.7) {
        winServeTimer = 0;
        trays.winSimit -= wFront.orderQty;
        const bill = Math.round((20 * wFront.orderQty + config.TAKEAWAY_WINDOW.bonusPrice) * getIncomeMult());
        windowState.cashPile += bill;
        state.stats.served += 1;
        wFront.hasBag = true;
        wFront.state = 'leaving';
        wFront.targetX = 560;
        wFront.targetY = 690;
        audio.playDrop();
      }
    }

    // Update customer states
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      if (c.state === 'to_queue') {
        if (moveActor(c, c.targetX, c.targetY, 108, dt)) c.state = 'queuing';
      } else if (c.state === 'to_win') {
        if (moveActor(c, c.targetX, c.targetY, 108, dt)) c.state = 'win_queuing';
      } else if (c.state === 'to_seat') {
        if (moveActor(c, c.targetX, c.targetY, 100, dt)) {
          c.state = 'eating';
          c.eatTimer = 4.6 + Math.random() * 2.0;
        }
      } else if (c.state === 'eating') {
        c.eatTimer -= dt;
        if (c.eatTimer <= 0) {
          const ts = tables[c.tableId];
          if (ts) {
            ts.dirty = true;
            ts.tipCash += Math.round(12 * getIncomeMult());
          }
          c.tableId = null;
          c.seatIdx = -1;
          c.state = 'leaving';
          c.targetX = 360 + Math.random() * 55;
          c.targetY = 700;
        }
      } else if (c.state === 'leaving') {
        if (moveActor(c, c.targetX, c.targetY, 118, dt)) customers.splice(i, 1);
      }
    }

    // 11. Update VFX pools
    for (let i = flyingItems.length - 1; i >= 0; i--) {
      flyingItems[i].t += dt;
      if (flyingItems[i].t >= flyingItems[i].dur) flyingItems.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      floaters[i].life -= dt;
      if (floaters[i].life <= 0) floaters.splice(i, 1);
    }

    // 12. Crisp framing showing entire bright bakery on 390px iPhone portrait
    const fitZoom = Math.min(viewW / 564, viewH / 710);
    cam.zoom = Math.max(0.62, Math.min(0.95, fitZoom));
    const targetCamX = 280 + (player.x - 280) * 0.08;
    const targetCamY = 344 + (player.y - 362) * 0.1;
    cam.x += (targetCamX - cam.x) * Math.min(1, dt * 8);
    cam.y += (targetCamY - cam.y) * Math.min(1, dt * 8);

    // Autosave every 4s
    saveAcc += dt;
    if (saveAcc >= 4) {
      saveAcc = 0;
      storage.save(state);
    }
  }

  function updateHud() {
    if (els.cashVal) els.cashVal.textContent = `${state.cash.toLocaleString('tr-TR')}₺`;
    const curB = config.BRANCHES[state.branchIndex];
    const prevTarget = state.branchIndex > 0 ? config.BRANCHES[state.branchIndex - 1].xpTarget : 0;
    const prog = state.branchIndex >= config.BRANCHES.length - 1
      ? 1
      : Math.max(0, Math.min(1, (state.totalEarned - prevTarget) / Math.max(1, curB.xpTarget - prevTarget)));
    if (els.branchLabel) els.branchLabel.textContent = `${curB.name} · Sv.${state.branchIndex + 1}`;
    if (els.branchFill) els.branchFill.style.width = `${Math.round(prog * 100)}%`;
    if (els.btnMute) els.btnMute.setAttribute('aria-pressed', state.settings.soundMuted ? 'true' : 'false');
  }

  function renderUpgradeModal() {
    const body = els.upgradeBody;
    body.innerHTML = '';
    Object.keys(config.CHAR_UPGRADES).forEach((k) => {
      const up = config.CHAR_UPGRADES[k];
      const lv = state.upgrades[k] || 0;
      const maxed = lv >= up.costs.length;
      const cost = maxed ? 0 : up.costs[lv];
      const card = document.createElement('div');
      card.className = 'up-card';
      card.innerHTML = `
        <div class="up-info">
          <div class="up-title">${up.name} <span class="up-lv">Sv.${lv + 1}</span></div>
          <div class="up-desc">${up.desc}</div>
        </div>
        <button type="button" class="up-btn" ${maxed || state.cash < cost ? 'disabled' : ''}>
          ${maxed ? 'MAKS' : `${cost}₺`}
        </button>
      `;
      const btn = card.querySelector('button');
      if (!maxed) {
        btn.addEventListener('click', () => {
          audio.unlock();
          if (state.cash < cost) return;
          state.cash -= cost;
          state.upgrades[k] = lv + 1;
          audio.playUpgrade();
          addConfetti(player.x, player.y - 20, '#f59e0b', 12);
          showToast(`${up.name} yükseltildi!`);
          storage.save(state);
          updateHud();
          renderUpgradeModal();
        });
      }
      body.appendChild(card);
    });
  }

  function resize() {
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
  }

  function loop(nowMs) {
    rafId = window.requestAnimationFrame(loop);
    if (!lastMs) { lastMs = nowMs; return; }
    const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
    lastMs = nowMs;
    step(dt);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderer.render(
      ctx,
      viewW,
      viewH,
      {
        player,
        staffActors,
        customers,
        trays,
        counter,
        windowState,
        tables,
        unlocked: state.unlocked,
        visiblePads: config.PADS.filter(isPadVisible),
        padPaid: state.padPaid,
        popScales,
        flyingItems,
        particles,
        floaters,
        joystick,
        cam,
      },
      animTime
    );
    updateHud();
  }

  function bindInputs() {
    canvas.addEventListener('pointerdown', (e) => {
      audio.unlock();
      if (joystick.active) return;
      joystick.active = true;
      joystick.pointerId = e.pointerId;
      joystick.startX = e.clientX;
      joystick.startY = e.clientY;
      joystick.curX = e.clientX;
      joystick.curY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!joystick.active || e.pointerId !== joystick.pointerId) return;
      joystick.curX = e.clientX;
      joystick.curY = e.clientY;
    });
    const endJoy = (e) => {
      if (!joystick.active || (e.pointerId !== undefined && e.pointerId !== joystick.pointerId)) return;
      joystick.active = false;
      joystick.pointerId = null;
    };
    canvas.addEventListener('pointerup', endJoy);
    canvas.addEventListener('pointercancel', endJoy);

    window.addEventListener('keydown', (e) => { keys[e.code] = true; audio.unlock(); });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });

    // Strictly prevent iOS Safari pinch and double-tap zoom
    const preventZoom = (e) => {
      e.preventDefault();
    };
    document.addEventListener('gesturestart', preventZoom, { passive: false });
    document.addEventListener('gesturechange', preventZoom, { passive: false });
    document.addEventListener('gestureend', preventZoom, { passive: false });
    document.addEventListener('dblclick', preventZoom, { passive: false });
    document.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches && e.touches.length > 1) e.preventDefault();
      },
      { passive: false }
    );
  }

  function boot() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    els.cashPill = document.getElementById('pill-cash');
    els.cashVal = document.getElementById('cash-val');
    els.branchLabel = document.getElementById('branch-label');
    els.branchFill = document.getElementById('branch-fill');
    els.btnUpgrade = document.getElementById('btn-upgrade');
    els.btnMute = document.getElementById('btn-mute');
    els.btnSettings = document.getElementById('btn-settings');
    els.modalUpgrade = document.getElementById('modal-upgrade');
    els.upgradeBody = document.getElementById('upgrade-body');
    els.btnUpgradeClose = document.getElementById('btn-upgrade-close');
    els.modalSettings = document.getElementById('modal-settings');
    els.btnResetArm = document.getElementById('btn-reset-arm');
    els.btnResetConfirm = document.getElementById('btn-reset-confirm');
    els.btnSettingsClose = document.getElementById('btn-settings-close');
    els.toastRegion = document.getElementById('toast-region');
    els.joyHint = document.querySelector('.joy-hint');

    state = storage.load();
    audio.init(state.settings.soundMuted);
    initWorldObjects();
    resize();
    window.addEventListener('resize', resize);
    bindInputs();

    // Seed 2 welcoming customers right away!
    spawnCustomer(false);
    spawnCustomer(false);

    els.btnUpgrade.addEventListener('click', () => {
      audio.unlock(); audio.playUiTap();
      renderUpgradeModal();
      els.modalUpgrade.hidden = false;
    });
    els.btnUpgradeClose.addEventListener('click', () => { els.modalUpgrade.hidden = true; });
    els.btnMute.addEventListener('click', () => {
      audio.unlock();
      state.settings.soundMuted = !state.settings.soundMuted;
      audio.setMuted(state.settings.soundMuted);
      if (!state.settings.soundMuted) audio.playUiTap();
      storage.save(state);
      updateHud();
    });
    els.btnSettings.addEventListener('click', () => {
      audio.unlock(); audio.playUiTap();
      resetArmed = false;
      els.btnResetArm.hidden = false;
      els.btnResetConfirm.hidden = true;
      els.modalSettings.hidden = false;
    });
    els.btnSettingsClose.addEventListener('click', () => { els.modalSettings.hidden = true; });
    els.btnResetArm.addEventListener('click', () => {
      resetArmed = true;
      els.btnResetArm.hidden = true;
      els.btnResetConfirm.hidden = false;
    });
    els.btnResetConfirm.addEventListener('click', () => {
      if (!resetArmed) return;
      storage.setResetting(true);
      try {
        const keepMuted = state.settings.soundMuted;
        storage.clear();
        state = storage.createInitialState(keepMuted);
        initWorldObjects();
        spawnCustomer(false);
      } finally {
        storage.setResetting(false);
      }
      storage.save(state);
      els.modalSettings.hidden = true;
      showToast('Oyun sıfırlandı!');
      updateHud();
    });

    window.addEventListener('pagehide', () => storage.save(state));
    document.addEventListener('visibilitychange', () => { if (document.hidden) storage.save(state); });

    // Debug hook for Playwright E2E verification
    Firin._debug = {
      getState: () => state,
      getPlayer: () => player,
      getCustomers: () => customers,
      getStaff: () => staffActors,
      getTrays: () => trays,
      getCashPiles: () => ({ counter: counter.cashPile, window: windowState.cashPile }),
      getTables: () => tables,
      teleportPlayer: (x, y) => { player.x = x; player.y = y; },
      advance: (sec) => {
        const n = Math.max(1, Math.ceil(sec / 0.04));
        const d = sec / n;
        for (let i = 0; i < n; i++) step(d);
      },
    };

    updateHud();
    lastMs = performance.now ? performance.now() : Date.now();
    rafId = window.requestAnimationFrame(loop);
  }

  Firin.game = Object.freeze({ boot });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
