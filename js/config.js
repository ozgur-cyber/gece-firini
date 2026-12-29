(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  const DAY_DURATION_SEC = 180; // 3 dakika = 20:00 -> 06:00 (10 oyun saati, 1 saat = 18 sn)
  const START_HOUR = 20;
  const TOTAL_HOURS = 10;

  const MATERIALS = [
    {
      id: 'cay_seker',
      name: 'Çay & Şeker',
      shortName: 'Çay',
      unit: 'porsiyon',
      basePrice: 4,
      maxStock: 120,
      startStock: 45,
      color: '#e11d48',
    },
    {
      id: 'un_maya',
      name: 'Un & Maya',
      shortName: 'Un',
      unit: 'porsiyon',
      basePrice: 6,
      maxStock: 100,
      startStock: 35,
      color: '#f5b041',
    },
    {
      id: 'susam_pekmez',
      name: 'Susam & Pekmez',
      shortName: 'Susam',
      unit: 'porsiyon',
      basePrice: 5,
      maxStock: 100,
      startStock: 25,
      color: '#fbbf24',
    },
    {
      id: 'peynir_kiyma',
      name: 'Peynir & Kıyma',
      shortName: 'İç Harç',
      unit: 'porsiyon',
      basePrice: 12,
      maxStock: 80,
      startStock: 15,
      color: '#fdba74',
    },
    {
      id: 'kadayif_serbet',
      name: 'Kadayıf & Şerbet',
      shortName: 'Kadayıf',
      unit: 'porsiyon',
      basePrice: 28,
      maxStock: 60,
      startStock: 10,
      color: '#4ade80',
    },
  ];

  const MATERIAL_MAP = Object.create(null);
  MATERIALS.forEach((m) => {
    MATERIAL_MAP[m.id] = m;
  });

  // Gerçekçi Türk Lirası fiyatları ve zorlu/dengeli maliyet artışı
  const STATIONS = [
    {
      id: 'cay',
      name: 'Çay Ocağı',
      shortName: 'Çay',
      basePrice: 15,
      minPrice: 10,
      maxPrice: 25,
      baseCycleSec: 3.4,
      unlockCost: 0,
      upgradeBaseCost: 140,
      upgradeGrowth: 1.52,
      hasHeat: false,
      needsPower: false, // Gazlı/semaver: elektrik kesilse de çalışır
      recipes: [{ mat: 'cay_seker', qty: 1 }],
      color: '#e11d48',
    },
    {
      id: 'simit',
      name: 'Simit Tezgâhı',
      shortName: 'Simit',
      basePrice: 20,
      minPrice: 14,
      maxPrice: 32,
      baseCycleSec: 4.8,
      unlockCost: 180,
      upgradeBaseCost: 240,
      upgradeGrowth: 1.56,
      hasHeat: true,
      heatRate: 5.8, // sn başına sıcaklık artışı (üretimde)
      coolRate: 3.6, // pasif soğuma
      needsPower: true,
      recipes: [
        { mat: 'un_maya', qty: 1 },
        { mat: 'susam_pekmez', qty: 1 },
      ],
      color: '#fbbf24',
    },
    {
      id: 'pogaca',
      name: 'Poğaça Fırını',
      shortName: 'Poğaça',
      basePrice: 25,
      minPrice: 18,
      maxPrice: 40,
      baseCycleSec: 6.2,
      unlockCost: 750,
      upgradeBaseCost: 520,
      upgradeGrowth: 1.6,
      hasHeat: true,
      heatRate: 7.4,
      coolRate: 3.4,
      needsPower: true,
      recipes: [
        { mat: 'un_maya', qty: 1 },
        { mat: 'peynir_kiyma', qty: 1 },
      ],
      color: '#f5a623',
    },
    {
      id: 'borek',
      name: 'Börek Tepsisi',
      shortName: 'Börek',
      basePrice: 45,
      minPrice: 30,
      maxPrice: 70,
      baseCycleSec: 8.6,
      unlockCost: 2200,
      upgradeBaseCost: 1200,
      upgradeGrowth: 1.64,
      hasHeat: true,
      heatRate: 8.2,
      coolRate: 3.1,
      needsPower: true,
      recipes: [
        { mat: 'un_maya', qty: 1 },
        { mat: 'peynir_kiyma', qty: 1 },
      ],
      color: '#fdba74',
    },
    {
      id: 'kunefe',
      name: 'Künefe Standı',
      shortName: 'Künefe',
      basePrice: 95,
      minPrice: 65,
      maxPrice: 140,
      baseCycleSec: 11.5,
      unlockCost: 5800,
      upgradeBaseCost: 2600,
      upgradeGrowth: 1.68,
      hasHeat: true,
      heatRate: 6.6,
      coolRate: 3.8,
      needsPower: true,
      recipes: [{ mat: 'kadayif_serbet', qty: 1 }],
      color: '#4ade80',
    },
    {
      id: 'soguk',
      name: 'Soğuk İçecek Dolabı',
      shortName: 'İçecek',
      basePrice: 30,
      minPrice: 20,
      maxPrice: 45,
      baseCycleSec: 4.5,
      unlockCost: 1500,
      upgradeBaseCost: 650,
      upgradeGrowth: 1.55,
      requiresUpgrade: 'soguk_dolap',
      hasHeat: false,
      needsPower: false, // Hazır/soğuk ürün: elektrik kesintisinde satar
      recipes: [{ mat: 'cay_seker', qty: 1 }],
      color: '#7dd3fc',
    },
    {
      id: 'kahvalti',
      name: 'Gece Kahvaltı Tabağı',
      shortName: 'Kahvaltı',
      basePrice: 110,
      minPrice: 80,
      maxPrice: 165,
      baseCycleSec: 13.0,
      unlockCost: 4200,
      upgradeBaseCost: 1900,
      upgradeGrowth: 1.65,
      requiresUpgrade: 'kahvalti_tabagi',
      hasHeat: false,
      needsPower: false,
      recipes: [
        { mat: 'peynir_kiyma', qty: 1 },
        { mat: 'susam_pekmez', qty: 1 },
      ],
      color: '#ffcf6e',
    },
  ];

  const STATION_MAP = Object.create(null);
  STATIONS.forEach((s) => {
    STATION_MAP[s.id] = s;
  });

  const STAFF = [
    {
      id: 'cirak',
      name: 'Çırak',
      role: 'Stok & Hızlı Yardım',
      hireCost: 350,
      dailyWage: 95,
      speedBonus: 0.14,
      patienceBonus: 0.08,
      fatigueRate: 1.1, // sn başına
      restRate: 6.5,
      desc: 'Tüm istasyonları hızlandırır ve müşteri sabrını biraz artırır.',
    },
    {
      id: 'garson',
      name: 'Garson',
      role: 'Servis & Sabır Yönetimi',
      hireCost: 850,
      dailyWage: 160,
      speedBonus: 0.12,
      patienceBonus: 0.25,
      tipBonus: 0.08,
      fatigueRate: 1.25,
      restRate: 6.0,
      desc: 'Müşteri sabrını belirgin artırır, sırayı eritir ve bahşişi yükseltir.',
    },
    {
      id: 'cayci',
      name: 'Çaycı',
      role: 'Semaver & Hızlı Dolum',
      hireCost: 600,
      dailyWage: 120,
      caySpeedBonus: 0.42,
      autoTapPerSec: 0.55,
      fatigueRate: 1.0,
      restRate: 6.8,
      desc: 'Çay ocağını hızlandırır ve düzenli manuel çay satışı yapar.',
    },
    {
      id: 'usta',
      name: 'Fırın Ustası',
      role: 'Isı Kontrolü & Yanma Önleme',
      hireCost: 1600,
      dailyWage: 260,
      heatControl: 0.58, // Isı artışını %58 düşürür ve 82+ derecede otomatik soğutur
      ovenSpeedBonus: 0.22,
      fatigueRate: 1.15,
      restRate: 5.5,
      desc: 'Fırın ısısını dengeler, aşırı ısınmada otomatik soğutup yanmayı önler.',
    },
  ];

  const STAFF_MAP = Object.create(null);
  STAFF.forEach((p) => {
    STAFF_MAP[p.id] = p;
  });

  const UPGRADES = [
    {
      id: 'cift_demlik',
      name: 'Çift Demlikli Semaver',
      cost: 420,
      desc: 'Çay ocağı üretim hızını %35 artırır ve sahneye çift demlik ekler.',
      effect: { caySpeedMult: 1.35, decor: 'cift_demlik' },
    },
    {
      id: 'tabela_isigi',
      name: 'Neon Tabela Işığı',
      cost: 680,
      desc: 'Gece müşteri geliş sıklığını %25 artırır ve tabelayı parlatır.',
      effect: { demandMult: 1.25, decor: 'tabela_isigi' },
    },
    {
      id: 'soguk_dolap',
      name: 'Soğuk İçecek Dolabı',
      cost: 1200,
      desc: 'Elektrik kesintisinde bile satabilen Soğuk İçecek tezgâhını açar.',
      effect: { unlockStation: 'soguk', decor: 'soguk_dolap' },
    },
    {
      id: 'otomatik_kasa',
      name: 'Otomatik Kasa (POS)',
      cost: 1650,
      desc: 'Servis hızını %18 ve müşteri bahşişini %12 artırır.',
      effect: { speedMult: 1.18, tipBonus: 0.12, decor: 'otomatik_kasa' },
    },
    {
      id: 'tas_firin',
      name: 'Taş Fırın Yenileme',
      cost: 2900,
      desc: 'Simit, Poğaça ve Börek fırınlarının ısınmasını %35 yavaşlatır.',
      effect: { heatResistMult: 0.65, ovenSpeedMult: 1.2, decor: 'tas_firin' },
    },
    {
      id: 'kahvalti_tabagi',
      name: 'Gece Kahvaltı Standı',
      cost: 3800,
      desc: 'Yüksek kârlı Gece Kahvaltı Tabağı (110₺) tezgâhını açar.',
      effect: { unlockStation: 'kahvalti', decor: 'kahvalti_tabagi' },
    },
    {
      id: 'stok_depo',
      name: 'Geniş Depo Rafları',
      cost: 950,
      desc: 'Tüm hammadde maksimum stok kapasitesini %60 artırır.',
      effect: { stockCapMult: 1.6 },
    },
  ];

  const UPGRADE_MAP = Object.create(null);
  UPGRADES.forEach((u) => {
    UPGRADE_MAP[u.id] = u;
  });

  // Prestij / Yeni Şubeler — gerçekçi ve zorlayıcı
  const BRANCHES = [
    {
      id: 'umraniye',
      name: 'Ümraniye',
      signName: 'ÜMRANİYE FIRINI',
      profile: 'Mahalle başlangıcı · Dengeli müşteri & düşük kira',
      difficulty: 'Kolay',
      baseRent: 160,
      baseEnergy: 95,
      demandMult: 1.0,
      revenueMult: 1.0,
      patienceMult: 1.0,
      requiredEarned: 0,
      skyTop: '#0b132b',
      skyHorizon: '#1a2744',
    },
    {
      id: 'kadikoy',
      name: 'Kadıköy',
      signName: 'KADIKÖY FIRINI',
      profile: 'Genç & hareketli gece trafiği · Daha yüksek kira',
      difficulty: 'Orta',
      baseRent: 340,
      baseEnergy: 170,
      demandMult: 1.28,
      revenueMult: 1.22,
      patienceMult: 0.94,
      requiredEarned: 18000,
      skyTop: '#0c1836',
      skyHorizon: '#232f50',
    },
    {
      id: 'besiktas',
      name: 'Beşiktaş',
      signName: 'BEŞİKTAŞ FIRINI',
      profile: 'Maç & öğrenci akını · Sabırsız ama cömert müşteriler',
      difficulty: 'Zor',
      baseRent: 620,
      baseEnergy: 280,
      demandMult: 1.5,
      revenueMult: 1.48,
      patienceMult: 0.88,
      requiredEarned: 55000,
      skyTop: '#101633',
      skyHorizon: '#2a284f',
    },
    {
      id: 'taksim',
      name: 'Taksim',
      signName: 'TAKSİM FIRINI',
      profile: 'Hiç durmayan gece vardiyası · Yüksek sabit gider',
      difficulty: 'Çok Zor',
      baseRent: 1050,
      baseEnergy: 430,
      demandMult: 1.75,
      revenueMult: 1.8,
      patienceMult: 0.82,
      requiredEarned: 140000,
      skyTop: '#161430',
      skyHorizon: '#352647',
    },
    {
      id: 'istiklal',
      name: 'İstiklal',
      signName: 'İSTİKLAL FIRINI',
      profile: 'Efsanevi ana şube · Zirve kira, dev turist & VIP talebi',
      difficulty: 'Usta',
      baseRent: 1650,
      baseEnergy: 640,
      demandMult: 2.0,
      revenueMult: 2.2,
      patienceMult: 0.78,
      requiredEarned: 320000,
      skyTop: '#1c1230',
      skyHorizon: '#3d253d',
    },
  ];

  // Dinamik gece saat dilimleri (20:00 - 06:00)
  const NIGHT_PHASES = [
    {
      id: 'aksam',
      label: 'Akşam Çayı & Tatlı',
      shortLabel: 'Akşam Yoğunluğu',
      startHour: 20,
      endHour: 23,
      demandMult: 1.15,
      heatMult: 1.0,
      patienceMult: 1.0,
      wholesaleMult: 1.08,
      favored: ['cay', 'kunefe', 'simit'],
    },
    {
      id: 'sakin',
      label: 'Hazırlık & Ucuz Toptan Saat',
      shortLabel: 'Toptan İndirimi',
      startHour: 23,
      endHour: 26, // 02:00
      demandMult: 0.72,
      heatMult: 0.75,
      patienceMult: 1.18,
      wholesaleMult: 0.74,
      favored: ['cay', 'simit', 'pogaca'],
    },
    {
      id: 'akin',
      label: 'Gece İşçileri & Taksici Akını',
      shortLabel: 'Gece Akını',
      startHour: 26, // 02:00
      endHour: 29, // 05:00
      demandMult: 1.62,
      heatMult: 1.38,
      patienceMult: 0.82,
      wholesaleMult: 1.18,
      favored: ['borek', 'pogaca', 'simit', 'cay', 'kahvalti'],
    },
    {
      id: 'kapanis',
      label: 'Sabah Öncesi Kapanış',
      shortLabel: 'Kapanışa Doğru',
      startHour: 29, // 05:00
      endHour: 30, // 06:00
      demandMult: 0.9,
      heatMult: 0.85,
      patienceMult: 1.0,
      wholesaleMult: 0.95,
      favored: ['simit', 'pogaca', 'cay'],
    },
  ];

  // Mini hedefler / görevler (Dükkân sekmesinde)
  const QUESTS = [
    {
      id: 'q_sales_15',
      title: 'İlk Gece Hareketi',
      desc: 'Toplam 15 ürün sat.',
      metric: 'totalSales',
      target: 15,
      reward: 180,
    },
    {
      id: 'q_unlock_simit',
      title: 'Susam Kokusu',
      desc: 'Simit Tezgâhını aç.',
      metric: 'simitLevel',
      target: 1,
      reward: 160,
    },
    {
      id: 'q_day_1',
      title: 'İlk Sabahı Gör',
      desc: '1 gece vardiyasını tamamla.',
      metric: 'daysCompleted',
      target: 1,
      reward: 320,
    },
    {
      id: 'q_hire_staff',
      title: 'İlk Çalışan',
      desc: 'Ekibe en az 1 personel al.',
      metric: 'staffCount',
      target: 1,
      reward: 360,
    },
    {
      id: 'q_rep_4',
      title: 'Mahalle Gözdesi',
      desc: 'İtibar puanını 4,0 yıldıza çıkar.',
      metric: 'reputation',
      target: 4.0,
      reward: 500,
    },
    {
      id: 'q_unlock_pogaca',
      title: 'Sıcak Fırın',
      desc: 'Poğaça Fırınını aç.',
      metric: 'pogacaLevel',
      target: 1,
      reward: 480,
    },
    {
      id: 'q_earn_5k',
      title: 'Sağlam Kasa',
      desc: 'Bu şubede toplam 5.000₺ kazan.',
      metric: 'runEarned',
      target: 5000,
      reward: 950,
    },
  ];

  function getBranchConfig(branchIndex) {
    const idx = Math.max(0, Math.min(BRANCHES.length - 1, Math.floor(branchIndex || 0)));
    return BRANCHES[idx];
  }

  function getNightPhase(dayTimeSec) {
    const t = Math.max(0, Math.min(DAY_DURATION_SEC, dayTimeSec || 0));
    const hourOffset = (t / DAY_DURATION_SEC) * TOTAL_HOURS; // 0..10
    const absHour = START_HOUR + hourOffset; // 20..30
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
    STAFF,
    STAFF_MAP,
    UPGRADES,
    UPGRADE_MAP,
    BRANCHES,
    NIGHT_PHASES,
    QUESTS,
    getBranchConfig,
    getNightPhase,
  });
})();
