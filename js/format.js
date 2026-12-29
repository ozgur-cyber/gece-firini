(() => {
  'use strict';

  const Firin = (window.Firin = window.Firin || {});

  const TIERS = Object.freeze([
    Object.freeze({ div: 1e3, suf: 'K' }),
    Object.freeze({ div: 1e6, suf: ' Mn' }),
    Object.freeze({ div: 1e9, suf: ' Mr' }),
    Object.freeze({ div: 1e12, suf: ' Tr' }),
    Object.freeze({ div: 1e15, suf: ' Kt' }),
  ]);

  function formatTrInt(intVal) {
    const s = Math.floor(intVal).toString();
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const rem = s.length - i;
      if (i > 0 && rem % 3 === 0) out += '.';
      out += s[i];
    }
    return out;
  }

  function formatScientific(absVal) {
    return absVal.toExponential(1).replace('e+', 'e').replace('.', ',');
  }

  function formatNumber(n, opts) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return '0';
    const compact = Boolean(opts && opts.compact);
    const abs = Math.abs(n);
    if (abs < 1) return '0';
    const sign = n < 0 ? '-' : '';

    if (abs < 1000) {
      return sign + Math.floor(abs).toString();
    }
    if (abs < (compact ? 1e5 : 1e6)) {
      return sign + formatTrInt(abs);
    }
    if (abs >= 1e18) {
      return sign + formatScientific(abs);
    }

    let idx = 0;
    while (idx < TIERS.length - 1 && abs >= TIERS[idx + 1].div) {
      idx++;
    }

    let val = abs / TIERS[idx].div;
    let decimals = val >= 100 ? 0 : 1;
    let rounded = Number(val.toFixed(decimals));

    if (rounded >= 1000) {
      if (idx < TIERS.length - 1) {
        idx++;
        val = abs / TIERS[idx].div;
        decimals = val >= 100 ? 0 : 1;
        rounded = Number(val.toFixed(decimals));
      } else {
        return sign + formatScientific(abs);
      }
    }

    const str = rounded.toFixed(decimals).replace('.', ',').replace(/,0$/, '');
    return sign + str + TIERS[idx].suf;
  }

  function formatMoney(n, opts) {
    return formatNumber(n, opts) + '₺';
  }

  function formatDuration(sec) {
    const s = typeof sec === 'number' && Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
    if (s < 60) return s + ' sn';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' dk';
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return remM > 0 ? h + ' sa ' + remM + ' dk' : h + ' sa';
  }

  function getLocalDateKey(date) {
    const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  Firin.format = Object.freeze({
    formatNumber,
    formatMoney,
    formatDuration,
    getLocalDateKey,
  });
})();
