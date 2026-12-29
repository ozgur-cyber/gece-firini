(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  // World coordinate space (crisp 3/4 oblique top-down shop, camera tracks player smoothly)
  const WORLD = {
    w: 560,
    h: 720,
    floorMinX: 34,
    floorMaxX: 526,
    floorMinY: 112,
    floorMaxY: 626,
    sidewalkY: 632,
  };

  // Fixed interactive zones inside the bright bakery
  const STATIONS = {
    oven1: {
      id: 'oven1',
      type: 'simit',
      name: 'Taş Fırın',
      x: 112,
      y: 158,
      trayX: 112,
      trayY: 222,
      maxStack: 10,
      produceSec: 1.55,
      price: 20,
      unlockedByDefault: true,
    },
    oven2: {
      id: 'oven2',
      type: 'simit',
      name: 'İkinci Fırın',
      x: 218,
      y: 158,
      trayX: 218,
      trayY: 222,
      maxStack: 12,
      produceSec: 1.25,
      price: 20,
      unlockedByDefault: false,
    },
    semaver: {
      id: 'semaver',
      type: 'cay',
      name: 'Bakır Semaver',
      x: 334,
      y: 158,
      trayX: 334,
      trayY: 222,
      maxStack: 10,
      produceSec: 1.75,
      price: 15,
      unlockedByDefault: true,
    },
  };

  // Main cashier counter (player/staff drops simit & çay behind it; customers queue in front)
  const COUNTER = {
    x: 398,
    y: 348,
    w: 156,
    h: 54,
    dropX: 398,
    dropY: 294,
    cashX: 468,
    cashY: 312,
    queueSlots: [
      { x: 356, y: 406 },
      { x: 398, y: 432 },
      { x: 436, y: 460 },
      { x: 466, y: 492 },
    ],
  };

  // Express takeaway window (unlocked via Floor Pad — right wall)
  const TAKEAWAY_WINDOW = {
    x: 500,
    y: 238,
    dropX: 452,
    dropY: 238,
    cashX: 452,
    cashY: 282,
    queueSlots: [
      { x: 526, y: 238 },
      { x: 542, y: 278 },
    ],
    bonusPrice: 10,
  };

  // Cozy dine-in tables (3/4 extruded wood tables with bright colorful seats)
  const TABLES = [
    {
      id: 'table1',
      name: 'İlk Masa',
      x: 132,
      y: 416,
      w: 78,
      h: 48,
      tier: 1,
      unlockedByDefault: true,
      seats: [
        { dx: -52, dy: 0 },
        { dx: 52, dy: 0 },
      ],
    },
    {
      id: 'table2',
      name: 'Yeni Masa',
      x: 132,
      y: 534,
      w: 84,
      h: 50,
      tier: 1,
      unlockedByDefault: false,
      seats: [
        { dx: -52, dy: 0 },
        { dx: 52, dy: 0 },
        { dx: 0, dy: -40 },
      ],
    },
    {
      id: 'table3',
      name: 'Pencere Masası',
      x: 274,
      y: 534,
      w: 84,
      h: 50,
      tier: 2,
      unlockedByDefault: false,
      seats: [
        { dx: -52, dy: 0 },
        { dx: 52, dy: 0 },
        { dx: 0, dy: 42 },
      ],
    },
    {
      id: 'table4',
      name: 'Büyük Şark Locası',
      x: 274,
      y: 416,
      w: 86,
      h: 52,
      tier: 3,
      unlockedByDefault: false,
      seats: [
        { dx: -52, dy: 0 },
        { dx: 52, dy: 0 },
        { dx: 0, dy: -40 },
        { dx: 0, dy: 42 },
      ],
    },
  ];

  // Floor Unlock Pads (Pizza Ready–style glowing rectangles on the shop floor!)
  // Players stand inside them and watch green bills fly from their character to unlock.
  const PADS = [
    {
      id: 'pad_table2',
      title: 'Yeni Masa',
      icon: 'table',
      cost: 120,
      color: '#14b8a6',
      x: 132,
      y: 534,
      w: 98,
      h: 62,
      target: { kind: 'table', id: 'table2' },
    },
    {
      id: 'pad_speed',
      title: 'Hız Yükseltme',
      icon: 'bolt',
      cost: 200,
      color: '#f59e0b',
      x: 244,
      y: 306,
      w: 96,
      h: 58,
      target: { kind: 'upgrade', id: 'speed' },
    },
    {
      id: 'pad_oven2',
      title: 'İkinci Fırın',
      icon: 'oven',
      cost: 250,
      color: '#ef4444',
      x: 218,
      y: 196,
      w: 92,
      h: 58,
      target: { kind: 'station', id: 'oven2' },
    },
    {
      id: 'pad_cirak',
      title: 'Çırak',
      icon: 'staff',
      cost: 350,
      color: '#3b82f6',
      x: 100,
      y: 306,
      w: 88,
      h: 58,
      target: { kind: 'staff', id: 'cirak' },
    },
    {
      id: 'pad_window',
      title: 'Paket Penceresi',
      icon: 'window',
      cost: 400,
      color: '#06b6d4',
      x: 454,
      y: 238,
      w: 98,
      h: 60,
      target: { kind: 'window', id: 'takeaway' },
    },
    {
      id: 'pad_garson',
      title: 'Garson',
      icon: 'clean',
      cost: 450,
      color: '#8b5cf6',
      x: 274,
      y: 416,
      w: 94,
      h: 58,
      requires: 'pad_table2',
      target: { kind: 'staff', id: 'garson' },
    },
    {
      id: 'pad_table3',
      title: 'Pencere Masası',
      icon: 'table',
      cost: 520,
      color: '#14b8a6',
      x: 274,
      y: 534,
      w: 98,
      h: 62,
      requires: 'pad_table2',
      target: { kind: 'table', id: 'table3' },
    },
    {
      id: 'pad_kasiyer',
      title: 'Kasiyer',
      icon: 'cash',
      cost: 580,
      color: '#22c55e',
      x: 486,
      y: 382,
      w: 84,
      h: 48,
      requires: 'pad_cirak',
      target: { kind: 'staff', id: 'kasiyer' },
    },
    {
      id: 'pad_cayci',
      title: 'Çaycı',
      icon: 'tea',
      cost: 640,
      color: '#ec4899',
      x: 244,
      y: 282,
      w: 88,
      h: 52,
      requires: 'pad_oven2',
      target: { kind: 'staff', id: 'cayci' },
    },
    {
      id: 'pad_table4',
      title: 'Şark Locası',
      icon: 'loca',
      cost: 820,
      color: '#f59e0b',
      x: 274,
      y: 416,
      w: 102,
      h: 64,
      requires: 'pad_garson',
      target: { kind: 'table', id: 'table4' },
    },
  ];

  // Branches / Level progression bar in top pill
  const BRANCHES = [
    { name: 'Ümraniye', xpTarget: 600, mult: 1.0 },
    { name: 'Kadıköy', xpTarget: 1800, mult: 1.25 },
    { name: 'Beşiktaş', xpTarget: 3800, mult: 1.5 },
    { name: 'Taksim', xpTarget: 6800, mult: 1.8 },
    { name: 'İstiklal', xpTarget: 11500, mult: 2.2 },
  ];

  // Character upgrades accessible via tiny corner icon button
  const CHAR_UPGRADES = {
    speed: {
      id: 'speed',
      name: 'Yürüme Hızı',
      desc: 'Karakterin çok daha seri koşar.',
      costs: [140, 260, 440, 720, 1100],
      values: [195, 228, 262, 296, 330, 365], // px/s
    },
    capacity: {
      id: 'capacity',
      name: 'Taşıma Kapasitesi',
      desc: 'Elinde daha fazla simit & çay taşı.',
      costs: [160, 300, 520, 860, 1300],
      values: [6, 8, 10, 12, 14, 16],
    },
    income: {
      id: 'income',
      name: 'Kazanç Çarpanı',
      desc: 'Tüm satış ve bahşiş gelirlerini katlar.',
      costs: [220, 420, 750, 1250, 1950],
      values: [1.0, 1.25, 1.55, 1.9, 2.3, 2.8],
    },
  };

  const STAFF_DEFS = {
    cirak: { id: 'cirak', name: 'Çırak', role: 'Ürün Taşıyıcı', shirt: '#3b82f6', hat: '#1d4ed8', apron: '#ffffff', speed: 155 },
    garson: { id: 'garson', name: 'Garson', role: 'Masa Temizliği', shirt: '#8b5cf6', hat: '#6d28d9', apron: '#ffffff', speed: 165 },
    kasiyer: { id: 'kasiyer', name: 'Kasiyer', role: 'Hızlı Kasa & Paket', shirt: '#22c55e', hat: '#15803d', apron: '#fef9c3', speed: 130 },
    cayci: { id: 'cayci', name: 'Çaycı', role: 'Çay Taşıma & Hız', shirt: '#ec4899', hat: '#be185d', apron: '#ffffff', speed: 160 },
  };

  Firin.config = Object.freeze({
    WORLD,
    STATIONS,
    COUNTER,
    TAKEAWAY_WINDOW,
    TABLES,
    PADS,
    BRANCHES,
    CHAR_UPGRADES,
    STAFF_DEFS,
  });
})();
