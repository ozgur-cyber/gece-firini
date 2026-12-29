(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;

  const STROKE = '#3b2820';

  function rrect(g, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.lineTo(x + w - rad, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rad);
    g.lineTo(x + w, y + h - rad);
    g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    g.lineTo(x + rad, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rad);
    g.lineTo(x, y + rad);
    g.quadraticCurveTo(x, y, x + rad, y);
    g.closePath();
  }

  function drawSimit(g, x, y, r) {
    const rad = r || 8.5;
    // Shadow
    g.fillStyle = 'rgba(59,40,32,0.22)';
    g.beginPath(); g.ellipse(x, y + 3.5, rad, rad * 0.56, 0, 0, Math.PI * 2); g.fill();
    // Baked crust ring
    g.fillStyle = '#d97706';
    g.strokeStyle = STROKE;
    g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(x, y, rad, rad * 0.62, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // Golden sesame top
    g.strokeStyle = '#fbbf24';
    g.lineWidth = 3.2;
    g.beginPath(); g.ellipse(x, y - 0.8, rad * 0.66, rad * 0.36, 0, 0, Math.PI * 2); g.stroke();
    // Inner hole
    g.fillStyle = '#78350f';
    g.beginPath(); g.ellipse(x, y, rad * 0.32, rad * 0.2, 0, 0, Math.PI * 2); g.fill();
    // Sesame speckles
    g.fillStyle = '#fff7e6';
    g.fillRect(x - 5, y - 3, 1.8, 1.3);
    g.fillRect(x + 3.5, y - 2.6, 1.8, 1.3);
    g.fillRect(x - 0.8, y + 2, 1.8, 1.3);
  }

  function drawTea(g, x, y, s) {
    const sc = s || 1;
    g.save();
    g.translate(x, y);
    g.scale(sc, sc);
    // Saucer
    g.fillStyle = '#fffdf8';
    g.strokeStyle = STROKE;
    g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(0, 5, 9, 4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ef4444';
    g.beginPath(); g.ellipse(0, 5, 5.2, 2.1, 0, 0, Math.PI * 2); g.fill();
    // Tulip Turkish tea glass
    g.fillStyle = '#e11d48';
    g.strokeStyle = STROKE;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-4.8, -6.5);
    g.quadraticCurveTo(-2.5, -1, -4.4, 3.8);
    g.lineTo(4.4, 3.8);
    g.quadraticCurveTo(2.5, -1, 4.8, -6.5);
    g.closePath();
    g.fill();
    g.stroke();
    // Highlight
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.fillRect(-2.6, -5.2, 1.8, 7);
    // Golden rim
    g.strokeStyle = '#fef08a';
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-4.5, -6.5); g.lineTo(4.5, -6.5); g.stroke();
    g.restore();
  }

  function drawCashBundle(g, x, y, count) {
    const layers = Math.min(7, Math.max(1, Math.ceil(count / 2)));
    // Soft ground shadow
    g.fillStyle = 'rgba(20, 83, 45, 0.25)';
    g.beginPath(); g.ellipse(x, y + 6, 17, 9, 0, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < layers; i++) {
      const ly = y - i * 4.2;
      // Bill side thickness
      g.fillStyle = '#15803d';
      g.strokeStyle = '#14532d';
      g.lineWidth = 1.4;
      rrect(g, x - 13, ly - 5, 26, 14, 3);
      g.fill(); g.stroke();
      // Crisp bright bill face
      g.fillStyle = i % 2 === 0 ? '#4ade80' : '#22c55e';
      rrect(g, x - 13, ly - 8, 26, 13, 3);
      g.fill(); g.stroke();
      // Paper band
      g.fillStyle = '#fef9c3';
      g.fillRect(x - 3.5, ly - 8, 7, 13);
      g.fillStyle = '#14532d';
      g.font = '800 8px -apple-system, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('₺', x, ly - 1.2);
    }
  }

  function drawBackground(g, W, H, world) {
    // Bright cheerful sky / outer terrace border around the bakery
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#93c5fd');
    sky.addColorStop(0.5, '#dbeafe');
    sky.addColorStop(1, '#bae6fd');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // Subtle lush outdoor sidewalk strip below bakery
    g.fillStyle = '#e2e8f0';
    g.fillRect(0, world.sidewalkY, world.w, world.h - world.sidewalkY + 120);
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 1.5;
    for (let x = 0; x < world.w + 80; x += 48) {
      g.beginPath(); g.moveTo(x, world.sidewalkY); g.lineTo(x, world.h + 100); g.stroke();
    }

    // Bakery outer foundation shadow
    g.fillStyle = 'rgba(30, 41, 59, 0.22)';
    rrect(g, 18, 24, world.w - 30, world.sidewalkY - 6, 22);
    g.fill();

    // Main warm cream back wall (3/4 extruded!)
    g.fillStyle = '#fff5e4';
    g.strokeStyle = STROKE;
    g.lineWidth = 3;
    rrect(g, 12, 16, world.w - 24, world.sidewalkY - 14, 18);
    g.fill(); g.stroke();

    // Interior clean checkerboard floor tiles (Pizza Ready style!)
    g.save();
    rrect(g, 24, 106, world.w - 48, world.sidewalkY - 114, 12);
    g.clip();
    const tw = 40;
    const th = 34;
    for (let y = 104; y < world.sidewalkY; y += th) {
      const row = Math.floor((y - 104) / th);
      for (let x = 20; x < world.w - 20; x += tw) {
        const col = Math.floor((x - 20) / tw);
        g.fillStyle = (row + col) % 2 === 0 ? '#fdf7ec' : '#f2dfc4';
        g.fillRect(x, y, tw, th);
      }
    }
    // Soft turquoise cafe rug under seating area
    g.fillStyle = 'rgba(20, 184, 166, 0.14)';
    rrect(g, 56, 366, 276, 226, 20);
    g.fill();
    g.strokeStyle = 'rgba(13, 148, 136, 0.28)';
    g.lineWidth = 2.5;
    g.stroke();

    // Subtle walkway tile accent at entrance door
    g.fillStyle = '#ef4444';
    rrect(g, 338, world.sidewalkY - 30, 88, 22, 6);
    g.fill();
    g.strokeStyle = STROKE;
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#fff7e6';
    g.font = '800 10px -apple-system, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('HOŞ GELDİNİZ', 382, world.sidewalkY - 18.5);
    g.restore();

    // Crisp wall inner trim
    g.fillStyle = '#e6ccb2';
    g.fillRect(24, 96, world.w - 48, 14);
    g.strokeStyle = STROKE;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(24, 110); g.lineTo(world.w - 24, 110);
    g.stroke();

    // Vibrant Red & Cream Striped Awning across top wall!
    const stripeCount = 12;
    const sw = (world.w - 40) / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const sx = 20 + i * sw;
      g.fillStyle = i % 2 === 0 ? '#ef4444' : '#fffaf0';
      g.strokeStyle = STROKE;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(sx, 20);
      g.lineTo(sx + sw, 20);
      g.lineTo(sx + sw, 56);
      g.arc(sx + sw / 2, 56, sw / 2, 0, Math.PI, false);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // Potted lush green plants framing the entrance
    drawPlant(g, 52, 606);
    drawPlant(g, 508, 606);
    drawPlant(g, 46, 134);
  }

  function drawPlant(g, x, y) {
    g.fillStyle = 'rgba(59,40,32,0.2)';
    g.beginPath(); g.ellipse(x, y + 10, 17, 7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f97316';
    g.strokeStyle = STROKE;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 12, y - 6); g.lineTo(x + 12, y - 6); g.lineTo(x + 9, y + 10); g.lineTo(x - 9, y + 10);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fb923c';
    rrect(g, x - 14, y - 10, 28, 6, 3);
    g.fill(); g.stroke();
    // Bright cheerful leaves
    const pts = [
      { dx: -9, dy: -18, r: 9, c: '#16a34a' },
      { dx: 9, dy: -18, r: 9, c: '#22c55e' },
      { dx: 0, dy: -26, r: 10, c: '#4ade80' },
      { dx: 0, dy: -16, r: 8, c: '#15803d' },
    ];
    pts.forEach((p) => {
      g.fillStyle = p.c;
      g.strokeStyle = '#14532d';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(x + p.dx, y + p.dy, p.r, 0, Math.PI * 2); g.fill(); g.stroke();
    });
  }

  function drawOven(g, st, itemsCount, popScale, t) {
    const x = st.x;
    const y = st.y;
    g.save();
    g.translate(x, y);
    g.scale(popScale, popScale);

    // Ground shadow
    g.fillStyle = 'rgba(59,40,32,0.22)';
    rrect(g, -46, -24, 92, 62, 16);
    g.fill();

    // 3/4 Extruded bright brick oven body
    g.fillStyle = '#c2410c';
    g.strokeStyle = STROKE;
    g.lineWidth = 2.4;
    rrect(g, -42, -38, 84, 68, 16);
    g.fill(); g.stroke();

    // Warm terracotta dome cap
    g.fillStyle = '#ea580c';
    rrect(g, -38, -46, 76, 46, 18);
    g.fill(); g.stroke();

    // Chimney
    g.fillStyle = '#9a3412';
    rrect(g, -12, -62, 24, 22, 4);
    g.fill(); g.stroke();

    // Arched fire mouth
    g.fillStyle = '#3b1d0e';
    g.beginPath();
    g.arc(0, 6, 22, Math.PI, 0, false);
    g.lineTo(22, 24);
    g.lineTo(-22, 24);
    g.closePath();
    g.fill(); g.stroke();

    // Cozy flickering golden flame
    const f = 1 + Math.sin(t * 9 + x) * 0.12;
    g.fillStyle = '#f97316';
    g.beginPath(); g.ellipse(0, 15, 16 * f, 10 * f, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fde047';
    g.beginPath(); g.ellipse(0, 17, 10 * f, 6 * f, 0, 0, Math.PI * 2); g.fill();
    g.restore();

    // Output tray in front showing real stacked simits!
    g.fillStyle = '#f8fafc';
    g.strokeStyle = STROKE;
    g.lineWidth = 2.2;
    rrect(g, st.trayX - 36, st.trayY - 18, 72, 34, 9);
    g.fill(); g.stroke();
    g.fillStyle = '#fde68a';
    rrect(g, st.trayX - 30, st.trayY - 13, 60, 24, 6);
    g.fill();

    // Stack simits physically in 2 neat columns
    for (let i = 0; i < Math.min(10, itemsCount); i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      drawSimit(g, st.trayX - 13 + col * 26, st.trayY + 4 - row * 5.2, 8);
    }
  }

  function drawSemaver(g, st, itemsCount, t) {
    const x = st.x;
    const y = st.y;
    // Base counter pedestal
    g.fillStyle = 'rgba(59,40,32,0.22)';
    rrect(g, x - 44, y - 20, 88, 56, 12);
    g.fill();
    g.fillStyle = '#0d9488';
    g.strokeStyle = STROKE;
    g.lineWidth = 2.4;
    rrect(g, x - 40, y - 26, 80, 56, 12);
    g.fill(); g.stroke();
    g.fillStyle = '#5eead4';
    rrect(g, x - 40, y - 34, 80, 18, 9);
    g.fill(); g.stroke();

    // Gleaming copper semaver body
    const cg = g.createLinearGradient(x - 18, y, x + 18, y);
    cg.addColorStop(0, '#b45309');
    cg.addColorStop(0.42, '#fde047');
    cg.addColorStop(1, '#92400e');
    g.fillStyle = cg;
    g.strokeStyle = STROKE;
    g.lineWidth = 2;
    rrect(g, x - 18, y - 56, 36, 38, 7);
    g.fill(); g.stroke();
    // Red enamel teapot on top
    g.fillStyle = '#ef4444';
    g.beginPath(); g.ellipse(x, y - 62, 13, 9, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // Soft white steam
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 2.5;
    g.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const p = (t * 0.8 + i * 0.5) % 1;
      g.globalAlpha = 1 - p;
      const sx = x - 5 + i * 10 + Math.sin(t * 4 + i) * 3;
      const sy = y - 72 - p * 18;
      g.beginPath(); g.moveTo(sx, sy + 6); g.lineTo(sx, sy); g.stroke();
    }
    g.globalAlpha = 1;

    // Tea output tray
    g.fillStyle = '#f8fafc';
    g.strokeStyle = STROKE;
    g.lineWidth = 2.2;
    rrect(g, st.trayX - 36, st.trayY - 18, 72, 34, 9);
    g.fill(); g.stroke();
    g.fillStyle = '#ccfbf1';
    rrect(g, st.trayX - 30, st.trayY - 13, 60, 24, 6);
    g.fill();

    for (let i = 0; i < Math.min(8, itemsCount); i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      drawTea(g, st.trayX - 13 + col * 26, st.trayY + 4 - row * 6, 0.9);
    }
  }

  function drawCounter(g, counter, stockSimit, stockCay, cashTotal) {
    const { x, y, w, h } = counter;
    // Drop shadow
    g.fillStyle = 'rgba(59,40,32,0.22)';
    rrect(g, x - w / 2 + 2, y - h / 2 + 12, w, h, 14);
    g.fill();

    // Extruded front face (bright bakery red!)
    g.fillStyle = '#dc2626';
    g.strokeStyle = STROKE;
    g.lineWidth = 2.6;
    rrect(g, x - w / 2, y - h / 2 + 10, w, h, 12);
    g.fill(); g.stroke();

    // Cream countertop
    g.fillStyle = '#fff8eb';
    rrect(g, x - w / 2, y - h / 2, w, h - 4, 12);
    g.fill(); g.stroke();

    // Drop zone glow ring behind counter
    g.save();
    g.strokeStyle = '#14b8a6';
    g.fillStyle = 'rgba(20,184,166,0.12)';
    g.setLineDash([6, 4]);
    g.lineWidth = 2.2;
    rrect(g, counter.dropX - 44, counter.dropY - 20, 88, 40, 12);
    g.fill(); g.stroke();
    g.setLineDash([]);
    g.restore();

    // Stacked Simit & Tea right on the counter!
    for (let i = 0; i < Math.min(6, stockSimit); i++) {
      drawSimit(g, x - 46, y + 6 - i * 4.5, 7.5);
    }
    for (let i = 0; i < Math.min(6, stockCay); i++) {
      drawTea(g, x - 8, y + 6 - i * 5.2, 0.85);
    }

    // Bright green POS Register
    g.fillStyle = '#1e293b';
    g.strokeStyle = STROKE;
    g.lineWidth = 2;
    rrect(g, x + 22, y - 16, 38, 28, 6);
    g.fill(); g.stroke();
    g.fillStyle = '#4ade80';
    rrect(g, x + 27, y - 11, 28, 12, 3);
    g.fill();
    g.fillStyle = '#cbd5e1';
    g.fillRect(x + 27, y + 4, 28, 4);

    // Physical Cash Pile beside counter
    if (cashTotal > 0) {
      drawCashBundle(g, counter.cashX, counter.cashY, Math.ceil(cashTotal / 18));
    }
  }

  function drawTakeawayWindow(g, win, unlocked, stockSimit, cashTotal, popScale) {
    if (!unlocked) return;
    g.save();
    g.translate(win.x, win.y);
    g.scale(popScale, popScale);
    g.fillStyle = '#06b6d4';
    g.strokeStyle = STROKE;
    g.lineWidth = 2.6;
    rrect(g, -22, -40, 44, 80, 10);
    g.fill(); g.stroke();
    // Striped mini awning
    g.fillStyle = '#facc15';
    rrect(g, -28, -46, 56, 14, 6);
    g.fill(); g.stroke();
    g.fillStyle = '#083344';
    g.font = '800 8px -apple-system, system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('PAKET', 0, -36);
    // Items ready on window sill
    for (let i = 0; i < Math.min(4, stockSimit); i++) {
      drawSimit(g, -2, 16 - i * 5, 6.5);
    }
    g.restore();

    if (cashTotal > 0) {
      drawCashBundle(g, win.cashX, win.cashY, Math.ceil(cashTotal / 18));
    }
  }

  function drawTable(g, tCfg, tState, popScale) {
    const x = tCfg.x;
    const y = tCfg.y;
    const w = tCfg.w;
    const h = tCfg.h;

    g.save();
    g.translate(x, y);
    g.scale(popScale, popScale);

    // Draw chairs first
    tCfg.seats.forEach((o) => {
      g.fillStyle = 'rgba(59,40,32,0.18)';
      g.beginPath(); g.ellipse(o.dx, o.dy + 9, 13, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = tCfg.tier >= 3 ? '#f59e0b' : tCfg.tier === 2 ? '#14b8a6' : '#fb7185';
      g.strokeStyle = STROKE;
      g.lineWidth = 2;
      rrect(g, o.dx - 13, o.dy - 11, 26, 20, 7);
      g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.28)';
      rrect(g, o.dx - 9, o.dy - 8, 18, 6, 3);
      g.fill();
    });

    // Table shadow
    g.fillStyle = 'rgba(59,40,32,0.24)';
    rrect(g, -w / 2 + 2, -h / 2 + 12, w, h, 14);
    g.fill();
    // Table skirt (extrusion)
    g.fillStyle = '#92400e';
    g.strokeStyle = STROKE;
    g.lineWidth = 2.4;
    rrect(g, -w / 2, -h / 2 + 8, w, h, 12);
    g.fill(); g.stroke();
    // Table top
    g.fillStyle = tCfg.tier >= 3 ? '#fef3c7' : '#fff8eb';
    rrect(g, -w / 2, -h / 2, w, h - 2, 12);
    g.fill(); g.stroke();
    // Checkered bright runner
    g.fillStyle = tCfg.tier >= 3 ? '#f59e0b' : tCfg.tier === 2 ? '#14b8a6' : '#ef4444';
    rrect(g, -w / 2 + 12, -h / 2 + 8, w - 24, h - 18, 6);
    g.fill();

    // Dirty dishes & tip bills!
    if (tState.dirty) {
      g.fillStyle = '#f8fafc';
      g.strokeStyle = STROKE;
      g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(-12, -2, 8, 5.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(12, 4, 7.5, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      if (tState.cleanProgress > 0) {
        // Circular cleaning ring
        g.strokeStyle = '#22c55e';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(0, -h / 2 - 14, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tState.cleanProgress);
        g.stroke();
      } else {
        g.fillStyle = '#ef4444';
        g.strokeStyle = '#fff';
        g.lineWidth = 1.6;
        g.beginPath(); g.arc(0, -h / 2 - 12, 9, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fff';
        g.font = '800 10px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('!', 0, -h / 2 - 11.5);
      }
    }
    if (tState.tipCash > 0) {
      drawCashBundle(g, w / 2 - 4, h / 2 + 6, Math.ceil(tState.tipCash / 10));
    }
    g.restore();
  }

  function drawUnlockPad(g, pad, paid, t) {
    const remaining = Math.max(0, pad.cost - paid);
    const prog = Math.min(1, paid / pad.cost);
    const pulse = 1 + Math.sin(t * 4.5) * 0.03;

    g.save();
    g.translate(pad.x, pad.y);
    g.scale(pulse, pulse);

    // Base bright translucent fill
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.88;
    rrect(g, -pad.w / 2, -pad.h / 2, pad.w, pad.h, 14);
    g.fill();
    g.globalAlpha = 1;

    // Thick colored rounded border + fill progress
    g.strokeStyle = pad.color;
    g.lineWidth = 3.2;
    g.setLineDash([7, 5]);
    rrect(g, -pad.w / 2, -pad.h / 2, pad.w, pad.h, 14);
    g.stroke();
    g.setLineDash([]);

    if (prog > 0) {
      g.fillStyle = pad.color;
      g.globalAlpha = 0.25;
      rrect(g, -pad.w / 2 + 3, -pad.h / 2 + 3, (pad.w - 6) * prog, pad.h - 6, 11);
      g.fill();
      g.globalAlpha = 1;
    }

    // Pad title
    g.fillStyle = STROKE;
    g.font = '800 10.5px -apple-system, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(pad.title, 0, -10);

    // Crisp remaining price pill
    g.fillStyle = pad.color;
    rrect(g, -30, 3, 60, 19, 9);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '800 10.5px -apple-system, system-ui, sans-serif';
    g.fillText(`${remaining}₺`, 0, 13);

    g.restore();
  }

  function drawCuteCharacter(g, actor, t) {
    const walking = actor.isWalking;
    const bob = walking ? Math.abs(Math.sin(t * 12 + actor.id)) * 3.5 : 0;
    const swing = walking ? Math.sin(t * 12 + actor.id) * 5 : 0;
    const x = actor.x;
    const y = actor.y;
    const s = actor.scale || 1;

    g.save();
    g.translate(x, y);
    g.scale(s, s);

    // Soft grounded ellipse shadow
    g.fillStyle = 'rgba(59,40,32,0.24)';
    g.beginPath(); g.ellipse(0, 6, 13, 6, 0, 0, Math.PI * 2); g.fill();

    // Stepping legs (hidden if seated)
    if (actor.state !== 'eating') {
      g.fillStyle = '#334155';
      g.strokeStyle = STROKE;
      g.lineWidth = 1.8;
      rrect(g, -8, -8 + swing * 0.4, 6.5, 13, 3);
      g.fill(); g.stroke();
      rrect(g, 1.5, -8 - swing * 0.4, 6.5, 13, 3);
      g.fill(); g.stroke();
    }

    g.translate(0, -bob);

    // Swinging arms
    g.fillStyle = actor.shirt || '#ef4444';
    g.strokeStyle = STROKE;
    g.lineWidth = 1.8;
    const armY = actor.stack && actor.stack.length > 0 ? -24 : -20 + swing * 0.3;
    rrect(g, -15, armY, 6.5, 13, 3);
    g.fill(); g.stroke();
    rrect(g, 8.5, armY, 6.5, 13, 3);
    g.fill(); g.stroke();

    // Plump cute torso
    g.fillStyle = actor.shirt || '#ef4444';
    rrect(g, -10.5, -28, 21, 22, 8);
    g.fill(); g.stroke();

    // Apron for player / staff
    if (actor.apron) {
      g.fillStyle = actor.apron;
      rrect(g, -7.5, -21, 15, 14, 4);
      g.fill(); g.stroke();
    }

    // Big readable cute head
    g.fillStyle = actor.skin || '#fde2c4';
    g.beginPath(); g.arc(0, -37, 11.5, 0, Math.PI * 2); g.fill(); g.stroke();

    // Cute eyes
    g.fillStyle = STROKE;
    g.beginPath(); g.arc(-4, -36, 1.8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(4, -36, 1.8, 0, Math.PI * 2); g.fill();
    // Rosy cheeks
    g.fillStyle = 'rgba(244, 63, 94, 0.35)';
    g.beginPath(); g.arc(-7, -33.5, 2.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(7, -33.5, 2.2, 0, Math.PI * 2); g.fill();

    // Hat / Chef cap / Hair
    if (actor.isChef) {
      g.fillStyle = '#ffffff';
      g.strokeStyle = STROKE;
      g.lineWidth = 2;
      g.beginPath(); g.arc(-5, -49, 6.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(5, -49, 6.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -52, 7.5, 0, Math.PI * 2); g.fill(); g.stroke();
      rrect(g, -10.5, -48, 21, 7, 3);
      g.fill(); g.stroke();
    } else {
      g.fillStyle = actor.hat || '#7c2d12';
      g.beginPath();
      g.arc(0, -39, 11.8, Math.PI, 0, false);
      g.closePath();
      g.fill(); g.stroke();
    }

    // Takeaway kraft bag
    if (actor.hasBag) {
      g.fillStyle = '#eab308';
      g.strokeStyle = STROKE;
      g.lineWidth = 1.6;
      rrect(g, 9, -22, 10, 12, 2);
      g.fill(); g.stroke();
    }

    // Carried Physical Stack Tower (Pizza Ready signature!)
    if (actor.stack && actor.stack.length > 0) {
      const sway = (actor.vx || 0) * 0.015;
      actor.stack.forEach((item, idx) => {
        const iy = -24 - idx * 6.5;
        const ix = 14 + sway * idx;
        if (item === 'simit') drawSimit(g, ix, iy, 7.5);
        else drawTea(g, ix, iy, 0.85);
      });
    }

    // Eating happy heart & plate
    if (actor.state === 'eating') {
      g.fillStyle = '#f43f5e';
      g.font = '800 12px sans-serif';
      g.textAlign = 'center';
      g.fillText('♥', 0, -58 - Math.sin(t * 5 + actor.id) * 2.5);
    }

    // Non-overlapping clean Order Bubble for queuing customers
    if (actor.state === 'queuing' || actor.state === 'win_queuing') {
      const count = actor.orderQty || 1;
      g.fillStyle = '#ffffff';
      g.strokeStyle = STROKE;
      g.lineWidth = 2;
      rrect(g, -22, -74, 44, 22, 10);
      g.fill(); g.stroke();
      if (actor.orderType === 'simit') drawSimit(g, -8, -63, 6.5);
      else drawTea(g, -8, -63, 0.72);
      g.fillStyle = STROKE;
      g.font = '800 11px -apple-system, system-ui, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`×${count}`, 4, -62.5);
    }

    g.restore();
  }

  function drawJoystick(g, joy) {
    if (!joy || !joy.active) return;
    g.save();
    g.fillStyle = 'rgba(255, 255, 255, 0.28)';
    g.strokeStyle = 'rgba(59, 40, 32, 0.45)';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(joy.startX, joy.startY, 44, 0, Math.PI * 2); g.fill(); g.stroke();

    const maxR = 30;
    const dx = joy.curX - joy.startX;
    const dy = joy.curY - joy.startY;
    const d = Math.hypot(dx, dy);
    const kx = d > maxR ? joy.startX + (dx / d) * maxR : joy.curX;
    const ky = d > maxR ? joy.startY + (dy / d) * maxR : joy.curY;
    g.fillStyle = 'rgba(245, 158, 11, 0.85)';
    g.strokeStyle = STROKE;
    g.lineWidth = 2.4;
    g.beginPath(); g.arc(kx, ky, 20, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }

  function render(ctx, viewW, viewH, worldData, t) {
    const {
      player, staffActors, customers, trays, counter, windowState,
      tables, visiblePads, padPaid, popScales, flyingItems, particles,
      floaters, joystick, cam,
    } = worldData;

    ctx.save();
    // Crisp bright background fill behind camera bounds
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(0, 0, viewW, viewH);

    // Apply smooth 3/4 camera transform
    ctx.translate(viewW / 2, viewH / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    drawBackground(ctx, config.WORLD.w, config.WORLD.h, config.WORLD);

    // Floor Unlock Pads (always clean & glowing on the tiles)
    visiblePads.forEach((pad) => drawUnlockPad(ctx, pad, padPaid[pad.id] || 0, t));

    // Stations & trays
    drawOven(ctx, config.STATIONS.oven1, trays.oven1, popScales.oven1 || 1, t);
    if (worldData.unlocked.stations.oven2) {
      drawOven(ctx, config.STATIONS.oven2, trays.oven2, popScales.oven2 || 1, t);
    }
    drawSemaver(ctx, config.STATIONS.semaver, trays.semaver, t);

    // Express Takeaway Window
    drawTakeawayWindow(
      ctx,
      config.TAKEAWAY_WINDOW,
      worldData.unlocked.window,
      trays.winSimit,
      windowState.cashPile,
      popScales.window || 1
    );

    // Main Cashier Counter
    drawCounter(ctx, config.COUNTER, trays.counterSimit, trays.counterCay, counter.cashPile);

    // Unlocked Tables
    config.TABLES.forEach((tCfg) => {
      if (worldData.unlocked.tables[tCfg.id]) {
        drawTable(ctx, tCfg, tables[tCfg.id], popScales[tCfg.id] || 1);
      }
    });

    // Depth-sorted characters (player + autonomous staff + customers)
    const actors = [player].concat(staffActors, customers).sort((a, b) => a.y - b.y);
    actors.forEach((a) => drawCuteCharacter(ctx, a, t));

    // Flying bills / pickup arcs
    flyingItems.forEach((fi) => {
      const p = fi.t / fi.dur;
      const fx = fi.x0 + (fi.x1 - fi.x0) * p;
      const fy = fi.y0 + (fi.y1 - fi.y0) * p - Math.sin(p * Math.PI) * 32;
      if (fi.kind === 'cash') {
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.2;
        rrect(ctx, fx - 8, fy - 5, 16, 10, 2);
        ctx.fill(); ctx.stroke();
      } else if (fi.kind === 'simit') {
        drawSimit(ctx, fx, fy, 6.5);
      } else {
        drawTea(ctx, fx, fy, 0.72);
      }
    });

    // Confetti & sparkle particles
    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Clean anchored floaters (max 4, never stacked!)
    floaters.forEach((f) => {
      const prog = 1 - f.life / f.maxLife;
      const fy = f.y - prog * 28;
      ctx.globalAlpha = prog < 0.72 ? 1 : (1 - prog) / 0.28;
      ctx.font = '800 13px -apple-system, system-ui, sans-serif';
      const tw = ctx.measureText(f.text).width + 14;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2;
      rrect(ctx, f.x - tw / 2, fy - 11, tw, 22, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = f.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, fy + 0.5);
    });
    ctx.globalAlpha = 1;

    ctx.restore();

    // Screen-space dynamic virtual joystick
    drawJoystick(ctx, joystick);
  }

  Firin.renderer = Object.freeze({ render });
})();
