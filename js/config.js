(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  const CONSTANTS = Object.freeze({
    SAVE_KEY: 'gece_firini_save_v1',
    SCHEMA_VERSION: 1,
    BASE_TAP_VALUE: 5,
    MAX_COMBO: 20,
    COMBO_STEP: 0.025,
    COMBO_HOLD_SEC: 1.8,
    COMBO_DECAY_INTERVAL_SEC: 0.4,
    MAX_STATION_LEVEL: 9999,
    MIN_VISUAL_CYCLE: 0.30,
    MIN_OFFLINE_SEC: 60,
    MAX_OFFLINE_SEC: 28800,
    OFFLINE_EFFICIENCY: 0.75,
    EVENT_FIRST_MIN_SEC: 35,
    EVENT_FIRST_MAX_SEC: 50,
    EVENT_NEXT_MIN_SEC: 45,
    EVENT_NEXT_MAX_SEC: 90,
    EVENT_SPRITE_DURATION_SEC: 12,
    AUTOSAVE_INTERVAL_MS: 5000,
    STAFF_BASE_SPEED_PER_LEVEL: 0.03,
    CUSTOMER_SPEED_PER_STAFF_LEVEL: 0.015,
    CUSTOMER_SPEED_MAX_BASE: 2.2,
    BUY_MODES: Object.freeze(['1', '10', 'max']),
    MILESTONE_THRESHOLDS: Object.freeze([10, 25, 50, 75, 100, 150, 200, 250, 300]),
    STAFF_MILESTONE_THRESHOLDS: Object.freeze([10, 25, 50, 75, 100, 150, 200, 250, 300]),
  });

  const STATIONS = Object.freeze([
    Object.freeze({
      id: 'cay',
      name: 'Çay Ocağı',
      subtitle: 'Hızlı servis, taze dem',
      baseCost: 15,
      growth: 1.12,
      baseIncome: 4,
      baseCycle: 1.5,
    }),
    Object.freeze({
      id: 'simit',
      name: 'Simit Tezgâhı',
      subtitle: 'Susamlı çıtır gece simidi',
      baseCost: 150,
      growth: 1.13,
      baseIncome: 30,
      baseCycle: 3.0,
    }),
    Object.freeze({
      id: 'pogaca',
      name: 'Poğaça & Börek Fırını',
      subtitle: 'Taş fırından sıcak tepsi',
      baseCost: 1800,
      growth: 1.14,
      baseIncome: 210,
      baseCycle: 5.5,
    }),
    Object.freeze({
      id: 'kunefe',
      name: 'Künefe & Tatlı Standı',
      subtitle: 'Şerbetli özel gece tatlısı',
      baseCost: 20000,
      growth: 1.15,
      baseIncome: 1850,
      baseCycle: 9.0,
    }),
  ]);

  const STAFF = Object.freeze({
    id: 'staff',
    name: 'Çırak / Garson / Usta',
    subtitle: 'Tüm üretim & satış hızını artırır',
    baseCost: 350,
    growth: 1.18,
    roles: Object.freeze([
      Object.freeze({ minLevel: 1, title: 'Çırak', desc: 'Tepsiyle hızlı servis' }),
      Object.freeze({ minLevel: 25, title: 'Garson', desc: 'Terfi bonusu & hızlı masa döngüsü' }),
      Object.freeze({ minLevel: 50, title: 'Baş Usta', desc: 'Tüm tezgâhların ritmi ustaya emanet' }),
    ]),
  });

  const PRODUCTION_STATION_IDS = Object.freeze(['cay', 'simit', 'pogaca', 'kunefe']);
  const ALL_STATION_IDS = Object.freeze(['cay', 'simit', 'pogaca', 'kunefe', 'staff']);

  const STATION_MAP = Object.freeze(
    Object.assign(Object.create(null), {
      cay: STATIONS[0],
      simit: STATIONS[1],
      pogaca: STATIONS[2],
      kunefe: STATIONS[3],
      staff: STAFF,
    })
  );

  const MILESTONES = Object.freeze({
    10: 2,
    25: 2,
    50: 3,
    75: 2,
    100: 3,
    150: 2,
    200: 3,
    250: 2,
    300: 3,
  });

  const STAFF_MILESTONES = Object.freeze({
    10: 1.2,
    25: 1.25,
    50: 1.3,
    75: 1.25,
    100: 1.5,
    150: 1.5,
    200: 1.5,
  });

  const UPGRADES = Object.freeze([
    Object.freeze({
      id: 'tap_bardak',
      category: 'tap',
      name: 'İnce Belli Bardak',
      desc: 'Manuel çay ×2',
      cost: 75,
      req: null,
      effect: Object.freeze({ tapMult: 2 }),
    }),
    Object.freeze({
      id: 'tap_demlik',
      category: 'tap',
      name: 'Rize Çay Demliği',
      desc: 'Manuel çay ×2,5',
      cost: 1500,
      req: Object.freeze({ station: 'cay', minLevel: 5 }),
      effect: Object.freeze({ tapMult: 2.5 }),
    }),
    Object.freeze({
      id: 'tap_semaver',
      category: 'tap',
      name: 'Bakır Semaver Parlatma',
      desc: 'Manuel çay ×2 + %2 oto ₺/sn sinerjisi',
      cost: 16000,
      req: Object.freeze({ station: 'cay', minLevel: 15 }),
      effect: Object.freeze({ tapMult: 2, passiveSynergyPct: 0.02 }),
    }),
    Object.freeze({
      id: 'tap_usta_eli',
      category: 'tap',
      name: 'Usta Eli Dokunuşu',
      desc: 'Manuel çay +%3 oto ₺/sn sinerjisi (toplam %5)',
      cost: 180000,
      req: Object.freeze({ station: 'kunefe', minLevel: 1 }),
      effect: Object.freeze({ passiveSynergyPct: 0.03 }),
    }),
    Object.freeze({
      id: 'cay_1',
      category: 'station',
      stationId: 'cay',
      name: 'Çift Demlik Ocağı',
      desc: 'Çay Ocağı ×2',
      cost: 400,
      req: Object.freeze({ station: 'cay', minLevel: 1 }),
      effect: Object.freeze({ stationId: 'cay', stationMult: 2 }),
    }),
    Object.freeze({
      id: 'cay_2',
      category: 'station',
      stationId: 'cay',
      name: 'Taze Çay Buharı',
      desc: 'Çay Ocağı ×2,5',
      cost: 12000,
      req: Object.freeze({ station: 'cay', minLevel: 20 }),
      effect: Object.freeze({ stationId: 'cay', stationMult: 2.5 }),
    }),
    Object.freeze({
      id: 'simit_1',
      category: 'station',
      stationId: 'simit',
      name: 'Çifte Susam Kavurma',
      desc: 'Simit Tezgâhı ×2',
      cost: 2500,
      req: Object.freeze({ station: 'simit', minLevel: 1 }),
      effect: Object.freeze({ stationId: 'simit', stationMult: 2 }),
    }),
    Object.freeze({
      id: 'simit_2',
      category: 'station',
      stationId: 'simit',
      name: 'Pekmezli Gece Simidi',
      desc: 'Simit Tezgâhı ×2,5',
      cost: 55000,
      req: Object.freeze({ station: 'simit', minLevel: 20 }),
      effect: Object.freeze({ stationId: 'simit', stationMult: 2.5 }),
    }),
    Object.freeze({
      id: 'pogaca_1',
      category: 'station',
      stationId: 'pogaca',
      name: 'Tereyağlı Hamur Ustası',
      desc: 'Poğaça & Börek ×2',
      cost: 25000,
      req: Object.freeze({ station: 'pogaca', minLevel: 1 }),
      effect: Object.freeze({ stationId: 'pogaca', stationMult: 2 }),
    }),
    Object.freeze({
      id: 'pogaca_2',
      category: 'station',
      stationId: 'pogaca',
      name: 'Su Böreği Tepsisi',
      desc: 'Poğaça & Börek ×2,5',
      cost: 320000,
      req: Object.freeze({ station: 'pogaca', minLevel: 15 }),
      effect: Object.freeze({ stationId: 'pogaca', stationMult: 2.5 }),
    }),
    Object.freeze({
      id: 'kunefe_1',
      category: 'station',
      stationId: 'kunefe',
      name: 'Antep Fıstıklı Künefe',
      desc: 'Künefe Standı ×2',
      cost: 220000,
      req: Object.freeze({ station: 'kunefe', minLevel: 1 }),
      effect: Object.freeze({ stationId: 'kunefe', stationMult: 2 }),
    }),
    Object.freeze({
      id: 'kunefe_2',
      category: 'station',
      stationId: 'kunefe',
      name: 'Közde Bakır Tepsi',
      desc: 'Künefe Standı ×2,5',
      cost: 3500000,
      req: Object.freeze({ station: 'kunefe', minLevel: 15 }),
      effect: Object.freeze({ stationId: 'kunefe', stationMult: 2.5 }),
    }),
    Object.freeze({
      id: 'global_plan',
      category: 'global',
      name: 'Gece Vardiyası Planı',
      desc: 'Tüm üretim hızı ×1,20',
      cost: 10000,
      req: Object.freeze({ station: 'staff', minLevel: 1 }),
      effect: Object.freeze({ globalSpeedMult: 1.2 }),
    }),
    Object.freeze({
      id: 'global_duzen',
      category: 'global',
      name: 'Sıcak Tezgâh Düzeni',
      desc: 'Tüm gelir ×1,50',
      cost: 120000,
      req: Object.freeze({ station: 'simit', minLevel: 10 }),
      effect: Object.freeze({ globalValueMult: 1.5 }),
    }),
    Object.freeze({
      id: 'global_toptan',
      category: 'global',
      name: 'Toptancı Anlaşması',
      desc: 'Tüm gelir ×1,75',
      cost: 1200000,
      req: Object.freeze({ station: 'pogaca', minLevel: 10 }),
      effect: Object.freeze({ globalValueMult: 1.75 }),
    }),
    Object.freeze({
      id: 'global_efsane',
      category: 'global',
      name: 'Mahalle Efsanesi',
      desc: 'Tüm gelir ×2,00',
      cost: 12000000,
      req: Object.freeze({ station: 'kunefe', minLevel: 10 }),
      effect: Object.freeze({ globalValueMult: 2.0 }),
    }),
    Object.freeze({
      id: 'decor_masa',
      category: 'decor',
      name: 'Ahşap Tabure & Masa',
      desc: 'Tüm gelir ×1,15 · Dükkânda ahşap masa ve tabureler açılır',
      cost: 600,
      req: Object.freeze({ station: 'cay', minLevel: 5 }),
      effect: Object.freeze({ globalValueMult: 1.15, decorKey: 'masa' }),
    }),
    Object.freeze({
      id: 'decor_lamba',
      category: 'decor',
      name: 'Sıcak Sarı Fenerler',
      desc: 'Tüm gelir ×1,25 · Sıcak sarı fenerler asılır',
      cost: 4500,
      req: Object.freeze({ station: 'simit', minLevel: 5 }),
      effect: Object.freeze({ globalValueMult: 1.25, decorKey: 'lamba' }),
    }),
    Object.freeze({
      id: 'decor_ocak',
      category: 'decor',
      name: 'İkinci Taş Fırın',
      desc: 'Tüm gelir ×1,35 · İkinci taş fırın yanmaya başlar',
      cost: 38000,
      req: Object.freeze({ station: 'pogaca', minLevel: 5 }),
      effect: Object.freeze({ globalValueMult: 1.35, decorKey: 'ocak' }),
    }),
    Object.freeze({
      id: 'decor_tabela',
      category: 'decor',
      name: 'Neon Mahalle Tabelası',
      desc: 'Tüm gelir ×1,50 · Çatıya ışıklı şube tabelası konur',
      cost: 320000,
      req: Object.freeze({ station: 'kunefe', minLevel: 1 }),
      effect: Object.freeze({ globalValueMult: 1.5, decorKey: 'tabela' }),
    }),
  ]);

  const UPGRADE_MAP = Object.freeze(
    UPGRADES.reduce((acc, u) => {
      acc[u.id] = u;
      return acc;
    }, Object.create(null))
  );

  const BRANCHES = Object.freeze([
    Object.freeze({
      index: 0,
      name: 'Ümraniye',
      signName: 'ÜMRANİYE FIRINI',
      threshold: 0,
      mult: 1,
      theme: 'Koyu lacivert + sıcak kehribar mahalle',
    }),
    Object.freeze({
      index: 1,
      name: 'Kadıköy',
      signName: 'KADIKÖY FIRINI',
      threshold: 2500000,
      mult: 2.5,
      theme: 'Moda/rıhtım laciverti, hafif deniz esintisi',
    }),
    Object.freeze({
      index: 2,
      name: 'Beşiktaş',
      signName: 'BEŞİKTAŞ FIRINI',
      threshold: 25000000,
      mult: 6,
      theme: 'Çarşı canlılığı, daha parlak sarı fenerler',
    }),
    Object.freeze({
      index: 3,
      name: 'Taksim',
      signName: 'TAKSİM FIRINI',
      threshold: 250000000,
      mult: 15,
      theme: 'İstiklal nostaljisi, kızıl-kehribar parıltı',
    }),
    Object.freeze({
      index: 4,
      name: 'Galata',
      signName: 'GALATA FIRINI',
      threshold: 2500000000,
      mult: 36,
      theme: 'Tarihi taş kule, bakır-altın ışık',
    }),
    Object.freeze({
      index: 5,
      name: 'Nişantaşı',
      signName: 'NİŞANTAŞI FIRINI',
      threshold: 25000000000,
      mult: 90,
      theme: 'Şık vitrin, sıcak şampanya altını',
    }),
    Object.freeze({
      index: 6,
      name: 'Bebek',
      signName: 'BEBEK FIRINI',
      threshold: 250000000000,
      mult: 220,
      theme: 'Boğaz gecesi, turkuaz-lacivert & altın',
    }),
    Object.freeze({
      index: 7,
      name: 'Karaköy',
      signName: 'KARAKÖY FIRINI',
      threshold: 2500000000000,
      mult: 550,
      theme: 'Rıhtım ışıkları, yüksek kontrast altın-bakır',
    }),
  ]);

  function getBranchConfig(idx) {
    const i = Number.isFinite(idx) && idx > 0 ? Math.floor(idx) : 0;
    if (i < BRANCHES.length) {
      return BRANCHES[i];
    }
    const num = i - 7;
    const threshold = 2.5e6 * Math.pow(10, i - 1);
    let mult = BRANCHES[BRANCHES.length - 1].mult;
    for (let k = BRANCHES.length; k <= i; k++) {
      const next = Math.round(mult * 2.5);
      if (!Number.isFinite(next)) {
        mult = Number.MAX_VALUE;
        break;
      }
      mult = next;
    }
    return Object.freeze({
      index: i,
      name: 'İstiklal Şubesi #' + num,
      signName: 'İSTİKLAL #' + num,
      threshold: Number.isFinite(threshold) ? threshold : Number.MAX_VALUE,
      mult,
      theme: 'Gece efsanesi altın tema',
    });
  }

  const EVENTS = Object.freeze([
    Object.freeze({
      id: 'altin_simit',
      title: 'Altın Simit',
      shortTitle: 'Altın Simit',
      type: 'sprite',
      weight: 35,
      spriteDuration: 12,
      buffDuration: 0,
      req: null,
      effect: Object.freeze({
        instantCash: true,
        minBase: 120,
        autoSeconds: 45,
      }),
    }),
    Object.freeze({
      id: 'gece_vardiyasi',
      title: 'Gece Vardiyası Çıktı!',
      shortTitle: 'Gece Vardiyası',
      type: 'buff',
      weight: 30,
      spriteDuration: 0,
      buffDuration: 30,
      req: null,
      effect: Object.freeze({
        incomeMult: 2,
        speedMult: 1,
        customerMult: 2,
      }),
    }),
    Object.freeze({
      id: 'komsu_ikrami',
      title: 'Komşu Fırıncı İkramı',
      shortTitle: 'Komşu İkramı',
      type: 'sprite_buff',
      weight: 20,
      spriteDuration: 12,
      buffDuration: 20,
      req: null,
      effect: Object.freeze({
        incomeMult: 1,
        speedMult: 2,
        customerMult: 1,
      }),
    }),
    Object.freeze({
      id: 'sabah_akini',
      title: 'Sabah Ezanı Öncesi Akını',
      shortTitle: 'Sabah Akını',
      type: 'buff',
      weight: 15,
      spriteDuration: 0,
      buffDuration: 20,
      req: Object.freeze({ station: 'simit', minLevel: 1 }),
      effect: Object.freeze({
        incomeMult: 3,
        speedMult: 1,
        customerMult: 2.5,
      }),
    }),
  ]);

  const EVENT_MAP = Object.freeze(
    EVENTS.reduce((acc, ev) => {
      acc[ev.id] = ev;
      return acc;
    }, Object.create(null))
  );

  const QUEST_CHAINS = Object.freeze({
    sales: Object.freeze([
      Object.freeze({ id: 'sales_0', metric: 'taps', target: 10, title: '10 çay doldur', baseReward: 50 }),
      Object.freeze({ id: 'sales_1', metric: 'teaSold', target: 50, title: '50 çay sat', baseReward: 250 }),
      Object.freeze({ id: 'sales_2', metric: 'totalSales', target: 250, title: '250 ürün sat', baseReward: 2000 }),
      Object.freeze({ id: 'sales_3', metric: 'totalSales', target: 1000, title: '1.000 ürün sat', baseReward: 20000 }),
      Object.freeze({ id: 'sales_4', metric: 'totalSales', target: 5000, title: '5.000 ürün sat', baseReward: 180000 }),
    ]),
    level: Object.freeze([
      Object.freeze({ id: 'level_0', metric: 'stationLevel', stationId: 'cay', target: 10, title: "Çay Ocağı'nı 10. seviyeye çıkar", baseReward: 200 }),
      Object.freeze({ id: 'level_1', metric: 'stationLevel', stationId: 'simit', target: 10, title: "Simit Tezgâhı'nı 10. seviyeye çıkar", baseReward: 1500 }),
      Object.freeze({ id: 'level_2', metric: 'stationLevel', stationId: 'staff', target: 5, title: "Çırak'ı 5. seviyeye çıkar", baseReward: 3500 }),
      Object.freeze({ id: 'level_3', metric: 'stationLevel', stationId: 'pogaca', target: 10, title: "Poğaça Fırını'nı 10. seviyeye çıkar", baseReward: 18000 }),
      Object.freeze({ id: 'level_4', metric: 'stationLevel', stationId: 'kunefe', target: 5, title: "Künefe Standı'nı 5. seviyeye çıkar", baseReward: 65000 }),
      Object.freeze({ id: 'level_5', metric: 'stationLevel', stationId: 'staff', target: 25, title: 'Garson terfisi al (Ekip Sv.25)', baseReward: 150000 }),
      Object.freeze({ id: 'level_6', metric: 'allProductionLevel', target: 25, title: 'Tüm tezgâhları 25. seviyeye çıkar', baseReward: 500000 }),
    ]),
    milestone: Object.freeze([
      Object.freeze({ id: 'ms_0', metric: 'totalUpgradesBought', target: 1, title: 'İlk yükseltmeni satın al', baseReward: 120 }),
      Object.freeze({ id: 'ms_1', metric: 'lifetimeEventsCaught', target: 1, title: '1 Sıcak Olay yaşa/yakala', baseReward: 400 }),
      Object.freeze({ id: 'ms_2', metric: 'lifetimeEarned', target: 5000, title: '5.000₺ toplam kazanca ulaş', baseReward: 1000 }),
      Object.freeze({ id: 'ms_3', metric: 'decorOwned', target: 2, title: '2 dekor yükseltmesi aç', baseReward: 25000 }),
      Object.freeze({ id: 'ms_4', metric: 'lifetimeEarned', target: 100000, title: '100.000₺ toplam kazanca ulaş', baseReward: 15000 }),
      Object.freeze({ id: 'ms_5', metric: 'lifetimeEarned', target: 1000000, title: '1.000.000₺ toplam kazanca ulaş', baseReward: 150000 }),
    ]),
  });

  const DAILY_QUESTS = Object.freeze([
    Object.freeze({ id: 'daily_tea', key: 'tea', title: 'Günün 100 Çayı', target: 100, minBase: 500, autoSeconds: 60 }),
    Object.freeze({ id: 'daily_events', key: 'events', title: 'Günün 3 Sıcak Olayı', target: 3, minBase: 1200, autoSeconds: 90 }),
    Object.freeze({ id: 'daily_levels', key: 'levels', title: 'Günün 25 Seviye Yükseltmesi', target: 25, minBase: 800, autoSeconds: 75 }),
  ]);

  Firin.config = Object.freeze({
    CONSTANTS,
    STATIONS,
    STAFF,
    PRODUCTION_STATION_IDS,
    ALL_STATION_IDS,
    STATION_MAP,
    MILESTONES,
    STAFF_MILESTONES,
    UPGRADES,
    UPGRADE_MAP,
    BRANCHES,
    EVENTS,
    EVENT_MAP,
    QUEST_CHAINS,
    DAILY_QUESTS,
    getBranchConfig,
  });
})();
