(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  const DAY_DURATION_SEC = 180; // 3 dakika = 20:00 -> 06:00
  const START_HOUR = 20;
  const TOTAL_HOURS = 10;

  const MATERIALS = [
    { id: 'cay_seker', name: 'Çay & Şeker', shortName: 'Çay', basePrice: 4, maxStock: 120, startStock: 50, color: '#e11d48' },
    { id: 'un_maya', name: 'Un & Maya', shortName: 'Un', basePrice: 6, maxStock: 100, startStock: 40, color: '#f5b041' },
    { id: 'susam_pekmez', name: 'Susam & Pekmez', shortName: 'Susam', basePrice: 5, maxStock: 100, startStock: 30, color: '#fbbf24' },
    { id: 'peynir_kiyma', name: 'Peynir & Kıyma', shortName: 'İç Harç', basePrice: 12, maxStock: 80, startStock: 18, color: '#fdba74' },
    { id: 'kadayif_serbet', name: 'Kadayıf & Şerbet', shortName: 'Kadayıf', basePrice: 26, maxStock: 60, startStock: 12, color: '#4ade80' },
  ];
  const MATERIAL_MAP = Object.create(null);
  MATERIALS.forEach((m) => { MATERIAL_MAP[m.id] = m; });

  const STATIONS = [
    {
      id: 'cay', name: 'Çay Ocağı', shortName: 'Çay',
      basePrice: 15, minPrice: 10, maxPrice: 25,
      prepSec: 2.2, unlockCost: 0, upgradeBaseCost: 160, upgradeGrowth: 1.5,
      hasHeat: false, needsPower: false,
      recipes: [{ mat: 'cay_seker', qty: 1 }],
      color: '#e11d48',
    },
    {
      id: 'simit', name: 'Simit Vitrini', shortName: 'Simit',
      basePrice: 20, minPrice: 14, maxPrice: 34,
      prepSec: 2.8, unlockCost: 0, upgradeBaseCost: 220, upgradeGrowth: 1.54, // Başlangıçta vitrin dolu ve sıcak!
      hasHeat: true, heatRate: 2.9, coolRate: 4.0, needsPower: true,
      recipes: [{ mat: 'un_maya', qty: 1 }, { mat: 'susam_pekmez', qty: 1 }],
      color: '#fbbf24',
    },
    {
      id: 'pogaca', name: 'Poğaça Fırını', shortName: 'Poğaça',
      basePrice: 25, minPrice: 18, maxPrice: 42,
      prepSec: 3.4, unlockCost: 480, upgradeBaseCost: 460, upgradeGrowth: 1.58,
      hasHeat: true, heatRate: 4.2, coolRate: 3.6, needsPower: true,
      recipes: [{ mat: 'un_maya', qty: 1 }, { mat: 'peynir_kiyma', qty: 1 }],
      color: '#f5a623',
    },
    {
      id: 'borek', name: 'Börek Tepsisi', shortName: 'Börek',
      basePrice: 45, minPrice: 30, maxPrice: 72,
      prepSec: 4.4, unlockCost: 1450, upgradeBaseCost: 980, upgradeGrowth: 1.62,
      hasHeat: true, heatRate: 4.8, coolRate: 3.3, needsPower: true,
      recipes: [{ mat: 'un_maya', qty: 1 }, { mat: 'peynir_kiyma', qty: 1 }],
      color: '#fdba74',
    },
    {
      id: 'kunefe', name: 'Künefe Standı', shortName: 'Künefe',
      basePrice: 95, minPrice: 65, maxPrice: 145,
      prepSec: 5.5, unlockCost: 3400, upgradeBaseCost: 2100, upgradeGrowth: 1.66,
      hasHeat: true, heatRate: 4.0, coolRate: 4.0, needsPower: true,
      recipes: [{ mat: 'kadayif_serbet', qty: 1 }],
      color: '#4ade80',
    },
  ];
  const STATION_MAP = Object.create(null);
  STATIONS.forEach((s) => { STATION_MAP[s.id] = s; });

  // Sahnedeki gerçek masalar (koordinatlar mantıksal 390x430 Canvas uzayında)
  const TABLES = [
    {
      id: 'tbl_out_1',
      name: '2 Kişilik Dış Mekân Masası',
      shortName: 'Dış Masa',
      seats: 2,
      cost: 0, // Başlangıçta açık
      style: 'outdoor',
      x: 92, y: 318,
      w: 58, h: 42,
      seatOffsets: [{ dx: -40, dy: 2 }, { dx: 40, dy: 2 }],
      desc: 'Kaldırım kenarında samimi iki kişilik masa.',
    },
    {
      id: 'tbl_wood_1',
      name: '4 Kişilik Ahşap Masa',
      shortName: 'Ahşap Masa',
      seats: 4,
      cost: 380,
      style: 'wood',
      x: 205, y: 248,
      w: 84, h: 50,
      seatOffsets: [{ dx: -24, dy: -32 }, { dx: 24, dy: -32 }, { dx: -24, dy: 34 }, { dx: 24, dy: 34 }],
      desc: 'Geniş iç mekân masası, 4 müşteriyi aynı anda ağırlar.',
    },
    {
      id: 'tbl_win_1',
      name: 'Pencere Kenarı Masa',
      shortName: 'Pencere',
      seats: 2,
      cost: 680,
      style: 'window',
      x: 318, y: 288,
      w: 60, h: 44,
      seatOffsets: [{ dx: -38, dy: 0 }, { dx: 38, dy: 0 }],
      tipBonus: 0.08,
      desc: 'Sıcak lamba altında romantik masa, bahşiş şansı +8%.',
    },
    {
      id: 'tbl_loca_1',
      name: 'Köşe Şark Köşesi / Loca',
      shortName: 'Şark Locası',
      seats: 4,
      cost: 1550,
      style: 'loca',
      x: 94, y: 222,
      w: 82, h: 48,
      seatOffsets: [{ dx: -22, dy: -30 }, { dx: 22, dy: -30 }, { dx: -22, dy: 32 }, { dx: 22, dy: 32 }],
      tipBonus: 0.16,
      patienceBonus: 0.18,
      desc: 'Minderli özel loca; müşteriler daha sabırlı ve cömert (+16% bahşiş).',
    },
    {
      id: 'tbl_out_2',
      name: 'Bahçe Keyif Masası',
      shortName: 'Bahçe Masa',
      seats: 2,
      cost: 920,
      style: 'outdoor',
      x: 246, y: 340,
      w: 58, h: 42,
      seatOffsets: [{ dx: -39, dy: 2 }, { dx: 39, dy: 2 }],
      desc: 'Gece esintisinde ikinci dış mekân masası.',
    },
  ];
  const TABLE_MAP = Object.create(null);
  TABLES.forEach((t) => { TABLE_MAP[t.id] = t; });

  // Mobilya Kalite Seviyesi (sahnede görsel olarak dönüşür!)
  const FURNITURE_TIERS = [
    { tier: 1, name: 'Plastik Tabure & Sade Masa', cost: 0, tipBonus: 0, patienceBonus: 0, desc: 'Mütevazı başlangıç mobilyaları.' },
    { tier: 2, name: 'Ahşap Sandalye & Örtülü Masa', cost: 650, tipBonus: 0.10, patienceBonus: 0.12, desc: 'Kırmızı ekose örtü, ahşap sandalyeler ve peçetelik.' },
    { tier: 3, name: 'Minderli Loca & Mumlu Masa', cost: 1850, tipBonus: 0.24, patienceBonus: 0.25, desc: 'Kadife minderler, masa mumu, sıcak çaydanlık ve lüks hava.' },
  ];

  // Konfor & Dekor Yükseltmeleri (sahnede görünür!)
  const DECOR_UPGRADES = [
    { id: 'pecetelik', name: 'Peçetelik & Çaydanlık', cost: 280, tipBonus: 0.08, patienceBonus: 0.06, desc: 'Tüm masalara sıcak pirinç detay ve peçetelik ekler.' },
    { id: 'soba', name: 'Sıcak Döküm Soba', cost: 740, tipBonus: 0.12, patienceBonus: 0.20, desc: 'İç mekânı ısıtır, kış gecelerinde müşteri sabrını artırır.' },
    { id: 'radyo', name: 'Nostaljik Radyo', cost: 520, tipBonus: 0.10, patienceBonus: 0.14, desc: 'Yumuşak Türk sanat müziği notalarıyla keyfi yükseltir.' },
    { id: 'wifi', name: 'Hızlı Wi-Fi', cost: 880, tipBonus: 0.08, demandBonus: 0.18, patienceBonus: 0.15, desc: 'Genç müşterileri ve gece çalışanlarını dükkâna çeker.' },
    { id: 'cift_demlik', name: 'Çift Demlikli Semaver', cost: 560, prepBonus: 0.18, desc: 'Servis hızını %18 artırır, semavere ikinci demlik ekler.' },
    { id: 'depo_raf', name: 'Geniş Depo Rafları', cost: 640, stockCapMult: 1.5, desc: 'Tüm hammadde stok kapasitesini %50 büyütür.' },
  ];
  const DECOR_MAP = Object.create(null);
  DECOR_UPGRADES.forEach((d) => { DECOR_MAP[d.id] = d; });

  // Personel (sahnede gerçekten yürüyen figürler!)
  const STAFF = [
    {
      id: 'garson',
      name: 'Garson & Bulaşıkçı',
      role: 'Servis & Masa Temizliği',
      hireCost: 340,
      dailyWage: 110,
      prepSpeed: 0.18,
      autoClean: true,
      fatigueRate: 1.05,
      restRate: 6.5,
      desc: 'Siparişleri daha hızlı verir ve kirli masaları yürüyüp otomatik temizler.',
      shirt: '#e2e8f0',
      apron: '#b91c1c',
    },
    {
      id: 'cayci',
      name: 'Çaycı',
      role: 'Hızlı Demleme',
      hireCost: 480,
      dailyWage: 120,
      prepSpeed: 0.25,
      cayBonus: 0.35,
      fatigueRate: 0.95,
      restRate: 6.8,
      desc: 'Semaver başında hızla demleyip kasadaki sırayı eritir.',
      shirt: '#fef3c7',
      apron: '#92400e',
    },
    {
      id: 'usta',
      name: 'Fırın Ustası',
      role: 'Isı & Yanma Koruması',
      hireCost: 980,
      dailyWage: 210,
      heatControl: 0.62,
      prepSpeed: 0.20,
      fatigueRate: 1.1,
      restRate: 6.0,
      desc: 'Taş fırın ısısını dengeler, 80° üzerinde otomatik soğutarak yanmayı önler.',
      shirt: '#fff7ed',
      apron: '#475569',
    },
    {
      id: 'cirak',
      name: 'Çırak',
      role: 'Ekstra Masa & Hız',
      hireCost: 620,
      dailyWage: 95,
      prepSpeed: 0.16,
      autoClean: true,
      fatigueRate: 1.2,
      restRate: 7.0,
      desc: 'Garsonla birlikte masaları toplar ve kuyruğu hızlandırır.',
      shirt: '#dbeafe',
      apron: '#0f766e',
    },
  ];
  const STAFF_MAP = Object.create(null);
  STAFF.forEach((p) => { STAFF_MAP[p.id] = p; });

  // Şubeler (Prestij)
  const BRANCHES = [
    { id: 'umraniye', name: 'Ümraniye', signName: 'ÜMRANİYE FIRINI', profile: 'Mahalle başlangıcı · Düşük kira', difficulty: 'Kolay', baseRent: 150, baseEnergy: 85, demandMult: 1.0, revenueMult: 1.0, patienceMult: 1.05, requiredEarned: 0 },
    { id: 'kadikoy', name: 'Kadıköy', signName: 'KADIKÖY FIRINI', profile: 'Hareketli kafe geceleri · Orta kira', difficulty: 'Orta', baseRent: 310, baseEnergy: 150, demandMult: 1.25, revenueMult: 1.22, patienceMult: 0.96, requiredEarned: 14000 },
    { id: 'besiktas', name: 'Beşiktaş', signName: 'BEŞİKTAŞ FIRINI', profile: 'Maç & öğrenci akını · Yüksek ciro', difficulty: 'Zor', baseRent: 560, baseEnergy: 240, demandMult: 1.48, revenueMult: 1.46, patienceMult: 0.88, requiredEarned: 42000 },
    { id: 'taksim', name: 'Taksim', signName: 'TAKSİM FIRINI', profile: '24 saat yoğunluk · Yüksek gider', difficulty: 'Çok Zor', baseRent: 940, baseEnergy: 380, demandMult: 1.72, revenueMult: 1.78, patienceMult: 0.82, requiredEarned: 110000 },
    { id: 'istiklal', name: 'İstiklal', signName: 'İSTİKLAL FIRINI', profile: 'Ana şube · Zirve VIP & turist akını', difficulty: 'Usta', baseRent: 1500, baseEnergy: 560, demandMult: 1.98, revenueMult: 2.15, patienceMult: 0.78, requiredEarned: 260000 },
  ];

  const NIGHT_PHASES = [
    { id: 'aksam', label: 'Akşam Çayı & Tatlı', shortLabel: 'Akşam Keyfi', startHour: 20, endHour: 23, demandMult: 1.12, heatMult: 1.0, patienceMult: 1.02, wholesaleMult: 1.06, favored: ['cay', 'simit', 'kunefe'] },
    { id: 'sakin', label: 'Hazırlık & Toptan İndirimi', shortLabel: 'Toptan İndirimi', startHour: 23, endHour: 26, demandMult: 0.76, heatMult: 0.78, patienceMult: 1.16, wholesaleMult: 0.74, favored: ['cay', 'simit', 'pogaca'] },
    { id: 'akin', label: 'Gece İşçileri & Taksici Akını', shortLabel: 'Gece Akını', startHour: 26, endHour: 29, demandMult: 1.56, heatMult: 1.32, patienceMult: 0.84, wholesaleMult: 1.18, favored: ['simit', 'pogaca', 'borek', 'cay'] },
    { id: 'kapanis', label: 'Sabah Öncesi Kapanış', shortLabel: 'Kapanışa Doğru', startHour: 29, endHour: 30, demandMult: 0.88, heatMult: 0.85, patienceMult: 1.0, wholesaleMult: 0.94, favored: ['simit', 'pogaca', 'cay'] },
  ];

  const QUESTS = [
    { id: 'q_serve_10', title: 'İlk 10 Müşteri', desc: 'Toplam 10 müşteriye servis yap.', metric: 'servedTotal', target: 10, reward: 150 },
    { id: 'q_clean_5', title: 'Tertemiz Masa', desc: '5 kirli masayı topla.', metric: 'tablesCleaned', target: 5, reward: 140 },
    { id: 'q_buy_table', title: 'Dükkânı Büyüt', desc: '2. masayı aç.', metric: 'tablesUnlocked', target: 2, reward: 220 },
    { id: 'q_hire_staff', title: 'Yardımcı Eli', desc: 'İlk çalışanı işe al.', metric: 'staffCount', target: 1, reward: 280 },
    { id: 'q_furniture', title: 'Konforlu Kafe', desc: 'Mobilyayı Ahşap Sandalyeye yükselt.', metric: 'furnitureTier', target: 2, reward: 360 },
    { id: 'q_day_1', title: 'İlk Sabah (06:00)', desc: '1 gece vardiyasını tamamla.', metric: 'daysCompleted', target: 1, reward: 320 },
  ];

  function getBranchConfig(idx) {
    return BRANCHES[Math.max(0, Math.min(BRANCHES.length - 1, Math.floor(idx || 0)))];
  }

  function getNightPhase(dayTimeSec) {
    const t = Math.max(0, Math.min(DAY_DURATION_SEC, dayTimeSec || 0));
    const absHour = START_HOUR + (t / DAY_DURATION_SEC) * TOTAL_HOURS;
    for (let i = 0; i < NIGHT_PHASES.length; i++) {
      if (absHour < NIGHT_PHASES[i].endHour) return NIGHT_PHASES[i];
    }
    return NIGHT_PHASES[NIGHT_PHASES.length - 1];
  }

  Firin.config = Object.freeze({
    DAY_DURATION_SEC,
    START_HOUR,
    TOTAL_HOURS,
    MATERIALS,
    MATERIAL_MAP,
    STATIONS,
    STATION_MAP,
    TABLES,
    TABLE_MAP,
    FURNITURE_TIERS,
    DECOR_UPGRADES,
    DECOR_MAP,
    STAFF,
    STAFF_MAP,
    BRANCHES,
    NIGHT_PHASES,
    QUESTS,
    getBranchConfig,
    getNightPhase,
  });
})();
