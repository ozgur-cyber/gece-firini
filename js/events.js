(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});
  const config = Firin.config;
  const economy = Firin.economy;
  const C = config.CONSTANTS;

  function createEventController(opts) {
    const rng = opts && typeof opts.rng === 'function' ? opts.rng : Math.random;

    function randomRange(min, max) {
      return min + rng() * (max - min);
    }

    let sprite = null;
    let buff = null;
    let lastEventId = null;
    let nextSpawnTimer = randomRange(C.EVENT_FIRST_MIN_SEC, C.EVENT_FIRST_MAX_SEC);

    function recordEventCaught(state) {
      if (!state) return;
      if (state.stats) {
        state.stats.lifetimeEventsCaught = (state.stats.lifetimeEventsCaught || 0) + 1;
        state.stats.runEventsCaught = (state.stats.runEventsCaught || 0) + 1;
      }
      if (state.quests && state.quests.dailyProgress) {
        state.quests.dailyProgress.events = (state.quests.dailyProgress.events || 0) + 1;
      }
    }

    function getEligibleEvents(state) {
      const levels = state && state.levels ? state.levels : {};
      const eligible = [];
      for (let i = 0; i < config.EVENTS.length; i++) {
        const ev = config.EVENTS[i];
        if (!ev.req || (levels[ev.req.station] || 0) >= ev.req.minLevel) {
          eligible.push(ev);
        }
      }
      if (eligible.length > 1 && lastEventId) {
        const filtered = eligible.filter((ev) => ev.id !== lastEventId);
        if (filtered.length > 0) return filtered;
      }
      return eligible;
    }

    function pickWeighted(pool) {
      if (!pool.length) return null;
      let total = 0;
      for (let i = 0; i < pool.length; i++) {
        total += pool[i].weight || 1;
      }
      let roll = rng() * total;
      for (let i = 0; i < pool.length; i++) {
        roll -= pool[i].weight || 1;
        if (roll <= 0) return pool[i];
      }
      return pool[pool.length - 1];
    }

    function makeSprite(ev) {
      return {
        id: ev.id,
        title: ev.title,
        shortTitle: ev.shortTitle || ev.title,
        remaining: ev.spriteDuration,
        duration: ev.spriteDuration,
      };
    }

    function makeBuff(ev) {
      const fx = ev.effect || {};
      return {
        id: ev.id,
        title: ev.title,
        shortTitle: ev.shortTitle || ev.title,
        remaining: ev.buffDuration,
        duration: ev.buffDuration,
        incomeMult: fx.incomeMult || 1,
        speedMult: fx.speedMult || 1,
        customerMult: fx.customerMult || 1,
      };
    }

    function activateEvent(ev, state) {
      if (!ev) return null;
      lastEventId = ev.id;
      if (ev.type === 'sprite' || ev.type === 'sprite_buff') {
        sprite = makeSprite(ev);
        return { ...sprite, kind: 'sprite' };
      }
      if (ev.type === 'buff') {
        buff = makeBuff(ev);
        recordEventCaught(state);
        return { ...buff, kind: 'buff' };
      }
      return null;
    }

    function tick(dtSec, state, hidden) {
      const result = { spawned: null, expiredSprite: null, expiredBuff: null };
      if (hidden) return result;
      const dt = typeof dtSec === 'number' && Number.isFinite(dtSec) && dtSec > 0 ? dtSec : 0;
      if (dt <= 0) return result;

      if (sprite) {
        sprite.remaining -= dt;
        if (sprite.remaining <= 0) {
          result.expiredSprite = sprite.id;
          sprite = null;
          if (!buff) {
            nextSpawnTimer = randomRange(C.EVENT_NEXT_MIN_SEC, C.EVENT_NEXT_MAX_SEC);
          }
        }
      }

      if (buff) {
        buff.remaining -= dt;
        if (buff.remaining <= 0) {
          result.expiredBuff = buff.id;
          buff = null;
          if (!sprite) {
            nextSpawnTimer = randomRange(C.EVENT_NEXT_MIN_SEC, C.EVENT_NEXT_MAX_SEC);
          }
        }
      }

      if (!sprite && !buff) {
        nextSpawnTimer -= dt;
        if (nextSpawnTimer <= 0) {
          const pool = getEligibleEvents(state);
          const chosen = pickWeighted(pool);
          if (chosen) {
            result.spawned = activateEvent(chosen, state);
          } else {
            nextSpawnTimer = randomRange(C.EVENT_NEXT_MIN_SEC, C.EVENT_NEXT_MAX_SEC);
          }
        }
      }

      return result;
    }

    function forceSpawn(id, state) {
      const ev = config.EVENT_MAP[id];
      if (!ev) return null;
      return activateEvent(ev, state || null);
    }

    function catchActiveSprite(state, stats) {
      if (!sprite) {
        return { ok: false, id: null, title: '', reward: 0, buffActivated: null };
      }
      const ev = config.EVENT_MAP[sprite.id];
      const caughtId = sprite.id;
      sprite = null;

      if (!ev) {
        if (!buff) nextSpawnTimer = randomRange(C.EVENT_NEXT_MIN_SEC, C.EVENT_NEXT_MAX_SEC);
        return { ok: false, id: caughtId, title: '', reward: 0, buffActivated: null };
      }

      recordEventCaught(state);

      if (ev.effect && ev.effect.instantCash) {
        const branchMult = config.getBranchConfig(state && state.branchIndex ? state.branchIndex : 0).mult;
        const baseAutoIPS =
          stats && Number.isFinite(stats.baseAutoIPS)
            ? stats.baseAutoIPS
            : state
              ? economy.getDerivedStats(state, null).baseAutoIPS
              : 0;
        const reward = Math.round(
          Math.max((ev.effect.minBase || 120) * branchMult, baseAutoIPS * (ev.effect.autoSeconds || 45))
        );
        if (state) {
          state.cash = economy.safeAdd(state.cash, reward);
          state.runEarned = economy.safeAdd(state.runEarned, reward);
          state.lifetimeEarned = economy.safeAdd(state.lifetimeEarned, reward);
        }
        if (!buff) {
          nextSpawnTimer = randomRange(C.EVENT_NEXT_MIN_SEC, C.EVENT_NEXT_MAX_SEC);
        }
        return { ok: true, id: caughtId, title: ev.title, reward, buffActivated: null };
      }

      if (ev.buffDuration > 0) {
        buff = makeBuff(ev);
        return { ok: true, id: caughtId, title: ev.title, reward: 0, buffActivated: { ...buff } };
      }

      if (!buff) {
        nextSpawnTimer = randomRange(C.EVENT_NEXT_MIN_SEC, C.EVENT_NEXT_MAX_SEC);
      }
      return { ok: true, id: caughtId, title: ev.title, reward: 0, buffActivated: null };
    }

    function getActiveState() {
      return {
        sprite: sprite ? { ...sprite } : null,
        buff: buff ? { ...buff } : null,
      };
    }

    function clear() {
      sprite = null;
      buff = null;
      lastEventId = null;
      nextSpawnTimer = randomRange(C.EVENT_FIRST_MIN_SEC, C.EVENT_FIRST_MAX_SEC);
    }

    return Object.freeze({
      tick,
      forceSpawn,
      catchActiveSprite,
      getActiveState,
      clear,
    });
  }

  Firin.events = Object.freeze({
    createEventController,
  });
})();
