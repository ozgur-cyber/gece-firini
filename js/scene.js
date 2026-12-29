(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;

  // Mantıksal 2.5D dünya koordinatları (390x430)
  const W = 390;
  const H = 430;
  const FLOOR_TOP = 166;
  const SIDEWALK_TOP = 368;

  // Kasa önündeki sıra pozisyonları (birbirine binmeyecek şekilde ferah aralıklı)
  const QUEUE_SLOTS = [
    { x: 294, y: 192 },
    { x: 328, y: 204 },
    { x: 356, y: 222 },
    { x: 358, y: 256 },
  ];

  const COUNTER_DOOR = { x: 205, y: 404 };

  let canvas = null;
  let ctx = null;
  let staticBg = null; // Offscreen cached textured walls/floor/sidewalk
  let staticBgKey = '';
  let dpr = 1;
  let animTime = 0;

  let floaters = []; // Maksimum 4 ayrık floater (tablo veya kasa üzerinde)
  let particles = []; // İnce buhar / nota / temizlik parıltıları
  let onTableTap = null;

  function makeStaticBg(branchName, powerOutage) {
    const off = document.createElement('canvas');
    off.width = W * dpr;
    off.height = H * dpr;
    const g = off.getContext('2d');
    g.scale(dpr, dpr);

    // 1. Back wall warm plaster + subtle brick/stone texture
    const wallGrad = g.createLinearGradient(0, 0, 0, FLOOR_TOP);
    wallGrad.addColorStop(0, '#2b1b12');
    wallGrad.addColorStop(0.55, '#462c1c');
    wallGrad.addColorStop(1, '#321e12');
    g.fillStyle = wallGrad;
    g.fillRect(0, 0, W, FLOOR_TOP);

    // Subtle stone masonry rows on back wall
    g.strokeStyle = 'rgba(20, 10, 4, 0.34)';
    g.lineWidth = 1;
    for (let y = 14; y < FLOOR_TOP - 28; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      const offset = ((y / 16) % 2) * 18;
      for (let x = offset; x < W; x += 36) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 16);
        g.stroke();
      }
    }

    // Wooden wainscoting along lower wall
    g.fillStyle = '#5c3317';
    g.fillRect(0, FLOOR_TOP - 32, W, 32);
    g.fillStyle = '#7c4824';
    g.fillRect(0, FLOOR_TOP - 33, W, 4);
    g.strokeStyle = 'rgba(30, 15, 6, 0.35)';
    for (let x = 0; x < W; x += 22) {
      g.beginPath();
      g.moveTo(x, FLOOR_TOP - 29);
      g.lineTo(x, FLOOR_TOP);
      g.stroke();
    }

    // Warm night window on right back wall showing moonlit sky
    g.fillStyle = '#0c1633';
    g.fillRect(306, 28, 64, 72);
    g.fillStyle = '#fde68a';
    g.beginPath(); g.arc(348, 48, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0c1633';
    g.beginPath(); g.arc(352, 46, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff7e6';
    g.fillRect(318, 44, 2, 2);
    g.fillRect(326, 62, 1.8, 1.8);
    g.fillRect(356, 72, 1.6, 1.6);
    // Window sill & mullions
    g.strokeStyle = '#8c5228';
    g.lineWidth = 4;
    g.strokeRect(306, 28, 64, 72);
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(338, 28); g.lineTo(338, 100);
    g.moveTo(306, 64); g.lineTo(370, 64);
    g.stroke();

    // Signboard above oven/counter
    g.save();
    g.fillStyle = '#140c06';
    roundRect(g, 114, 8, 162, 24, 7);
    g.fill();
    g.strokeStyle = powerOutage ? '#785124' : '#f5a623';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = powerOutage ? '#b8945c' : '#ffcf6e';
    g.font = '800 11.5px -apple-system, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(branchName || 'ÜMRANİYE FIRINI', 195, 20.5);
    g.restore();

    // 2. Interior warm terracotta / cream checkerboard 2.5D tile floor
    g.save();
    g.beginPath();
    g.rect(0, FLOOR_TOP, W, SIDEWALK_TOP - FLOOR_TOP);
    g.clip();
    const tileW = 28;
    const tileH = 22;
    for (let r = 0; r < 10; r++) {
      const y = FLOOR_TOP + r * tileH;
      for (let c = 0; c < 16; c++) {
        const x = c * tileW - 4;
        const even = (r + c) % 2 === 0;
        g.fillStyle = even ? '#6e472b' : '#583721';
        g.fillRect(x, y, tileW, tileH);
        g.strokeStyle = 'rgba(28, 14, 6, 0.25)';
        g.lineWidth = 0.8;
        g.strokeRect(x, y, tileW, tileH);
      }
    }
    // Subtle corner vignette inside cafe
    const flVig = g.createRadialGradient(195, 250, 40, 195, 260, 240);
    flVig.addColorStop(0, 'rgba(255, 200, 110, 0.14)');
    flVig.addColorStop(1, 'rgba(8, 12, 24, 0.45)');
    g.fillStyle = flVig;
    g.fillRect(0, FLOOR_TOP, W, SIDEWALK_TOP - FLOOR_TOP);
    g.restore();

    // Cafe front glass edge / threshold separating sidewalk
    g.fillStyle = '#3b2110';
    g.fillRect(0, SIDEWALK_TOP - 6, W, 8);
    g.fillStyle = '#8c5228';
    g.fillRect(0, SIDEWALK_TOP - 6, W, 2);
    // Open doorway mat
    g.fillStyle = '#7f1d1d';
    roundRect(g, 172, SIDEWALK_TOP - 4, 66, 12, 2);
    g.fill();
    g.strokeStyle = '#d97706';
    g.lineWidth = 1;
    g.stroke();

    // 3. Night cobblestone sidewalk (bottom)
    const swGrad = g.createLinearGradient(0, SIDEWALK_TOP, 0, H);
    swGrad.addColorStop(0, '#1e293b');
    swGrad.addColorStop(1, '#0f172a');
    g.fillStyle = swGrad;
    g.fillRect(0, SIDEWALK_TOP, W, H - SIDEWALK_TOP);

    g.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    g.lineWidth = 1;
    for (let y = SIDEWALK_TOP + 14; y < H; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      const shift = ((y - SIDEWALK_TOP) / 16) % 2 === 0 ? 0 : 20;
      for (let x = shift; x < W; x += 40) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 16);
        g.stroke();
      }
    }

    // Warm light spilling out from the doorway onto the sidewalk
    if (!powerOutage) {
      const spill = g.createRadialGradient(205, SIDEWALK_TOP + 4, 10, 205, SIDEWALK_TOP + 22, 115);
      spill.addColorStop(0, 'rgba(255, 207, 110, 0.34)');
      spill.addColorStop(1, 'rgba(255, 207, 110, 0)');
      g.fillStyle = spill;
      g.fillRect(60, SIDEWALK_TOP, 290, H - SIDEWALK_TOP);
    }

    // Corner potted plants
    drawPlant(g, 24, 184, 1.0);
    drawPlant(g, 366, 354, 0.95);
    drawPlant(g, 22, 358, 0.85);

    return off;
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function drawPlant(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    // Ground shadow
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.ellipse(0, 6, 13, 5, 0, 0, Math.PI * 2); g.fill();
    // Terracotta pot
    g.fillStyle = '#9a4424';
    g.beginPath();
    g.moveTo(-9, -8); g.lineTo(9, -8); g.lineTo(6.5, 6); g.lineTo(-6.5, 6);
    g.closePath(); g.fill();
    g.fillStyle = '#c25e36';
    g.fillRect(-10.5, -11, 21, 4);
    // Lush leaves
    const leaves = [
      { cx: -6, cy: -18, rx: 7, ry: 5, a: -0.5, c: '#15803d' },
      { cx: 7, cy: -19, rx: 7, ry: 5, a: 0.45, c: '#16a34a' },
      { cx: 0, cy: -24, rx: 8, ry: 5.5, a: 0, c: '#22c55e' },
      { cx: -4, cy: -13, rx: 6, ry: 4, a: -0.2, c: '#166534' },
      { cx: 5, cy: -13, rx: 5.5, ry: 4, a: 0.3, c: '#15803d' },
    ];
    leaves.forEach((l) => {
      g.save();
      g.translate(l.cx, l.cy);
      g.rotate(l.a);
      g.fillStyle = l.c;
      g.beginPath(); g.ellipse(0, 0, l.rx, l.ry, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    });
    g.restore();
  }

  function drawStoneOven(g, state, stats) {
    const x = 66;
    const y = 112;
    const maxHeat = Math.max(
      state.levels.simit > 0 ? state.heat.simit : 25,
      state.levels.pogaca > 0 ? state.heat.pogaca : 25,
      state.levels.borek > 0 ? state.heat.borek : 25,
      state.levels.kunefe > 0 ? state.heat.kunefe : 25
    );
    const hot = maxHeat >= 78;

    // Shadow
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath(); g.ellipse(x, y + 36, 46, 10, 0, 0, Math.PI * 2); g.fill();

    // Brick dome
    const domeGrad = g.createLinearGradient(x - 42, y - 40, x + 42, y + 36);
    domeGrad.addColorStop(0, '#8d4c2c');
    domeGrad.addColorStop(0.55, '#68361f');
    domeGrad.addColorStop(1, '#3e1e10');
    g.fillStyle = domeGrad;
    g.beginPath();
    g.arc(x, y + 4, 40, Math.PI, 0, false);
    g.lineTo(x + 40, y + 36);
    g.lineTo(x - 40, y + 36);
    g.closePath();
    g.fill();
    g.strokeStyle = hot ? '#ef4444' : '#b87645';
    g.lineWidth = hot ? 2.5 : 1.5;
    g.stroke();

    // Arch brick stones
    g.fillStyle = '#1b0d06';
    g.beginPath();
    g.arc(x, y + 20, 23, Math.PI, 0, false);
    g.lineTo(x + 23, y + 34);
    g.lineTo(x - 23, y + 34);
    g.closePath();
    g.fill();

    // Flickering ember fire glow
    const flick = 0.85 + Math.sin(animTime * 9) * 0.12;
    const fg = g.createRadialGradient(x, y + 28, 3, x, y + 26, hot ? 34 : 25);
    fg.addColorStop(0, hot ? 'rgba(255, 240, 180, 0.98)' : 'rgba(255, 224, 130, 0.9)');
    fg.addColorStop(0.45, hot ? `rgba(239, 68, 68, ${0.85 * flick})` : `rgba(249, 115, 22, ${0.75 * flick})`);
    fg.addColorStop(1, 'rgba(185, 28, 28, 0)');
    g.fillStyle = fg;
    g.beginPath(); g.arc(x, y + 26, 30, 0, Math.PI * 2); g.fill();

    // Rotating oven tray / paddle inside
    g.save();
    g.translate(x, y + 29);
    const swing = Math.sin(animTime * 2.2) * 5;
    g.fillStyle = '#d97706';
    g.beginPath(); g.ellipse(swing * 0.4, 0, 16, 4.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fbbf24';
    g.beginPath(); g.arc(swing * 0.4 - 6, -1.5, 3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(swing * 0.4 + 4, -1.5, 3.2, 0, Math.PI * 2); g.fill();
    // Wooden peel handle
    g.strokeStyle = '#c4925e';
    g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(swing * 0.4 + 14, 1); g.lineTo(42, 12); g.stroke();
    g.restore();

    // Chimney & soft warm smoke (drawn behind the heat badge)
    g.fillStyle = '#3b2114';
    g.fillRect(x - 10, y - 54, 20, 20);

    // Crisp heat thermometer badge on oven crown (always on top)
    if (hot) {
      g.fillStyle = '#be123c';
      roundRect(g, x - 30, y - 42, 60, 16, 8);
      g.fill();
      g.strokeStyle = '#ffcf6e';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#fff7e6';
      g.font = '800 9px -apple-system, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`ISI ${Math.round(maxHeat)}°!`, x, y - 33.5);
    }
  }

  function drawCounterAndShowcase(g, state, stats) {
    // Counter base & wood-grain top
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.fillRect(108, 160, 198, 16);

    const topGrad = g.createLinearGradient(0, 122, 0, 166);
    topGrad.addColorStop(0, '#9c6234');
    topGrad.addColorStop(0.35, '#7c4824');
    topGrad.addColorStop(1, '#4d2b13');
    g.fillStyle = topGrad;
    roundRect(g, 112, 126, 190, 42, 5);
    g.fill();
    g.strokeStyle = '#b47b49';
    g.lineWidth = 1.4;
    g.stroke();

    // Copper semaver (left side of counter)
    const sx = 136;
    const sy = 122;
    const cg = g.createLinearGradient(sx - 12, sy, sx + 12, sy);
    cg.addColorStop(0, '#853c14');
    cg.addColorStop(0.42, '#f5b041');
    cg.addColorStop(1, '#6f2e0d');
    g.fillStyle = cg;
    roundRect(g, sx - 12, sy - 10, 24, 26, 4);
    g.fill();
    g.strokeStyle = '#fde68a';
    g.lineWidth = 0.9;
    g.stroke();
    // Teapot on top
    g.fillStyle = '#c2410c';
    g.beginPath(); g.ellipse(sx, sy - 15, 8.5, 6, 0, 0, Math.PI * 2); g.fill();
    if (state.decor && state.decor.cift_demlik) {
      g.fillStyle = '#b45309';
      g.beginPath(); g.ellipse(sx + 10, sy - 12, 6.5, 4.8, 0, 0, Math.PI * 2); g.fill();
    }
    // Semaver spout & tiny glowing tea glass
    g.strokeStyle = '#fde68a';
    g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(sx + 12, sy + 2); g.lineTo(sx + 18, sy + 2); g.lineTo(sx + 18, sy + 7); g.stroke();
    g.fillStyle = '#e11d48';
    g.fillRect(sx + 16, sy + 10, 4.5, 7);

    // Rising steam from semaver
    g.strokeStyle = 'rgba(255, 247, 230, 0.48)';
    g.lineWidth = 1.3;
    for (let i = 0; i < 2; i++) {
      const p = (animTime * 0.7 + i * 0.5) % 1;
      const syOff = sy - 22 - p * 18;
      g.globalAlpha = (1 - p) * 0.7;
      g.beginPath();
      g.moveTo(sx - 2 + i * 6, syOff + 6);
      g.quadraticCurveTo(sx + 2 + i * 6 + Math.sin(animTime * 4 + i) * 3, syOff, sx - 1 + i * 6, syOff - 6);
      g.stroke();
    }
    g.globalAlpha = 1;

    // Glass Display Showcase (Cam Vitrin) showing REAL stock levels!
    const vx = 160;
    const vy = 114;
    const vw = 96;
    const vh = 32;
    g.fillStyle = 'rgba(255, 236, 179, 0.14)';
    roundRect(g, vx, vy, vw, vh, 4);
    g.fill();
    g.strokeStyle = '#d97706';
    g.lineWidth = 1.5;
    g.stroke();
    // Shelf divider
    g.strokeStyle = 'rgba(255, 224, 150, 0.35)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(vx + 3, vy + 16); g.lineTo(vx + vw - 3, vy + 16); g.stroke();

    // Draw actual items proportional to stock (empties visually as stock drops!)
    const simitQty = Math.min(4, Math.ceil((stats.stations.simit.displayStock || 0) / 5));
    for (let i = 0; i < simitQty; i++) {
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 3;
      g.beginPath(); g.arc(vx + 13 + i * 11, vy + 24, 4.3, 0, Math.PI * 2); g.stroke();
    }
    const pogQty = state.levels.pogaca > 0 ? Math.min(3, Math.ceil((stats.stations.pogaca.displayStock || 0) / 4)) : 0;
    for (let i = 0; i < pogQty; i++) {
      g.fillStyle = '#f59e0b';
      g.beginPath(); g.ellipse(vx + 64 + i * 10, vy + 24, 4.5, 3, 0, 0, Math.PI * 2); g.fill();
    }
    const borQty = state.levels.borek > 0 ? Math.min(3, Math.ceil((stats.stations.borek.displayStock || 0) / 4)) : 0;
    for (let i = 0; i < borQty; i++) {
      g.fillStyle = '#fb923c';
      g.fillRect(vx + 10 + i * 12, vy + 6, 9, 6);
    }
    const kunQty = state.levels.kunefe > 0 ? Math.min(2, Math.ceil((stats.stations.kunefe.displayStock || 0) / 3)) : 0;
    for (let i = 0; i < kunQty; i++) {
      g.fillStyle = '#d97706';
      g.beginPath(); g.ellipse(vx + 64 + i * 16, vy + 10, 6.5, 3.8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4ade80';
      g.beginPath(); g.ellipse(vx + 64 + i * 16, vy + 9, 3, 1.8, 0, 0, Math.PI * 2); g.fill();
    }

    // Diagonal glass shine
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(vx + 14, vy + 4); g.lineTo(vx + 6, vy + 28);
    g.moveTo(vx + 22, vy + 4); g.lineTo(vx + 14, vy + 28);
    g.stroke();

    // Cash Register (Kasa)
    const rx = 264;
    const ry = 119;
    g.fillStyle = '#1f2937';
    roundRect(g, rx, ry, 28, 22, 3);
    g.fill();
    g.strokeStyle = '#64748b';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#34d399';
    g.fillRect(rx + 4, ry + 4, 20, 7);
    g.fillStyle = '#cbd5e1';
    g.fillRect(rx + 4, ry + 14, 20, 4);

    // Optional comfort decor props: Sıcak Döküm Soba, Nostaljik Radyo, Wi-Fi
    if (state.decor && state.decor.soba) {
      drawStove(g, 24, 250);
    }
    if (state.decor && state.decor.radyo) {
      drawRadio(g, 276, 86);
    }
    if (state.decor && state.decor.wifi) {
      g.save();
      g.fillStyle = '#0f172a';
      roundRect(g, 260, 46, 36, 18, 6);
      g.fill();
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#7dd3fc';
      g.font = '800 8px -apple-system, system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('Wi-Fi', 278, 57.5);
      g.restore();
    }
  }

  function drawStove(g, x, y) {
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath(); g.ellipse(x, y + 18, 16, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1e293b';
    roundRect(g, x - 12, y - 14, 24, 30, 5);
    g.fill();
    g.fillStyle = '#fb923c';
    g.beginPath(); g.arc(x, y + 2, 6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#475569';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x, y - 48); g.stroke();
  }

  function drawRadio(g, x, y) {
    g.fillStyle = '#78350f';
    roundRect(g, x - 12, y - 8, 24, 16, 3);
    g.fill();
    g.strokeStyle = '#fde68a';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#fde68a';
    g.beginPath(); g.arc(x - 4, y, 4, 0, Math.PI * 2); g.fill();
    // Floating music note
    const dy = (animTime * 16) % 18;
    g.fillStyle = `rgba(255, 224, 130, ${1 - dy / 18})`;
    g.font = '700 10px -apple-system, system-ui, sans-serif';
    g.fillText('♪', x + 10, y - 6 - dy);
  }

  function drawChair(g, x, y, tier, isLoca) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath(); g.ellipse(0, 6, 9, 4, 0, 0, Math.PI * 2); g.fill();

    if (isLoca || tier >= 3) {
      // Velvet cushioned seat
      g.fillStyle = '#7f1d1d';
      roundRect(g, -9.5, -7, 19, 13, 5);
      g.fill();
      g.strokeStyle = '#f5b041';
      g.lineWidth = 1.1;
      g.stroke();
    } else if (tier === 2) {
      // Warm wooden chair
      g.fillStyle = '#8c5228';
      roundRect(g, -8, -6, 16, 12, 3);
      g.fill();
      g.strokeStyle = '#4d2b13';
      g.lineWidth = 1;
      g.stroke();
    } else {
      // Simple plastic stool
      g.fillStyle = '#3b82f6';
      g.beginPath(); g.ellipse(0, 0, 7.5, 5.5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#93c5fd';
      g.lineWidth = 0.8;
      g.stroke();
    }
    g.restore();
  }

  function drawTable(g, tCfg, tState, state) {
    const tier = state.furnitureTier || 1;
    const isLoca = tCfg.style === 'loca';
    const x = tCfg.x;
    const y = tCfg.y;
    const w = tCfg.w;
    const h = tCfg.h;

    if (!tState || !tState.unlocked) {
      // Subtle dashed floor outline hinting an unlockable table slot
      g.save();
      g.strokeStyle = 'rgba(255, 207, 110, 0.22)';
      g.setLineDash([4, 4]);
      g.lineWidth = 1.2;
      roundRect(g, x - w / 2, y - h / 2, w, h, 8);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(255, 207, 110, 0.4)';
      g.font = '700 9px -apple-system, system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(`${tCfg.cost}₺`, x, y + 3);
      g.restore();
      return;
    }

    // Chairs first (behind/around table)
    tCfg.seatOffsets.forEach((o) => {
      drawChair(g, x + o.dx, y + o.dy, tier, isLoca);
    });

    // Drop shadow under table
    g.fillStyle = 'rgba(0,0,0,0.42)';
    roundRect(g, x - w / 2 + 2, y - h / 2 + 8, w, h, 9);
    g.fill();

    // Table legs/skirt
    g.fillStyle = '#3b2110';
    roundRect(g, x - w / 2, y - h / 2 + 5, w, h, 8);
    g.fill();

    // Table top (upgrades with furnitureTier!)
    const topGrad = g.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
    if (tier >= 3 || isLoca) {
      topGrad.addColorStop(0, '#78350f');
      topGrad.addColorStop(1, '#451a03');
    } else if (tier === 2) {
      topGrad.addColorStop(0, '#b45309');
      topGrad.addColorStop(1, '#78350f');
    } else {
      topGrad.addColorStop(0, '#b89468');
      topGrad.addColorStop(1, '#8c6a43');
    }
    g.fillStyle = topGrad;
    roundRect(g, x - w / 2, y - h / 2, w, h, 8);
    g.fill();
    g.strokeStyle = tier >= 3 ? '#fbbf24' : '#d6a972';
    g.lineWidth = tier >= 3 ? 1.8 : 1.1;
    g.stroke();

    // Red-checkered runner / warm cloth at tier >= 2
    if (tier >= 2) {
      g.fillStyle = tier >= 3 ? 'rgba(159, 18, 57, 0.85)' : 'rgba(185, 28, 28, 0.72)';
      roundRect(g, x - w / 2 + 7, y - h / 2 + 6, w - 14, h - 12, 5);
      g.fill();
    }

    // Center props: candle or peçetelik & çaydanlık
    if (tier >= 3) {
      const f = 0.7 + Math.sin(animTime * 8 + x) * 0.25;
      g.fillStyle = `rgba(255, 224, 130, ${f})`;
      g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill();
    } else if (state.decor && state.decor.pecetelik) {
      g.fillStyle = '#fff7e6';
      g.fillRect(x - 4, y - 3, 8, 6);
    }

    // Active dirty dishes / coins / pulsing clean button badge!
    if (tState.dirty) {
      // Messy plates & empty glasses
      g.fillStyle = '#e2e8f0';
      g.beginPath(); g.ellipse(x - 10, y - 3, 5.5, 4, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x + 9, y + 4, 5, 3.8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(225, 29, 72, 0.5)';
      g.fillRect(x + 12, y - 8, 3.5, 5.5);
      // Gold coin left on table
      if (tState.tipsPending > 0) {
        g.fillStyle = '#fbbf24';
        g.beginPath(); g.arc(x - 2, y + 7, 3.2, 0, Math.PI * 2); g.fill();
      }
      // Pulsing amber "Temizle" chip right above the table
      const pulse = 1 + Math.sin(animTime * 6) * 0.06;
      g.save();
      g.translate(x, y - h / 2 - 10);
      g.scale(pulse, pulse);
      g.fillStyle = '#b91c1c';
      roundRect(g, -23, -8, 46, 16, 8);
      g.fill();
      g.strokeStyle = '#ffcf6e';
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#fff7e6';
      g.font = '800 8.5px -apple-system, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('Temizle', 0, 0.5);
      g.restore();
    }
  }

  function drawItemIcon(g, itemId, x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    if (itemId === 'cay') {
      g.fillStyle = '#e11d48';
      g.beginPath();
      g.moveTo(-3, -4); g.lineTo(3, -4); g.lineTo(2, 1); g.lineTo(2.8, 4); g.lineTo(-2.8, 4); g.lineTo(-2, 1);
      g.closePath(); g.fill();
      g.strokeStyle = '#fff7e6'; g.lineWidth = 0.7; g.stroke();
    } else if (itemId === 'simit') {
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(0, 0, 3.6, 0, Math.PI * 2); g.stroke();
    } else if (itemId === 'pogaca') {
      g.fillStyle = '#f59e0b';
      g.beginPath(); g.ellipse(0, 0.5, 4.4, 2.8, 0, 0, Math.PI * 2); g.fill();
    } else if (itemId === 'borek') {
      g.fillStyle = '#fb923c';
      g.fillRect(-4.5, -2.5, 9, 5);
    } else {
      g.fillStyle = '#d97706';
      g.beginPath(); g.ellipse(0, 0.5, 4.5, 3, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4ade80';
      g.beginPath(); g.arc(0, 0, 1.8, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function drawCharacter(g, actor) {
    const bob = actor.state === 'walking' || actor.isWalking ? Math.abs(Math.sin(animTime * 9 + actor.id)) * 2.5 : 0;
    const x = actor.x;
    const y = actor.y - bob;
    const s = actor.scale || 1;

    g.save();
    g.translate(x, y);
    g.scale(s, s);

    // Soft ground shadow
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.beginPath(); g.ellipse(0, bob + 3, 9, 3.5, 0, 0, Math.PI * 2); g.fill();

    // Legs (if not seated)
    if (actor.state !== 'eating') {
      const stride = actor.isWalking ? Math.sin(animTime * 9 + actor.id) * 3 : 0;
      g.fillStyle = '#1e293b';
      g.fillRect(-4, -9 + stride * 0.4, 3.2, 10);
      g.fillRect(0.8, -9 - stride * 0.4, 3.2, 10);
    }

    // Body / coat or staff apron
    g.fillStyle = actor.coat || '#475569';
    roundRect(g, -7.5, -23, 15, 16, 4);
    g.fill();
    if (actor.apron) {
      g.fillStyle = actor.apron;
      g.fillRect(-5.5, -18, 11, 11);
    } else if (actor.isVip) {
      g.strokeStyle = '#ffcf6e';
      g.lineWidth = 1.2;
      g.stroke();
    }

    // Head
    g.fillStyle = actor.skin || '#ecc6a4';
    g.beginPath(); g.arc(0, -29, 6.2, 0, Math.PI * 2); g.fill();

    // Hair / Hat
    g.fillStyle = actor.hat || '#2c1b0e';
    g.beginPath();
    g.arc(0, -30.5, 6.4, Math.PI, 0, false);
    g.closePath(); g.fill();

    // Tiny takeaway bag if leaving with paket
    if (actor.hasBag) {
      g.fillStyle = '#d9a466';
      g.fillRect(6, -16, 7, 8);
      g.strokeStyle = '#78350f';
      g.lineWidth = 0.8;
      g.strokeRect(6, -16, 7, 8);
    }

    // Eating plate on table in front of seated customer
    if (actor.state === 'eating') {
      g.fillStyle = '#fff7e6';
      g.beginPath(); g.ellipse(0, -10, 6.5, 3, 0, 0, Math.PI * 2); g.fill();
      drawItemIcon(g, actor.orderItem, 0, -11.5, 0.72);
      // Soft steam/enjoy glow
      g.fillStyle = 'rgba(255, 224, 130, 0.75)';
      g.font = '700 8px sans-serif';
      g.textAlign = 'center';
      g.fillText('♥', 0, -40 - Math.sin(animTime * 4 + actor.id) * 2);
    }

    // Speech bubble while ordering or waiting for table/stock
    if (actor.state === 'queuing' || actor.state === 'waiting_seat') {
      const bw = actor.orderItem2 ? 32 : 20;
      g.fillStyle = '#0e1730';
      roundRect(g, -bw / 2, -52, bw, 16, 5);
      g.fill();
      g.strokeStyle = actor.stockMissing ? '#f43f5e' : actor.isVip ? '#ffcf6e' : 'rgba(255,247,230,0.6)';
      g.lineWidth = 1.1;
      g.stroke();
      if (actor.orderItem2) {
        drawItemIcon(g, actor.orderItem, -6, -44, 0.9);
        drawItemIcon(g, actor.orderItem2, 7, -44, 0.9);
      } else {
        drawItemIcon(g, actor.orderItem, 0, -44, 0.95);
      }

      // Patience bar above bubble
      const pRatio = Math.max(0, Math.min(1, actor.patience / Math.max(1, actor.maxPatience)));
      g.fillStyle = 'rgba(6,11,26,0.85)';
      roundRect(g, -11, -59, 22, 3.8, 2);
      g.fill();
      g.fillStyle = pRatio > 0.55 ? '#4ade80' : pRatio > 0.28 ? '#fbbf24' : '#f43f5e';
      roundRect(g, -10.5, -58.5, 21 * pRatio, 2.8, 1.5);
      g.fill();
    }

    // Angry leaving icon
    if (actor.state === 'leaving_angry') {
      g.fillStyle = '#be123c';
      g.beginPath(); g.arc(0, -46, 7.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      g.font = '800 10px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('!', 0, -45.5);
    }

    g.restore();
  }

  function drawPendantLightPools(g, state, powerOutage) {
    if (powerOutage) {
      g.fillStyle = 'rgba(3, 6, 18, 0.62)';
      g.fillRect(0, 0, W, H);
      // Only soft candle/semaver glow remains
      const cg = g.createRadialGradient(136, 128, 6, 136, 136, 70);
      cg.addColorStop(0, 'rgba(255, 196, 86, 0.36)');
      cg.addColorStop(1, 'rgba(255, 196, 86, 0)');
      g.fillStyle = cg;
      g.fillRect(40, 60, 200, 180);
      return;
    }

    // Warm golden pools over key zones
    const pools = [
      { x: 195, y: 128, r: 95, a: 0.14 },
      { x: 94, y: 222, r: 75, a: 0.12 },
      { x: 205, y: 248, r: 90, a: 0.15 },
      { x: 318, y: 288, r: 72, a: 0.12 },
      { x: 92, y: 318, r: 68, a: 0.11 },
    ];
    pools.forEach((p) => {
      const grad = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      grad.addColorStop(0, `rgba(255, 210, 125, ${p.a})`);
      grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
      g.fillStyle = grad;
      g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    });

    // Hanging pendant fixtures at top edge
    [136, 205, 272].forEach((lx) => {
      g.strokeStyle = 'rgba(20, 12, 6, 0.8)';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(lx, 0); g.lineTo(lx, 42); g.stroke();
      g.fillStyle = '#fde68a';
      g.beginPath(); g.ellipse(lx, 44, 9, 3.8, 0, 0, Math.PI * 2); g.fill();
    });
  }

  function addFloater(text, x, y, color) {
    // Keep strictly max 4 floaters; replace oldest if near same position
    for (let i = floaters.length - 1; i >= 0; i--) {
      if (Math.hypot(floaters[i].x - x, floaters[i].y - y) < 34) {
        floaters.splice(i, 1);
      }
    }
    if (floaters.length >= 4) floaters.shift();
    floaters.push({ text, x, y, life: 1.0, maxLife: 1.0, color: color || '#ffe29a' });
  }

  function addSparkles(x, y, color) {
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      particles.push({
        x, y,
        vx: Math.cos(ang) * 28,
        vy: Math.sin(ang) * 20 - 12,
        life: 0.48,
        color: color || '#ffcf6e',
      });
    }
  }

  function renderFrame(dt, state, stats, customers, staffActors, activeEv) {
    if (!ctx || !canvas) return;
    animTime += dt;

    const bgKey = `${stats.branch.signName}|${stats.powerOutage ? 1 : 0}`;
    if (!staticBg || staticBgKey !== bgKey) {
      staticBgKey = bgKey;
      staticBg = makeStaticBg(stats.branch.signName, stats.powerOutage);
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Cached textured room & sidewalk
    ctx.drawImage(staticBg, 0, 0, W, H);

    // 2. Back station props
    drawStoneOven(ctx, state, stats);
    drawCounterAndShowcase(ctx, state, stats);

    // 3. Draw all tables (sorted by y)
    const sortedTables = config.TABLES.slice().sort((a, b) => a.y - b.y);
    sortedTables.forEach((tCfg) => drawTable(ctx, tCfg, state.tables[tCfg.id], state));

    // 4. Depth-sorted actors (customers + walking staff)
    const allActors = customers.concat(staffActors).sort((a, b) => a.y - b.y);
    allActors.forEach((a) => drawCharacter(ctx, a));

    // 5. Warm pendant light pools / power outage tint
    drawPendantLightPools(ctx, state, stats.powerOutage);

    // 6. Sparkle particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = Math.max(0, p.life / 0.48);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Crisp anchored floaters (max 4, never stacked!)
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life -= dt;
      if (f.life <= 0) { floaters.splice(i, 1); continue; }
      const prog = 1 - f.life / f.maxLife;
      const fy = f.y - prog * 26;
      ctx.globalAlpha = prog < 0.7 ? 1 : (1 - prog) / 0.3;
      ctx.font = '800 11.5px -apple-system, system-ui, sans-serif';
      const tw = ctx.measureText(f.text).width + 12;
      ctx.fillStyle = 'rgba(10, 17, 36, 0.86)';
      roundRect(ctx, f.x - tw / 2, fy - 9, tw, 17, 8);
      ctx.fill();
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = f.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, fy);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    staticBg = null;
  }

  function hitTestTable(clientX, clientY) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    for (let i = 0; i < config.TABLES.length; i++) {
      const t = config.TABLES[i];
      if (Math.abs(x - t.x) <= t.w / 2 + 16 && Math.abs(y - t.y) <= t.h / 2 + 22) {
        return t.id;
      }
    }
    return null;
  }

  function init(canvasEl, opts) {
    canvas = canvasEl;
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    onTableTap = opts && opts.onTableTap;
    resize();
    window.addEventListener('resize', resize);

    canvas.addEventListener('pointerdown', (e) => {
      const tblId = hitTestTable(e.clientX, e.clientY);
      if (tblId && onTableTap) onTableTap(tblId);
    });
  }

  Firin.scene = Object.freeze({
    W,
    H,
    QUEUE_SLOTS,
    COUNTER_DOOR,
    init,
    renderFrame,
    addFloater,
    addSparkles,
    getFloaterCount: () => floaters.length,
    hitTestTable,
  });
})();
