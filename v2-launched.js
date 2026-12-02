/* v2-launched.js — สรุปแอดที่ยิง (แยกตามคนยิง = ผู้ดูแลเพจ) · Claude 2 ธ.ค. 2569
   วันที่ยิง = วันที่ตัวสุดท้ายในชื่อแคมเปญ (เช่น "20/11/69 รุมยิง 25/11/69" → 25/11/69) · ไม่มี → วันที่เริ่มของแคมเปญ → วันแรกที่ใช้เงิน
   คนยิง = ผู้ดูแลของเพจที่บัญชีอยู่ (FB_HIERARCHY pages[].manager + ย้ายเพจ _fbAcctMoveMap) */
(function () {
  if (window.launchedV2) return;
  var PEOPLE = ['MOS', 'DOM', 'JAM', 'NUNE', 'TER', 'BALL'];
  var MIN_PRICE = { 'เจ้าขุน': 350, 'Heavenplus+': 199, 'Olymplus': 199, 'JUDO': 538, 'THE LORD': 199, 'Dragon Blood': 290, 'ขุนแผน': 199, 'OlymplusMax': 249, 'LIV CARE': 350, 'BLING&SYN': 249, 'Sopink': 199, 'Wolf': 199 };
  var S = { who: '', prod: '', page: '', range: '7', mode: 'all', sort: 'date', show: 200, idx: null, idxKey: '' };
  try { var sv = JSON.parse(localStorage.getItem('rb_launched_v1') || '{}'); ['who', 'range', 'mode'].forEach(function (k) { if (sv[k] != null) S[k] = sv[k]; }); } catch (e) {}
  function keep() { try { localStorage.setItem('rb_launched_v1', JSON.stringify({ who: S.who, range: S.range, mode: S.mode })); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jsq(s) { return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addD(s, k) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + k); return ymd(d); }
  function today() { return ymd(new Date()); }
  function thd(s) { return s ? Number(s.slice(8, 10)) + '/' + Number(s.slice(5, 7)) + '/' + String(Number(s.slice(0, 4)) + 543).slice(2) : '-'; }

  /* บัญชี → สินค้า/เพจ/ผู้ดูแล */
  function accMap() {
    var o = {}, mv = window._fbAcctMoveMap || {}, pgOwner = {};
    (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { pgOwner[p.product + '|' + pg.name] = pg.manager || ''; }); });
    (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) {
      var m = mv[ac.displayName], pr = (m && m.product) || p.product, pn = (m && m.page) || pg.name;
      (ac.adAccounts || []).forEach(function (a) { if (!o[a]) o[a] = { prod: pr, page: pn, who: pgOwner[pr + '|' + pn] || '' }; });
    }); }); });
    return o;
  }
  /* วันที่ยิงจากชื่อแคมเปญ: วันที่ตัวสุดท้าย d/m/yy (พ.ศ.) */
  function nameDate(n) {
    var re = /(\d{1,2})\/(\d{1,2})\/(\d{2})(?!\d)/g, m, last = null;
    while ((m = re.exec(n))) { last = m; }
    if (!last) return '';
    var d = +last[1], mo = +last[2], y = 2500 + +last[3] - 543;
    if (d < 1 || d > 31 || mo < 1 || mo > 12) return '';
    return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
  }
  function build() {
    var dm = window.fbDataMap || {}, key = Object.keys(dm).length + ':' + Object.keys(dm).reduce(function (s, k) { return s + (dm[k] || []).length; }, 0);
    if (S.idx && S.idxKey === key) return S.idx;
    var am = accMap(), cm = window.fbCampaignsMap || {}, out = {};
    Object.keys(dm).forEach(function (acc) {
      var info = am[acc] || { prod: '', page: '', who: '' };
      (dm[acc] || []).forEach(function (r) {
        var k = acc + '|' + r.campaign, c = out[k];
        if (!c) { c = out[k] = { acc: acc, n: r.campaign, prod: info.prod, page: info.page, who: info.who, days: {}, first: r.date }; }
        var d = c.days[r.date] || (c.days[r.date] = { s: 0, rev: 0, buy: 0, chat: 0 });
        d.s += +r.spend || 0; d.rev += +r.revenue || 0; d.buy += +r.purchases || 0; d.chat += +r.conversations || 0;
        if (r.date < c.first) c.first = r.date;
      });
    });
    var L = Object.keys(out).map(function (k) {
      var c = out[k], ci = (cm[c.acc] || {})[c.n] || {}, st = ci.start_time ? String(ci.start_time).slice(0, 10) : '';
      c.launch = nameDate(c.n) || st || c.first; c.src = nameDate(c.n) ? 'name' : st ? 'start' : 'spend';
      c.status = ci.status || ''; return c;
    });
    S.idx = L; S.idxKey = key; return L;
  }
  function sumC(c, upto) {
    var a = { s: 0, rev: 0, buy: 0, chat: 0 };
    Object.keys(c.days).forEach(function (d) { if (upto && d > upto) return; if (d < c.launch && c.src === 'name') { /* ใช้เงินก่อนวันในชื่อ = ชื่อเก่า → นับด้วย */ } var x = c.days[d]; a.s += x.s; a.rev += x.rev; a.buy += x.buy; a.chat += x.chat; });
    return a;
  }
  function rangeFrom() { var t = today(); if (S.range === 'month') return t.slice(0, 8) + '01'; return addD(t, -(+S.range - 1)); }
  function rows() {
    var from = rangeFrom(), to = today();
    return build().filter(function (c) {
      if (c.launch < from || c.launch > to) return false;
      if (S.who === '-') { if (c.who) return false; } else if (S.who && c.who !== S.who) return false;
      if (S.prod && c.prod !== S.prod) return false;
      if (S.page && c.page !== S.page) return false;
      return true;
    }).map(function (c) {
      var a = sumC(c, S.mode === '3' ? addD(c.launch, 2) : '');
      return { c: c, a: a, roas: a.s ? a.rev / a.s : 0, cpb: a.buy ? a.s / a.buy : 0, cpc: a.chat ? a.s / a.chat : 0 };
    }).filter(function (x) { return x.a.s > 0 || x.c.status === 'ACTIVE'; });
  }
  function hit(x) { return x.roas >= 2 && x.a.buy >= 2; }
  function fake(x) { var mp = MIN_PRICE[x.c.prod]; return mp && x.a.buy >= 2 && x.a.rev / x.a.buy < mp * 0.8; }
  function tone(r, s) { if (!s) return ''; return r >= 2 ? 'g' : r >= 1.4 ? 'y' : 'r'; }

  function render() {
    var el = document.getElementById('lnInner'); if (!el) return;
    if (!window.fbDataMap || !Object.keys(window.fbDataMap).length) { el.innerHTML = '<div class="ln-wrap"><h1>สรุปแอดที่ยิง</h1><div class="ln-card">กำลังโหลดข้อมูล Facebook…</div></div>'; setTimeout(render, 1500); return; }
    var all = rows(), prods = [];
    (window.FB_HIERARCHY || []).forEach(function (p) { if (prods.indexOf(p.product) < 0) prods.push(p.product); });
    var pages = []; if (S.prod) (window.FB_HIERARCHY || []).forEach(function (p) { if (p.product === S.prod) (p.pages || []).forEach(function (pg) { if (pages.indexOf(pg.name) < 0) pages.push(pg.name); }); });
    var h = '<div class="ln-wrap"><div class="ln-head"><div><h1>สรุปแอดที่ยิง</h1><div class="ln-sub">แคมเปญที่ยิงใหม่ตามวันที่ในชื่อแคมเปญ (เช่น "รุมยิง 25/11/69" = ยิงวันที่ 25/11/69) · คนยิง = ผู้ดูแลของเพจ · ยอดจาก Facebook ไม่ต้องคีย์เอง</div></div></div>';
    /* คน */
    h += '<div class="ln-chips">' + [['', 'ทุกคน']].concat(PEOPLE.map(function (p) { return [p, p]; })).concat([['-', 'ไม่ระบุ']]).map(function (p) { return '<button class="' + (S.who === p[0] ? 'on' : '') + '" onclick="launchedV2.set(\'who\',\'' + p[0] + '\')">' + esc(p[1]) + '</button>'; }).join('') + '</div>';
    h += '<div class="ln-bar"><label>สินค้า<select onchange="launchedV2.set(\'prod\',this.value)"><option value="">ทุกสินค้า</option>' + prods.map(function (p) { return '<option' + (p === S.prod ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>' +
      '<label>เพจ<select onchange="launchedV2.set(\'page\',this.value)"' + (S.prod ? '' : ' disabled') + '><option value="">ทุกเพจ</option>' + pages.map(function (p) { return '<option' + (p === S.page ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>' +
      '<label>ยิงช่วง<select onchange="launchedV2.set(\'range\',this.value)">' + [['1', 'วันนี้'], ['3', '3 วัน'], ['7', '7 วัน'], ['14', '14 วัน'], ['30', '30 วัน'], ['month', 'เดือนนี้']].map(function (o) { return '<option value="' + o[0] + '"' + (S.range === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>นับผล<select onchange="launchedV2.set(\'mode\',this.value)"><option value="all"' + (S.mode === 'all' ? ' selected' : '') + '>ทั้งหมดถึงวันนี้</option><option value="3"' + (S.mode === '3' ? ' selected' : '') + '>3 วันแรกหลังยิง</option></select></label></div>';
    /* สรุปต่อคน */
    var by = {}; all.forEach(function (x) { var w = x.c.who || '-'; var b = by[w] || (by[w] = { n: 0, hit: 0, s: 0, rev: 0, buy: 0, chat: 0, active: 0 }); b.n++; if (hit(x)) b.hit++; if (x.c.status === 'ACTIVE') b.active++; b.s += x.a.s; b.rev += x.a.rev; b.buy += x.a.buy; b.chat += x.a.chat; });
    var whoList = PEOPLE.concat(['-']).filter(function (w) { return by[w] && (!S.who || S.who === w); });
    h += '<div class="ln-cards">' + (whoList.length ? whoList.map(function (w) { var b = by[w], r = b.s ? b.rev / b.s : 0; return '<div class="ln-pc' + (S.who === w ? ' on' : '') + '" onclick="launchedV2.set(\'who\',\'' + w + '\')"><div class="ln-pn">' + (w === '-' ? 'ไม่ระบุ' : w) + '</div><div class="ln-big">' + b.n + ' <small>ตัว</small></div><div class="ln-sub">ติด ' + b.hit + ' ตัว (ROAS ≥ 2) · ยังวิ่ง ' + b.active + '</div><div class="ln-row"><span>ใช้ ฿' + fmt(b.s) + '</span><span class="ln-r ' + tone(r, b.s) + '">ROAS ' + (b.s ? r.toFixed(2) : '–') + '</span></div><div class="ln-sub">ทัก ' + fmt(b.chat) + (b.chat ? ' (฿' + fmt(b.s / b.chat) + '/ทัก)' : '') + ' · ซื้อ ' + fmt(b.buy) + (b.buy ? ' (฿' + fmt(b.s / b.buy) + '/ซื้อ)' : '') + '</div></div>'; }).join('') : '<div class="ln-card ln-empty">ไม่มีแคมเปญที่ยิงในช่วงนี้</div>') + '</div>';
    /* ตาราง */
    var srt = all.slice().sort(function (a, b) {
      if (S.sort === 'spend') return b.a.s - a.a.s; if (S.sort === 'roas') return b.roas - a.roas;
      return a.c.launch < b.c.launch ? 1 : a.c.launch > b.c.launch ? -1 : b.a.s - a.a.s;
    });
    var th = function (k, t) { return '<th class="n"><button class="ln-sort' + (S.sort === k ? ' on' : '') + '" onclick="launchedV2.set(\'sort\',\'' + k + '\')">' + t + '</button></th>'; };
    h += '<div class="ln-card"><div class="ln-tt"><b>แคมเปญที่ยิง (' + srt.length + ')</b><span class="ln-sub">' + (S.mode === '3' ? 'ผลเฉพาะ 3 วันแรกหลังวันที่ยิง' : 'ผลรวมตั้งแต่ยิงถึงวันนี้') + ' · ข้อมูลย้อนหลังสูงสุด 90 วัน</span></div><div class="ln-tw"><table class="ln-tb"><thead><tr><th><button class="ln-sort' + (S.sort === 'date' ? ' on' : '') + '" onclick="launchedV2.set(\'sort\',\'date\')">วันที่ยิง</button></th><th>คนยิง</th><th>แคมเปญ</th>' + th('spend', 'ใช้') + '<th class="n">ทัก</th><th class="n">฿/ทัก</th><th class="n">ซื้อ</th><th class="n">฿/ซื้อ</th>' + th('roas', 'ROAS') + '<th>สถานะ</th></tr></thead><tbody>' +
      srt.slice(0, S.show).map(function (x) {
        var c = x.c, fk = fake(x);
        return '<tr><td class="nw">' + thd(c.launch) + (c.src !== 'name' ? '<div class="ln-sub" title="ชื่อแคมเปญไม่มีวันที่">' + (c.src === 'start' ? 'วันเริ่ม' : 'วันแรกที่ใช้เงิน') + '</div>' : '') + '</td><td><b>' + esc(c.who || '–') + '</b></td><td><div class="ln-cn" title="' + esc(c.n) + '">' + esc(c.n) + '</div><div class="ln-sub">' + esc(c.prod) + ' · ' + esc(c.page) + ' · ' + esc(c.acc) + '</div></td>' +
          '<td class="n">฿' + fmt(x.a.s) + '</td><td class="n">' + fmt(x.a.chat) + '</td><td class="n">' + (x.a.chat ? '฿' + fmt(x.cpc) : '–') + '</td><td class="n">' + fmt(x.a.buy) + '</td><td class="n">' + (x.a.buy ? '฿' + fmt(x.cpb) + (fk ? ' <span title="ยอดขายเฉลี่ยต่อการซื้อต่ำกว่าราคาโปรถูกสุด — จำนวนซื้ออาจไม่จริง">⚠️</span>' : '') : '–') + '</td><td class="n"><span class="ln-r ' + tone(x.roas, x.a.s) + '">' + (x.a.s ? x.roas.toFixed(2) : '–') + '</span></td><td>' + (c.status === 'ACTIVE' ? '<span class="ln-st on">วิ่งอยู่</span>' : c.status ? '<span class="ln-st">ปิด</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (srt.length > S.show ? '<button class="ln-more" onclick="launchedV2.more()">แสดงเพิ่ม (' + (srt.length - S.show) + ')</button>' : '') + '</div>';
    h += '<div class="ln-sub">ติด = ROAS ≥ 2 และซื้อ ≥ 2 · ⚠️ = ยอดขายเฉลี่ยต่อการซื้อต่ำกว่าราคาโปรถูกสุด (ซื้ออาจไม่จริง) · เพจที่ยังไม่ระบุผู้ดูแล ตั้งได้ที่หน้า Facebook Ads → สินค้า → เพจ</div></div>';
    el.innerHTML = h;
  }
  window.launchedV2 = {
    set: function (k, v) { S[k] = (k === 'who' && S.who === v && v) ? '' : v; if (k === 'prod') S.page = ''; S.show = 200; keep(); render(); },
    more: function () { S.show += 200; render(); },
    open: open
  };
  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (v) { v.style.display = 'none'; });
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('lnView'); if (v) v.style.display = '';
    var it = el || document.getElementById('sb-launched'); if (it) it.classList.add('active');
    window.scrollTo(0, 0); render();
  }
  function place(item) { var a = document.getElementById('sb-autobid') || document.getElementById('sb-alert'); if (a && a.nextSibling !== item) a.parentNode.insertBefore(item, a.nextSibling); }
  function install() {
    var anchor = document.getElementById('sb-alert'), wrap = document.querySelector('.content-wrap');
    if (!anchor || !wrap) { if ((install.n = (install.n || 0) + 1) < 40) setTimeout(install, 500); return; }
    if (document.getElementById('sb-launched')) return;
    var item = document.createElement('div'); item.className = 'sb-item'; item.id = 'sb-launched';
    item.innerHTML = '<span class="sb-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg></span><span>สรุปแอดที่ยิง</span>';
    item.onclick = function () { open(item); };
    place(item); var n = 0, iv = setInterval(function () { place(item); if (++n > 30) clearInterval(iv); }, 1000);
    var view = document.createElement('div'); view.id = 'lnView'; view.style.display = 'none'; view.innerHTML = '<div id="lnInner"></div>'; wrap.appendChild(view);
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.sb-item'); if (t && t.id !== 'sb-launched') { var v = document.getElementById('lnView'); if (v) v.style.display = 'none'; } }, true);
  }
  var css = document.createElement('style');
  css.textContent = [
    '.ln-wrap{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A;background:#F5F6FA;padding:24px 28px 64px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:14px}',
    '.ln-wrap *{box-sizing:border-box}.ln-wrap h1{margin:0;font-size:26px}.ln-sub{font-size:12px;color:#64748B}.ln-head .ln-sub{font-size:13px;margin-top:4px;max-width:820px}',
    '.ln-chips{display:flex;flex-wrap:wrap;gap:6px}.ln-chips button{font-family:inherit;font-size:13px;font-weight:600;border:1px solid #CBD5E1;background:#fff;border-radius:999px;padding:6px 14px;cursor:pointer}.ln-chips button.on{background:#1877F2;color:#fff;border-color:#1877F2}',
    '.ln-bar{display:flex;flex-wrap:wrap;gap:10px 14px}.ln-bar label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;font-weight:600}.ln-bar select{font-family:inherit;font-size:13px;border:1px solid #CBD5E1;border-radius:8px;padding:6px 8px;background:#fff;min-width:150px}',
    '.ln-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}.ln-pc{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:12px 14px;cursor:pointer;display:flex;flex-direction:column;gap:4px}.ln-pc.on{border-color:#1877F2;box-shadow:0 0 0 1px #1877F2}',
    '.ln-pn{font-weight:700;font-size:14px;color:#1E3A8A}.ln-big{font-size:24px;font-weight:700}.ln-big small{font-size:13px;color:#64748B;font-weight:500}.ln-row{display:flex;justify-content:space-between;font-size:13px;font-weight:600}',
    '.ln-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:14px 16px}.ln-empty{color:#64748B;text-align:center}.ln-tt{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin-bottom:8px}',
    '.ln-tw{overflow-x:auto}.ln-tb{width:100%;border-collapse:collapse;font-size:12.5px}.ln-tb th{text-align:left;color:#64748B;font-weight:600;padding:6px 8px;border-bottom:1px solid #E5E7EB;white-space:nowrap}.ln-tb td{padding:6px 8px;border-bottom:1px solid #F1F5F9;vertical-align:top}.ln-tb .n{text-align:right;white-space:nowrap}.ln-tb .nw{white-space:nowrap}',
    '.ln-cn{max-width:460px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ln-sort{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}.ln-sort.on{color:#1877F2;text-decoration:underline}',
    '.ln-r{display:inline-block;border-radius:6px;padding:1px 6px;font-weight:700}.ln-r.g{background:#DCFCE7;color:#166534}.ln-r.y{background:#FEF3C7;color:#92400E}.ln-r.r{background:#FEE2E2;color:#991B1B}',
    '.ln-st{font-size:11.5px;border-radius:999px;padding:1px 8px;background:#F1F5F9;color:#64748B}.ln-st.on{background:#DCFCE7;color:#166534}',
    '.ln-more{margin-top:10px;font-family:inherit;border:1px solid #1877F2;color:#1877F2;background:#fff;border-radius:8px;padding:6px 14px;cursor:pointer}',
    '@media(max-width:720px){.ln-wrap{padding:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
