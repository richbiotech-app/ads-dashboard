/* v2-budlog.js — ประวัติการแก้ไข: รวมประวัติของทุกคนจากเซิร์ฟเวอร์ (ไม่ใช่แค่เครื่องนี้)
   v2 (7 ธ.ค. 69): เซิร์ฟเวอร์เก็บแยกรายวัน 90 วัน · เลือกช่วงวันที่ได้ (ค่าเริ่มต้น 7 วันล่าสุด) */
(function () {
  var W = 'https://richbiotech-fb-proxy.ads02.workers.dev/_camplog?kind=bud';
  var SRV = null, LOADING = false, LAST = 0, KEY = '', MAXROWS = 5000;
  var localGet = window._rbLogGet;
  if (typeof localGet !== 'function') return;

  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addD(s, k) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + k); return ymd(d); }
  var R = { from: addD(ymd(new Date()), -6), to: ymd(new Date()) };
  function minDay() { return addD(ymd(new Date()), -89); }

  function conv(x) {
    var act = String(x.action || ''), i = act.indexOf(':');
    var type = i >= 0 ? act.slice(0, i) : act, sub = i >= 0 ? act.slice(i + 1) : '';
    var e = { ts: x.ts, date: x.date, time: x.time, user: x.actor || 'Unknown', account: x.campaignId || '', campaign: x.campaignName || '', type: type, _srv: 1 };
    if (type === 'budget') {
      var o = Number(x.oldValue), n = Number(x.newValue);
      e.budType = sub === 'auto' ? 'อัตโนมัติ · วัน' : (sub || 'วัน');
      e.oldVal = isNaN(o) ? x.oldValue : o; e.newVal = isNaN(n) ? x.newValue : n;
      e.diff = (isNaN(o) || isNaN(n)) ? 0 : n - o; e.isUp = e.diff > 0;
    } else if (type === 'date' && sub === 'auto') { e.oldVal = 'ต่อวันอัตโนมัติ (เที่ยงคืน)'; e.newVal = 'งบ ฿' + Number(x.newValue || 0).toLocaleString('th-TH') + (String(x.oldValue) === String(x.newValue) ? ' เท่าเดิม' : ' (เดิม ฿' + Number(x.oldValue || 0).toLocaleString('th-TH') + ')'); }
    else { e.oldVal = x.oldValue; e.newVal = x.newValue; }
    return e;
  }
  function same(a, b) {
    return a.account === b.account && a.campaign === b.campaign && a.type === b.type &&
      String(a.oldVal) === String(b.oldVal) && String(a.newVal) === String(b.newVal) && Math.abs((a.ts || 0) - (b.ts || 0)) < 180000;
  }
  function inRange(e) { if (!e.ts) return true; var d = ymd(new Date(e.ts)); return d >= R.from && d <= R.to; }
  function merged() {
    var loc = []; try { loc = (localGet() || []).filter(inRange); } catch (e) {}
    if (!SRV) return loc;
    var out = SRV.slice();
    loc.forEach(function (l) { if (!out.some(function (s) { return same(s, l); })) out.push(l); });
    out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    return out;
  }
  function rerender() {
    var el = document.getElementById('budgetLogView');
    if (el && el.offsetParent !== null && typeof window._renderBudgetLog === 'function') window._renderBudgetLog(el);
  }
  function load(force) {
    var key = R.from + '|' + R.to;
    if (LOADING || (!force && SRV && key === KEY && Date.now() - LAST < 60000)) return;
    LOADING = true; var want = key;
    fetch(W + '&from=' + R.from + '&to=' + R.to, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      LOADING = false;
      if (want !== R.from + '|' + R.to) { load(true); return; }
      SRV = (j.log || []).map(conv); LAST = Date.now(); KEY = want; rerender();
    }).catch(function () { LOADING = false; });
  }
  window._rbLogGet = function () { load(false); return merged(); };
  window._budLogRange = function (from, to) {
    var mn = minDay(), td = ymd(new Date());
    if (from) R.from = from < mn ? mn : from; if (to) R.to = to > td ? td : to;
    if (R.from > R.to) { var x = R.from; R.from = R.to; R.to = x; }
    SRV = null; load(true); rerender();
  };
  window._budLogDays = function (n) { window._budLogRange(addD(ymd(new Date()), -(n - 1)), ymd(new Date())); };

  // ตัวกรอง "ผู้แก้ไข" + ช่วงวันที่ + หมายเหตุว่าเป็นของทุกคน
  var origRender = window._renderBudgetLog;
  if (typeof origRender === 'function') {
    window._renderBudgetLog = function (el) {
      var fu = el._filterUser || '', fa = el._filterAcc || '', ft = el._filterType || '';
      var g = window._rbLogGet, all = g(), total = 0;
      window._rbLogGet = function () {
        var list = all.filter(function (e) { return (!fu || e.user === fu) && (!fa || e.account === fa) && (!ft || e.type === ft); });
        total = list.length; return list.slice(0, MAXROWS);
      };
      try { origRender(el); } finally { window._rbLogGet = g; }
      try {
        var users = []; all.forEach(function (e) { if (users.indexOf(e.user) < 0) users.push(e.user); });
        users.sort();
        var acc = el.querySelector('#bl-acc');
        if (acc && !fa) {
          var accs = []; all.forEach(function (e) { if (e.account && accs.indexOf(e.account) < 0) accs.push(e.account); }); accs.sort();
          acc.innerHTML = '<option value="">ทุกบัญชี</option>' + accs.map(function (a) { return '<option value="' + a.replace(/"/g, '&quot;') + '">' + a.replace(/</g, '&lt;') + '</option>'; }).join('');
        }
        if (acc && !el.querySelector('#bl-user')) {
          var s = document.createElement('select'); s.id = 'bl-user'; s.style.cssText = acc.style.cssText;
          s.innerHTML = '<option value="">ทุกคน</option>' + users.map(function (u) { return '<option' + (u === fu ? ' selected' : '') + '>' + u.replace(/</g, '&lt;') + '</option>'; }).join('');
          s.onchange = function () { el._filterUser = this.value; window._renderBudgetLog(el); };
          acc.parentNode.insertBefore(s, acc);
          var bx = document.createElement('span'); bx.id = 'bl-range'; bx.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap';
          var ist = 'border:1px solid #e2e8f0;border-radius:8px;padding:6px 8px;font-family:inherit;font-size:.8rem;color:#334155;background:#fff';
          var cst = 'border:1px solid #e2e8f0;border-radius:999px;padding:5px 10px;font-family:inherit;font-size:.75rem;background:#fff;color:#334155;cursor:pointer';
          var span = Math.round((new Date(R.to) - new Date(R.from)) / 864e5) + 1, td = ymd(new Date());
          bx.innerHTML = '<input type="date" id="bl-from" min="' + minDay() + '" max="' + td + '" value="' + R.from + '" style="' + ist + '"> – <input type="date" id="bl-to" min="' + minDay() + '" max="' + td + '" value="' + R.to + '" style="' + ist + '">' +
            [1, 7, 30, 90].map(function (n) { var on = R.to === td && span === n; return '<button data-n="' + n + '" style="' + cst + (on ? ';background:#1E3A8A;color:#fff;border-color:#1E3A8A' : '') + '">' + (n === 1 ? 'วันนี้' : n + ' วัน') + '</button>'; }).join('');
          s.parentNode.insertBefore(bx, s);
          bx.querySelector('#bl-from').onchange = function () { window._budLogRange(this.value, null); };
          bx.querySelector('#bl-to').onchange = function () { window._budLogRange(null, this.value); };
          Array.prototype.forEach.call(bx.querySelectorAll('button[data-n]'), function (b) { b.onclick = function () { window._budLogDays(+b.getAttribute('data-n')); }; });
        }
        var sub = el.querySelector('div[style*="margin-top:2px"]');
        if (sub) sub.textContent = 'บันทึกทุกครั้งที่ปรับงบ / ปรับวันที่แคมเปญ · รวมของทุกคน · เก็บย้อนหลัง 90 วัน' + (SRV ? ' · ' + total.toLocaleString('th-TH') + ' รายการ' + (total > MAXROWS ? ' (แสดง ' + MAXROWS.toLocaleString('th-TH') + ' ล่าสุด — เลือกบัญชี/ผู้แก้ไขเพื่อดูเพิ่ม)' : '') : ' (กำลังโหลด…)');
      } catch (e) {}
    };
  }
  load(true);
})();
