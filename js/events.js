(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  function createEventController() {
    let activeEvent = null;
    let cooldownSec = 32; // İlk olay ~32 sn sonra gelsin
    let lastEventId = null;

    function clear() {
      activeEvent = null;
      cooldownSec = 35;
    }

    function spawnSpecific(id, state) {
      if (id === 'dugun_mac') {
        activeEvent = {
          id: 'dugun_mac',
          title: 'Maç / Düğün Gecesi!',
          shortTitle: 'x2 Müşteri!',
          desc: 'Mahallede coşku var! 28 sn boyunca müşteri akını ×2.',
          kind: 'buff',
          demandMult: 2.0,
          remainingSec: 28,
          durationSec: 28,
        };
      } else if (id === 'power_outage') {
        activeEvent = {
          id: 'power_outage',
          title: 'Elektrik Kesintisi!',
          shortTitle: 'Kesinti!',
          desc: '18 sn sadece semaver, soğuk içecek ve hazır ürünler satabilir.',
          kind: 'hazard',
          demandMult: 0.9,
          remainingSec: 18,
          durationSec: 18,
        };
      } else if (id === 'big_order') {
        const simitOpen = state && state.levels && state.levels.simit > 0;
        const targetA = simitOpen ? 6 : 0;
        const targetB = simitOpen ? 6 : 8;
        activeEvent = {
          id: 'big_order',
          title: 'Büyük Sipariş!',
          shortTitle: simitOpen ? 'Sipariş: Simit+Çay' : 'Sipariş: Çay',
          desc: simitOpen
            ? '28 sn içinde 6 simit + 6 çay sat, büyük bahşiş kap!'
            : '28 sn içinde 8 çay sat, büyük bahşiş kap!',
          kind: 'order',
          targetSimit: targetA,
          targetCay: targetB,
          doneSimit: 0,
          doneCay: 0,
          reward: simitOpen ? 360 : 210,
          remainingSec: 28,
          durationSec: 28,
        };
      } else if (id === 'zabita') {
        activeEvent = {
          id: 'zabita',
          title: 'Zabıta / Hijyen Denetimi',
          shortTitle: 'Denetim!',
          desc: 'Hızlı hijyen kontrolü! Özenli hazırlanmak itibar kazandırır.',
          kind: 'choice',
          remainingSec: 22,
          durationSec: 22,
        };
      }
      lastEventId = id;
      return activeEvent;
    }

    function pickRandom(state) {
      const pool = ['big_order', 'dugun_mac', 'zabita'];
      if (state.day >= 1 && state.dayTimeSec > 35) {
        pool.push('power_outage');
      }
      const filtered = pool.filter((id) => id !== lastEventId);
      const chosen = filtered[Math.floor(Math.random() * filtered.length)] || pool[0];
      return spawnSpecific(chosen, state);
    }

    function tick(dt, state) {
      if (activeEvent) {
        activeEvent.remainingSec -= dt;
        if (activeEvent.remainingSec <= 0) {
          const expired = activeEvent;
          activeEvent = null;
          cooldownSec = 36 + Math.random() * 18;
          return { expired, spawned: null };
        }
        return { expired: null, spawned: null };
      }

      cooldownSec -= dt;
      if (cooldownSec <= 0 && state.dayTimeSec < 155) {
        const spawned = pickRandom(state);
        return { spawned, expired: null };
      }
      return { spawned: null, expired: null };
    }

    function recordSale(stationId) {
      if (!activeEvent || activeEvent.id !== 'big_order') return null;
      if (stationId === 'simit' && activeEvent.doneSimit < activeEvent.targetSimit) {
        activeEvent.doneSimit++;
      } else if (stationId === 'cay' && activeEvent.doneCay < activeEvent.targetCay) {
        activeEvent.doneCay++;
      }
      if (
        activeEvent.doneSimit >= activeEvent.targetSimit &&
        activeEvent.doneCay >= activeEvent.targetCay
      ) {
        const reward = activeEvent.reward;
        activeEvent = null;
        cooldownSec = 40;
        return { completed: true, reward };
      }
      return null;
    }

    function resolveZabita(state, choice) {
      if (!activeEvent || activeEvent.id !== 'zabita') return null;
      activeEvent = null;
      cooldownSec = 42;
      if (choice === 'clean') {
        const cost = 90;
        state.cash = Math.round(state.cash - cost);
        state.today.eventPenalty += cost;
        state.reputation = Math.min(5, state.reputation + 0.25);
        return { ok: true, msg: 'Tertemiz geçti! -90₺ · +0,25★', deltaCash: -cost };
      }
      // Hızlı geçiştirme: itibar riski ve küçük ceza
      if (state.reputation >= 4.0) {
        state.reputation = Math.min(5, state.reputation + 0.15);
        return { ok: true, msg: 'Yüksek itibarınız sayesinde tam not! +0,15★', deltaCash: 0 };
      }
      const fine = 135;
      state.cash = Math.round(state.cash - fine);
      state.today.eventPenalty += fine;
      state.reputation = Math.max(1, state.reputation - 0.3);
      return { ok: false, msg: 'Eksik bulundu! -135₺ ceza · -0,30★', deltaCash: -fine };
    }

    return {
      getActive: () => activeEvent,
      spawnSpecific,
      clear,
      tick,
      recordSale,
      resolveZabita,
    };
  }

  Firin.events = Object.freeze({ createEventController });
})();
