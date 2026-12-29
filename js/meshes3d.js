(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const THREE = window.THREE;

  const textures = {};
  const sharedGeos = {};
  const sharedMats = {};

  function roundRect2D(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function makeCanvasTex(w, h, drawFn, repeatX, repeatY) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    drawFn(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    if (repeatX || repeatY) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
    }
    tex.needsUpdate = true;
    return tex;
  }

  function initAssets() {
    if (textures.ready) return;
    textures.ready = true;

    // 1. Warm glossy Mediterranean ceramic tile texture (NO harsh checkerboard!)
    textures.ceramic = makeCanvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#e7d7c1'; // Warm soft grout
      g.fillRect(0, 0, w, h);
      const cells = 2;
      const step = w / cells;
      const pad = 4;
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          const x = c * step + pad;
          const y = r * step + pad;
          const s = step - pad * 2;
          const grad = g.createLinearGradient(x, y, x + s, y + s);
          grad.addColorStop(0, '#fffaf0');
          grad.addColorStop(0.55, '#f9eedb');
          grad.addColorStop(1, '#f1e0c5');
          g.fillStyle = grad;
          roundRect2D(g, x, y, s, s, 8);
          g.fill();
          // Subtle bevel sheen
          g.strokeStyle = 'rgba(255,255,255,0.75)';
          g.lineWidth = 2;
          g.strokeRect(x + 2, y + 2, s - 4, s - 4);
          // Delicate terracotta corner diamond inlay
          g.fillStyle = 'rgba(217, 119, 6, 0.16)';
          g.beginPath();
          g.moveTo(x + s / 2, y + s / 2 - 8);
          g.lineTo(x + s / 2 + 8, y + s / 2);
          g.lineTo(x + s / 2, y + s / 2 + 8);
          g.lineTo(x + s / 2 - 8, y + s / 2);
          g.closePath();
          g.fill();
        }
      }
    }, 1, 1);

    // 2. Honey-oak wooden terrace deck planks
    textures.woodDeck = makeCanvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#8b5a2b';
      g.fillRect(0, 0, w, h);
      const planks = 4;
      const ph = h / planks;
      const tones = ['#c88a4b', '#be7e3e', '#d19455', '#b87739'];
      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        g.fillStyle = tones[i % tones.length];
        g.fillRect(0, y + 2, w, ph - 4);
        g.fillStyle = 'rgba(255,235,200,0.16)';
        g.fillRect(0, y + 3, w, 4);
        // Subtle wood grain streaks
        g.strokeStyle = 'rgba(110, 58, 18, 0.22)';
        g.lineWidth = 1.5;
        for (let k = 0; k < 5; k++) {
          const gy = y + 10 + k * 9;
          g.beginPath();
          g.moveTo(0, gy);
          g.bezierCurveTo(w * 0.33, gy + (k % 2 ? 3 : -3), w * 0.66, gy - 2, w, gy + 1);
          g.stroke();
        }
      }
    }, 1, 1);

    // 3. Warm bakery plaster & brick wall texture
    textures.wallBrick = makeCanvasTex(256, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fff6e8');
      grad.addColorStop(0.68, '#f7e5cb');
      grad.addColorStop(0.69, '#c97a4b');
      grad.addColorStop(1, '#b86638');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      // Lower brick dado courses
      g.strokeStyle = 'rgba(255,244,228,0.55)';
      g.lineWidth = 2;
      for (let y = Math.floor(h * 0.7); y < h; y += 20) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
        const off = ((y / 20) % 2) * 32;
        for (let x = off; x < w; x += 64) {
          g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 20); g.stroke();
        }
      }
    }, 4, 1);

    // 4. Sunlit stone sidewalk pavers
    textures.pavers = makeCanvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#cbd5e1';
      g.fillRect(0, 0, w, h);
      const rows = 4;
      const cols = 4;
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        const shift = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + shift + 3;
          const y = r * ch + 3;
          g.fillStyle = (r + c) % 2 === 0 ? '#e2e8f0' : '#dbe4ee';
          roundRect2D(g, x, y, cw - 6, ch - 6, 6);
          g.fill();
        }
      }
    }, 10, 8);

    // 5. Crisp striped bakery awning texture
    textures.awning = makeCanvasTex(256, 128, (g, w, h) => {
      const stripes = 8;
      const sw = w / stripes;
      for (let i = 0; i < stripes; i++) {
        g.fillStyle = i % 2 === 0 ? '#ef4444' : '#fffaf0';
        g.fillRect(i * sw, 0, sw, h);
      }
      const sh = g.createLinearGradient(0, 0, 0, h);
      sh.addColorStop(0, 'rgba(255,255,255,0.2)');
      sh.addColorStop(1, 'rgba(0,0,0,0.14)');
      g.fillStyle = sh;
      g.fillRect(0, 0, w, h);
    }, 2, 1);

    // Shared geometries (low-poly smooth 3D for crisp iPhone 60fps)
    sharedGeos.simit = new THREE.TorusGeometry(0.16, 0.058, 10, 18);
    sharedGeos.saucer = new THREE.CylinderGeometry(0.15, 0.12, 0.03, 14);
    sharedGeos.teaGlass = new THREE.CylinderGeometry(0.085, 0.065, 0.17, 12);
    sharedGeos.pogaca = new THREE.SphereGeometry(0.15, 12, 10);
    sharedGeos.borekTray = new THREE.BoxGeometry(0.34, 0.09, 0.26);
    sharedGeos.kunefePlate = new THREE.CylinderGeometry(0.20, 0.17, 0.04, 14);
    sharedGeos.kunefeTop = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14);
    sharedGeos.pistachio = new THREE.SphereGeometry(0.065, 8, 6);
    sharedGeos.cashBill = new THREE.BoxGeometry(0.34, 0.075, 0.20);
    sharedGeos.cashBand = new THREE.BoxGeometry(0.09, 0.082, 0.21);
    sharedGeos.dirtyPlate = new THREE.CylinderGeometry(0.18, 0.14, 0.035, 12);
    sharedGeos.confetti = new THREE.BoxGeometry(0.12, 0.04, 0.12);

    // Shared PBR materials
    sharedMats.simit = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
    sharedMats.pogaca = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 });
    sharedMats.borek = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.48 });
    sharedMats.saucer = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    sharedMats.tea = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.15, metalness: 0.05 });
    sharedMats.copper = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.68 });
    sharedMats.kunefe = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.6 });
    sharedMats.pistachio = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 });
    sharedMats.cash = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });
    sharedMats.cashBand = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.6 });
    sharedMats.woodDark = new THREE.MeshStandardMaterial({ color: 0x6b3e1f, roughness: 0.65 });
    sharedMats.woodWarm = new THREE.MeshStandardMaterial({ color: 0xb4733a, roughness: 0.52 });
    sharedMats.marble = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.26 });
    sharedMats.brick = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.72 });
    sharedMats.terracotta = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.62 });
    sharedMats.ember = new THREE.MeshBasicMaterial({ color: 0xff9e2c });
    sharedMats.glass = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      metalness: 0.1,
    });
  }

  function createFoodMesh(productId) {
    initAssets();
    const g = new THREE.Group();
    if (productId === 'simit') {
      const m = new THREE.Mesh(sharedGeos.simit, sharedMats.simit);
      m.rotation.x = Math.PI / 2;
      m.position.y = 0.06;
      m.castShadow = true;
      g.add(m);
    } else if (productId === 'cay') {
      const s = new THREE.Mesh(sharedGeos.saucer, sharedMats.saucer);
      s.position.y = 0.015;
      const t = new THREE.Mesh(sharedGeos.teaGlass, sharedMats.tea);
      t.position.y = 0.11;
      t.castShadow = true;
      g.add(s, t);
    } else if (productId === 'pogaca') {
      const p = new THREE.Mesh(sharedGeos.pogaca, sharedMats.pogaca);
      p.scale.set(1.15, 0.62, 0.88);
      p.position.y = 0.08;
      p.castShadow = true;
      g.add(p);
    } else if (productId === 'borek') {
      const b = new THREE.Mesh(sharedGeos.borekTray, sharedMats.borek);
      b.position.y = 0.05;
      b.castShadow = true;
      g.add(b);
    } else {
      const pl = new THREE.Mesh(sharedGeos.kunefePlate, sharedMats.copper);
      pl.position.y = 0.02;
      const kt = new THREE.Mesh(sharedGeos.kunefeTop, sharedMats.kunefe);
      kt.position.y = 0.055;
      const pi = new THREE.Mesh(sharedGeos.pistachio, sharedMats.pistachio);
      pi.scale.set(1.1, 0.5, 1.1);
      pi.position.y = 0.085;
      pl.castShadow = true;
      g.add(pl, kt, pi);
    }
    g.userData.productId = productId;
    return g;
  }

  function createCashBillMesh() {
    initAssets();
    const g = new THREE.Group();
    const bill = new THREE.Mesh(sharedGeos.cashBill, sharedMats.cash);
    const band = new THREE.Mesh(sharedGeos.cashBand, sharedMats.cashBand);
    bill.castShadow = true;
    g.add(bill, band);
    return g;
  }

  function createTrayStand() {
    const stand = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.78, 0.92), sharedMats.woodWarm);
    base.position.y = 0.39;
    base.castShadow = true;
    base.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.1, 1.02), sharedMats.marble);
    top.position.y = 0.82;
    top.castShadow = true;
    top.receiveShadow = true;
    stand.add(base, top);
    return stand;
  }

  function createStationMesh(stCfg) {
    initAssets();
    const root = new THREE.Group();
    root.position.set(stCfg.x, 0, stCfg.z);
    let fireLight = null;

    if (stCfg.kind === 'semaver') {
      // Teal & wood counter + gleaming 3D copper semaver
      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.05, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.45 })
      );
      ped.position.y = 0.525;
      ped.castShadow = true;
      ped.receiveShadow = true;

      const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 1.3), sharedMats.marble);
      top.position.y = 1.1;
      top.castShadow = true;

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.95, 18), sharedMats.copper);
      body.position.y = 1.62;
      body.castShadow = true;

      const teapot = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25, metalness: 0.2 })
      );
      teapot.scale.set(1.1, 0.82, 1.1);
      teapot.position.y = 2.24;
      teapot.castShadow = true;

      root.add(ped, top, body, teapot);
    } else if (stCfg.kind === 'kunefe') {
      // Round copper Ocakbaşı hearth
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.95, 20), sharedMats.brick);
      base.position.y = 0.475;
      base.castShadow = true;
      base.receiveShadow = true;

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.12, 20), sharedMats.copper);
      rim.position.y = 0.98;
      rim.castShadow = true;

      const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.08, 16), sharedMats.ember);
      coals.position.y = 1.03;

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.85, 20), sharedMats.copper);
      hood.position.y = 2.25;
      hood.castShadow = true;

      const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12), sharedMats.copper);
      flue.position.y = 2.95;

      fireLight = new THREE.PointLight(0xff7b1a, 2.2, 5.5);
      fireLight.position.set(0, 1.35, 0.2);

      root.add(base, rim, coals, hood, flue, fireLight);
    } else {
      // Classic domed 3D Stone Brick Oven (Simit / Poğaça / Börek)
      const bodyColor = stCfg.kind === 'pastry_oven' ? 0xd97706 : stCfg.kind === 'borek_oven' ? 0xb45309 : 0xc2410c;
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.68 });
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 1.55), sharedMats.woodDark);
      plinth.position.y = 0.525;
      plinth.castShadow = true;
      plinth.receiveShadow = true;

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.92, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), bodyMat);
      dome.position.y = 1.02;
      dome.scale.set(1.0, 0.95, 0.82);
      dome.castShadow = true;

      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.95, 12), sharedMats.brick);
      chimney.position.set(0, 2.15, -0.2);
      chimney.castShadow = true;

      const mouth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14, 1, false, 0, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0x241006 })
      );
      mouth.rotation.z = Math.PI / 2;
      mouth.rotation.y = Math.PI / 2;
      mouth.position.set(0, 1.06, 0.66);

      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), sharedMats.ember);
      ember.scale.set(1.2, 0.45, 0.8);
      ember.position.set(0, 1.08, 0.48);

      fireLight = new THREE.PointLight(0xff7a18, 2.4, 6.0);
      fireLight.position.set(0, 1.28, 0.95);

      root.add(plinth, dome, chimney, mouth, ember, fireLight);
    }

    // Output tray stand positioned relative to station root
    const trayStand = createTrayStand();
    trayStand.position.set(stCfg.trayX - stCfg.x, 0, stCfg.trayZ - stCfg.z);
    const itemsGroup = new THREE.Group();
    itemsGroup.position.set(0, 0.88, 0);
    trayStand.add(itemsGroup);
    root.add(trayStand);

    return { root, fireLight, itemsGroup };
  }

  function createCounterMesh(cfg, isExpress) {
    initAssets();
    const root = new THREE.Group();
    root.position.set(cfg.x, 0, cfg.z);

    const w = isExpress ? 1.5 : 3.2;
    const d = isExpress ? 2.6 : 1.25;

    const frontMat = new THREE.MeshStandardMaterial({
      color: isExpress ? 0x0891b2 : 0xdc2626,
      roughness: 0.48,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.96, d), frontMat);
    body.position.y = 0.48;
    body.castShadow = true;
    body.receiveShadow = true;

    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14), sharedMats.marble);
    top.position.y = 1.0;
    top.castShadow = true;
    top.receiveShadow = true;

    // Glass pastry vitrine
    const vitrine = new THREE.Mesh(
      new THREE.BoxGeometry(isExpress ? 0.9 : 1.85, 0.46, isExpress ? 1.3 : 0.72),
      sharedMats.glass
    );
    vitrine.position.set(isExpress ? 0.1 : -0.45, 1.29, 0);

    // 3D Cash Register
    const regBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.34, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    regBase.position.set(isExpress ? 0 : 1.02, 1.22, 0);
    regBase.castShadow = true;
    const regScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.18, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    regScreen.position.set(isExpress ? 0 : 1.02, 1.44, 0.16);

    // Drop zone floor pad behind counter
    const dropMat = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: 0x14b8a6, side: THREE.DoubleSide })
    );
    dropMat.rotation.x = -Math.PI / 2;
    dropMat.position.set(cfg.dropX - cfg.x, 0.025, cfg.dropZ - cfg.z);

    const stockGroup = new THREE.Group();
    stockGroup.position.set(isExpress ? 0.05 : -0.5, 1.07, 0);

    const cashGroup = new THREE.Group();
    cashGroup.position.set(cfg.cashX - cfg.x, 0.04, cfg.cashZ - cfg.z);

    root.add(body, top, vitrine, regBase, regScreen, dropMat, stockGroup, cashGroup);

    if (isExpress) {
      // Striped Gel-Al canopy overhang above window!
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.18, 2.8),
        new THREE.MeshStandardMaterial({ map: textures.awning, roughness: 0.6 })
      );
      canopy.position.set(0.55, 2.55, 0);
      canopy.rotation.z = -0.22;
      canopy.castShadow = true;
      root.add(canopy);
    }

    return { root, stockGroup, cashGroup };
  }

  function createTableMesh(tCfg) {
    initAssets();
    const root = new THREE.Group();
    root.position.set(tCfg.x, 0, tCfg.z);

    const isVip = tCfg.style === 'vip';
    const isRound = tCfg.style === 'terrace' || tCfg.style === 'teal';
    const runnerColor =
      isVip ? 0xf59e0b :
      tCfg.style === 'gourmet' ? 0xe11d48 :
      tCfg.style === 'terrace' ? 0x0ea5e9 :
      tCfg.style === 'teal' ? 0x14b8a6 : 0xef4444;

    // Pedestal leg + base plate
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.08, 16), sharedMats.woodDark);
    base.position.y = 0.04;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.74, 12), sharedMats.woodDark);
    leg.position.y = 0.42;
    leg.castShadow = true;

    let top;
    if (isRound) {
      top = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.9, 0.1, 20), sharedMats.marble);
    } else {
      top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 1.35), isVip ? sharedMats.woodWarm : sharedMats.marble);
    }
    top.position.y = 0.82;
    top.castShadow = true;
    top.receiveShadow = true;

    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(isRound ? 0.95 : 1.3, 0.02, isRound ? 0.95 : 0.82),
      new THREE.MeshStandardMaterial({ color: runnerColor, roughness: 0.55 })
    );
    runner.position.y = 0.875;

    root.add(base, leg, top, runner);

    // 3D Chairs / VIP Lounge Seats
    const chairMat = new THREE.MeshStandardMaterial({ color: runnerColor, roughness: 0.5 });
    tCfg.seats.forEach((s) => {
      const cg = new THREE.Group();
      cg.position.set(s.dx, 0, s.dz);
      cg.rotation.y = s.rotY;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(isVip ? 0.74 : 0.56, 0.12, 0.56), chairMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      const cLeg = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.44), sharedMats.woodDark);
      cLeg.position.y = 0.21;
      const back = new THREE.Mesh(new THREE.BoxGeometry(isVip ? 0.74 : 0.54, 0.48, 0.1), chairMat);
      back.position.set(0, 0.74, -0.24);
      back.castShadow = true;
      cg.add(cLeg, seat, back);
      root.add(cg);
    });

    // Optional terrace umbrella pole
    if (tCfg.style === 'terrace') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 10), sharedMats.woodDark);
      pole.position.y = 1.3;
      const umb = new THREE.Mesh(
        new THREE.ConeGeometry(1.55, 0.58, 12),
        new THREE.MeshStandardMaterial({ map: textures.awning, roughness: 0.6 })
      );
      umb.position.y = 2.65;
      umb.castShadow = true;
      root.add(pole, umb);
    }

    // Dirty dishes + floating indicator + progress ring
    const dirtyGroup = new THREE.Group();
    dirtyGroup.position.y = 0.9;
    dirtyGroup.visible = false;
    const p1 = new THREE.Mesh(sharedGeos.dirtyPlate, sharedMats.saucer);
    p1.position.set(-0.26, 0, -0.1);
    const p2 = new THREE.Mesh(sharedGeos.dirtyPlate, sharedMats.saucer);
    p2.position.set(0.24, 0, 0.14);
    const badge = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    badge.position.set(0, 0.65, 0);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.34, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.05, 0);
    ring.visible = false;

    dirtyGroup.add(p1, p2, badge, ring);
    root.add(dirtyGroup);

    const tipGroup = new THREE.Group();
    tipGroup.position.set(0.55, 0.9, 0.36);
    root.add(tipGroup);

    const eatFoodGroup = new THREE.Group();
    eatFoodGroup.position.y = 0.9;
    root.add(eatFoodGroup);

    return { root, dirtyGroup, badge, ring, tipGroup, eatFoodGroup };
  }

  function drawPadSignCanvas(canvas, title, remaining, hexColor) {
    const g = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    g.clearRect(0, 0, w, h);

    // Clean bright floating pill sign (zero harsh black border!)
    g.fillStyle = 'rgba(255, 255, 255, 0.96)';
    roundRect2D(g, 8, 8, w - 16, h - 16, 26);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = hexColor;
    g.stroke();

    g.fillStyle = '#1e293b';
    g.font = '800 24px -apple-system, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(title, w / 2, 44);

    g.fillStyle = hexColor;
    roundRect2D(g, w / 2 - 78, 70, 156, 42, 20);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '900 25px -apple-system, system-ui, sans-serif';
    g.fillText(`${remaining}₺`, w / 2, 92);
  }

  function createPadMesh(padCfg) {
    initAssets();
    const root = new THREE.Group();
    root.position.set(padCfg.x, 0.02, padCfg.z);

    const col = new THREE.Color(padCfg.color);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(padCfg.w, 0.05, padCfg.d),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28 })
    );

    const border = new THREE.Mesh(
      new THREE.BoxGeometry(padCfg.w + 0.08, 0.04, padCfg.d + 0.08),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 })
    );
    border.position.y = -0.01;

    const fillMesh = new THREE.Mesh(
      new THREE.BoxGeometry(padCfg.w - 0.14, 0.065, padCfg.d - 0.14),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72 })
    );
    fillMesh.scale.x = 0.001;

    // Floating 3D sign billboard tilted toward camera
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 320;
    signCanvas.height = 132;
    drawPadSignCanvas(signCanvas, padCfg.title, padCfg.cost, padCfg.color);
    const signTex = new THREE.CanvasTexture(signCanvas);
    if (THREE.SRGBColorSpace) signTex.colorSpace = THREE.SRGBColorSpace;
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.25, 0.92),
      new THREE.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false, toneMapped: false })
    );
    signMesh.position.set(0, 0.68, 0);
    signMesh.rotation.x = -0.72;

    root.add(border, frame, fillMesh, signMesh);

    let lastRem = padCfg.cost;
    return {
      root,
      fillMesh,
      signMesh,
      updateProgress(paid, totalCost) {
        const goal = totalCost || padCfg.cost;
        const rem = Math.max(0, goal - paid);
        const ratio = Math.max(0.001, Math.min(1, paid / Math.max(1, goal)));
        fillMesh.scale.x = ratio;
        fillMesh.position.x = -((1 - ratio) * (padCfg.w - 0.14)) / 2;
        if (rem !== lastRem) {
          lastRem = rem;
          drawPadSignCanvas(signCanvas, padCfg.title, rem, padCfg.color);
          signTex.needsUpdate = true;
        }
      },
    };
  }

  const orderTexCache = new Map();
  function getOrderSpriteMaterial(productId, qty) {
    const key = `${productId}:${qty}`;
    if (orderTexCache.has(key)) return orderTexCache.get(key);

    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 96;
    const g = c.getContext('2d');

    g.fillStyle = 'rgba(255, 255, 255, 0.96)';
    roundRect2D(g, 10, 10, 172, 76, 36);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#e2e8f0';
    g.stroke();

    // Crisp vector product icon inside bubble
    const cx = 56;
    const cy = 48;
    if (productId === 'simit') {
      g.strokeStyle = '#b45309';
      g.lineWidth = 11;
      g.beginPath(); g.arc(cx, cy, 17, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 4.5;
      g.beginPath(); g.arc(cx, cy, 17, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#fffaf0';
      g.beginPath(); g.arc(cx, cy, 9.5, 0, Math.PI * 2); g.fill();
    } else if (productId === 'cay') {
      g.fillStyle = '#e11d48';
      roundRect2D(g, cx - 12, cy - 16, 24, 30, 7);
      g.fill();
      g.fillStyle = '#94a3b8';
      g.fillRect(cx - 17, cy + 14, 34, 5);
    } else if (productId === 'pogaca') {
      g.fillStyle = '#f59e0b';
      g.beginPath(); g.ellipse(cx, cy + 2, 20, 14, 0, 0, Math.PI * 2); g.fill();
    } else if (productId === 'borek') {
      g.fillStyle = '#fb923c';
      roundRect2D(g, cx - 19, cy - 13, 38, 26, 6);
      g.fill();
    } else {
      g.fillStyle = '#eab308';
      g.beginPath(); g.arc(cx, cy, 18, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#22c55e';
      g.beginPath(); g.arc(cx, cy, 8, 0, Math.PI * 2); g.fill();
    }

    g.fillStyle = '#0f172a';
    g.font = '900 32px -apple-system, system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(`×${qty}`, 94, 50);

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false });
    orderTexCache.set(key, mat);
    return mat;
  }

  function createCharacterMesh(opts) {
    initAssets();
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const isSuit = Boolean(opts.isSuit);
    const jacketColor = isSuit ? (opts.suitColor || '#1e293b') : (opts.shirt || '#ef4444');
    const shirtMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: isSuit ? 0.42 : 0.52 });
    const skinMat = new THREE.MeshStandardMaterial({ color: opts.skin || '#fde2c4', roughness: 0.48 });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: isSuit ? new THREE.Color(jacketColor).multiplyScalar(0.82) : 0x334155,
      roughness: isSuit ? 0.46 : 0.65,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

    // Rounded Capsule Torso (Jacket when isSuit!)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.36, 8, 14), shirtMat);
    torso.position.y = 0.78;
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Tailored 3D Suit Details: white dress shirt front, lapels, tie/bow-tie, pocket square & gold pin!
    if (isSuit) {
      const whiteShirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36 });
      const tieMat = new THREE.MeshStandardMaterial({ color: opts.tieColor || '#dc2626', roughness: 0.35 });

      // Crisp white shirt V-panel nestled cleanly inside lapels
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.115), whiteShirtMat);
      chest.position.set(0, 0.92, 0.22);
      bodyGroup.add(chest);

      // Left & right suit lapel collars
      const lapelGeo = new THREE.BoxGeometry(0.105, 0.35, 0.072);
      const lapL = new THREE.Mesh(lapelGeo, shirtMat);
      lapL.position.set(-0.112, 0.91, 0.254);
      lapL.rotation.z = -0.22;
      const lapR = new THREE.Mesh(lapelGeo, shirtMat);
      lapR.position.set(0.112, 0.91, 0.254);
      lapR.rotation.z = 0.22;
      bodyGroup.add(lapL, lapR);

      // White collar wings framing tie/bow-tie
      const colGeo = new THREE.BoxGeometry(0.085, 0.058, 0.055);
      const colL = new THREE.Mesh(colGeo, whiteShirtMat);
      colL.position.set(-0.068, 1.08, 0.246);
      colL.rotation.z = -0.28;
      const colR = new THREE.Mesh(colGeo, whiteShirtMat);
      colR.position.set(0.068, 1.08, 0.246);
      colR.rotation.z = 0.28;
      bodyGroup.add(colL, colR);

      if (opts.tieStyle === 'bow') {
        const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.11, 8), tieMat);
        bowL.rotation.z = -Math.PI / 2;
        bowL.position.set(-0.058, 1.045, 0.302);
        const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.11, 8), tieMat);
        bowR.rotation.z = Math.PI / 2;
        bowR.position.set(0.058, 1.045, 0.302);
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), tieMat);
        knot.position.set(0, 1.045, 0.31);
        bodyGroup.add(bowL, bowR, knot);
      } else {
        // Classic long necktie
        const knot = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.056, 0.052), tieMat);
        knot.position.set(0, 1.04, 0.304);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.26, 0.042), tieMat);
        blade.position.set(0, 0.895, 0.304);
        bodyGroup.add(knot, blade);
      }

      // Crisp white pocket square placed cleanly on breast pocket outside lapel
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.042, 0.032), whiteShirtMat);
      pocket.position.set(0.185, 0.88, 0.245);
      pocket.rotation.y = 0.45;
      bodyGroup.add(pocket);

      // Gold suit button(s)
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.8 });
      const btn1 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), goldMat);
      btn1.position.set(0, 0.67, 0.292);
      bodyGroup.add(btn1);
      if (opts.goldPin) {
        const pin = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), goldMat);
        pin.position.set(-0.132, 0.96, 0.30);
        bodyGroup.add(pin);
      }
    } else if (opts.apron) {
      // Apron for player & bakery helpers
      const apron = new THREE.Mesh(
        new THREE.CylinderGeometry(0.29, 0.31, 0.44, 14, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
        new THREE.MeshStandardMaterial({ color: opts.apron, roughness: 0.55 })
      );
      apron.position.y = 0.71;
      bodyGroup.add(apron);
    }

    // Smooth 3D Head + Eyes + Cheeks
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), skinMat);
    head.position.y = 1.35;
    head.castShadow = true;
    bodyGroup.add(head);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), eyeMat);
    eyeL.position.set(-0.09, 1.37, 0.24);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.09;
    const cheekMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
    const chL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), cheekMat);
    chL.scale.set(1.2, 0.7, 0.5);
    chL.position.set(-0.15, 1.31, 0.22);
    const chR = chL.clone();
    chR.position.x = 0.15;
    bodyGroup.add(eyeL, eyeR, chL, chR);

    // Chef toque, sleek groomed hair (for suited staff!), cap, or varied customer hair!
    if (opts.isChef) {
      const hatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.26, 0.16, 16), hatMat);
      band.position.y = 1.58;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), hatMat);
      puff.scale.set(1.0, 0.76, 1.0);
      puff.position.y = 1.74;
      puff.castShadow = true;
      bodyGroup.add(band, puff);
    } else if (isSuit) {
      const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor || '#1e293b', roughness: 0.45 });
      const slick = new THREE.Mesh(new THREE.SphereGeometry(0.282, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
      slick.position.y = 1.39;
      slick.rotation.x = -0.22;
      const wave = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.18), hairMat);
      wave.position.set(0.03, 1.60, 0.11);
      wave.rotation.z = -0.14;
      bodyGroup.add(slick, wave);
    } else {
      const hairMat = new THREE.MeshStandardMaterial({ color: opts.hat || '#7c2d12', roughness: 0.6 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.285, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      dome.position.y = 1.38;
      dome.rotation.x = -0.15;
      bodyGroup.add(dome);
      if (opts.hairStyle === 1) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), hairMat);
        bun.position.set(0, 1.58, -0.18);
        bodyGroup.add(bun);
      } else if (opts.isStaff) {
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.22), hairMat);
        visor.position.set(0, 1.49, 0.22);
        bodyGroup.add(visor);
      }
    }

    // Articulated Arms (shoulder pivots)
    const armGeo = new THREE.CapsuleGeometry(0.085, 0.28, 6, 8);
    const armLPivot = new THREE.Group();
    armLPivot.position.set(-0.35, 0.96, 0);
    const armL = new THREE.Mesh(armGeo, shirtMat);
    armL.position.y = -0.18;
    armL.castShadow = true;
    armLPivot.add(armL);

    const armRPivot = new THREE.Group();
    armRPivot.position.set(0.35, 0.96, 0);
    const armR = new THREE.Mesh(armGeo, shirtMat);
    armR.position.y = -0.18;
    armR.castShadow = true;
    armRPivot.add(armR);
    bodyGroup.add(armLPivot, armRPivot);

    // Articulated Legs (hip pivots)
    const legGeo = new THREE.CapsuleGeometry(0.095, 0.26, 6, 8);
    const legLPivot = new THREE.Group();
    legLPivot.position.set(-0.13, 0.44, 0);
    const legL = new THREE.Mesh(legGeo, pantsMat);
    legL.position.y = -0.19;
    legL.castShadow = true;
    legLPivot.add(legL);

    const legRPivot = new THREE.Group();
    legRPivot.position.set(0.13, 0.44, 0);
    const legR = new THREE.Mesh(legGeo, pantsMat);
    legR.position.y = -0.19;
    legR.castShadow = true;
    legRPivot.add(legR);
    root.add(legLPivot, legRPivot);

    // Physical 3D Carry Stack Anchor in front of hands!
    const carryGroup = new THREE.Group();
    carryGroup.position.set(0, 0.78, 0.46);
    bodyGroup.add(carryGroup);

    // Optional Takeaway Paper Bag
    const bagMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.34, 0.20),
      new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.7 })
    );
    bagMesh.position.set(0.38, 0.62, 0.16);
    bagMesh.visible = false;
    bodyGroup.add(bagMesh);

    // VIP Golden Crown (gleaming 3D royalty!)
    if (opts.isVip) {
      const crownMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.82 });
      const crownGroup = new THREE.Group();
      crownGroup.position.set(0, 1.63, 0);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 12), crownMat);
      crownGroup.add(band);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 6), crownMat);
        spike.position.set(Math.cos(ang) * 0.17, 0.12, Math.sin(ang) * 0.17);
        crownGroup.add(spike);
      }
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      gem.position.set(0, 0.02, 0.22);
      crownGroup.add(gem);
      bodyGroup.add(crownGroup);
    }

    // Floating 3D Order Sprite (hidden unless queuing)
    const orderSprite = new THREE.Sprite(getOrderSpriteMaterial('simit', 1));
    orderSprite.scale.set(1.35, 0.68, 1);
    orderSprite.position.set(0, 2.28, 0);
    orderSprite.renderOrder = 15;
    orderSprite.visible = false;
    root.add(orderSprite);

    // Floating 3D Patience Bar Sprite (rounded pill, green -> amber -> red, always faces camera!)
    const patCanvas = document.createElement('canvas');
    patCanvas.width = 160;
    patCanvas.height = 32;
    const patCtx = patCanvas.getContext('2d');
    const patTex = new THREE.CanvasTexture(patCanvas);
    if (THREE.SRGBColorSpace) patTex.colorSpace = THREE.SRGBColorSpace;
    const patSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: patTex,
      transparent: true,
      depthTest: false,
      toneMapped: false,
    }));
    patSprite.scale.set(1.18, 0.24, 1);
    patSprite.position.set(0, 2.86, 0);
    patSprite.renderOrder = 20;
    patSprite.visible = false;
    root.add(patSprite);
    let lastPatPct = -1;

    return {
      root,
      bodyGroup,
      armLPivot,
      armRPivot,
      legLPivot,
      legRPivot,
      carryGroup,
      bagMesh,
      orderSprite,
      setOrderBubble(show, productId, qty) {
        orderSprite.visible = Boolean(show);
        if (show && productId) {
          orderSprite.material = getOrderSpriteMaterial(productId, qty || 1);
        }
      },
      setPatience(ratio) {
        if (ratio === null || ratio === undefined) {
          patSprite.visible = false;
          return;
        }
        patSprite.visible = true;
        const r = Math.max(0.02, Math.min(1, ratio));
        const pct = Math.round(r * 25); // redraw smoothly in 4% steps (zero GC churn!)
        if (pct === lastPatPct) return;
        lastPatPct = pct;
        patCtx.clearRect(0, 0, 160, 32);
        patCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        roundRect2D(patCtx, 2, 2, 156, 28, 14);
        patCtx.fill();
        patCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        patCtx.lineWidth = 3;
        patCtx.stroke();
        const col = r > 0.55 ? '#22c55e' : r > 0.28 ? '#f59e0b' : '#ef4444';
        patCtx.fillStyle = col;
        const fillW = Math.max(14, Math.round(144 * r));
        roundRect2D(patCtx, 8, 8, fillW, 16, 8);
        patCtx.fill();
        patTex.needsUpdate = true;
      },
      animate(t, isWalking, carryingCount, isSeated, phaseSeed) {
        const seed = phaseSeed || 0;
        if (isSeated) {
          bodyGroup.position.y = -0.22;
          legLPivot.visible = false;
          legRPivot.visible = false;
          armLPivot.rotation.x = -0.5;
          armRPivot.rotation.x = -0.5;
          return;
        }
        legLPivot.visible = true;
        legRPivot.visible = true;
        if (isWalking) {
          const w = t * 13 + seed;
          bodyGroup.position.y = Math.abs(Math.sin(w)) * 0.08;
          const sw = Math.sin(w) * 0.62;
          legLPivot.rotation.x = sw;
          legRPivot.rotation.x = -sw;
          if (carryingCount > 0) {
            armLPivot.rotation.x = -1.15;
            armRPivot.rotation.x = -1.15;
          } else {
            armLPivot.rotation.x = -sw * 0.75;
            armRPivot.rotation.x = sw * 0.75;
          }
        } else {
          bodyGroup.position.y = Math.sin(t * 3 + seed) * 0.015;
          legLPivot.rotation.x = 0;
          legRPivot.rotation.x = 0;
          armLPivot.rotation.x = carryingCount > 0 ? -1.1 : 0;
          armRPivot.rotation.x = carryingCount > 0 ? -1.1 : 0;
        }
      },
    };
  }

  function createBonusChestMesh() {
    initAssets();
    const root = new THREE.Group();
    root.visible = false;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.88, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85, toneMapped: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;

    const spinner = new THREE.Group();
    spinner.position.y = 0.78;
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.85 });
    const simit = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.125, 12, 22), goldMat);
    simit.castShadow = true;
    const gemTop = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false })
    );
    gemTop.position.y = 0.56;
    spinner.add(simit, gemTop);

    root.add(ring, spinner);
    return { root, ring, spinner };
  }

  Firin.meshes3d = Object.freeze({
    initAssets,
    textures,
    sharedGeos,
    sharedMats,
    createFoodMesh,
    createCashBillMesh,
    createStationMesh,
    createCounterMesh,
    createTableMesh,
    createPadMesh,
    createCharacterMesh,
    createBonusChestMesh,
  });
})();
