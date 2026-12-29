(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  function formatMoney(amount, opts) {
    const n = Number.isFinite(amount) ? amount : 0;
    const rounded = Math.round(n);
    const abs = Math.abs(rounded);
    const sign = rounded < 0 ? '-' : '';
    const space = opts && opts.plus && rounded > 0 ? '+' : '';
    return space + sign + abs.toLocaleString('tr-TR') + '₺';
  }

  function formatClock(dayTimeSec) {
    const cfg = Firin.config;
    const total = cfg ? cfg.DAY_DURATION_SEC : 180;
    const startHour = cfg ? cfg.START_HOUR : 20;
    const totalHours = cfg ? cfg.TOTAL_HOURS : 10;

    const clamped = Math.max(0, Math.min(total, Number(dayTimeSec) || 0));
    const totalMinutes = Math.floor((clamped / total) * totalHours * 60);
    const hh = (startHour + Math.floor(totalMinutes / 60)) % 24;
    const mm = totalMinutes % 60;
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  function formatStars(rep) {
    const val = Number.isFinite(rep) ? Math.max(1, Math.min(5, rep)) : 3.0;
    return val.toFixed(1).replace('.', ',');
  }

  function formatSeconds(sec) {
    const s = Math.max(0, Math.ceil(Number(sec) || 0));
    return s + ' sn';
  }

  function formatPercent(ratio) {
    const pct = Math.round((Number(ratio) || 0) * 100);
    return (pct > 0 ? '+' : '') + pct + '%';
  }

  Firin.format = Object.freeze({
    formatMoney,
    formatClock,
    formatStars,
    formatSeconds,
    formatPercent,
  });
})();
