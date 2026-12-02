/* v2-launched.js — สรุปแอดที่ยิง (แยกตามคนยิง = ผู้ดูแลเพจ) · Claude 2 ธ.ค. 2569
   วันที่ยิง = วันที่ตัวสุดท้ายในชื่อแคมเปญ (เช่น "20/11/69 รุมยิง 25/11/69" → 25/11/69) · ไม่มี → วันที่เริ่มของแคมเปญ → วันแรกที่ใช้เงิน
   คนยิง = ผู้ดูแลของเพจที่บัญชีอยู่ (FB_HIERARCHY pages[].manager + ย้ายเพจ _fbAcctMoveMap) */
(function () {
  if (window.launchedV2) return;
  var PEOPLE = ['MOS', 'DOM', 'JAM', 'NUNE', 'TER', 'BALL'];
  var MIN_PRICE = { 'เจ้าขุน': 350, 'Heavenplus+': 199, 'Olymplus': 199, 'JUDO': 538, 'THE LORD': 199, 'Dragon Blood': 290, 'ขุนแผน': 199, 'OlymplusMax': 249, 'LIV CARE': 350, 'BLING&SYN': 249, 'Sopink': 199, 'Wolf': 199 };
  var S = { who: '', prod: '', page: '', range: '7', mode: 'all', sort: 'date', show: 200, idx: null, idxKey: '', view: 'daily', fold: {} };
  try { var sv = JSON.parse(localStorage.getItem('rb_launched_v1') || '{}'); ['who', 'range', 'mode', 'view'].forEach(function (k) { if (sv[k] != null) S[k] = sv[k]; }); } catch (e) {}
  function keep() { try { localStorage.setItem('rb_launched_v1', JSON.stringify({ who: S.who, range: S.range, mode: S.mode, view: S.view })); } catch (e) {} }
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
        var d = c.days[r.date] || (c.days[r.date] = { s: 0, rev: 0, buy: 0, chat: 0, clk: 0 });
        d.clk += +r.clicks || 0; d.s += +r.spend || 0; d.rev += +r.revenue || 0; d.buy += +r.purchases || 0; d.chat += +r.conversations || 0;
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
  function rangeFrom() { var t = today(), r = String(S.range); if (r.indexOf('d:') === 0) return r.slice(2); if (r.indexOf('m:') === 0) return r.slice(2) + '-01'; if (r === 'month') return t.slice(0, 8) + '01'; return addD(t, -(+r - 1)); }
  function rangeTo() { var r = String(S.range); if (r.indexOf('d:') === 0) return r.slice(2); if (r.indexOf('m:') === 0) return addD(addD(r.slice(2) + '-01', 32).slice(0, 8) + '01', -1); return today(); }
  function rangeOpts() {
    var t = today(), o = [['1', 'วันนี้'], ['3', '3 วัน'], ['7', '7 วัน'], ['14', '14 วัน'], ['30', '30 วัน'], ['month', 'เดือนนี้']], ms = [], ds = [];
    for (var i = 0; i < 90; i++) { var d = addD(t, -i); ds.push(['d:' + d, thd(d) + (i === 0 ? ' (วันนี้)' : i === 1 ? ' (เมื่อวาน)' : '')]); if (ms.indexOf(d.slice(0, 7)) < 0) ms.push(d.slice(0, 7)); }
    var MN = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    var opt = function (v) { return '<option value="' + v[0] + '"' + (String(S.range) === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; };
    return '<optgroup label="ช่วง">' + o.map(opt).join('') + '</optgroup><optgroup label="ทั้งเดือน">' + ms.map(function (m) { return opt(['m:' + m, 'ทั้งเดือน ' + MN[+m.slice(5, 7) - 1] + ' ' + String(+m.slice(0, 4) + 543).slice(2)]); }).join('') + '</optgroup><optgroup label="เลือกวัน">' + ds.map(opt).join('') + '</optgroup>';
  }
  function rows() {
    var from = rangeFrom(), to = rangeTo();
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
  function dailyRows() {
    var from = rangeFrom(), to = rangeTo(), out = [];
    build().forEach(function (c) {
      if (S.who === '-') { if (c.who) return; } else if (S.who && c.who !== S.who) return;
      if (S.prod && c.prod !== S.prod) return;
      if (S.page && c.page !== S.page) return;
      Object.keys(c.days).forEach(function (d) { if (d < from || d > to) return; var x = c.days[d]; if (!(x.s > 0) && !x.chat && !x.buy) return; out.push({ d: d, c: c, x: x }); });
    });
    return out;
  }
  function budgetNote(d, n) { var N = window._fbNotes || {}, v = (N[d] || {})[n]; return v ? (v.new || v.old || '') : ''; }
  function renderDaily(h) {
    var L = dailyRows(), by = {};
    L.forEach(function (r) { var w = r.c.who || '-', b = by[w] || (by[w] = { camp: {}, s: 0, rev: 0, buy: 0, chat: 0 }); b.camp[r.c.acc + '|' + r.c.n] = 1; b.s += r.x.s; b.rev += r.x.rev; b.buy += r.x.buy; b.chat += r.x.chat; });
    var whoList = PEOPLE.concat(['-']).filter(function (w) { return by[w] && (!S.who || S.who === w); });
    h += '<div class="ln-cards">' + (whoList.length ? whoList.map(function (w) { var b = by[w], r = b.s ? b.rev / b.s : 0; return '<div class="ln-pc' + (S.who === w ? ' on' : '') + '" onclick="launchedV2.set(\'who\',\'' + w + '\')"><div class="ln-pn">' + (w === '-' ? 'ไม่ระบุ' : w) + '</div><div class="ln-big">฿' + fmt(b.s) + ' <small>ค่า ADS</small></div><div class="ln-row"><span>ยอดขาย ฿' + fmt(b.rev) + '</span><span class="ln-r ' + tone(r, b.s) + '">' + (b.rev ? (b.s / b.rev * 100).toFixed(1) + '% ADS' : '–') + '</span></div><div class="ln-sub">' + Object.keys(b.camp).length + ' แคมเปญ · ทัก ' + fmt(b.chat) + ' · ซื้อ ' + fmt(b.buy) + (b.buy ? ' (฿' + fmt(b.s / b.buy) + '/ซื้อ)' : '') + '</div></div>'; }).join('') : '<div class="ln-card ln-empty">ไม่มีข้อมูลในช่วงนี้</div>') + '</div>';
    var days = {}; L.forEach(function (r) { (days[r.d] = days[r.d] || []).push(r); });
    var ds = Object.keys(days).sort().reverse(), shown = 0;
    h += '<div class="ln-card"><div class="ln-tt"><b>บันทึกรายวัน (' + L.length + ' แถว)</b><span class="ln-sub">วันที่ → เพจของคนนั้น (แถวสีเทา = รวมเพจ + บัญชีที่ยิงเพจนี้) → แคมเปญละ 1 แถว · กดแถววันที่เพื่อย่อ/ขยาย</span></div><div class="ln-tw"><table class="ln-tb"><thead><tr><th>วันที่</th><th>คนยิง</th><th>สินค้า / เพจ</th><th>แอดที่ยิง</th><th class="n">คนทัก</th><th class="n">ค่าคลิก</th><th class="n">จำนวนซื้อ</th><th class="n">ต้นทุน/ซื้อ</th><th class="n">%ทัก→ซื้อ</th><th class="n">ยอดขาย</th><th class="n">ค่า ADS</th><th class="n">%ค่า ADS</th><th>บัญชีที่ยิง</th><th>สถานะ</th><th class="n">ยอดยิง</th></tr></thead><tbody>';
    ds.forEach(function (d) {
      if (shown >= S.show) return;
      var rs = days[d].sort(function (a, b) { var ka = (a.c.who || 'zz') + '|' + a.c.page + '|' + a.c.acc + '|' + a.c.n, kb = (b.c.who || 'zz') + '|' + b.c.page + '|' + b.c.acc + '|' + b.c.n; return ka < kb ? -1 : ka > kb ? 1 : 0; }), t = { s: 0, rev: 0, buy: 0, chat: 0, clk: 0 };
      rs.forEach(function (r) { t.s += r.x.s; t.rev += r.x.rev; t.buy += r.x.buy; t.chat += r.x.chat; t.clk += r.x.clk; });
      var fold = !!S.fold[d];
      h += '<tr class="ln-day" onclick="launchedV2.fold(\'' + d + '\')"><td colspan="4"><b>' + (fold ? '▸ ' : '▾ ') + thd(d) + '</b> <span class="ln-sub">' + rs.length + ' แคมเปญ</span></td><td class="n">' + fmt(t.chat) + '</td><td class="n">' + fmt(t.clk) + '</td><td class="n">' + fmt(t.buy) + '</td><td class="n">' + (t.buy ? '฿' + fmt(t.s / t.buy) : '–') + '</td><td class="n">' + (t.chat ? (t.buy / t.chat * 100).toFixed(1) + '%' : '–') + '</td><td class="n">฿' + fmt(t.rev) + '</td><td class="n">฿' + fmt(t.s) + '</td><td class="n">' + (t.rev ? (t.s / t.rev * 100).toFixed(1) + '%' : '–') + '</td><td colspan="3"></td></tr>';
      if (fold) return;
      var pg = {}; rs.forEach(function (r) { var k = (r.c.who || '') + '|' + r.c.page, g = pg[k] || (pg[k] = { acc: [], s: 0, rev: 0, buy: 0, chat: 0 }); if (g.acc.indexOf(r.c.acc) < 0) g.acc.push(r.c.acc); g.s += r.x.s; g.rev += r.x.rev; g.buy += r.x.buy; g.chat += r.x.chat; });
      var lastPg = '', lastAcc = '';
      rs.forEach(function (r) {
        if (shown >= S.show) return; shown++;
        var pk = (r.c.who || '') + '|' + r.c.page;
        if (pk !== lastPg) { var g = pg[pk]; lastPg = pk; lastAcc = ''; h += '<tr class="ln-pg"><td></td><td><b>' + esc(r.c.who || '–') + '</b></td><td colspan="2"><b>' + esc(r.c.page || 'ไม่ทราบเพจ') + '</b> <span class="ln-sub">' + esc(r.c.prod) + ' · ' + g.acc.length + ' บัญชี: ' + esc(g.acc.join(', ')) + '</span></td><td class="n">' + fmt(g.chat) + '</td><td></td><td class="n">' + fmt(g.buy) + '</td><td class="n">' + (g.buy ? '฿' + fmt(g.s / g.buy) : '–') + '</td><td class="n">' + (g.chat ? (g.buy / g.chat * 100).toFixed(1) + '%' : '–') + '</td><td class="n">฿' + fmt(g.rev) + '</td><td class="n">฿' + fmt(g.s) + '</td><td class="n">' + (g.rev ? (g.s / g.rev * 100).toFixed(1) + '%' : '–') + '</td><td colspan="3"></td></tr>'; }
        var newAcc = r.c.acc !== lastAcc; lastAcc = r.c.acc;
        var x = r.x, c = r.c, bn = budgetNote(d, c.n), fk = MIN_PRICE[c.prod] && x.buy >= 2 && x.rev / x.buy < MIN_PRICE[c.prod] * 0.8;
        h += '<tr><td class="nw">' + thd(d) + '</td><td><b>' + esc(c.who || '–') + '</b></td><td class="nw">' + esc(c.prod) + '<div class="ln-sub">' + esc(c.page) + '</div></td><td><div class="ln-cn" title="' + esc(c.n) + '">' + esc(c.n) + '</div></td>' +
          '<td class="n">' + fmt(x.chat) + '</td><td class="n">' + fmt(x.clk) + '</td><td class="n">' + fmt(x.buy) + '</td><td class="n">' + (x.buy ? '฿' + fmt(x.s / x.buy) + (fk ? ' ⚠️' : '') : '–') + '</td><td class="n">' + (x.chat ? (x.buy / x.chat * 100).toFixed(1) + '%' : '–') + '</td><td class="n">฿' + fmt(x.rev) + '</td><td class="n">฿' + fmt(x.s) + '</td><td class="n"><span class="ln-r ' + (x.rev ? (x.s / x.rev <= 0.5 ? 'g' : x.s / x.rev <= 0.7 ? 'y' : 'r') : (x.s ? 'r' : '')) + '">' + (x.rev ? (x.s / x.rev * 100).toFixed(1) + '%' : '–') + '</span></td><td class="nw ln-acc' + (newAcc ? ' first' : '') + '">' + esc(c.acc) + '</td><td>' + (c.status === 'ACTIVE' ? '<span class="ln-st on">ใช้งาน</span>' : c.status ? '<span class="ln-st">ปิดแอด</span>' : '') + '</td><td class="n">' + esc(bn) + '</td></tr>';
      });
    });
    h += '</tbody></table></div>' + (L.length > shown && shown >= S.show ? '<button class="ln-more" onclick="launchedV2.more()">แสดงเพิ่ม</button>' : '') + '</div>';
    h += '<div class="ln-sub">%ค่า ADS = ค่า ADS ÷ ยอดขาย (Facebook) · สี: เขียว ≤ 50% · เหลือง ≤ 70% · แดงเกิน 70% · ยอดยิง = ยอดใหม่ที่กรอกในแดชบอร์ดวันนั้น · ⚠️ = ซื้ออาจไม่จริง</div></div>';
    return h;
  }
  function hit(x) { return x.roas >= 2 && x.a.buy >= 2; }
  function fake(x) { var mp = MIN_PRICE[x.c.prod]; return mp && x.a.buy >= 2 && x.a.rev / x.a.buy < mp * 0.8; }
  function tone(r, s) { if (!s) return ''; return r >= 2 ? 'g' : r >= 1.4 ? 'y' : 'r'; }

  function render() {
    var el = document.getElementById('lnInner'); if (!el) return;
    if (!window.fbDataMap || !Object.keys(window.fbDataMap).length) { el.innerHTML = '<div class="ln-wrap"><h1>สรุปแอดที่ยิง</h1><div class="ln-card">กำลังโหลดข้อมูล Facebook…</div></div>'; setTimeout(render, 1500); return; }
    var all = rows(), prods = [];
    var mine = function (pg) { return !S.who || (S.who === '-' ? !pg.manager : (pg.manager || '') === S.who); };
    (window.FB_HIERARCHY || []).forEach(function (p) { if ((p.pages || []).some(mine) && prods.indexOf(p.product) < 0) prods.push(p.product); });
    var pages = []; (window.FB_HIERARCHY || []).forEach(function (p) { if (S.prod ? p.product !== S.prod : !S.who) return; (p.pages || []).forEach(function (pg) { if (mine(pg) && pages.indexOf(pg.name) < 0) pages.push(pg.name); }); });
    var h = '<div class="ln-wrap"><div class="ln-head"><div><h1>สรุปแอดที่ยิง</h1><div class="ln-sub">แคมเปญที่ยิงใหม่ตามวันที่ในชื่อแคมเปญ (เช่น "รุมยิง 25/11/69" = ยิงวันที่ 25/11/69) · คนยิง = ผู้ดูแลของเพจ · ยอดจาก Facebook ไม่ต้องคีย์เอง</div></div></div>';
    h += '<div class="ln-chips ln-view">' + [['daily', 'รายวัน (แบบชีต)'], ['launch', 'แยกตามวันที่ยิง']].map(function (v) { return '<button class="' + (S.view === v[0] ? 'on' : '') + '" onclick="launchedV2.set(\'view\',\'' + v[0] + '\')">' + v[1] + '</button>'; }).join('') + '</div>';
    /* คน */
    h += '<div class="ln-chips">' + [['', 'ทุกคน']].concat(PEOPLE.map(function (p) { return [p, p]; })).concat([['-', 'ไม่ระบุ']]).map(function (p) { return '<button class="' + (S.who === p[0] ? 'on' : '') + '" onclick="launchedV2.set(\'who\',\'' + p[0] + '\')">' + esc(p[1]) + '</button>'; }).join('') + '</div>';
    h += '<div class="ln-bar"><label>สินค้า<select onchange="launchedV2.set(\'prod\',this.value)"><option value="">ทุกสินค้า</option>' + prods.map(function (p) { return '<option' + (p === S.prod ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>' +
      '<label>เพจ<select onchange="launchedV2.set(\'page\',this.value)"' + (pages.length ? '' : ' disabled') + '><option value="">' + (S.who && S.who !== '-' ? 'ทุกเพจของ ' + esc(S.who) + ' (' + pages.length + ')' : 'ทุกเพจ') + '</option>' + pages.map(function (p) { return '<option' + (p === S.page ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + (S.view === 'daily' ? 'ช่วงวันที่' : 'ยิงช่วง') + '<select onchange="launchedV2.set(\'range\',this.value)">' + rangeOpts() + '</select></label>' +
      (S.view === 'daily' ? '' : '<label>นับผล<select onchange="launchedV2.set(\'mode\',this.value)"><option value="all"' + (S.mode === 'all' ? ' selected' : '') + '>ทั้งหมดถึงวันนี้</option><option value="3"' + (S.mode === '3' ? ' selected' : '') + '>3 วันแรกหลังยิง</option></select></label>') + '</div>';
    if (S.view === 'daily') { el.innerHTML = renderDaily(h); return; }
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
    set: function (k, v) { S[k] = (k === 'who' && S.who === v && v) ? '' : v; if (k === 'prod') S.page = ''; if (k === 'who') { S.prod = ''; S.page = ''; } S.show = 200; keep(); render(); },
    more: function () { S.show += 200; render(); },
    fold: function (d) { S.fold[d] = !S.fold[d]; render(); },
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
    '.ln-tw{overflow:auto;max-height:calc(100vh - 120px)}.ln-tb thead th{position:sticky;top:0;z-index:3;background:#F8FAFC;box-shadow:inset 0 -1px 0 #E5E7EB}.ln-tb{width:100%;border-collapse:collapse;font-size:12.5px}.ln-tb th{text-align:left;color:#64748B;font-weight:600;padding:6px 8px;border-bottom:1px solid #E5E7EB;white-space:nowrap}.ln-tb td{padding:6px 8px;border-bottom:1px solid #F1F5F9;vertical-align:top}.ln-tb .n{text-align:right;white-space:nowrap}.ln-tb .nw{white-space:nowrap}',
    '.ln-cn{max-width:460px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ln-sort{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}.ln-sort.on{color:#1877F2;text-decoration:underline}',
    '.ln-r{display:inline-block;border-radius:6px;padding:1px 6px;font-weight:700}.ln-r.g{background:#DCFCE7;color:#166534}.ln-r.y{background:#FEF3C7;color:#92400E}.ln-r.r{background:#FEE2E2;color:#991B1B}',
    '.ln-st{font-size:11.5px;border-radius:999px;padding:1px 8px;background:#F1F5F9;color:#64748B}.ln-st.on{background:#DCFCE7;color:#166534}',
    '.ln-pg td{background:#F8FAFC;border-top:1px solid #CBD5E1}.ln-acc{color:#94A3B8}.ln-acc.first{color:#0F172A;font-weight:600}',
    '.ln-day td{background:#EEF2FF;cursor:pointer;font-weight:600}.ln-view button.on{background:#0F172A;border-color:#0F172A}',
    '.ln-more{margin-top:10px;font-family:inherit;border:1px solid #1877F2;color:#1877F2;background:#fff;border-radius:8px;padding:6px 14px;cursor:pointer}',
    '@media(max-width:720px){.ln-wrap{padding:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
