(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const THREE = window.THREE;
  const config = Firin.config;
  const meshes = Firin.meshes3d;

  let renderer = null;
  let scene = null;
  let camera = null;
  let sunLight = null;
  let sunTarget = null;
  let grassMesh = null;

  const camTarget = new THREE.Vector3(0, 0.45, 1.0);
  let portraitDistBoost = 1.0;

  // Scene registries
  const zoneGroups = {};
  const zoneDividers = {};
  const stationViews = {};
  const tableViews = {};
  const padViews = {};
  let mainCounterView = null;
  let expressCounterView = null;
  let bonusChestView = null;

  const bounces = []; // { obj, t }
  const flights = []; // { mesh, x0,y0,z0, x1,y1,z1, t, dur }
  const confetti = []; // { mesh, vx,vy,vz, rx,rz, life, maxLife }
  const steamPuffs = []; // subtle 3D rising steam spheres

  function cloneRepeatTex(baseTex, rx, ry) {
    const t = baseTex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  }

  function makeWall(w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function makeTree(x, z, scale) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale || 1);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.34, 0.55, 12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 })
    );
    pot.position.y = 0.275;
    pot.castShadow = true;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.8, 8), meshes.sharedMats.woodDark);
    trunk.position.y = 0.8;
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 });
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), crownMat);
    c1.position.y = 1.55;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.55 })
    );
    c2.position.set(0.28, 1.92, 0.15);
    c2.castShadow = true;
    g.add(pot, trunk, c1, c2);
    return g;
  }

  function buildEnvironment() {
    meshes.initAssets();

    // Sunny grassy surrounding park plane
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.88 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.08;
    grass.receiveShadow = true;
    grassMesh = grass;
    scene.add(grass);

    // Broad sunlit stone street & sidewalk promenade around shop
    const sidewalk = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 42),
      new THREE.MeshStandardMaterial({ map: meshes.textures.pavers, roughness: 0.72 })
    );
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(0, -0.03, 3);
    sidewalk.receiveShadow = true;
    scene.add(sidewalk);

    // Welcome mat outside Zone 1 front door
    const welcomeMat = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.04, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.75 })
    );
    welcomeMat.position.set(config.MAIN_COUNTER.doorX, 0.01, config.MAIN_COUNTER.doorZ);
    welcomeMat.receiveShadow = true;
    scene.add(welcomeMat);

    // Decorative street trees & cheerful shrubs framing the bakery
    scene.add(
      makeTree(7.4, 7.0, 1.0),
      makeTree(16.0, -5.6, 1.1),
      makeTree(-16.4, 6.8, 1.05),
      makeTree(-16.2, -6.2, 0.95),
      makeTree(8.2, -13.5, 1.15),
      makeTree(-3.2, -15.6, 0.95),
      makeTree(-9.8, -15.4, 0.85),
      makeTree(3.2, -15.5, 0.88)
    );

    const wallMat = new THREE.MeshStandardMaterial({
      map: meshes.textures.wallBrick,
      roughness: 0.68,
    });
    const trimMat = meshes.sharedMats.woodWarm;
    const awningMat = new THREE.MeshStandardMaterial({ map: meshes.textures.awning, roughness: 0.58 });

    // --- ZONE 1: Ana Fırın ([-6.4, 6.4] x [-5.4, 5.6]) ---
    const z1 = new THREE.Group();
    const f1 = new THREE.Mesh(
      new THREE.BoxGeometry(12.8, 0.12, 11.0),
      new THREE.MeshStandardMaterial({
        map: cloneRepeatTex(meshes.textures.ceramic, 6, 5.5),
        roughness: 0.38,
        metalness: 0.04,
      })
    );
    f1.position.set(0, -0.04, 0.1);
    f1.receiveShadow = true;
    z1.add(f1);
    // Front entrance right pillar + striped storefront awning
    z1.add(makeWall(0.32, 1.35, 3.2, 6.4, 0.675, 4.0, wallMat));
    const frontAwning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 1.3), awningMat);
    frontAwning.position.set(4.3, 2.25, 5.9);
    frontAwning.rotation.x = 0.24;
    frontAwning.castShadow = true;
    z1.add(frontAwning);
    scene.add(z1);
    zoneGroups[1] = z1;

    // --- ZONE 2: Çay & Poğaça Köşesi ([-15.0, -6.4] x [-5.4, 5.6] — flush, zero z-fighting!) ---
    const z2 = new THREE.Group();
    const f2 = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.12, 11.0),
      new THREE.MeshStandardMaterial({
        map: cloneRepeatTex(meshes.textures.ceramic, 4.3, 5.5),
        roughness: 0.38,
      })
    );
    f2.position.set(-10.7, -0.041, 0.1);
    f2.receiveShadow = true;
    z2.add(f2);
    // Far west outer wall
    z2.add(makeWall(0.34, 1.65, 11.2, -15.0, 0.825, 0.1, wallMat));
    scene.add(z2);
    zoneGroups[2] = z2;

    // --- ZONE 3: Gel-Al Paket Hattı ([6.4, 13.6] x [-4.8, 5.0] — flush!) ---
    const z3 = new THREE.Group();
    const f3 = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.12, 9.8),
      new THREE.MeshStandardMaterial({
        map: cloneRepeatTex(meshes.textures.ceramic, 3.6, 4.9),
        roughness: 0.38,
      })
    );
    f3.position.set(10.0, -0.042, 0.1);
    f3.receiveShadow = true;
    z3.add(f3);
    z3.add(makeWall(7.3, 1.65, 0.32, 10.0, 0.825, -4.8, wallMat));
    z3.add(makeWall(7.3, 0.9, 0.32, 10.0, 0.45, 5.0, wallMat));
    // East service counter wall with open window cutout
    z3.add(makeWall(0.32, 1.65, 3.2, 13.6, 0.825, -3.2, wallMat));
    z3.add(makeWall(0.32, 1.65, 3.4, 13.6, 0.825, 3.3, wallMat));
    scene.add(z3);
    zoneGroups[3] = z3;

    // --- ZONE 4: Börek & Künefe Salonu ([-15.0, 6.4] x [-13.4, -5.4] — flush!) ---
    const z4 = new THREE.Group();
    const f4 = new THREE.Mesh(
      new THREE.BoxGeometry(21.4, 0.12, 8.0),
      new THREE.MeshStandardMaterial({
        map: cloneRepeatTex(meshes.textures.ceramic, 10.5, 4.0),
        roughness: 0.36,
      })
    );
    f4.position.set(-4.3, -0.043, -9.4);
    f4.receiveShadow = true;
    z4.add(f4);
    z4.add(makeWall(21.6, 1.85, 0.36, -4.3, 0.925, -13.4, wallMat));
    z4.add(makeWall(0.34, 1.85, 8.1, -15.0, 0.925, -9.4, wallMat));
    z4.add(makeWall(0.34, 1.85, 8.1, 6.4, 0.925, -9.4, wallMat));
    scene.add(z4);
    zoneGroups[4] = z4;

    // --- ZONE 5: Bahçe & VIP Teras ([-15.0, 2.6] x [5.6, 13.5] — clear of front door!) ---
    const z5 = new THREE.Group();
    const f5 = new THREE.Mesh(
      new THREE.BoxGeometry(17.6, 0.14, 7.9),
      new THREE.MeshStandardMaterial({
        map: cloneRepeatTex(meshes.textures.woodDeck, 8.8, 4),
        roughness: 0.54,
      })
    );
    f5.position.set(-6.2, -0.03, 9.55);
    f5.receiveShadow = true;
    z5.add(f5);

    // Low wooden garden fence + glowing string-light pergola posts!
    z5.add(makeWall(17.7, 0.55, 0.2, -6.2, 0.275, 13.5, trimMat));
    z5.add(makeWall(0.2, 0.55, 7.9, -15.0, 0.275, 9.55, trimMat));
    z5.add(makeWall(0.2, 0.55, 7.9, 2.6, 0.275, 9.55, trimMat));

    const postPositions = [
      [-14.6, 13.2], [-8.8, 13.2], [-3.0, 13.2], [2.3, 13.2],
      [-14.6, 6.0],  [-3.0, 6.0],  [2.3, 6.0],
    ];
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0a8 });
    postPositions.forEach(([px, pz]) => {
      const post = makeWall(0.18, 2.7, 0.18, px, 1.35, pz, trimMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), bulbMat);
      bulb.position.set(px, 2.65, pz);
      z5.add(post, bulb);
    });
    // Warm terrace lantern light
    const terraceLight = new THREE.PointLight(0xffcf70, 1.6, 14);
    terraceLight.position.set(-6.5, 2.8, 9.5);
    z5.add(terraceLight);
    scene.add(z5);
    zoneGroups[5] = z5;

    // --- Removable Zone Partition Walls (closed while target zone is locked!) ---
    // Divider 2: West wall of Zone 1 (separates Zone 1 from Zone 2)
    zoneDividers[2] = makeWall(0.34, 1.6, 11.0, -6.3, 0.8, 0.1, wallMat);
    // Divider 3: Upper east wall of Zone 1 (separates Zone 1 from Zone 3)
    zoneDividers[3] = makeWall(0.34, 1.6, 7.8, 6.3, 0.8, -1.5, wallMat);
    // Divider 4: North back wall of Zones 1 & 2 (separates from Zone 4)
    zoneDividers[4] = makeWall(21.4, 1.75, 0.36, -4.3, 0.875, -5.3, wallMat);
    // Divider 5: South wall before Terrace (separates Zones 1 & 2 from Zone 5)
    zoneDividers[5] = makeWall(17.6, 0.95, 0.3, -6.2, 0.475, 5.5, wallMat);

    Object.keys(zoneDividers).forEach((zk) => scene.add(zoneDividers[zk]));
  }

  function buildWorldEntities() {
    // Stations
    Object.keys(config.STATIONS).forEach((id) => {
      const cfg = config.STATIONS[id];
      const view = meshes.createStationMesh(cfg);
      scene.add(view.root);
      stationViews[id] = { ...view, cfg, stackCount: -1 };
    });

    // Main & Express Counters
    mainCounterView = meshes.createCounterMesh(config.MAIN_COUNTER, false);
    scene.add(mainCounterView.root);

    expressCounterView = meshes.createCounterMesh(config.EXPRESS_COUNTER, true);
    scene.add(expressCounterView.root);

    // Tables
    config.TABLES.forEach((tCfg) => {
      const view = meshes.createTableMesh(tCfg);
      scene.add(view.root);
      tableViews[tCfg.id] = { ...view, cfg: tCfg };
    });

    // Floor Unlock Pads
    config.PADS.forEach((pCfg) => {
      const view = meshes.createPadMesh(pCfg);
      scene.add(view.root);
      padViews[pCfg.id] = { ...view, cfg: pCfg };
    });

    // Reusable spinning 3D Golden Simit Bonus Drop
    bonusChestView = meshes.createBonusChestMesh();
    scene.add(bonusChestView.root);

    // Rising 3D steam puffs above ovens & semaver
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    const steamGeo = new THREE.SphereGeometry(0.14, 8, 6);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(steamGeo, steamMat.clone());
      m.visible = false;
      scene.add(m);
      steamPuffs.push({ mesh: m, life: 0, maxLife: 1.2, vx: 0, vz: 0 });
    }
  }

  function triggerBounce(obj3d) {
    if (!obj3d) return;
    obj3d.scale.setScalar(0.15);
    bounces.push({ obj: obj3d, t: 0 });
  }

  function spawnConfetti(x, z, hexColor, count) {
    const palette = [hexColor || '#f59e0b', '#22c55e', '#3b82f6', '#ef4444', '#facc15'];
    for (let i = 0; i < (count || 18); i++) {
      const mat = new THREE.MeshBasicMaterial({ color: palette[i % palette.length] });
      const m = new THREE.Mesh(meshes.sharedGeos.confetti, mat);
      m.position.set(x, 0.7, z);
      const ang = Math.random() * Math.PI * 2;
      const sp = 2.4 + Math.random() * 4.2;
      scene.add(m);
      confetti.push({
        mesh: m,
        vx: Math.cos(ang) * sp,
        vy: 3.8 + Math.random() * 3.2,
        vz: Math.sin(ang) * sp,
        rx: (Math.random() - 0.5) * 10,
        rz: (Math.random() - 0.5) * 10,
        life: 0.85 + Math.random() * 0.3,
        maxLife: 1.15,
      });
    }
  }

  function spawnFlight(kind, fromPos, toPos, dur) {
    const m = kind === 'cash' ? meshes.createCashBillMesh() : meshes.createFoodMesh(kind);
    m.position.set(fromPos.x, fromPos.y, fromPos.z);
    scene.add(m);
    flights.push({
      mesh: m,
      x0: fromPos.x, y0: fromPos.y, z0: fromPos.z,
      x1: toPos.x,   y1: toPos.y,   z1: toPos.z,
      t: 0,
      dur: dur || 0.22,
    });
  }

  // Reconciles a 3D carryGroup to match an array of productIds ['simit', 'cay', ...]
  function syncCarryStack(group, itemsArray) {
    while (group.children.length > itemsArray.length) {
      group.remove(group.children[group.children.length - 1]);
    }
    let curY = 0;
    for (let i = 0; i < itemsArray.length; i++) {
      const pid = itemsArray[i];
      let child = group.children[i];
      if (!child || child.userData.productId !== pid) {
        if (child) group.remove(child);
        child = meshes.createFoodMesh(pid);
        group.add(child);
      }
      child.position.set(0, curY, 0);
      curY += (config.PRODUCTS[pid] ? config.PRODUCTS[pid].stackH : 0.15);
    }
  }

  // Reconciles a station tray (2 neat columns of identical productId)
  function syncTrayGroup(group, productId, count) {
    const capped = Math.min(12, Math.max(0, count));
    while (group.children.length > capped) {
      group.remove(group.children[group.children.length - 1]);
    }
    const stepH = config.PRODUCTS[productId] ? config.PRODUCTS[productId].stackH : 0.15;
    while (group.children.length < capped) {
      group.add(meshes.createFoodMesh(productId));
    }
    for (let i = 0; i < capped; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      group.children[i].position.set(col === 0 ? -0.26 : 0.26, row * stepH, 0);
    }
  }

  // Reconciles counter stock stacks (each unlocked product gets its own neat column!)
  function syncCounterStock(group, stockMap, isExpress) {
    const keys = Object.keys(config.PRODUCTS);
    let needed = 0;
    const placements = [];
    keys.forEach((pid, idx) => {
      const cnt = Math.min(6, stockMap[pid] || 0);
      const stepH = config.PRODUCTS[pid].stackH;
      for (let i = 0; i < cnt; i++) {
        placements.push({
          pid,
          x: isExpress ? 0 : -0.68 + idx * 0.34,
          y: i * stepH,
          z: isExpress ? -0.75 + idx * 0.36 : 0,
        });
      }
    });
    needed = placements.length;
    while (group.children.length > needed) {
      group.remove(group.children[group.children.length - 1]);
    }
    for (let i = 0; i < needed; i++) {
      const pl = placements[i];
      let ch = group.children[i];
      if (!ch || ch.userData.productId !== pl.pid) {
        if (ch) group.remove(ch);
        ch = meshes.createFoodMesh(pl.pid);
        group.add(ch);
      }
      ch.position.set(pl.x, pl.y, pl.z);
    }
  }

  // Reconciles a 3D green Turkish Lira cash stack grid (2x2 bundles rising vertically!)
  function syncCashPile(group, cashAmount) {
    const bundles = cashAmount <= 0 ? 0 : Math.min(20, Math.max(1, Math.ceil(cashAmount / 22)));
    while (group.children.length > bundles) {
      group.remove(group.children[group.children.length - 1]);
    }
    while (group.children.length < bundles) {
      group.add(meshes.createCashBillMesh());
    }
    for (let i = 0; i < bundles; i++) {
      const slot = i % 4;
      const layer = Math.floor(i / 4);
      const gx = (slot % 2 === 0 ? -0.2 : 0.2);
      const gz = (slot < 2 ? -0.14 : 0.14);
      group.children[i].position.set(gx, 0.04 + layer * 0.085, gz);
    }
  }

  let steamAcc = 0;
  function updateWorld(dt, t, syncData) {
    const {
      unlocked, stationTrays, mainStock, expressStock,
      mainCash, expressCash, tableRuntime, visiblePads, padPaid, playerPos,
    } = syncData;

    // 1. Zone visibility & removable walls
    for (let zId = 1; zId <= 5; zId++) {
      const isOpen = Boolean(unlocked.zones[zId]);
      if (zoneGroups[zId]) zoneGroups[zId].visible = isOpen;
      if (zoneDividers[zId]) zoneDividers[zId].visible = !isOpen;
    }
    expressCounterView.root.visible = Boolean(unlocked.zones[3]);

    // 2. Stations, flickering hearth lights & 3D tray stacks
    Object.keys(stationViews).forEach((id) => {
      const sv = stationViews[id];
      const open = Boolean(unlocked.stations[id]);
      sv.root.visible = open;
      if (!open) return;
      if (sv.fireLight) {
        sv.fireLight.intensity = 2.1 + Math.sin(t * 11 + sv.cfg.x) * 0.45 + Math.cos(t * 17) * 0.2;
      }
      const cnt = stationTrays[id] || 0;
      if (cnt !== sv.stackCount) {
        sv.stackCount = cnt;
        syncTrayGroup(sv.itemsGroup, sv.cfg.product, cnt);
      }
    });

    // Subtle rising 3D steam puffs
    steamAcc += dt;
    if (steamAcc >= 0.45) {
      steamAcc = 0;
      const idle = steamPuffs.find((s) => s.life <= 0);
      const openIds = Object.keys(stationViews).filter((id) => unlocked.stations[id]);
      if (idle && openIds.length > 0) {
        const st = config.STATIONS[openIds[Math.floor(Math.random() * openIds.length)]];
        idle.life = idle.maxLife;
        idle.mesh.visible = true;
        idle.mesh.position.set(st.x + (Math.random() - 0.5) * 0.3, 2.25, st.z - 0.1);
        idle.mesh.scale.setScalar(0.6);
        idle.vx = (Math.random() - 0.5) * 0.3;
        idle.vz = (Math.random() - 0.5) * 0.3;
      }
    }
    steamPuffs.forEach((s) => {
      if (s.life <= 0) return;
      s.life -= dt;
      if (s.life <= 0) { s.mesh.visible = false; return; }
      const p = 1 - s.life / s.maxLife;
      s.mesh.position.y += dt * 0.95;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(0.6 + p * 1.1);
      s.mesh.material.opacity = (1 - p) * 0.45;
    });

    // 3. Counters & 3D Cash Piles
    syncCounterStock(mainCounterView.stockGroup, mainStock, false);
    syncCashPile(mainCounterView.cashGroup, mainCash);
    if (unlocked.zones[3]) {
      syncCounterStock(expressCounterView.stockGroup, expressStock, true);
      syncCashPile(expressCounterView.cashGroup, expressCash);
    }

    // 4. Tables, dirty plates, progress rings & table tips
    config.TABLES.forEach((tCfg) => {
      const tv = tableViews[tCfg.id];
      const open = Boolean(unlocked.tables[tCfg.id]);
      tv.root.visible = open;
      if (!open) return;
      const rt = tableRuntime[tCfg.id];
      tv.dirtyGroup.visible = rt.dirty;
      if (rt.dirty) {
        tv.badge.position.y = 0.62 + Math.sin(t * 6 + tCfg.x) * 0.08;
        tv.ring.visible = rt.cleanProgress > 0.02;
        if (tv.ring.visible) {
          tv.ring.scale.setScalar(0.6 + rt.cleanProgress * 0.7);
        }
      }
      syncCashPile(tv.tipGroup, rt.tipCash);
    });

    // 5. Floor Unlock Pads
    const visSet = new Set(visiblePads.map((p) => p.id));
    config.PADS.forEach((pCfg) => {
      const pv = padViews[pCfg.id];
      const vis = visSet.has(pCfg.id);
      pv.root.visible = vis;
      if (!vis) return;
      const padCost = (syncData.padCosts && syncData.padCosts[pCfg.id]) || pCfg.cost;
      pv.updateProgress(padPaid[pCfg.id] || 0, padCost);
      pv.signMesh.position.y = 0.68 + Math.sin(t * 3.8 + pCfg.x) * 0.045;
    });

    // 5b. Spinning 3D Golden Simit Bonus Drop
    if (bonusChestView) {
      const bd = syncData.bonusDrop;
      const show = Boolean(bd && bd.active);
      bonusChestView.root.visible = show;
      if (show) {
        bonusChestView.root.position.set(bd.x, 0, bd.z);
        bonusChestView.spinner.rotation.y = t * 2.8;
        bonusChestView.spinner.position.y = 0.78 + Math.sin(t * 4.5) * 0.14;
        const rs = 0.92 + Math.sin(t * 6) * 0.12;
        bonusChestView.ring.scale.setScalar(rs);
      }
    }

    // 6. Elastic 3D unlock bounces
    for (let i = bounces.length - 1; i >= 0; i--) {
      const b = bounces[i];
      b.t += dt * 3.4;
      if (b.t >= 1) {
        b.obj.scale.setScalar(1);
        bounces.splice(i, 1);
      } else {
        const s = 1 - Math.pow(1 - b.t, 2) * Math.cos(b.t * Math.PI * 2.2) * 0.85;
        b.obj.scale.setScalar(Math.max(0.1, s));
      }
    }

    // 7. Parabolic 3D flying items/bills
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      f.t += dt;
      const p = Math.min(1, f.t / f.dur);
      f.mesh.position.set(
        f.x0 + (f.x1 - f.x0) * p,
        f.y0 + (f.y1 - f.y0) * p + Math.sin(p * Math.PI) * 1.15,
        f.z0 + (f.z1 - f.z0) * p
      );
      f.mesh.rotation.y += dt * 6;
      if (p >= 1) {
        scene.remove(f.mesh);
        flights.splice(i, 1);
      }
    }

    // 8. 3D Confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.life -= dt;
      if (c.life <= 0) {
        scene.remove(c.mesh);
        c.mesh.material.dispose();
        confetti.splice(i, 1);
        continue;
      }
      c.vy -= 9.8 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y = Math.max(0.05, c.mesh.position.y + c.vy * dt);
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.z += c.rz * dt;
    }

    // 9. ~45° Smooth Follow Camera + Dynamic Shadow Frustum
    const lerpK = Math.min(1, dt * 6.5);
    camTarget.x += (playerPos.x - camTarget.x) * lerpK;
    camTarget.z += (playerPos.z + 0.6 - camTarget.z) * lerpK;

    const camH = 14.2 * portraitDistBoost;
    const camD = 13.4 * portraitDistBoost;
    camera.position.set(camTarget.x, camH, camTarget.z + camD);
    camera.lookAt(camTarget.x, 0.4, camTarget.z);

    sunTarget.position.set(camTarget.x, 0, camTarget.z);
    sunLight.position.set(camTarget.x + 10, 19, camTarget.z + 11);

    renderer.render(scene, camera);
  }

  function resize() {
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    // Pull back nicely on narrow portrait screens so oven, tables, pads & cash pile stay clearly framed
    portraitDistBoost = camera.aspect < 0.62 ? 1.38 : camera.aspect < 0.85 ? 1.16 : 0.96;
    camera.updateProjectionMatrix();
  }

  function init(canvasEl) {
    renderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87cefa);
    scene.fog = new THREE.Fog(0x87cefa, 32, 60);

    camera = new THREE.PerspectiveCamera(42, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 85);

    // Warm sunlit HemisphereLight + soft-shadow DirectionalLight
    const hemi = new THREE.HemisphereLight(0xfff9ec, 0x7dd3fc, 1.08);
    scene.add(hemi);

    sunTarget = new THREE.Object3D();
    scene.add(sunTarget);

    sunLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    sunLight.position.set(10, 19, 11);
    sunLight.target = sunTarget;
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 44;
    const d = 13;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0006;
    scene.add(sunLight);

    buildEnvironment();
    buildWorldEntities();
    resize();
    window.addEventListener('resize', resize);

    return { scene, camera, renderer };
  }

  // Project a 3D world coordinate to 2D screen pixels (for crisp floating `+40₺` pill!)
  const tmpProj = new THREE.Vector3();
  function worldToScreen(x, y, z) {
    tmpProj.set(x, y, z).project(camera);
    return {
      x: (tmpProj.x * 0.5 + 0.5) * window.innerWidth,
      y: (-tmpProj.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  function setChapterTheme(chapter) {
    if (!chapter || !scene) return;
    if (scene.background) scene.background.setHex(chapter.skyHex);
    if (scene.fog && scene.fog.color) scene.fog.color.setHex(chapter.skyHex);
    if (grassMesh && grassMesh.material && grassMesh.material.color) {
      grassMesh.material.color.setHex(chapter.grassHex);
    }
  }

  Firin.world3d = Object.freeze({
    init,
    resize,
    updateWorld,
    setChapterTheme,
    syncCarryStack,
    spawnFlight,
    spawnConfetti,
    triggerBounce,
    worldToScreen,
    getScene: () => scene,
    getRenderer: () => renderer,
    getCamera: () => camera,
    getZoneGroup: (id) => zoneGroups[id],
    getStationRoot: (id) => stationViews[id] && stationViews[id].root,
    getTableView: (id) => tableViews[id],
  });
})();
