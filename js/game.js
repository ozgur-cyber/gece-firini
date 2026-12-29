(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const audio = Firin.audio;
  const storage = Firin.storage;
  const meshes = Firin.meshes3d;
  const world3d = Firin.world3d;

  const CUST_SHIRTS = ['#0ea5e9', '#f97316', '#8b5cf6', '#10b981', '#ec4899', '#eab308', '#3b82f6', '#14b8a6'];
  const CUST_HATS = ['#7c2d12', '#1e293b', '#be123c', '#0f766e', '#92400e', '#4338ca'];
  const SKINS = ['#fde2c4', '#f1c29b', '#e2ad84'];

  let state = null;
  let player = null;
  let staffActors = [];
  let customers = [];
  let nextId = 1;

  let stationTrays = {};
  let stationTimers = {};
  let mainStock = {};
  let expressStock = {};
  let mainCash = 0;
  let expressCash = 0;
  let tableRuntime = {};

  let animTime = 0;
  let lastMs = 0;
  let saveAcc = 0;
  let pickupCd = 0;
  let dropCd = 0;
  let padAcc = 0;
  let mainSpawnTimer = 0.6;
  let expSpawnTimer = 1.4;
  let mainServeTimer = 0;
  let expServeTimer = 0;
  let comboStreak = 0;
  let rushTimer = 0;
  let rushCooldown = 54;
  let turboTimer = 0;
  let bonusDrop = { active: false, x: 0, z: 0, ttl: 0, cooldown: 30 };

  const joystick = { active: false, pointerId: null, sx: 0, sy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };
  const keys = Object.create(null);
  const els = {};
  let resetArmed = false;

  function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }

  function getPlayerSpeed() {
    const v = config.UPGRADES.speed.values;
    const base = v[Math.min(v.length - 1, state.upgrades.speed || 0)];
    return base * (turboTimer > 0 ? 1.4 : 1.0);
  }
  function getPlayerCap() {
    const v = config.UPGRADES.capacity.values;
    return v[Math.min(v.length - 1, state.upgrades.capacity || 0)];
  }
  function getOvenSpeedMult() {
    const v = config.UPGRADES.ovenSpeed.values;
    return v[Math.min(v.length - 1, state.upgrades.ovenSpeed || 0)];
  }
  function getComboMult() {
    return 1 + Math.min(10, comboStreak) * 0.1;
  }
  function getPadCost(pad) {
    return config.getPadCost(pad, state.chapterIndex);
  }
  function getIncomeMult() {
    const v = config.UPGRADES.income.values;
    const ch = config.getChapter(state.chapterIndex);
    const zoneBonus = 1 + (Object.values(state.unlocked.zones).filter(Boolean).length - 1) * 0.12;
    const rushBonus = rushTimer > 0 ? 1.35 : 1.0;
    return v[Math.min(v.length - 1, state.upgrades.income || 0)] * zoneBonus * ch.mult * getComboMult() * rushBonus;
  }
  function getStaffSpeedMult() {
    const v = config.UPGRADES.staff.speedMult;
    return v[Math.min(v.length - 1, state.upgrades.staff || 0)];
  }
  function getStaffCap() {
    const v = config.UPGRADES.staff.carryCap;
    return v[Math.min(v.length - 1, state.upgrades.staff || 0)];
  }

  function isInsideUnlockedZone(x, z) {
    for (let i = 0; i < config.ZONES.length; i++) {
      const zn = config.ZONES[i];
      if (!state.unlocked.zones[zn.id]) continue;
      const b = zn.bounds;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) return true;
    }
    return false;
  }

  function moveInsideZones(actor, nx, nz) {
    if (isInsideUnlockedZone(nx, nz)) {
      actor.x = nx;
      actor.z = nz;
      return;
    }
    if (isInsideUnlockedZone(nx, actor.z)) {
      actor.x = nx;
      return;
    }
    if (isInsideUnlockedZone(actor.x, nz)) {
      actor.z = nz;
    }
  }

  function clearActorsFromScene() {
    const sc = world3d.getScene();
    if (!sc) return;
    if (player && player.view) sc.remove(player.view.root);
    staffActors.forEach((a) => sc.remove(a.view.root));
    customers.forEach((c) => sc.remove(c.view.root));
  }

  function resetRuntimeWorld() {
    clearActorsFromScene();
    staffActors = [];
    customers = [];

    stationTrays = {};
    stationTimers = {};
    Object.keys(config.STATIONS).forEach((id) => {
      stationTrays[id] = state.unlocked.stations[id] ? 4 : 0;
      stationTimers[id] = 0;
    });

    mainStock = { simit: 2, cay: 0, pogaca: 0, borek: 0, kunefe: 0 };
    expressStock = { simit: 0, cay: 0, pogaca: 0, borek: 0, kunefe: 0 };
    if (state.unlocked.stations.semaver) mainStock.cay = 2;
    mainCash = 0;
    expressCash = 0;
    comboStreak = 0;
    rushTimer = 0;
    rushCooldown = config.getChapter(state.chapterIndex).rushInterval;
    turboTimer = 0;
    bonusDrop = { active: false, x: 0, z: 0, ttl: 0, cooldown: 28 };

    tableRuntime = {};
    config.TABLES.forEach((t) => {
      tableRuntime[t.id] = { dirty: false, cleanProgress: 0, tipCash: 0 };
      const tv = world3d.getTableView(t.id);
      if (tv) tv.eatFoodGroup.clear();
    });

    const pView = meshes.createCharacterMesh({
      isChef: true,
      shirt: '#ef4444',
      apron: '#ffffff',
      skin: '#fde2c4',
    });
    world3d.getScene().add(pView.root);
    player = {
      x: 0.2,
      z: 1.2,
      yaw: 0,
      isWalking: false,
      stack: [],
      view: pView,
    };
    player.view.root.position.set(player.x, 0, player.z);

    syncStaffActors();
  }

  function syncStaffActors() {
    const sc = world3d.getScene();
    Object.keys(config.STAFF_DEFS).forEach((id, idx) => {
      if (!state.unlocked.staff[id]) return;
      if (staffActors.find((a) => a.id === id)) return;
      const def = config.STAFF_DEFS[id];
      const view = meshes.createCharacterMesh({
        isChef: id === 'usta',
        isStaff: id !== 'usta' && !def.isSuit,
        isSuit: Boolean(def.isSuit),
        suitColor: def.suitColor,
        tieColor: def.tieColor,
        tieStyle: def.tieStyle,
        goldPin: Boolean(def.goldPin),
        hairColor: def.hairColor,
        shirt: def.shirt,
        hat: def.hat,
        apron: def.apron,
        skin: '#fde2c4',
      });
      view.root.position.set(def.homeX, 0, def.homeZ);
      sc.add(view.root);
      world3d.triggerBounce(view.root);
      staffActors.push({
        id,
        def,
        x: def.homeX,
        z: def.homeZ,
        yaw: 0,
        isWalking: false,
        stack: [],
        mode: 'pickup',
        dropToExpress: null,
        cd: 0,
        targetTableId: null,
        seed: idx * 1.7,
        view,
      });
    });
  }

  function spawnScreenFloater(text, wx, wy, wz, color) {
    if (!els.floaterLayer) return;
    const pt = world3d.worldToScreen(wx, wy, wz);
    // Keep max 4 active floaters, remove nearby to prevent overlap
    const existing = Array.from(els.floaterLayer.children);
    existing.forEach((el) => {
      const ex = Number(el.dataset.x || 0);
      const ey = Number(el.dataset.y || 0);
      if (Math.hypot(ex - pt.x, ey - pt.y) < 48) el.remove();
    });
    while (els.floaterLayer.children.length >= 4) {
      els.floaterLayer.firstElementChild.remove();
    }
    const d = document.createElement('div');
    d.className = 'floater-3d';
    d.textContent = text;
    d.dataset.x = String(Math.round(pt.x));
    d.dataset.y = String(Math.round(pt.y));
    d.style.left = `${Math.max(44, Math.min(window.innerWidth - 44, pt.x))}px`;
    d.style.top = `${Math.max(66, Math.min(window.innerHeight - 60, pt.y))}px`;
    if (color) d.style.borderColor = color;
    els.floaterLayer.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.remove(); }, 900);
  }

  function showToast(msg) {
    if (!els.toastRegion) return;
    els.toastRegion.innerHTML = '';
    const d = document.createElement('div');
    d.className = 'toast-pill';
    d.textContent = msg;
    els.toastRegion.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.remove(); }, 2200);
  }

  function getChapterStatus() {
    const ch = config.getChapter(state.chapterIndex);
    const nextCh = state.chapterIndex < config.CHAPTERS.length - 1 ? config.CHAPTERS[state.chapterIndex + 1] : null;
    const totalPads = config.PADS.length;
    const donePads = config.PADS.filter((p) => (state.padPaid[p.id] || 0) >= getPadCost(p)).length;
    const allPadsDone = donePads >= totalPads;
    const targetEarned = ch.targetEarned || 0;
    const chapterEarned = state.chapterEarned || 0;
    const earnedOk = targetEarned > 0 && chapterEarned >= targetEarned;
    const canAdvance = Boolean(nextCh && allPadsDone && earnedOk);
    return {
      chapter: ch,
      nextChapter: nextCh,
      donePads,
      totalPads,
      allPadsDone,
      chapterEarned,
      targetEarned,
      earnedOk,
      canAdvance,
      isMaxChapter: !nextCh,
    };
  }

  function applyChapterTheme() {
    const ch = config.getChapter(state.chapterIndex);
    world3d.setChapterTheme(ch);
    const hex = `#${ch.skyHex.toString(16).padStart(6, '0')}`;
    document.body.style.background = hex;
    document.documentElement.style.background = hex;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', hex);
  }

  function advanceChapter() {
    const st = getChapterStatus();
    if (!st.canAdvance || !st.nextChapter) return false;
    const prevCh = st.chapter;
    const nextCh = st.nextChapter;
    if (!Array.isArray(state.completedChapters)) state.completedChapters = [];
    if (!state.completedChapters.includes(prevCh.id)) state.completedChapters.push(prevCh.id);

    state.chapterIndex += 1;
    state.chapterEarned = 0;
    state.cash = nextCh.startCash;

    config.ZONES.forEach((z) => { state.unlocked.zones[z.id] = Boolean(z.unlockedByDefault); });
    Object.keys(config.STATIONS).forEach((k) => { state.unlocked.stations[k] = Boolean(config.STATIONS[k].unlockedByDefault); });
    config.TABLES.forEach((t) => { state.unlocked.tables[t.id] = Boolean(t.unlockedByDefault); });
    Object.keys(config.STAFF_DEFS).forEach((k) => { state.unlocked.staff[k] = false; });
    config.PADS.forEach((p) => { state.padPaid[p.id] = 0; });

    applyChapterTheme();
    resetRuntimeWorld();
    spawnCustomer(false);
    spawnCustomer(false);
    audio.playUnlockFanfare(true);
    world3d.spawnConfetti(player.x, player.z, '#f59e0b', 36);
    if (els.modalUpgrade) els.modalUpgrade.hidden = true;
    showToast(`Bölüm ${nextCh.num}: ${nextCh.name} açıldı! (×${nextCh.mult})`);
    storage.save(state);
    updateHud();
    return true;
  }

  function isPadVisible(pad) {
    if ((state.padPaid[pad.id] || 0) >= getPadCost(pad)) return false;
    if (pad.requiresZone && !state.unlocked.zones[pad.requiresZone]) return false;
    if (pad.requires) {
      const reqPad = config.PADS.find((x) => x.id === pad.requires);
      if (reqPad && (state.padPaid[reqPad.id] || 0) < getPadCost(reqPad)) return false;
    }
    if (!state.unlocked.zones[pad.zone]) return false;
    return true;
  }

  function completePad(pad) {
    const cost = getPadCost(pad);
    state.padPaid[pad.id] = cost;
    state.stats.padsOpened = (state.stats.padsOpened || 0) + 1;
    const u = pad.unlock;
    let isZone = false;

    if (u.kind === 'zone') {
      isZone = true;
      state.unlocked.zones[u.id] = true;
      world3d.triggerBounce(world3d.getZoneGroup(u.id));
      if (u.alsoStations) {
        u.alsoStations.forEach((sid) => {
          state.unlocked.stations[sid] = true;
          stationTrays[sid] = 3;
          world3d.triggerBounce(world3d.getStationRoot(sid));
        });
      }
      if (u.alsoTables) {
        u.alsoTables.forEach((tid) => {
          state.unlocked.tables[tid] = true;
          const tv = world3d.getTableView(tid);
          if (tv) world3d.triggerBounce(tv.root);
        });
      }
    } else if (u.kind === 'station') {
      state.unlocked.stations[u.id] = true;
      stationTrays[u.id] = 3;
      world3d.triggerBounce(world3d.getStationRoot(u.id));
    } else if (u.kind === 'table') {
      state.unlocked.tables[u.id] = true;
      const tv = world3d.getTableView(u.id);
      if (tv) world3d.triggerBounce(tv.root);
    } else if (u.kind === 'staff') {
      state.unlocked.staff[u.id] = true;
      syncStaffActors();
    }

    audio.playUnlockFanfare(isZone);
    world3d.spawnConfetti(pad.x, pad.z, pad.color, isZone ? 28 : 18);
    spawnScreenFloater(`${pad.title}!`, pad.x, 1.4, pad.z, pad.color);
    const chSt = getChapterStatus();
    if (chSt.canAdvance && chSt.nextChapter) {
      showToast(`Yeni Bölüm Hazır: ${chSt.nextChapter.name}!`);
    } else if (chSt.allPadsDone && chSt.nextChapter) {
      showToast(`Tüm alanlar açıldı! Hedef: ${chSt.targetEarned.toLocaleString('tr-TR')}₺`);
    } else {
      showToast(`${pad.title} açıldı!`);
    }
    storage.save(state);
    updateHud();
  }

  function addCash(amt) {
    const v = Math.max(1, Math.round(amt));
    state.cash += v;
    state.totalEarned += v;
    state.chapterEarned = (state.chapterEarned || 0) + v;
    if (els.cashPill) {
      els.cashPill.classList.remove('pop');
      void els.cashPill.offsetWidth;
      els.cashPill.classList.add('pop');
    }
  }

  function steerToward(actor, tx, tz, speed, dt) {
    const dx = tx - actor.x;
    const dz = tz - actor.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= speed * dt) {
      actor.x = tx;
      actor.z = tz;
      actor.isWalking = false;
      return true;
    }
    const vx = (dx / dist) * speed;
    const vz = (dz / dist) * speed;
    actor.x += vx * dt;
    actor.z += vz * dt;
    actor.yaw = lerpAngle(actor.yaw, Math.atan2(vx, vz), dt * 13);
    actor.isWalking = true;
    return false;
  }

  function pickUnlockedProduct(forExpress) {
    const openProducts = Object.values(config.STATIONS)
      .filter((s) => state.unlocked.stations[s.id])
      .map((s) => s.product);
    if (!openProducts.length) return 'simit';
    const stockRef = forExpress ? expressStock : mainStock;
    const stocked = openProducts.filter((p) => (stockRef[p] || 0) > 0);
    if (stocked.length > 0 && Math.random() < 0.72) {
      return stocked[Math.floor(Math.random() * stocked.length)];
    }
    return openProducts[Math.floor(Math.random() * openProducts.length)];
  }

  function findFreeSeat() {
    const occupied = new Set(
      customers
        .filter((c) => c.tableId && (c.state === 'to_seat' || c.state === 'eating'))
        .map((c) => `${c.tableId}:${c.seatIdx}`)
    );
    const candidates = [];
    config.TABLES.forEach((t) => {
      if (!state.unlocked.tables[t.id] || tableRuntime[t.id].dirty) return;
      t.seats.forEach((s, idx) => {
        if (!occupied.has(`${t.id}:${idx}`)) {
          candidates.push({ tableId: t.id, seatIdx: idx, x: t.x + s.dx, z: t.z + s.dz, rotY: s.rotY, cfg: t });
        }
      });
    });
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function spawnCustomer(isExpress) {
    const slots = isExpress ? config.EXPRESS_COUNTER.queueSlots : config.MAIN_COUNTER.queueSlots;
    const qStateA = isExpress ? 'to_exp_queue' : 'to_queue';
    const qStateB = isExpress ? 'exp_queuing' : 'queuing';
    const active = customers.filter((c) => c.state === qStateA || c.state === qStateB);
    if (active.length >= slots.length) return;

    const used = new Set(active.map((c) => c.queueSlot));
    let slot = 0;
    while (used.has(slot) && slot < slots.length) slot++;
    if (slot >= slots.length) return;

    const ch = config.getChapter(state.chapterIndex);
    const openZones = Object.values(state.unlocked.zones).filter(Boolean).length;
    const isVip = Math.random() < ch.vipChance + (rushTimer > 0 ? 0.08 : 0);
    const prod = pickUnlockedProduct(isExpress);
    let qty = 1 + (Math.random() < 0.44 ? 1 : 0);
    if (openZones >= 2 && Math.random() < (rushTimer > 0 ? 0.55 : 0.3)) qty += 1;
    if (isVip) qty = Math.min(4, Math.max(2, qty + (Math.random() < 0.55 ? 1 : 0)));
    const maxPatience = ch.patienceSec * (isVip ? 0.8 : 1.0) * (isExpress ? 0.9 : 1.0) * (rushTimer > 0 ? 0.88 : 1.0);

    const view = meshes.createCharacterMesh({
      shirt: isVip ? '#f59e0b' : CUST_SHIRTS[Math.floor(Math.random() * CUST_SHIRTS.length)],
      hat: CUST_HATS[Math.floor(Math.random() * CUST_HATS.length)],
      skin: SKINS[Math.floor(Math.random() * SKINS.length)],
      hairStyle: Math.random() < 0.45 ? 1 : 0,
      isVip,
    });
    const sx = isExpress ? config.EXPRESS_COUNTER.spawnX : config.MAIN_COUNTER.doorX + (Math.random() - 0.5) * 1.4;
    const sz = isExpress ? config.EXPRESS_COUNTER.spawnZ : 9.4;
    view.root.position.set(sx, 0, sz);
    world3d.getScene().add(view.root);

    customers.push({
      id: nextId++,
      x: sx,
      z: sz,
      yaw: Math.PI,
      queueSlot: slot,
      targetX: slots[slot].x,
      targetZ: slots[slot].z,
      orderProduct: prod,
      orderQty: qty,
      isVip,
      waitTime: 0,
      maxPatience,
      wantDineIn: !isExpress && Math.random() < 0.64,
      isExpress,
      tableId: null,
      seatIdx: -1,
      seatRotY: 0,
      eatFoodMesh: null,
      eatTimer: 0,
      isWalking: true,
      state: qStateA,
      seed: Math.random() * 6,
      view,
    });
  }

  function pickBonusSpot() {
    const spots = [
      { z: 1, x: -0.4, zPos: -1.6 },
      { z: 1, x: 1.6, zPos: -2.4 },
      { z: 2, x: -10.4, zPos: -0.2 },
      { z: 2, x: -11.6, zPos: 3.6 },
      { z: 3, x: 8.6, zPos: 0.4 },
      { z: 4, x: -2.6, zPos: -8.2 },
      { z: 4, x: -8.8, zPos: -9.8 },
      { z: 5, x: -5.4, zPos: 8.2 },
    ].filter((s) => state.unlocked.zones[s.z]);
    return spots[Math.floor(Math.random() * spots.length)] || spots[0];
  }

  function step(dt) {
    animTime += dt;

    // 0. Dynamic Arcade Events: Turbo Boost, Rush Hour Waves, Golden Simit Bonus Drop
    if (turboTimer > 0) turboTimer = Math.max(0, turboTimer - dt);
    const ch = config.getChapter(state.chapterIndex);
    if (rushTimer > 0) {
      rushTimer = Math.max(0, rushTimer - dt);
      if (rushTimer === 0) {
        showToast('Gece Akını bitti!');
      }
    } else {
      rushCooldown -= dt;
      if (rushCooldown <= 0) {
        rushTimer = 20;
        rushCooldown = ch.rushInterval;
        audio.playUnlockFanfare(true);
        showToast('🔥 Gece Akını! (20 sn · +35% Kazanç)');
      }
    }

    if (bonusDrop.active) {
      bonusDrop.ttl -= dt;
      if (Math.hypot(player.x - bonusDrop.x, player.z - bonusDrop.z) < 1.65) {
        const openZ = Object.values(state.unlocked.zones).filter(Boolean).length;
        const reward = Math.round((150 + openZ * 55) * ch.mult);
        addCash(reward);
        turboTimer = 6;
        audio.playUnlockFanfare(false);
        world3d.spawnConfetti(bonusDrop.x, bonusDrop.z, '#facc15', 24);
        spawnScreenFloater(`+${reward}₺ TURBO!`, bonusDrop.x, 1.5, bonusDrop.z, '#f59e0b');
        showToast(`Altın Simit! +${reward}₺ & 6sn Turbo`);
        bonusDrop.active = false;
        bonusDrop.cooldown = 36 + Math.random() * 14;
      } else if (bonusDrop.ttl <= 0) {
        bonusDrop.active = false;
        bonusDrop.cooldown = 34 + Math.random() * 14;
      }
    } else {
      bonusDrop.cooldown -= dt;
      if (bonusDrop.cooldown <= 0) {
        const spot = pickBonusSpot();
        bonusDrop.active = true;
        bonusDrop.x = spot.x;
        bonusDrop.z = spot.zPos;
        bonusDrop.ttl = 16;
        audio.playPickup(5);
        showToast('✨ Altın Simit çıktı! Koşup yakala!');
      }
    }

    // 1. Player Movement (3D X/Z plane aligned with camera)
    let ix = 0;
    let iz = 0;
    if (joystick.active) {
      const dx = joystick.cx - joystick.sx;
      const dy = joystick.cy - joystick.sy;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const mag = Math.min(1, d / 36);
        ix = (dx / d) * mag;
        iz = (dy / d) * mag;
      }
    } else {
      if (keys.ArrowLeft || keys.KeyA) ix -= 1;
      if (keys.ArrowRight || keys.KeyD) ix += 1;
      if (keys.ArrowUp || keys.KeyW) iz -= 1;
      if (keys.ArrowDown || keys.KeyS) iz += 1;
      const d = Math.hypot(ix, iz);
      if (d > 1) { ix /= d; iz /= d; }
    }

    const pSpeed = getPlayerSpeed();
    if (Math.hypot(ix, iz) > 0.04) {
      const nx = player.x + ix * pSpeed * dt;
      const nz = player.z + iz * pSpeed * dt;
      moveInsideZones(player, nx, nz);
      player.yaw = lerpAngle(player.yaw, Math.atan2(ix, iz), dt * 15);
      player.isWalking = true;
      if (els.joyHint && !els.joyHint.hidden) els.joyHint.hidden = true;
    } else {
      player.isWalking = false;
    }
    player.view.root.position.set(player.x, 0, player.z);
    player.view.root.rotation.y = player.yaw;
    player.view.animate(animTime, player.isWalking, player.stack.length, false, 0);

    // 2. 3D Station Auto-Production (scaled by ovenSpeed upgrade!)
    const ovenMult = getOvenSpeedMult();
    Object.keys(config.STATIONS).forEach((id) => {
      if (!state.unlocked.stations[id]) return;
      const st = config.STATIONS[id];
      const boost = (id === 'semaver' && state.unlocked.staff.cayci ? 1.38 : 1.0) * ovenMult;
      stationTimers[id] += dt * boost;
      if (stationTimers[id] >= st.produceSec) {
        stationTimers[id] = 0;
        if (stationTrays[id] < st.maxTray) stationTrays[id]++;
      }
    });

    // 3. Player 3D Stack Auto-Pickup
    pickupCd = Math.max(0, pickupCd - dt);
    const pCap = getPlayerCap();
    if (pickupCd <= 0 && player.stack.length < pCap) {
      const ids = Object.keys(config.STATIONS);
      for (let i = 0; i < ids.length; i++) {
        const st = config.STATIONS[ids[i]];
        if (!state.unlocked.stations[st.id] || stationTrays[st.id] <= 0) continue;
        if (Math.hypot(player.x - st.trayX, player.z - st.trayZ) < 1.65) {
          stationTrays[st.id]--;
          player.stack.push(st.product);
          world3d.syncCarryStack(player.view.carryGroup, player.stack);
          world3d.spawnFlight(
            st.product,
            { x: st.trayX, y: 1.0, z: st.trayZ },
            { x: player.x, y: 1.1, z: player.z },
            0.16
          );
          audio.playPickup(player.stack.length);
          pickupCd = 0.095;
          break;
        }
      }
    }

    // 4. Player 3D Stack Auto-Drop onto Main or Express Counter
    dropCd = Math.max(0, dropCd - dt);
    if (dropCd <= 0 && player.stack.length > 0) {
      if (Math.hypot(player.x - config.MAIN_COUNTER.dropX, player.z - config.MAIN_COUNTER.dropZ) < 1.85) {
        const prod = player.stack.pop();
        mainStock[prod] = (mainStock[prod] || 0) + 1;
        world3d.syncCarryStack(player.view.carryGroup, player.stack);
        world3d.spawnFlight(
          prod,
          { x: player.x, y: 1.1, z: player.z },
          { x: config.MAIN_COUNTER.x, y: 1.15, z: config.MAIN_COUNTER.z },
          0.14
        );
        audio.playDrop();
        dropCd = 0.075;
      } else if (
        state.unlocked.zones[3] &&
        Math.hypot(player.x - config.EXPRESS_COUNTER.dropX, player.z - config.EXPRESS_COUNTER.dropZ) < 1.85
      ) {
        const prod = player.stack.pop();
        expressStock[prod] = (expressStock[prod] || 0) + 1;
        world3d.syncCarryStack(player.view.carryGroup, player.stack);
        world3d.spawnFlight(
          prod,
          { x: player.x, y: 1.1, z: player.z },
          { x: config.EXPRESS_COUNTER.x, y: 1.15, z: config.EXPRESS_COUNTER.z },
          0.14
        );
        audio.playDrop();
        dropCd = 0.075;
      }
    }

    // 5. Sweep 3D Green Cash Stacks!
    if (mainCash > 0 && Math.hypot(player.x - config.MAIN_COUNTER.cashX, player.z - config.MAIN_COUNTER.cashZ) < 1.75) {
      const amt = mainCash;
      mainCash = 0;
      addCash(amt);
      audio.playCoin();
      for (let i = 0; i < Math.min(5, Math.ceil(amt / 25)); i++) {
        world3d.spawnFlight(
          'cash',
          { x: config.MAIN_COUNTER.cashX, y: 0.35, z: config.MAIN_COUNTER.cashZ },
          { x: player.x, y: 1.0, z: player.z },
          0.2
        );
      }
      spawnScreenFloater(`+${amt}₺`, config.MAIN_COUNTER.cashX, 1.2, config.MAIN_COUNTER.cashZ, '#16a34a');
    }
    if (
      state.unlocked.zones[3] &&
      expressCash > 0 &&
      Math.hypot(player.x - config.EXPRESS_COUNTER.cashX, player.z - config.EXPRESS_COUNTER.cashZ) < 1.75
    ) {
      const amt = expressCash;
      expressCash = 0;
      addCash(amt);
      audio.playCoin();
      world3d.spawnFlight(
        'cash',
        { x: config.EXPRESS_COUNTER.cashX, y: 0.35, z: config.EXPRESS_COUNTER.cashZ },
        { x: player.x, y: 1.0, z: player.z },
        0.2
      );
      spawnScreenFloater(`+${amt}₺`, config.EXPRESS_COUNTER.cashX, 1.2, config.EXPRESS_COUNTER.cashZ, '#16a34a');
    }

    // 6. Table Cleaning & 3D Tip Collection
    config.TABLES.forEach((tCfg) => {
      if (!state.unlocked.tables[tCfg.id]) return;
      const rt = tableRuntime[tCfg.id];
      const near = Math.hypot(player.x - tCfg.x, player.z - tCfg.z) < 2.05;
      if (rt.tipCash > 0 && near) {
        const amt = rt.tipCash;
        rt.tipCash = 0;
        addCash(amt);
        audio.playCoin();
        spawnScreenFloater(`+${amt}₺`, tCfg.x + 0.4, 1.3, tCfg.z, '#16a34a');
      }
      if (rt.dirty) {
        if (near) {
          rt.cleanProgress += dt / 0.65;
          if (rt.cleanProgress >= 1) {
            rt.dirty = false;
            rt.cleanProgress = 0;
            state.stats.cleaned += 1;
            audio.playClean();
            world3d.spawnConfetti(tCfg.x, tCfg.z, '#22c55e', 8);
            spawnScreenFloater('Temiz!', tCfg.x, 1.4, tCfg.z, '#14b8a6');
          }
        } else if (!staffActors.some((s) => s.targetTableId === tCfg.id)) {
          rt.cleanProgress = Math.max(0, rt.cleanProgress - dt * 0.5);
        }
      }
    });

    // 7. 3D Floor Unlock Pads Drain
    const visPads = config.PADS.filter(isPadVisible);
    let standingOnPad = false;
    for (let i = 0; i < visPads.length; i++) {
      const pad = visPads[i];
      const padCost = getPadCost(pad);
      const inside =
        Math.abs(player.x - pad.x) <= pad.w * 0.5 + 0.35 &&
        Math.abs(player.z - pad.z) <= pad.d * 0.5 + 0.35;
      if (!inside || state.cash <= 0) continue;
      standingOnPad = true;
      padAcc += dt;
      if (padAcc >= 0.05) {
        padAcc = 0;
        const rem = padCost - (state.padPaid[pad.id] || 0);
        const chunk = Math.min(rem, state.cash, Math.max(8, Math.ceil(padCost / 18)));
        if (chunk > 0) {
          state.cash -= chunk;
          state.padPaid[pad.id] = (state.padPaid[pad.id] || 0) + chunk;
          world3d.spawnFlight(
            'cash',
            { x: player.x, y: 1.0, z: player.z },
            { x: pad.x, y: 0.12, z: pad.z },
            0.18
          );
          audio.playPadTick();
          if (state.padPaid[pad.id] >= padCost) {
            completePad(pad);
          }
        }
      }
      break;
    }
    if (!standingOnPad) padAcc = 0;

    // 8. Autonomous 3D Helpers AI (10 purchasable staff — suited waiters + carriers + cashier)
    const sMult = getStaffSpeedMult();
    const sCap = getStaffCap();

    function pickDirtyTable(actor, preferredZones) {
      const dirtyAll = config.TABLES.filter((t) => state.unlocked.tables[t.id] && tableRuntime[t.id].dirty);
      if (!dirtyAll.length) return null;
      const taken = new Set(staffActors.filter((s) => s !== actor && s.targetTableId).map((s) => s.targetTableId));
      const freePreferred = dirtyAll.filter((t) => preferredZones.includes(t.zone) && !taken.has(t.id));
      const pool = freePreferred.length ? freePreferred : dirtyAll.filter((t) => !taken.has(t.id));
      const list = pool.length ? pool : dirtyAll;
      let best = list[0];
      let bestD = Infinity;
      list.forEach((t) => {
        const d = Math.hypot(t.x - actor.x, t.z - actor.z);
        if (d < bestD) { bestD = d; best = t; }
      });
      return best;
    }

    function computeDemand() {
      const mainNeed = Object.create(null);
      const expNeed = Object.create(null);
      const inTransitMain = Object.create(null);
      const inTransitExp = Object.create(null);
      const inTransitAny = Object.create(null);

      // Count items already being carried by other staff so everyone doesn't chase the same tray
      staffActors.forEach((s) => {
        s.stack.forEach((pid) => {
          inTransitAny[pid] = (inTransitAny[pid] || 0) + 1;
          if (s.mode === 'deliver') {
            if (s.dropToExpress && state.unlocked.zones[3]) inTransitExp[pid] = (inTransitExp[pid] || 0) + 1;
            else inTransitMain[pid] = (inTransitMain[pid] || 0) + 1;
          }
        });
      });

      const mainQueue = customers
        .filter((c) => c.state === 'queuing' || c.state === 'to_queue')
        .sort((x, y) => (x.state === 'queuing' ? 0 : 1) - (y.state === 'queuing' ? 0 : 1) || x.queueSlot - y.queueSlot);
      mainQueue.forEach((c) => {
        mainNeed[c.orderProduct] = (mainNeed[c.orderProduct] || 0) + c.orderQty;
      });

      const expQueue = state.unlocked.zones[3]
        ? customers
            .filter((c) => c.state === 'exp_queuing' || c.state === 'to_exp_queue')
            .sort((x, y) => (x.state === 'exp_queuing' ? 0 : 1) - (y.state === 'exp_queuing' ? 0 : 1) || x.queueSlot - y.queueSlot)
        : [];
      expQueue.forEach((c) => {
        expNeed[c.orderProduct] = (expNeed[c.orderProduct] || 0) + c.orderQty;
      });

      const frontMain = mainQueue.find((c) => (mainStock[c.orderProduct] || 0) < c.orderQty) || null;
      const frontExp = expQueue.find((c) => (expressStock[c.orderProduct] || 0) < c.orderQty) || null;

      const deficitMain = Object.create(null);
      const deficitExp = Object.create(null);
      let totalDeficit = 0;
      Object.keys(config.PRODUCTS).forEach((pid) => {
        const dm = Math.max(0, (mainNeed[pid] || 0) - (mainStock[pid] || 0) - (inTransitMain[pid] || 0));
        const de = Math.max(0, (expNeed[pid] || 0) - (expressStock[pid] || 0) - (inTransitExp[pid] || 0));
        deficitMain[pid] = dm;
        deficitExp[pid] = de;
        totalDeficit += dm + de;
      });

      return {
        mainNeed,
        expNeed,
        deficitMain,
        deficitExp,
        frontMain,
        frontExp,
        totalDeficit,
        inTransitAny,
      };
    }

    function runCarrier(a, stationIds, preferExpress, sp, demandOnly) {
      if (a.stack.length === 0) {
        a.mode = 'pickup';
        a.dropToExpress = null;
      }

      const demand = computeDemand();

      if (a.mode !== 'deliver') {
        const candidateIds = Object.keys(config.STATIONS).filter((sid) => {
          if (!state.unlocked.stations[sid]) return false;
          return !stationIds || stationIds.includes(sid);
        });
        let bestStation = null;
        let bestScore = -Infinity;
        let bestIsUrgent = false;
        let bestUrgentNeed = 0;

        candidateIds.forEach((sid) => {
          const st = config.STATIONS[sid];
          if ((stationTrays[sid] || 0) <= 0) return;
          if (a.stack.length > 0 && a.stack[0] !== st.product) return;

          const pid = st.product;
          const dm = demand.deficitMain[pid] || 0;
          const de = demand.deficitExp[pid] || 0;
          const totalDef = dm + de;
          const isMainFront = Boolean(demand.frontMain && demand.frontMain.orderProduct === pid);
          const isExpFront = Boolean(demand.frontExp && demand.frontExp.orderProduct === pid);

          // In demand-only mode (idle waiters helping out), only chase products customers actually want!
          if (demandOnly && totalDef <= 0 && !isMainFront && !isExpFront) return;

          let score = 0;
          let urgentNeed = 0;
          let isUrgent = false;
          if (preferExpress && isExpFront && de > 0) {
            score = 1200 + de * 40;
            isUrgent = true;
            urgentNeed = de;
          } else if (!preferExpress && isMainFront && dm > 0) {
            score = 1200 + dm * 40;
            isUrgent = true;
            urgentNeed = dm;
          } else if ((isMainFront && dm > 0) || (isExpFront && de > 0)) {
            score = 950 + Math.max(dm, de) * 40;
            isUrgent = true;
            urgentNeed = Math.max(dm, de);
          } else if (totalDef > 0) {
            score = 200 + totalDef * 50;
          } else {
            const curStock = preferExpress && state.unlocked.zones[3]
              ? (expressStock[pid] || 0)
              : (mainStock[pid] || 0) + (state.unlocked.zones[3] ? (expressStock[pid] || 0) : 0);
            score = 20 - curStock;
          }

          if (score > bestScore) {
            bestScore = score;
            bestStation = st;
            bestIsUrgent = isUrgent;
            bestUrgentNeed = urgentNeed;
          }
        });

        if (a.stack.length < sCap && bestStation) {
          if (steerToward(a, bestStation.trayX, bestStation.trayZ + 0.7, sp, dt) && a.cd <= 0) {
            stationTrays[bestStation.id]--;
            a.stack.push(bestStation.product);
            world3d.syncCarryStack(a.view.carryGroup, a.stack);
            a.cd = 0.14;
            const urgentDone = demandOnly && bestIsUrgent && a.stack.length >= Math.max(1, bestUrgentNeed);
            if (a.stack.length >= sCap || (stationTrays[bestStation.id] || 0) <= 0 || urgentDone) {
              a.mode = 'deliver';
              a.dropToExpress = null;
            }
          }
          return true;
        }

        if (a.stack.length > 0) {
          a.mode = 'deliver';
          a.dropToExpress = null;
        } else {
          return false;
        }
      }

      // Delivering mode: lock counter target based on real customer queue demand & empty full stack!
      if (a.stack.length > 0) {
        if (a.dropToExpress === null || a.dropToExpress === undefined) {
          const prod = a.stack[0];
          if (!state.unlocked.zones[3]) {
            a.dropToExpress = false;
          } else {
            const frontMainNeeds = Boolean(demand.frontMain && demand.frontMain.orderProduct === prod && (demand.deficitMain[prod] || 0) > 0);
            const frontExpNeeds = Boolean(demand.frontExp && demand.frontExp.orderProduct === prod && (demand.deficitExp[prod] || 0) > 0);
            const dm = demand.deficitMain[prod] || 0;
            const de = demand.deficitExp[prod] || 0;

            if (frontExpNeeds && !frontMainNeeds) {
              a.dropToExpress = true;
            } else if (frontMainNeeds && !frontExpNeeds) {
              a.dropToExpress = false;
            } else if (de > dm) {
              a.dropToExpress = true;
            } else if (dm > de) {
              a.dropToExpress = false;
            } else {
              a.dropToExpress = Boolean(
                preferExpress
                  ? (expressStock[prod] || 0) <= (mainStock[prod] || 0) + 4
                  : (expressStock[prod] || 0) < (mainStock[prod] || 0)
              );
            }
          }
        }
        const toExpress = Boolean(state.unlocked.zones[3] && a.dropToExpress);
        const dropTarget = toExpress ? config.EXPRESS_COUNTER : config.MAIN_COUNTER;
        if (steerToward(a, dropTarget.dropX, dropTarget.dropZ, sp, dt) && a.cd <= 0) {
          const it = a.stack.pop();
          if (toExpress) expressStock[it] = (expressStock[it] || 0) + 1;
          else mainStock[it] = (mainStock[it] || 0) + 1;
          world3d.syncCarryStack(a.view.carryGroup, a.stack);
          world3d.spawnFlight(
            it,
            { x: a.x, y: 1.05, z: a.z },
            { x: dropTarget.x, y: 1.15, z: dropTarget.z },
            0.14
          );
          a.cd = 0.1;
          if (a.stack.length === 0) {
            a.mode = 'pickup';
            a.dropToExpress = null;
          }
        }
        return true;
      }

      a.mode = 'pickup';
      a.dropToExpress = null;
      return false;
    }

    staffActors.forEach((a) => {
      a.cd = Math.max(0, a.cd - dt);
      const sp = a.def.baseSpeed * sMult;

      if (a.id === 'cirak') {
        a.targetTableId = null;
        if (!runCarrier(a, ['simit_oven', 'pogaca_oven', 'semaver'], false, sp, false)) {
          steerToward(a, a.def.homeX, a.def.homeZ, sp * 0.7, dt);
        }
      } else if (a.id === 'cirak2') {
        a.targetTableId = null;
        if (!runCarrier(a, ['simit_oven', 'pogaca_oven', 'semaver', 'borek_oven'], false, sp, false)) {
          steerToward(a, a.def.homeX, a.def.homeZ, sp * 0.7, dt);
        }
      } else if (a.id === 'cayci') {
        a.targetTableId = null;
        if (!runCarrier(a, ['semaver', 'pogaca_oven'], false, sp, false)) {
          steerToward(a, a.def.homeX, a.def.homeZ, sp * 0.7, dt);
        }
      } else if (a.id === 'usta') {
        a.targetTableId = null;
        if (!runCarrier(a, ['borek_oven', 'kunefe_hearth', 'simit_oven'], false, sp, false)) {
          steerToward(a, a.def.homeX, a.def.homeZ, sp * 0.7, dt);
        }
      } else if (a.id === 'komi') {
        a.targetTableId = null;
        if (!runCarrier(a, null, true, sp, false)) {
          steerToward(a, a.def.homeX, a.def.homeZ, sp * 0.7, dt);
        }
      } else if (a.id === 'garson' || a.id === 'garson2' || a.id === 'garson3' || a.id === 'garson4') {
        const prefZones =
          a.id === 'garson' ? [1] :
          a.id === 'garson2' ? [2, 4] :
          a.id === 'garson3' ? [5] : [4, 2, 1, 5];
        const dirtyTable = pickDirtyTable(a, prefZones);
        if (dirtyTable && a.stack.length === 0) {
          a.targetTableId = dirtyTable.id;
          if (steerToward(a, dirtyTable.x, dirtyTable.z + 1.15, sp, dt)) {
            const rt = tableRuntime[dirtyTable.id];
            rt.cleanProgress += dt / (a.id === 'garson4' ? 0.52 : 0.68);
            if (rt.cleanProgress >= 1) {
              rt.dirty = false;
              rt.cleanProgress = 0;
              if (rt.tipCash > 0) { addCash(rt.tipCash); rt.tipCash = 0; }
              state.stats.cleaned += 1;
              audio.playClean();
              world3d.spawnConfetti(dirtyTable.x, dirtyTable.z, a.def.tieColor || '#fbbf24', 7);
              a.targetTableId = null;
            }
          }
        } else {
          a.targetTableId = null;
          // Waiters actively fulfill unmet customer orders whenever tables are clean!
          // Head waiter (Baş Garson Şef) also proactively stocks high-value dishes when caught up.
          const demandOnly = a.id !== 'garson4';
          if (runCarrier(a, null, false, sp, demandOnly)) {
            // handled by runCarrier
          } else {
            steerToward(a, a.def.homeX, a.def.homeZ, sp * 0.7, dt);
          }
        }
      } else {
        // Kasiyer (Takımlı) mans register & auto-banks overflow cash!
        a.targetTableId = null;
        steerToward(a, a.def.homeX, a.def.homeZ, sp, dt);
        if (mainCash >= 320) {
          addCash(mainCash);
          mainCash = 0;
        }
        if (state.unlocked.zones[3] && expressCash >= 320) {
          addCash(expressCash);
          expressCash = 0;
        }
      }

      a.view.root.position.set(a.x, 0, a.z);
      a.view.root.rotation.y = a.yaw;
      a.view.animate(animTime, a.isWalking, a.stack.length, false, a.seed);
    });

    // 9. Customer Spawning & Checkout Service (faster in later chapters & Rush waves!)
    const rushSpawnMult = rushTimer > 0 ? 0.56 : 1.0;
    const chSpawnScale = ch.spawnScale || 1.0;
    mainSpawnTimer -= dt;
    if (mainSpawnTimer <= 0) {
      spawnCustomer(false);
      mainSpawnTimer = (2.15 + Math.random() * 0.9) * chSpawnScale * rushSpawnMult;
    }
    if (state.unlocked.zones[3]) {
      expSpawnTimer -= dt;
      if (expSpawnTimer <= 0) {
        spawnCustomer(true);
        expSpawnTimer = (2.8 + Math.random() * 1.1) * chSpawnScale * rushSpawnMult;
      }
    }

    function recordOnTimeServe(cust, wx, wz) {
      comboStreak += 1;
      state.stats.served += 1;
      state.stats.bestStreak = Math.max(state.stats.bestStreak || 0, comboStreak);
      if (cust.isVip) {
        state.stats.vipServed = (state.stats.vipServed || 0) + 1;
        world3d.spawnConfetti(wx, wz, '#facc15', 16);
        spawnScreenFloater('VIP ×2.6!', wx, 1.85, wz, '#f59e0b');
        audio.playUnlockFanfare(false);
      } else {
        audio.playDrop();
      }
      cust.view.setOrderBubble(false);
      cust.view.setPatience(null);
    }

    // Main counter serve front customer
    const frontMain = customers
      .filter((c) => c.state === 'queuing')
      .sort((a, b) => a.queueSlot - b.queueSlot)[0];
    if (frontMain) {
      const avail = mainStock[frontMain.orderProduct] || 0;
      if (avail >= frontMain.orderQty) {
        mainServeTimer += dt;
        const dur = state.unlocked.staff.kasiyer ? 0.42 : 0.78;
        if (mainServeTimer >= dur) {
          mainServeTimer = 0;
          mainStock[frontMain.orderProduct] -= frontMain.orderQty;
          const baseP = config.PRODUCTS[frontMain.orderProduct].price;
          const vipMult = frontMain.isVip ? 2.6 : 1.0;
          const bill = Math.round(baseP * frontMain.orderQty * getIncomeMult() * vipMult);
          mainCash += bill;
          recordOnTimeServe(frontMain, config.MAIN_COUNTER.x, config.MAIN_COUNTER.z);

          const seat = frontMain.wantDineIn ? findFreeSeat() : null;
          if (seat) {
            frontMain.tableId = seat.tableId;
            frontMain.seatIdx = seat.seatIdx;
            frontMain.seatRotY = seat.rotY;
            frontMain.targetX = seat.x;
            frontMain.targetZ = seat.z;
            frontMain.state = 'to_seat';
          } else {
            frontMain.view.bagMesh.visible = true;
            frontMain.targetX = config.MAIN_COUNTER.doorX;
            frontMain.targetZ = 10.5;
            frontMain.state = 'leaving';
          }
        }
      }
    } else {
      mainServeTimer = 0;
    }

    // Express Gel-Al counter serve
    const frontExp = customers
      .filter((c) => c.state === 'exp_queuing')
      .sort((a, b) => a.queueSlot - b.queueSlot)[0];
    if (frontExp && (expressStock[frontExp.orderProduct] || 0) >= frontExp.orderQty) {
      expServeTimer += dt;
      const dur = state.unlocked.staff.kasiyer ? 0.36 : 0.68;
      if (expServeTimer >= dur) {
        expServeTimer = 0;
        expressStock[frontExp.orderProduct] -= frontExp.orderQty;
        const baseP = config.PRODUCTS[frontExp.orderProduct].price;
        const vipMult = frontExp.isVip ? 2.6 : 1.0;
        const bill = Math.round(baseP * frontExp.orderQty * config.EXPRESS_COUNTER.bonusMult * getIncomeMult() * vipMult);
        expressCash += bill;
        recordOnTimeServe(frontExp, config.EXPRESS_COUNTER.x, config.EXPRESS_COUNTER.z);
        frontExp.view.bagMesh.visible = true;
        frontExp.targetX = 17.5;
        frontExp.targetZ = 7.5;
        frontExp.state = 'leaving';
      }
    }

    // Customer state updates + 3D patience timer
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      let seated = false;
      if (c.state === 'to_queue') {
        if (steerToward(c, c.targetX, c.targetZ, 3.6, dt)) {
          c.state = 'queuing';
          c.yaw = Math.PI;
          c.waitTime = 0;
          c.view.setOrderBubble(true, c.orderProduct, c.orderQty);
          c.view.setPatience(1);
        }
      } else if (c.state === 'to_exp_queue') {
        if (steerToward(c, c.targetX, c.targetZ, 3.6, dt)) {
          c.state = 'exp_queuing';
          c.yaw = -Math.PI / 2;
          c.waitTime = 0;
          c.view.setOrderBubble(true, c.orderProduct, c.orderQty);
          c.view.setPatience(1);
        }
      } else if (c.state === 'queuing' || c.state === 'exp_queuing') {
        c.isWalking = false;
        c.waitTime = (c.waitTime || 0) + dt;
        const remRatio = 1 - c.waitTime / Math.max(1, c.maxPatience || 24);
        c.view.setPatience(remRatio);
        if (remRatio <= 0) {
          c.view.setOrderBubble(false);
          c.view.setPatience(null);
          const brokeStreak = comboStreak >= 2;
          comboStreak = 0;
          state.stats.missed = (state.stats.missed || 0) + 1;
          spawnScreenFloater(brokeStreak ? 'Kaçtı! Seri ×1' : 'Kaçtı!', c.x, 1.85, c.z, '#ef4444');
          if (brokeStreak) showToast('Müşteri beklemekten sıkıldı · Seri sıfırlandı!');
          c.targetX = c.isExpress ? 17.5 : config.MAIN_COUNTER.doorX;
          c.targetZ = c.isExpress ? 7.5 : 10.5;
          c.state = 'leaving';
        }
      } else if (c.state === 'to_seat') {
        if (steerToward(c, c.targetX, c.targetZ, 3.5, dt)) {
          c.state = 'eating';
          c.yaw = c.seatRotY;
          c.eatTimer = 4.4 + Math.random() * 1.8;
          const tv = world3d.getTableView(c.tableId);
          if (tv) {
            const fm = meshes.createFoodMesh(c.orderProduct);
            const seatCfg = tv.cfg.seats[c.seatIdx];
            fm.position.set(seatCfg.dx * 0.42, 0, seatCfg.dz * 0.42);
            tv.eatFoodGroup.add(fm);
            c.eatFoodMesh = fm;
          }
        }
      } else if (c.state === 'eating') {
        seated = true;
        c.isWalking = false;
        c.eatTimer -= dt;
        if (c.eatTimer <= 0) {
          const tv = world3d.getTableView(c.tableId);
          if (tv && c.eatFoodMesh) {
            tv.eatFoodGroup.remove(c.eatFoodMesh);
            c.eatFoodMesh = null;
          }
          const rt = tableRuntime[c.tableId];
          if (rt && tv) {
            rt.dirty = true;
            const vipTip = c.isVip ? 2.4 : 1.0;
            rt.tipCash += Math.round(12 * tv.cfg.tipMult * getIncomeMult() * vipTip);
          }
          c.tableId = null;
          c.seatIdx = -1;
          c.targetX = config.MAIN_COUNTER.doorX;
          c.targetZ = 10.5;
          c.state = 'leaving';
        }
      } else if (c.state === 'leaving') {
        if (steerToward(c, c.targetX, c.targetZ, 3.9, dt)) {
          world3d.getScene().remove(c.view.root);
          customers.splice(i, 1);
          continue;
        }
      }

      c.view.root.position.set(c.x, 0, c.z);
      c.view.root.rotation.y = c.yaw;
      c.view.animate(animTime, c.isWalking, 0, seated, c.seed);
    }

    // 10. Periodic Save
    saveAcc += dt;
    if (saveAcc >= 4) {
      saveAcc = 0;
      storage.save(state);
    }
  }

  function updateHud() {
    if (els.cashVal) els.cashVal.textContent = `${state.cash.toLocaleString('tr-TR')}₺`;
    const st = getChapterStatus();
    const pct = Math.round((st.donePads / st.totalPads) * 100);
    if (els.zoneLabel) els.zoneLabel.textContent = `B.${st.chapter.num} ${st.chapter.name} · %${pct}`;
    if (els.zoneFill) {
      const earnPct = st.targetEarned > 0 ? Math.min(100, Math.round((st.chapterEarned / st.targetEarned) * 100)) : 100;
      const barPct = st.allPadsDone ? earnPct : pct;
      els.zoneFill.style.width = `${Math.max(6, barPct)}%`;
    }
    if (els.btnChapterReady) {
      els.btnChapterReady.hidden = !st.canAdvance;
      if (st.canAdvance && st.nextChapter) {
        els.btnChapterReady.textContent = `★ Bölüm ${st.nextChapter.num}: ${st.nextChapter.name} Hazır!`;
      }
    }
    if (els.btnMute) els.btnMute.setAttribute('aria-pressed', state.settings.soundMuted ? 'true' : 'false');
    if (els.eventStrip) {
      const pills = [];
      if (rushTimer > 0) pills.push(`<span class="ev-pill rush">🔥 Akın · ${Math.ceil(rushTimer)}sn</span>`);
      if (comboStreak >= 2) pills.push(`<span class="ev-pill combo">★ Seri ×${getComboMult().toFixed(1)}</span>`);
      if (turboTimer > 0) pills.push(`<span class="ev-pill turbo">⚡ Turbo · ${Math.ceil(turboTimer)}sn</span>`);
      if (bonusDrop.active) pills.push(`<span class="ev-pill gold">✨ Altın Simit · ${Math.ceil(bonusDrop.ttl)}sn</span>`);
      const html = pills.join('');
      if (els.eventStrip.dataset.key !== html) {
        els.eventStrip.dataset.key = html;
        els.eventStrip.innerHTML = html;
      }
    }
  }

  function renderUpgradeModal() {
    const body = els.upgradeBody;
    body.innerHTML = '';

    // Compact Chapter Progression Card
    const st = getChapterStatus();
    const chCard = document.createElement('div');
    chCard.className = `chapter-card${st.canAdvance ? ' ready' : ''}`;
    const padPct = Math.round((st.donePads / st.totalPads) * 100);
    const earnPct = st.targetEarned > 0 ? Math.min(100, Math.round((st.chapterEarned / st.targetEarned) * 100)) : 100;
    const staffCount = Object.values(state.unlocked.staff).filter(Boolean).length;
    const totalStaff = Object.keys(config.STAFF_DEFS).length;
    if (st.isMaxChapter) {
      chCard.innerHTML = `
        <div class="ch-head">
          <span class="ch-title">Bölüm ${st.chapter.num}: ${st.chapter.name}</span>
          <span class="ch-mult">×${st.chapter.mult.toFixed(1)}</span>
        </div>
        <div class="ch-sub">Efsane son şube! · Ekip ${staffCount}/${totalStaff} · Alan ${st.donePads}/${st.totalPads}</div>
        <div class="ch-stats"><span>Toplam: ${state.totalEarned.toLocaleString('tr-TR')}₺</span><span class="ch-ok">MAKS BÖLÜM</span></div>
      `;
    } else {
      const btnText = st.canAdvance
        ? `Bölüm ${st.nextChapter.num}: ${st.nextChapter.name}'e Geç (×${st.nextChapter.mult})`
        : !st.allPadsDone
          ? `Önce Tüm Alanları Aç (${st.donePads}/${st.totalPads})`
          : `Kazanç Hedefi (${st.chapterEarned.toLocaleString('tr-TR')} / ${st.targetEarned.toLocaleString('tr-TR')}₺)`;
      chCard.innerHTML = `
        <div class="ch-head">
          <span class="ch-title">B.${st.chapter.num} ${st.chapter.name} → ${st.nextChapter.name}</span>
          <span class="ch-mult">×${st.chapter.mult.toFixed(1)}</span>
        </div>
        <div class="ch-bars">
          <div class="ch-bar-row">
            <span>Alanlar</span>
            <div class="ch-track"><div class="ch-fill ${st.allPadsDone ? 'ok' : ''}" style="width:${padPct}%"></div></div>
            <span class="ch-num">${st.donePads}/${st.totalPads}</span>
          </div>
          <div class="ch-bar-row">
            <span>Kazanç</span>
            <div class="ch-track"><div class="ch-fill ${st.earnedOk ? 'ok' : 'gold'}" style="width:${earnPct}%"></div></div>
            <span class="ch-num">${st.chapterEarned.toLocaleString('tr-TR')}/${st.targetEarned.toLocaleString('tr-TR')}₺</span>
          </div>
        </div>
        <button type="button" class="ch-btn" ${st.canAdvance ? '' : 'disabled'}>${btnText}</button>
      `;
      const btn = chCard.querySelector('.ch-btn');
      if (st.canAdvance && btn) {
        btn.addEventListener('click', () => {
          audio.unlock();
          advanceChapter();
        });
      }
    }
    body.appendChild(chCard);

    Object.keys(config.UPGRADES).forEach((k) => {
      const up = config.UPGRADES[k];
      const lv = state.upgrades[k] || 0;
      const maxed = lv >= up.costs.length;
      const cost = maxed ? 0 : up.costs[lv];
      const row = document.createElement('div');
      row.className = 'up-card';
      row.innerHTML = `
        <div class="up-info">
          <div class="up-title">${up.name} <span class="up-lv">Sv.${lv + 1}</span></div>
          <div class="up-desc">${up.desc}</div>
        </div>
        <button type="button" class="up-btn" ${maxed || state.cash < cost ? 'disabled' : ''}>
          ${maxed ? 'MAKS' : `${cost}₺`}
        </button>
      `;
      if (!maxed) {
        row.querySelector('button').addEventListener('click', () => {
          audio.unlock();
          if (state.cash < cost) return;
          state.cash -= cost;
          state.upgrades[k] = lv + 1;
          audio.playUpgrade();
          world3d.spawnConfetti(player.x, player.z, '#f59e0b', 14);
          showToast(`${up.name} Sv.${lv + 2}!`);
          storage.save(state);
          updateHud();
          renderUpgradeModal();
        });
      }
      body.appendChild(row);
    });
  }

  function updateJoystickVisual() {
    if (!els.joyRing || !els.joyKnob) return;
    if (!joystick.active) {
      els.joyRing.hidden = true;
      return;
    }
    els.joyRing.hidden = false;
    els.joyRing.style.left = `${joystick.sx}px`;
    els.joyRing.style.top = `${joystick.sy}px`;
    const maxR = 32;
    const dx = joystick.cx - joystick.sx;
    const dy = joystick.cy - joystick.sy;
    const d = Math.hypot(dx, dy);
    const kx = d > maxR ? (dx / d) * maxR : dx;
    const ky = d > maxR ? (dy / d) * maxR : dy;
    els.joyKnob.style.transform = `translate(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px))`;
  }

  function bindInputs(canvasEl) {
    canvasEl.addEventListener('pointerdown', (e) => {
      audio.unlock();
      if (joystick.active) return;
      joystick.active = true;
      joystick.pointerId = e.pointerId;
      joystick.sx = e.clientX;
      joystick.sy = e.clientY;
      joystick.cx = e.clientX;
      joystick.cy = e.clientY;
      updateJoystickVisual();
      try { canvasEl.setPointerCapture(e.pointerId); } catch (_) {}
    });
    canvasEl.addEventListener('pointermove', (e) => {
      if (!joystick.active || e.pointerId !== joystick.pointerId) return;
      joystick.cx = e.clientX;
      joystick.cy = e.clientY;
      updateJoystickVisual();
    });
    const endJoy = (e) => {
      if (!joystick.active || (e.pointerId !== undefined && e.pointerId !== joystick.pointerId)) return;
      joystick.active = false;
      joystick.pointerId = null;
      updateJoystickVisual();
    };
    canvasEl.addEventListener('pointerup', endJoy);
    canvasEl.addEventListener('pointercancel', endJoy);

    window.addEventListener('keydown', (e) => { keys[e.code] = true; audio.unlock(); });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });

    // Strict iOS Safari zoom lock
    const preventZoom = (e) => { e.preventDefault(); };
    document.addEventListener('gesturestart', preventZoom, { passive: false });
    document.addEventListener('gesturechange', preventZoom, { passive: false });
    document.addEventListener('gestureend', preventZoom, { passive: false });
    document.addEventListener('dblclick', preventZoom, { passive: false });
    document.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });
  }

  function renderNow(dt) {
    const padCosts = {};
    config.PADS.forEach((p) => { padCosts[p.id] = getPadCost(p); });
    world3d.updateWorld(dt, animTime, {
      unlocked: state.unlocked,
      stationTrays,
      mainStock,
      expressStock,
      mainCash,
      expressCash,
      tableRuntime,
      visiblePads: config.PADS.filter(isPadVisible),
      padPaid: state.padPaid,
      padCosts,
      bonusDrop,
      playerPos: player,
    });
    updateHud();
  }

  function frame(nowMs) {
    window.requestAnimationFrame(frame);
    if (!lastMs) { lastMs = nowMs; return; }
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
    lastMs = nowMs;
    step(dt);
    renderNow(dt);
  }

  function boot() {
    const canvasEl = document.getElementById('game-canvas');
    els.cashPill = document.getElementById('pill-cash');
    els.cashVal = document.getElementById('cash-val');
    els.zoneLabel = document.getElementById('zone-label');
    els.zoneFill = document.getElementById('zone-fill');
    els.eventStrip = document.getElementById('event-strip');
    els.btnChapterReady = document.getElementById('btn-chapter-ready');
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
    els.floaterLayer = document.getElementById('floater-layer');
    els.joyHint = document.querySelector('.joy-hint');
    els.joyRing = document.getElementById('joy-ring');
    els.joyKnob = document.getElementById('joy-knob');

    state = storage.load();
    audio.init(state.settings.soundMuted);
    world3d.init(canvasEl);
    applyChapterTheme();
    resetRuntimeWorld();
    bindInputs(canvasEl);

    spawnCustomer(false);
    spawnCustomer(false);

    if (els.btnChapterReady) {
      els.btnChapterReady.addEventListener('click', () => {
        audio.unlock(); audio.playUiTap();
        renderUpgradeModal();
        els.modalUpgrade.hidden = false;
      });
    }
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
        applyChapterTheme();
        resetRuntimeWorld();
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

    // Automated E2E inspection & deterministic stepping hook
    Firin._debug = {
      getState: () => state,
      getPlayer: () => player,
      getStaff: () => staffActors,
      getCustomers: () => customers,
      getTrays: () => stationTrays,
      getMainStock: () => mainStock,
      getExpressStock: () => expressStock,
      getCashPiles: () => ({ main: mainCash, express: expressCash }),
      getTables: () => tableRuntime,
      getChapterStatus,
      advanceChapter,
      getEventInfo: () => ({
        comboStreak,
        comboMult: getComboMult(),
        rushTimer,
        turboTimer,
        bonusDrop: { ...bonusDrop },
      }),
      triggerRush: (sec) => { rushTimer = sec || 20; },
      spawnBonusDrop: (x, z) => {
        bonusDrop.active = true;
        bonusDrop.x = x;
        bonusDrop.z = z;
        bonusDrop.ttl = 16;
      },
      getPadCost: (padOrId) => {
        const pad = typeof padOrId === 'string' ? config.PADS.find((x) => x.id === padOrId) : padOrId;
        return pad ? getPadCost(pad) : 0;
      },
      getThreeInfo: () => ({
        revision: window.THREE && window.THREE.REVISION,
        isWebGL2: world3d.getRenderer().capabilities.isWebGL2,
        pixelRatio: world3d.getRenderer().getPixelRatio(),
        shadowsEnabled: world3d.getRenderer().shadowMap.enabled,
        calls: world3d.getRenderer().info.render.calls,
        triangles: world3d.getRenderer().info.render.triangles,
      }),
      teleport: (x, z) => {
        player.x = x;
        player.z = z;
        player.view.root.position.set(x, 0, z);
      },
      advance: (sec) => {
        const steps = Math.max(1, Math.ceil(sec / 0.04));
        const d = sec / steps;
        for (let i = 0; i < steps; i++) step(d);
        renderNow(0.016);
      },
    };

    renderNow(0.016);
    lastMs = performance.now ? performance.now() : Date.now();
    window.requestAnimationFrame(frame);
  }

  Firin.game = Object.freeze({ boot });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
