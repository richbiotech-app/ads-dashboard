/* v2-comma.js — 9 ธ.ค. 69 · ใส่ลูกน้ำในช่องยอดเก่า/ยอดใหม่ (แสดงผลเท่านั้น · ตอนบันทึกตัดลูกน้ำออก) */
(function () {
  var SEL = '.v2d-planrow input, input[data-field="old"], input[data-field="new"]';
  function isNum(v) { return /^\s*[\d,]+\s*$/.test(String(v || '')); }
  function fmt(v) { if (!isNum(v)) return v; var d = String(v).replace(/[^0-9]/g, ''); return d ? Number(d).toLocaleString('en-US') : ''; }
  function match(el) { return el && el.tagName === 'INPUT' && el.matches && el.matches(SEL); }
  function paint() { document.querySelectorAll(SEL).forEach(function (el) { if (el === document.activeElement) return; var f = fmt(el.value); if (f !== el.value) el.value = f; }); }
  document.addEventListener('input', function (e) {
    var el = e.target; if (!match(el) || !isNum(el.value)) return;
    var pos = el.selectionStart || 0, nb = el.value.slice(0, pos).replace(/[^0-9]/g, '').length, f = fmt(el.value);
    if (f === el.value) return; el.value = f; var p = 0, k = 0; while (p < f.length && k < nb) { if (f[p] !== ',') k++; p++; }
    try { el.setSelectionRange(p, p); } catch (x) {}
  }, true);
  /* ก่อน onchange ของช่องทำงาน → ตัดลูกน้ำ ให้ระบบบันทึกเป็นตัวเลขล้วนเหมือนเดิม แล้วค่อยใส่ลูกน้ำกลับ */
  document.addEventListener('change', function (e) { var el = e.target; if (!match(el) || !isNum(el.value)) return; el.value = el.value.replace(/[^0-9]/g, ''); setTimeout(function () { if (document.body.contains(el)) el.value = fmt(el.value); }, 0); }, true);
  document.addEventListener('focusout', function (e) { var el = e.target; if (match(el)) setTimeout(function () { if (el !== document.activeElement) el.value = fmt(el.value); }, 0); }, true);
  var q = 0; function sched() { if (q) return; q = requestAnimationFrame(function () { q = 0; paint(); }); }
  function start() { paint(); new MutationObserver(sched).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
