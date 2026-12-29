/* ===== Facebook Ads (หน้าตาใหม่ v2) — เพิ่มโดย Claude 12 พ.ย. 2569 =====
   ไฟล์แยก ไม่แก้โค้ดเดิม · ใช้ข้อมูลชุดเดียวกับหน้าเดิม (FB_HIERARCHY, fbDataMap, fbCampaignsMap, _fbNotes)
   ปุ่มแก้งบ / เปิด-ปิด / รายละเอียด เรียกฟังก์ชันเดิมของแดชบอร์ด
   ถ้าต้องการถอดออก: ลบบรรทัด <script src="v2-fbads.js"> ใน index.html */
(function () {
  'use strict';
  var S = { lvl: 'root', p: null, pg: null, h: null, acc: null, period: 'today', sort: 'spend', owner: '' };
  var PERIODS = [['today', 'วันนี้'], ['yesterday', 'เมื่อวาน'], ['3d', '3 วัน'], ['7d', '7 วัน'], ['14d', '14 วัน'], ['30d', '30 วัน']];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jsq(s) { return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, ' '); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function today() { return ymd(new Date()); }
  function dayShift(n) { var d = new Date(); d.setDate(d.getDate() - n); return ymd(d); }
  function inPeriod(date) {
    var t = today();
    if (S.period === 'today') return date === t;
    if (S.period === 'yesterday') return date === dayShift(1);
    var n = parseInt(S.period, 10) || 7;
    return date < t && date >= dayShift(n);
  }
  function num(v) { return +v || 0; }
  function live(i) { return !!i && i.status === 'ACTIVE' && (!i.stop_time || new Date(i.stop_time).getTime() > Date.now()); }
  function agg(rows) {
    var a = { spend: 0, rev: 0, buy: 0, chat: 0, imp: 0, clk: 0 };
    rows.forEach(function (r) { a.spend += num(r.spend); a.rev += num(r.revenue); a.buy += num(r.purchases); a.chat += num(r.conversations); a.imp += num(r.impressions); a.clk += num(r.clicks); });
    a.roas = a.spend ? a.rev / a.spend : 0; a.cpc = a.chat ? a.spend / a.chat : 0; a.cpa = a.buy ? a.spend / a.buy : 0; a.ctr = a.imp ? a.clk / a.imp * 100 : 0; a.close = a.chat ? a.buy / a.chat * 100 : 0;
    return a;
  }
  function rowsOfAccs(accs) { var out = []; accs.forEach(function (acc) { (window.fbDataMap && fbDataMap[acc] || []).forEach(function (r) { if (inPeriod(r.date)) out.push(r); }); }); return out; }
  function accsOfPage(pg) { var a = []; pg.accounts.forEach(function (h) { (h.adAccounts || []).forEach(function (x) { if (a.indexOf(x) < 0) a.push(x); }); }); return a; }
  function accsOfProduct(p) { var a = []; p.pages.forEach(function (pg) { accsOfPage(pg).forEach(function (x) { if (a.indexOf(x) < 0) a.push(x); }); }); return a; }
  function baht(n) { return '฿' + Math.round(n).toLocaleString(); }
  function int(n) { return Math.round(n).toLocaleString(); }
  function tone(roas, spend) { if (!spend) return 'mute'; return roas >= 1.3 ? 'good' : roas >= 1 ? 'warn' : 'bad'; }
  function pill(text, t) { return '<span class="v2-pill v2-' + t + '">' + esc(text) + '</span>'; }
  function roasPill(a) { return a.spend ? pill(a.roas.toFixed(2), tone(a.roas, a.spend)) : pill('–', 'mute'); }
  function roasBox(a) { var t = tone(a.roas, a.spend); return '<span class="v2-rbox v2-rb-' + t + '"><small>ROAS</small><b>' + (a.spend ? a.roas.toFixed(2) : '–') + '</b></span>'; }
  function cpaPill(a) { if (!a.buy || !a.rev) return '<span class="v2-dim">–</span>'; return pill(baht(a.cpa), a.cpa <= 200 ? 'good' : a.cpa <= 300 ? 'warn' : 'bad'); }

  function kpis(a, extra) {
    var items = [['ค่าแอด', baht(a.spend), ''], ['ยอดขาย (FB)', baht(a.rev), ''], ['ROAS', a.spend ? a.roas.toFixed(2) : '–', 'v2-t-' + tone(a.roas, a.spend)], ['%ADS', a.rev ? (a.spend / a.rev * 100).toFixed(1) + '%' : '–', a.rev ? 'ค่าแอด ÷ ยอดขาย FB' : ''], ['คนทัก', int(a.chat), a.chat ? 'ต้นทุน ' + baht(a.cpc) + '/ทัก' : ''], ['ซื้อ', int(a.buy), a.chat ? 'ปิด ' + a.close.toFixed(1) + '% ของทัก' : ''], ['ต้นทุน/ซื้อ', a.buy && a.rev ? baht(a.cpa) : '–', a.buy && a.rev && a.cpa <= 200 ? (a.buy >= 2 && a.rev / a.buy < 160 ? '⚠️ บิลเฉลี่ยต่ำผิดปกติ — ซื้ออาจไม่จริง' : 'ต่ำกว่า ฿200 → เพิ่มงบได้') : '']].concat(extra || []);
    return '<div class="v2-kpis">' + items.map(function (k) { var cls = k[2] && k[2].indexOf('v2-t-') === 0 ? k[2] : ''; var note = cls ? '' : k[2]; return '<div class="v2-card v2-kpi"><div class="v2-lbl">' + k[0] + '</div><div class="v2-val ' + cls + '">' + k[1] + '</div><div class="v2-note">' + esc(note) + '</div></div>'; }).join('') + '</div>';
  }
  function crumbs() {
    var c = ['<button class="v2-link" onclick="fbV2.go(\'root\')">Facebook Ads</button>'];
    if (S.p) c.push(S.lvl === 'product' ? '<b>' + esc(S.p.product) + '</b>' : '<button class="v2-link" onclick="fbV2.go(\'product\')">' + esc(S.p.product) + '</button>');
    if (S.pg) c.push(S.lvl === 'page' ? '<b>' + esc(S.pg.name) + '</b>' : '<button class="v2-link" onclick="fbV2.go(\'page\')">' + esc(S.pg.name) + '</button>');
    if (S.h) c.push('<b>' + esc(S.h.displayName) + '</b>');
    return '<nav class="v2-crumbs" aria-label="ตำแหน่ง">' + c.join('<span aria-hidden="true">›</span>') + '</nav>';
  }
  function header(title, sub) {
    var per = PERIODS.map(function (p) { return '<button class="' + (S.period === p[0] ? 'on' : '') + '" onclick="fbV2.period(\'' + p[0] + '\')">' + p[1] + '</button>'; }).join('');
    return crumbs() + '<div class="v2-head"><div><h1>' + esc(title) + '</h1><div class="v2-sub">' + sub + '</div></div><div class="v2-seg" role="group" aria-label="ช่วงเวลา">' + per + '</div></div>';
  }
  function sortBar(opts) { return '<div class="v2-seg v2-seg-sm" role="group" aria-label="เรียง">' + opts.map(function (o) { return '<button class="' + (S.sort === o[0] ? 'on' : '') + '" onclick="fbV2.sort(\'' + o[0] + '\')">' + o[1] + '</button>'; }).join('') + '</div>'; }
  function sorter(list) {
    var k = S.sort;
    return list.sort(function (x, y) {
      if (k === 'roas') return y.a.roas - x.a.roas;
      if (k === 'chat') return y.a.chat - x.a.chat;
      if (k === 'cpa') { var cx = x.a.buy && x.a.rev ? x.a.cpa : 1e9, cy = y.a.buy && y.a.rev ? y.a.cpa : 1e9; return cx - cy; }
      return y.a.spend - x.a.spend;
    });
  }

  /* ---------- ชั้น 1: ทุกสินค้า ---------- */
  function renderRoot() {
    var list = FB_HIERARCHY.map(function (p, i) { return { i: i, p: p, a: agg(rowsOfAccs(accsOfProduct(p))), n: accsOfProduct(p).length }; });
    var all = agg(rowsOfAccs(FB_HIERARCHY.reduce(function (acc, p) { return acc.concat(accsOfProduct(p)); }, [])));
    var good = 0, mid = 0, bad = 0; list.forEach(function (x) { if (!x.a.spend) return; var t = tone(x.a.roas, 1); if (t === 'good') good++; else if (t === 'warn') mid++; else bad++; });
    sorter(list);
    var h = header('Facebook Ads', FB_HIERARCHY.length + ' กลุ่มสินค้า · อัปเดตอัตโนมัติ');
    h += kpis(all);
    h += '<div class="v2-row3"><div class="v2-flag v2-good"><b>' + good + '</b><span>สินค้า ROAS ≥ 1.3<br>เพิ่มงบได้</span></div><div class="v2-flag v2-warn"><b>' + mid + '</b><span>ROAS 1.0–1.3<br>เฝ้าดู</span></div><div class="v2-flag v2-bad"><b>' + bad + '</b><span>ROAS ต่ำกว่า 1<br>ควรลดงบ</span></div></div>';
    h += '<section class="v2-card v2-tablecard"><div class="v2-tablehead"><h2>กลุ่มสินค้า</h2>' + sortBar([['spend', 'ค่าแอด'], ['roas', 'ROAS'], ['chat', 'คนทัก'], ['cpa', 'ต้นทุน/ซื้อต่ำ']]) + '</div><div class="v2-scroll"><table class="v2-table"><thead><tr><th>สินค้า</th><th class="c">ROAS</th><th>ค่าแอด (สัดส่วน)</th><th class="r">ยอดขาย</th><th class="r">คนทัก</th><th class="r">ซื้อ</th><th class="r">ต้นทุน/ทัก</th><th class="r">ปิด/ทัก</th><th class="r">ต้นทุน/ซื้อ</th><th></th></tr></thead><tbody>';
    list.forEach(function (x) {
      var share = all.spend ? x.a.spend / all.spend * 100 : 0;
      h += '<tr class="v2-click" onclick="fbV2.product(' + x.i + ')"><td><span class="v2-dot" style="background:' + esc(x.p.color || '#64748b') + '"></span><b>' + esc(x.p.product) + '</b><div class="v2-dim">' + x.n + ' บัญชี</div></td><td class="c">' + roasPill(x.a) + '</td><td><div class="v2-share"><span>' + baht(x.a.spend) + '</span><i><em style="width:' + share.toFixed(1) + '%"></em></i><small>' + share.toFixed(0) + '%</small></div></td><td class="r">' + baht(x.a.rev) + '</td><td class="r">' + int(x.a.chat) + '</td><td class="r">' + int(x.a.buy) + '</td><td class="r">' + (x.a.chat ? baht(x.a.cpc) : '–') + '</td><td class="r">' + (x.a.chat ? x.a.close.toFixed(0) + '%' : '–') + '</td><td class="r">' + cpaPill(x.a) + '</td><td class="r"><span class="v2-chev" aria-hidden="true">›</span></td></tr>';
    });
    h += '</tbody></table></div><div class="v2-foot">ROAS = ยอดขายที่ Facebook นับ ÷ ค่าแอด · ปิด/ทัก = ซื้อ ÷ คนทัก · กดแถวเพื่อดูรายเพจ</div></section>';
    return h;
  }

  /* ---------- ชั้น 2: สินค้า ---------- */
  function campList(accs) {
    var m = {};
    rowsOfAccs(accs).forEach(function (r) { var k = r.campaign; (m[k] = m[k] || { name: k, rows: [] }).rows.push(r); });
    return Object.keys(m).map(function (k) { return { name: k, a: agg(m[k].rows), acc: m[k].rows[0] && m[k].rows[0]._acc }; });
  }
  function pageOfAcc(p, acc) { for (var i = 0; i < p.pages.length; i++) { if (accsOfPage(p.pages[i]).indexOf(acc) >= 0) return p.pages[i].name; } return ''; }
  function topCampaigns(accs, p) {
    var out = [];
    accs.forEach(function (acc) { var m = {}; (fbDataMap[acc] || []).forEach(function (r) { if (inPeriod(r.date)) (m[r.campaign] = m[r.campaign] || []).push(r); }); Object.keys(m).forEach(function (k) { var a = agg(m[k]); if (a.spend >= 100) out.push({ name: k, acc: acc, a: a }); }); });
    out.sort(function (x, y) { return y.a.roas - x.a.roas; });
    var h = '<section class="v2-card v2-tablecard"><div class="v2-tablehead"><h2>Top 5 แคมเปญ ROAS ดีที่สุด</h2><span class="v2-dim">งบ ≥ ฿100</span></div><div class="v2-scroll"><table class="v2-table"><thead><tr><th>#</th><th>แคมเปญ</th><th class="r">ค่าแอด</th><th class="r">ยอดขาย</th><th class="c">ROAS</th><th class="r">ซื้อ</th><th class="r">ทัก</th></tr></thead><tbody>';
    if (!out.length) h += '<tr><td colspan="7" class="c v2-dim">ยังไม่มีแคมเปญที่ใช้เงินถึง ฿100 ในช่วงนี้</td></tr>';
    out.slice(0, 5).forEach(function (c, i) {
      h += '<tr><td><b>' + (i + 1) + '</b></td><td><div class="v2-ell">' + esc(c.name) + '</div><div class="v2-tags">' + (p ? '<span class="v2-tag">' + esc(pageOfAcc(p, c.acc)) + '</span>' : '') + '<span class="v2-tag v2-tag-mute">' + esc(c.acc) + '</span></div></td><td class="r">' + baht(c.a.spend) + '</td><td class="r">' + baht(c.a.rev) + '</td><td class="c">' + roasPill(c.a) + '</td><td class="r">' + int(c.a.buy) + '</td><td class="r">' + int(c.a.chat) + '</td></tr>';
    });
    return h + '</tbody></table></div></section>';
  }
  function renderProduct() {
    var p = S.p, accs = accsOfProduct(p), a = agg(rowsOfAccs(accs));
    var owners = []; p.pages.forEach(function (pg) { var m = pg.manager || '-'; if (owners.indexOf(m) < 0) owners.push(m); });
    var h = header(p.product, accs.length + ' บัญชี · ' + p.pages.length + ' เพจ');
    h += kpis(a);
    h += topCampaigns(accs, p);
    h += '<div class="v2-head2"><h2>เพจทั้งหมด</h2><div class="v2-chips"><span class="v2-dim">ผู้ดูแล</span>' + [''].concat(owners).map(function (o) { return '<button class="' + (S.owner === o ? 'on' : '') + '" onclick="fbV2.owner(\'' + jsq(o) + '\')">' + (o === '' ? 'ทั้งหมด' : o === '-' ? 'ไม่ระบุ' : esc(o)) + '</button>'; }).join('') + '</div></div>';
    var pages = p.pages.map(function (pg, i) { return { i: i, pg: pg, a: agg(rowsOfAccs(accsOfPage(pg))) }; }).filter(function (x) { return !S.owner || (x.pg.manager || '-') === S.owner; });
    pages.sort(function (x, y) { return y.a.spend - x.a.spend; });
    h += '<div class="v2-grid">';
    pages.forEach(function (x) {
      var n = accsOfPage(x.pg).length;
      h += '<button class="v2-card v2-pagecard" onclick="fbV2.page(' + x.i + ')"><div class="v2-pc-top"><div><b>' + esc(x.pg.name) + '</b><div class="v2-dim">' + esc(x.pg.manager && x.pg.manager !== '-' ? x.pg.manager : 'ไม่ระบุผู้ดูแล') + ' · ' + n + ' บัญชี' + (x.pg.phone && x.pg.phone !== '-' ? ' · ' + esc(x.pg.phone) : '') + '</div></div>' + roasBox(x.a) + '</div><div class="v2-pc-nums"><div><small>ค่าแอด</small>' + baht(x.a.spend) + '</div><div><small>ยอดขาย</small>' + baht(x.a.rev) + '</div><div><small>ทัก</small>' + int(x.a.chat) + '</div><div><small>ซื้อ</small>' + int(x.a.buy) + '</div></div><span class="v2-more">ดูบัญชีในเพจ ›</span></button>';
    });
    return h + '</div>';
  }

  /* ---------- ชั้น 3: เพจ ---------- */
  function renderPage() {
    var pg = S.pg, accs = accsOfPage(pg), a = agg(rowsOfAccs(accs));
    var h = header(pg.name, esc(S.p.product) + ' · ' + (pg.manager && pg.manager !== '-' ? 'ผู้ดูแล ' + esc(pg.manager) + ' · ' : '') + accs.length + ' บัญชีโฆษณา');
    h += kpis(a, [['CTR', a.imp ? a.ctr.toFixed(2) + '%' : '–', '']]);
    h += topCampaigns(accs, null);
    h += '<h2 class="v2-h2">บัญชีโฆษณาในเพจนี้</h2><div class="v2-list">';
    pg.accounts.forEach(function (holder, hi) {
      if (typeof _fbAcctStatus !== 'undefined' && _fbAcctStatus[_fbAcctKey(S.p.product, pg.name, holder.displayName)]) return;
      var acts = '<span class="v2-acct-acts"><span role="button" class="v2-mini" onclick="event.stopPropagation();fbV2.move(' + hi + ')">⇄ ย้ายไปเพจอื่น</span><span role="button" class="v2-mini v2-mini-red" onclick="event.stopPropagation();fbV2.status(' + hi + ')">⚠ โดนปิด / ติดยืนยัน</span></span>';
      (holder.adAccounts || []).forEach(function (acc) {
        var x = agg(rowsOfAccs([acc]));
        var cm = (window.fbCampaignsMap && fbCampaignsMap[acc]) || {};
        var nActive = Object.keys(cm).filter(function (k) { return live(cm[k]); }).length;
        var initials = String(holder.displayName || acc).replace(/[^A-Za-z\u0E00-\u0E7F ]/g, '').split(' ').filter(Boolean).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
        h += '<button class="v2-card v2-acct" onclick="fbV2.acct(' + hi + ',\'' + jsq(acc) + '\')"><span class="v2-av">' + esc(initials || 'AC') + '</span><span class="v2-acct-name"><b>' + esc(holder.displayName) + '</b><small>' + (x.spend ? 'ใช้เงินอยู่' : 'ช่วงนี้ยังไม่ใช้เงิน') + ' · แคมเปญเปิด ' + nActive + '</small>' + acts + '</span><span class="v2-acct-nums"><span><small>ค่าแอด</small>' + baht(x.spend) + '</span><span><small>ทัก</small>' + int(x.chat) + '</span><span><small>ซื้อ</small>' + int(x.buy) + '</span></span>' + roasBox(x) + '<span class="v2-chev" aria-hidden="true">›</span></button>';
      });
      if (!(holder.adAccounts || []).length) h += '<div class="v2-card v2-acct v2-empty"><span class="v2-acct-name">' + esc(holder.displayName) + ' — ยังไม่ได้ผูกบัญชีโฆษณา' + acts + '</span></div>';
    });
    return h + '</div>';
  }

  /* ---------- ชั้น 4: บัญชี + แคมเปญ + กรอกยอด ---------- */
  function renderAcct() {
    var acc = S.acc, rows = rowsOfAccs([acc]), a = agg(rows), T = today();
    var cm = (window.fbCampaignsMap && fbCampaignsMap[acc]) || {};
    var m = {}; rows.forEach(function (r) { (m[r.campaign] = m[r.campaign] || []).push(r); });
    Object.keys(cm).forEach(function (k) { if (!m[k] && live(cm[k])) m[k] = []; });
    var camps = Object.keys(m).map(function (k) { return { name: k, a: agg(m[k]), info: cm[k] || {} }; });
    camps.sort(function (x, y) { return y.a.spend - x.a.spend || (live(x.info) ? -1 : 1); });
    var _am = (window.FB_ACCOUNTS_META || []).filter(function (x) { return x.name === acc; })[0], _aid = _am && _am.id ? String(_am.id).replace(/^act_/, '') : '';
    var h = header(S.h.displayName, esc(S.pg.name) + ' · ' + esc(acc) + (_aid ? ' · เลขบัญชีโฆษณา <b style="user-select:all">' + esc(_aid) + '</b>' : ''));
    if (!a.spend) h += '<div class="v2-banner v2-b-mute"><b>ช่วงนี้ยังไม่มีค่าใช้จ่าย</b> — แคมเปญเปิดอยู่ ' + camps.filter(function (c) { return live(c.info); }).length + ' ตัว · ลองเลือกช่วง 7 วัน</div>';
    else if (a.roas < 1) h += '<div class="v2-banner v2-b-bad"><b>ROAS ' + a.roas.toFixed(2) + ' — ขาดทุนในช่วงนี้</b> · ดูแคมเปญที่ใช้เงินมากแต่ยังไม่มีคนซื้อด้านล่าง</div>';
    h += kpis(a, [['CTR', a.imp ? a.ctr.toFixed(2) + '%' : '–', ''], ['การแสดงผล', int(a.imp), '']]);
    h += '<div class="v2-actions"><button onclick="fbV2.old()">ย้ายไปเพจอื่น / สถานะบัญชี / Ad Creatives (หน้าเดิม)</button></div>';
    h += '<section class="v2-card v2-tablecard"><div class="v2-tablehead"><h2>แคมเปญ (' + camps.length + ')</h2><span class="v2-dim">ช่องสีเหลือง = แผนงบวันนี้ ' + T + '</span><button onclick="fbV2.aiFill(this)" title="ใช้กติกาเดียวกับหน้า AI วิเคราะห์ Ads · กรอกเฉพาะแคมเปญที่ยังว่าง" style="margin-left:12px;background:#1877F2;color:#fff;border:0;border-radius:8px;padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit">🤖 AI กรอกยอดอัตโนมัติ</button></div><div class="v2-scroll"><table class="v2-table v2-camp"><thead><tr><th>สถานะ</th><th>แคมเปญ</th><th class="r">งบที่ใช้ไป</th><th class="r">ค่าแอด</th><th class="r">CTR</th><th class="r">ทัก</th><th class="r">฿/ทัก</th><th class="r">ซื้อ</th><th class="c">ROAS</th><th class="r">฿/ซื้อ</th><th class="v2-plan c" colspan="3">ยอดเก่า → ยอดใหม่</th><th class="c">จัดการ</th></tr></thead><tbody>';
    if (!camps.length) h += '<tr><td colspan="14" class="c v2-dim">ไม่มีแคมเปญในช่วงนี้</td></tr>';
    loadBud(S.acc); loadDel(S.acc);
    camps.forEach(function (c) {
      var st = c.info.status || '', on = st === 'ACTIVE', id = c.info.id || '', ended = on && !live(c.info);
      var note = (window._fbNotes && _fbNotes[T] && _fbNotes[T][c.name]) || { old: '', new: '' };
      var o = parseFloat(note.old), n = parseFloat(note['new']), chg = '', ct = 'mute';
      if (note['new'] !== undefined && note['new'] !== '') { if (isNaN(n)) { chg = 'ปิด'; } else if (isNaN(o)) { chg = 'ใหม่'; ct = 'good'; } else if (n > o) { chg = '+' + (n - o); ct = 'good'; } else if (n < o) { chg = '−' + (o - n); ct = 'bad'; } else chg = 'คงเดิม'; }
      var stLabel = ended ? 'จบแล้ว' : on ? (c.a.spend ? 'ใช้งาน' : 'เปิด · ยังไม่ใช้เงิน') : (st === 'PAUSED' ? 'ปิดอยู่' : (st || '–'));
      var stTone = ended ? 'mute' : on ? (c.a.spend ? 'good' : 'warn') : 'mute';
      var nm = jsq(c.name);
      h += '<tr data-camp="' + esc(c.name) + '"><td data-stc="' + esc(id) + '" data-on="' + (on ? 1 : 0) + '" data-sp="' + (c.a.spend ? 1 : 0) + '" data-end="' + (ended ? 1 : 0) + '">' + pill(stLabel, stTone) + '</td><td class="v2-cname"><button class="v2-link v2-ell" title="' + esc(c.name) + '" onclick="event.stopPropagation();fbV2.detail(\'' + nm + '\',\'' + id + '\')">' + esc(c.name) + '</button></td><td class="r">' + (id ? '<div class="v2-bud" data-cid="' + esc(id) + '">' + budTxt(S.acc, id) + '</div>' : '') + '</td><td class="r"><b>' + (c.a.spend ? baht(c.a.spend) : '–') + '</b>' + (id ? '<div class="v2-bud" data-part="t" data-cid="' + esc(id) + '">' + budTxt(S.acc, id, 't') + '</div>' : '') + '</td><td class="r">' + (c.a.imp ? c.a.ctr.toFixed(2) + '%' : '–') + '</td><td class="r">' + (c.a.chat ? int(c.a.chat) : '–') + '</td><td class="r">' + (c.a.chat ? baht(c.a.cpc) : '–') + '</td><td class="r">' + (c.a.buy ? int(c.a.buy) : '–') + '</td><td class="c">' + roasPill(c.a) + '</td><td class="r">' + cpaPill(c.a) + '</td>';
      h += '<td class="v2-plan"><input aria-label="ยอดเก่า" data-field="old" value="' + esc(note.old || '') + '" placeholder="เก่า" onchange="fbV2.note(\'' + nm + '\',\'old\',this.value)"></td><td class="v2-plan"><input aria-label="ยอดใหม่" data-field="new" value="' + esc(note['new'] || '') + '" placeholder="ใหม่" onchange="fbV2.note(\'' + nm + '\',\'new\',this.value)"></td><td class="v2-plan">' + (chg ? pill(chg, ct) : '') + '</td>';
      h += '<td class="c v2-btns">' + (id ? '<button onclick="event.stopPropagation();fbV2.budget(\'' + nm + '\',\'' + id + '\')">งบ</button><button onclick="event.stopPropagation();fbV2.toggle(\'' + nm + '\',\'' + id + '\',' + on + ')">' + (on ? 'ปิด' : 'เปิด') + '</button>' : '') + '</td></tr>';
    });
    h += '</tbody></table></div><div class="v2-foot">กดชื่อแคมเปญ = แผงรายละเอียด + AI + ครีเอทีฟ · ปุ่ม "งบ" / "ปิด" ทำงานกับ Facebook จริง (ใช้ระบบเดิม) · ยอดใหม่ปัดหลักร้อย ขั้นต่ำ 200</div></section>';
    return h;
  }

  function render() {
    var box = document.getElementById('fbV2Inner'); if (!box) return;
    if (typeof FB_HIERARCHY === 'undefined' || !window.fbDataMap) { box.innerHTML = '<p class="v2-dim" style="padding:32px">กำลังโหลดข้อมูล…</p>'; return; }
    var h;
    try { h = S.lvl === 'acct' ? renderAcct() : S.lvl === 'page' ? renderPage() : S.lvl === 'product' ? renderProduct() : renderRoot(); }
    catch (e) { h = '<div class="v2-banner v2-b-bad">หน้าใหม่แสดงผลไม่ได้: ' + esc(e.message) + ' — ใช้เมนู Facebook Ads เดิมไปก่อน</div>'; }
    box.innerHTML = h;
  }

  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (v) { v.style.display = 'none'; });
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('fbV2View'); if (v) v.style.display = '';
    if (el) el.classList.add('active');
    render(); window.scrollTo(0, 0);
  }

  /* ---------- แผงรายละเอียดแคมเปญ (ด้านขวา) แบบใหม่ ---------- */
  var D = { name: '', id: '', period: '7d' };
  /* 5 ธ.ค.: งบปัจจุบันจาก Facebook ใต้ค่าแอด (รวมงบชุดโฆษณา ABO + งบแคมเปญ CBO) · กดปรับงบแล้วดึงใหม่อัตโนมัติ */
  var BUD = {}, BUDAT = {}, _actIds = null, REM = {};
  function actOf(acc) { if (!_actIds) { _actIds = {}; var html = document.documentElement.innerHTML, re = /\{\s*name\s*:\s*'([^']+)'\s*,\s*id\s*:\s*'(act_\d+)'/g, m; while ((m = re.exec(html))) { if (!_actIds[m[1]]) _actIds[m[1]] = m[2]; } } return _actIds[acc]; }
  /* งบตลอดชีพที่จบวันนี้ = ยอดสะสม → งบวันนี้ = งบตลอดชีพ − ค่าแอดก่อนวันนี้ (ตรงกับยอดใหม่ที่กรอก) */
  function budTxt(acc, cid, pt) { var a = budTxt0(acc, cid).split(' · '); if (pt === 't') return a.length > 1 ? a[1] : ''; return a[0]; }
  function budTxt0(acc, cid) {
    var x = (BUD[acc] || {})[cid]; if (!x) return '';
    if (x.d > 0) return 'งบ ' + baht(x.d / 100) + '/วัน';
    if (!(x.l > 0)) return '';
    var T = today(), endD = x.end ? String(x.end).slice(0, 10) : '';
    if (endD === T) { var cm = (window.fbCampaignsMap || {})[acc] || {}, nm = ''; Object.keys(cm).some(function (n) { if (cm[n] && cm[n].id === cid) { nm = n; return true; } return false; }); var before = 0; (fbDataMap[acc] || []).forEach(function (r) { if (r.campaign === nm && r.date < T) before += +r.spend || 0; }); /* 9 ธ.ค. — แคมเปญยาว (ข้อมูลในแดชบอร์ดไม่ครบตั้งแต่วันแรก) → ใช้งบคงเหลือจาก Facebook + ค่าแอดวันนี้ */ var rm = (REM[acc] || {})[cid], tdy = 0; (fbDataMap[acc] || []).forEach(function (r) { if (r.campaign === nm && r.date === T) tdy += +r.spend || 0; }); var left = (rm != null && !isNaN(rm)) ? Math.max(0, rm / 100 + tdy) : Math.max(0, x.l / 100 - before); return 'ตลอดชีพ ' + baht(x.l / 100) + ' · งบวันนี้ ' + baht(left); }
    return 'ตลอดชีพ ' + baht(x.l / 100) + (endD ? ' ถึง ' + (+endD.slice(8)) + '/' + (+endD.slice(5, 7)) : '');
  }
  function paintBud(acc) { if (acc !== S.acc) return; document.querySelectorAll('.v2-bud[data-cid]').forEach(function (el) { var tx = budTxt(acc, el.getAttribute('data-cid'), el.getAttribute('data-part')); if (el.textContent !== tx) { el.textContent = tx; var bx = (BUD[acc] || {})[el.getAttribute('data-cid')]; el.title = bx ? ((bx.d > 0 ? 'งบรายวัน ' : 'งบตลอดชีพ (สะสม) ') + baht((bx.d || bx.l) / 100) + (bx.end ? ' · จบ ' + String(bx.end).slice(0, 10) : '') + ' · ดึงจาก Facebook') : ''; if (tx) { el.classList.remove('v2-bud-new'); void el.offsetWidth; el.classList.add('v2-bud-new'); } } }); }
  /* สถานะการนำส่งแบบตัวจัดการโฆษณา (11 ธ.ค.): ไม่ได้นำส่ง / ถูกปฏิเสธ / ข้อผิดพลาดการชำระเงิน / กำลังตรวจสอบ / มีปัญหา */
  var DEL = {}, DELAT = {};
  function loadDel(acc, force) {
    if (!acc) return;
    if (!force && DELAT[acc] && Date.now() - DELAT[acc] < 180000) { setTimeout(function () { paintDel(acc); }, 50); return; }
    DELAT[acc] = Date.now(); var id = actOf(acc); if (!id || !window.FB_API) return;
    var tok = (window.FB_TOKENS && window.FB_TOKENS[acc]) || window.FB_TOKEN, q = 'access_token=' + encodeURIComponent(tok);
    var get = function (u) { return fetch(u).then(function (r) { return r.json(); }).catch(function () { return {}; }); };
    var pages = async function (u) { var out = [], n = 0; while (u && n < 8) { var j = await get(u); if (j.error) return out.length ? out : null; out = out.concat(j.data || []); u = j.paging && j.paging.next; n++; } return out; };
    var F = encodeURIComponent(JSON.stringify([{ field: 'effective_status', operator: 'IN', value: ['ACTIVE', 'PAUSED', 'DISAPPROVED', 'WITH_ISSUES', 'PENDING_REVIEW', 'IN_PROCESS', 'PENDING_BILLING_INFO', 'PREAPPROVED', 'ADSET_PAUSED', 'CAMPAIGN_PAUSED'] }]));
    Promise.all([
      get(window.FB_API + id + '?fields=account_status&' + q),
      pages(window.FB_API + id + '/ads?fields=campaign_id,effective_status&limit=500&filtering=' + F + '&' + q),
      pages(window.FB_API + id + '/campaigns?fields=id,effective_status&limit=500&' + q)
    ]).then(function (rs) {
      var d = { acct: rs[0].account_status || 0, ads: {}, camp: {}, ok: !!rs[1] };
      (rs[1] || []).forEach(function (a) {
        var c = d.ads[a.campaign_id] || (d.ads[a.campaign_id] = { on: 0, bad: 0, rev: 0, iss: 0, bill: 0, n: 0 }), e = a.effective_status; c.n++;
        if (e === 'ACTIVE' || e === 'PREAPPROVED') c.on++; else if (e === 'DISAPPROVED') c.bad++; else if (e === 'PENDING_REVIEW' || e === 'IN_PROCESS') c.rev++; else if (e === 'WITH_ISSUES') c.iss++; else if (e === 'PENDING_BILLING_INFO') c.bill++;
      });
      (rs[2] || []).forEach(function (c) { d.camp[c.id] = c.effective_status; });
      DEL[acc] = d; paintDel(acc);
    });
  }
  function delOf(acc, cid, b) {
    var d = DEL[acc]; if (!d) return null;
    if (d.acct === 2) return ['บัญชีถูกปิด', 'bad'];
    if (d.acct === 3 || d.acct === 9) return ['ข้อผิดพลาดการชำระเงิน', 'bad'];
    if (!b.on || b.ended || !cid) return null;
    var ce = d.camp[cid];
    if (ce === 'WITH_ISSUES') return ['มีปัญหา', 'bad'];
    if (ce === 'IN_PROCESS') return ['กำลังดำเนินการ', 'warn'];
    if (!d.ok) return null;
    var a = d.ads[cid] || { on: 0, bad: 0, rev: 0, iss: 0, bill: 0, n: 0 };
    if (a.bill) return ['ข้อผิดพลาดการชำระเงิน', 'bad'];
    if (a.on) return a.bad ? [(b.spend ? 'ใช้งาน' : 'เปิด · ยังไม่ใช้เงิน') + ' · ปฏิเสธ ' + a.bad, b.spend ? 'good' : 'warn'] : null;
    if (a.rev) return ['กำลังตรวจสอบ', 'warn'];
    if (a.bad) return ['ถูกปฏิเสธ', 'bad'];
    if (a.iss) return ['มีปัญหา', 'bad'];
    return ['ไม่ได้นำส่ง', 'warn'];
  }
  function paintDel(acc) {
    if (acc !== S.acc) return;
    document.querySelectorAll('td[data-stc]').forEach(function (td) {
      var r = delOf(acc, td.getAttribute('data-stc'), { on: td.getAttribute('data-on') === '1', spend: td.getAttribute('data-sp') === '1', ended: td.getAttribute('data-end') === '1' });
      if (r) { td.innerHTML = pill(r[0], r[1]); td.title = 'สถานะการนำส่งจาก Facebook (เหมือนตัวจัดการโฆษณา)'; }
    });
  }
  function loadBud(acc, force) {
    if (!acc || (!force && BUDAT[acc] && Date.now() - BUDAT[acc] < 120000)) { setTimeout(function () { paintBud(acc); }, 0); return; }
    BUDAT[acc] = Date.now(); var id = actOf(acc); if (!id || !window.FB_API) return;
    var tok = (window.FB_TOKENS && window.FB_TOKENS[acc]) || window.FB_TOKEN, q = '&limit=500&access_token=' + encodeURIComponent(tok);
    var J = function (p) { return fetch(window.FB_API + id + p + q).then(function (r) { return r.json(); }).catch(function () { return {}; }); };
    Promise.all([J('/adsets?fields=campaign_id,daily_budget,lifetime_budget,effective_status,status,end_time,budget_remaining'), J('/campaigns?fields=id,daily_budget,lifetime_budget,stop_time,budget_remaining')]).then(function (rs) {
      if (rs[0].error && rs[1].error) return; var m = {};
      (rs[1].data || []).forEach(function (c) { if (c.budget_remaining != null) (REM[acc] = REM[acc] || {})[c.id] = +c.budget_remaining; var d = +c.daily_budget || 0, l = +c.lifetime_budget || 0; if (d || l) m[c.id] = { d: d, l: l, cbo: true, end: c.stop_time || '' }; });
      /* นับเฉพาะชุดโฆษณาที่เปิดอยู่และยังไม่จบ (lifetime ชุดเก่าที่จบแล้วไม่นับ) · ถ้าไม่มีเลย ใช้ชุดที่จบล่าสุด */
      (rs[0].data || []).forEach(function (a) { if (a.budget_remaining == null || /DELETED|ARCHIVED/.test(a.effective_status || '')) return; var RR = (REM[acc] = REM[acc] || {}); RR[a.campaign_id] = (RR[a.campaign_id] || 0) + (+a.budget_remaining || 0); }); /* 9 ธ.ค. งบคงเหลืออาจอยู่ที่แคมเปญหรือชุดโฆษณา → รวมทั้งสอง */
      var now = Date.now(), by = {};
      (rs[0].data || []).forEach(function (a) { if (/DELETED|ARCHIVED/.test(a.effective_status || '') || (m[a.campaign_id] && m[a.campaign_id].cbo)) return; (by[a.campaign_id] = by[a.campaign_id] || []).push(a); });
      Object.keys(by).forEach(function (cid) { var L = by[cid], live = L.filter(function (a) { return a.status === 'ACTIVE' && (!a.end_time || Date.parse(a.end_time) > now); }); if (!live.length) { var last = L.slice().sort(function (p, q) { return (Date.parse(q.end_time) || 0) - (Date.parse(p.end_time) || 0); })[0]; live = last ? [last] : []; } var x = { d: 0, l: 0, end: '' }; live.forEach(function (a) { x.d += +a.daily_budget || 0; x.l += +a.lifetime_budget || 0; if (a.end_time && a.end_time > x.end) x.end = a.end_time; }); m[cid] = x; });
      BUD[acc] = m; paintBud(acc);
    });
  }
  (function () { var s = document.createElement('style'); s.textContent = '.v2-bud{font-size:11px;color:#64748B;font-weight:500;white-space:nowrap;margin-top:2px}.v2-bud-new{animation:v2budf 1.6s ease}@keyframes v2budf{0%{color:#fff;background:#16A34A;border-radius:4px}100%{color:#64748B;background:transparent}}'; document.head.appendChild(s); })();
  function campRows(acc, name) { return (fbDataMap[acc] || []).filter(function (r) { return r.campaign === name; }); }
  function rowsIn(rows, from, to) { return rows.filter(function (r) { return r.date >= from && r.date <= to; }); }
  function drawerPeriodRows(rows) {
    var t = today();
    if (D.period === 'today') return rowsIn(rows, t, t);
    if (D.period === 'yesterday') { var y = dayShift(1); return rowsIn(rows, y, y); }
    var n = parseInt(D.period, 10) || 7; return rows.filter(function (r) { return r.date < t && r.date >= dayShift(n); });
  }
  /* ราคาโปรถูกสุดต่อสินค้า (จากหน้า ราคาและโปรโมชั่น) → ถ้ายอดขายเฉลี่ยต่อการซื้อต่ำกว่านี้มาก = จำนวนซื้ออาจไม่จริง */
  var MIN_PRICE = { 'เจ้าขุน': 350, 'Heavenplus+': 199, 'Olymplus': 199, 'JUDO': 538, 'THE LORD': 199, 'Dragon Blood': 290, 'ขุนแผน': 199, 'OlymplusMax': 249, 'LIV CARE': 350, 'BLING&SYN': 249, 'Sopink': 199, 'Wolf': 199 };
  function prodOfAcc(acc) { var mv = window._fbAcctMoveMap || {}, r = ''; (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) { if (!r && (ac.adAccounts || []).indexOf(acc) >= 0) { var m = mv[ac.displayName]; r = (m && m.product) || p.product; } }); }); }); return r; }
  function fakeBuy(a, acc) { var pr = prodOfAcc(acc), mp = MIN_PRICE[pr]; if (!mp || !(a.buy >= 2)) return null; var bill = a.rev / a.buy; if (bill >= mp * 0.8) return null; return { pr: pr, mp: mp, bill: bill }; }
  function aiAdvice(rows, info, note) {
    var t = today(), y = dayShift(1);
    var a1 = agg(rowsIn(rows, y, y)), a3 = agg(rows.filter(function (r) { return r.date < t && r.date >= dayShift(3); })), a7 = agg(rows.filter(function (r) { return r.date < t && r.date >= dayShift(7); })), aT = agg(rowsIn(rows, t, t));
    var out = [];
    var fk = fakeBuy(a3, S.acc) || fakeBuy(a7, S.acc);
    if (fk) out.push(['warn', fk.bill < 1 ? '⚠️ ข้อมูลไม่ตรงกัน — มีซื้อแต่ยอดขายเป็น ฿0' : '⚠️ จำนวนซื้ออาจไม่จริง — ยอดขายเฉลี่ย ' + baht(fk.bill) + '/การซื้อ ต่ำกว่าราคาโปรถูกสุดของ ' + fk.pr + ' (' + baht(fk.mp) + ')', fk.bill < 1 ? 'ทั้งต้นทุน/ซื้อ และ ROAS เชื่อไม่ได้ (ยอดซื้อไม่ได้ส่งมูลค่า หรือไม่ใช่ออเดอร์จริง) · เช็คยอดจริงกับหลังบ้านก่อนเพิ่มงบ' : 'อย่าตัดสินจากต้นทุน/ซื้อ · ดู ROAS แทน (3 วัน ' + a3.roas.toFixed(2) + ' · 7 วัน ' + a7.roas.toFixed(2) + ') · เช็คยอดจริงกับหลังบ้าน']);
    var cpaOk = !fk && a3.buy >= 2 && a3.rev > 0 && a3.cpa <= 200;
    var allHigh = a1.spend && a3.spend && a7.spend && a1.roas >= 2.5 && a3.roas >= 2.5 && a7.roas >= 2.5;
    if (allHigh) out.push(['good', 'ROAS ≥ 2.5 ทุกช่วง → เพิ่มเยอะได้ +500 ถึง +1,000', 'เมื่อวาน ' + a1.roas.toFixed(2) + ' · 3 วัน ' + a3.roas.toFixed(2) + ' · 7 วัน ' + a7.roas.toFixed(2)]);
    else if (cpaOk) out.push(['good', 'ต้นทุน/ซื้อ ' + baht(a3.cpa) + ' (3 วัน) ไม่เกิน ฿200 → เพิ่มงบได้เลย', (a3.cpa <= 120 ? 'ถูกมาก แนะนำ +300 ถึง +500' : 'แนะนำ +100 ถึง +300') + ' · ซื้อ ' + int(a3.buy) + ' ครั้งใน 3 วัน']);
    if (a3.spend && a7.spend && a3.roas < 1.5 && a7.roas < 1.5 && !cpaOk) out.push(['bad', 'แพงต่อเนื่อง: ROAS 3 วัน ' + a3.roas.toFixed(2) + ' และ 7 วัน ' + a7.roas.toFixed(2), 'ตามกฎทีม → ลดแรง −50% หรือปิด']);
    else if (a3.spend && a3.roas < 1 && !cpaOk) out.push(['bad', 'ROAS 3 วัน ' + a3.roas.toFixed(2) + ' ต่ำกว่าคุ้มทุน', 'ลด −30 ถึง −40% (ขั้นต่ำ 200)']);
    if (a7.chat >= 5 && !a7.buy) out.push(['warn', 'ทักแล้ว ' + int(a7.chat) + ' คน แต่ยังไม่มีคนซื้อ', a7.cpc && a7.cpc < 80 ? 'ทักถูก (' + baht(a7.cpc) + ') → คงงบ ปล่อยให้ครบ 5–7 วัน ถ้ายังไม่ขายค่อยปิด · ฝากซุปเช็กว่าคนทักถามอะไร' : 'ทักแพง (' + baht(a7.cpc) + ') และไม่ขาย → พิจารณาปิด']);
    var nNew = parseFloat(note['new']);
    if (!isNaN(nNew) && aT.spend > nNew * 1.1) out.push(['bad', 'วันนี้ใช้ไปแล้ว ' + baht(aT.spend) + ' เกินยอดใหม่ ' + baht(nNew), 'ต้องลดงบใน Facebook ให้ตรงแผน']);
    if (live(info) && !aT.spend && new Date().getHours() >= 11) out.push(['warn', 'วันนี้ยังไม่ใช้เงินเลย', 'งบตลอดชีพอาจหมด หรือระบบต่องบเที่ยงคืนไม่ได้ต่อ → กด "แก้ไขงบ" เพื่อเติม']);
    if (a7.imp && a7.ctr >= 2) out.push(['good', 'CTR ' + a7.ctr.toFixed(2) + '% — ครีเอทีฟดึงคนดี', 'ถ้าขายได้ด้วย ใช้คลิปนี้รุมยิงต่อได้']);
    if (!out.length) out.push(['mute', 'ยังไม่มีสัญญาณชัด', 'ROAS 3 วัน ' + (a3.spend ? a3.roas.toFixed(2) : '–') + ' · 7 วัน ' + (a7.spend ? a7.roas.toFixed(2) : '–') + ' → คงงบไว้ก่อน']);
    return out;
  }
  function chart(rows) {
    var days = []; for (var i = 6; i >= 0; i--) days.push(dayShift(i));
    var data = days.map(function (d) { var a = agg(rowsIn(rows, d, d)); return { d: d, s: a.spend, r: a.roas }; });
    var maxS = Math.max.apply(null, data.map(function (x) { return x.s; }).concat([1]));
    var maxR = Math.max.apply(null, data.map(function (x) { return x.r; }).concat([2]));
    var W = 440, H = 140, bw = W / 7;
    var bars = data.map(function (x, i) { var h = x.s / maxS * (H - 24); return '<rect x="' + (i * bw + 8) + '" y="' + (H - h) + '" width="' + (bw - 16) + '" height="' + h + '" rx="4" fill="' + (x.s ? '#93C5FD' : '#E2E8F0') + '"><title>' + x.d + ' ค่าแอด ' + baht(x.s) + ' ROAS ' + x.r.toFixed(2) + '</title></rect>'; }).join('');
    var pts = data.map(function (x, i) { return (i * bw + bw / 2) + ',' + (H - x.r / maxR * (H - 24)); });
    var line = '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#EA580C" stroke-width="2"/>' + data.map(function (x, i) { return '<circle cx="' + (i * bw + bw / 2) + '" cy="' + (H - x.r / maxR * (H - 24)) + '" r="3.5" fill="#EA580C"/>'; }).join('');
    var be = H - 1 / maxR * (H - 24);
    var labels = data.map(function (x) { return '<span>' + x.d.slice(8) + '/' + x.d.slice(5, 7) + '</span>'; }).join('');
    return '<div class="v2d-chart"><div class="v2d-legend"><span><i style="background:#93C5FD"></i>ค่าแอด</span><span><i style="background:#EA580C"></i>ROAS</span><span><i style="background:#0F172A;height:2px"></i>ROAS 1.0</span></div><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ค่าแอดและ ROAS 7 วัน" preserveAspectRatio="none">' + bars + '<line x1="0" x2="' + W + '" y1="' + be + '" y2="' + be + '" stroke="#0F172A" stroke-dasharray="4 4" stroke-width="1"/>' + line + '</svg><div class="v2d-days">' + labels + '</div></div>';
  }
  function renderDrawer() {
    var box = document.getElementById('fbV2DrawerInner'); if (!box) return;
    var acc = S.acc, rows = campRows(acc, D.name), a = agg(drawerPeriodRows(rows));
    var info = ((window.fbCampaignsMap && fbCampaignsMap[acc]) || {})[D.name] || {};
    var T = today(), note = (window._fbNotes && _fbNotes[T] && _fbNotes[T][D.name]) || { old: '', new: '' };
    var nm = jsq(D.name), on = info.status === 'ACTIVE';
    var lb = num(info.lifetime_budget), db = num(info.daily_budget);
    var budgetTxt = lb ? 'งบตลอดชีพ' : db ? 'งบรายวัน' : 'งบอยู่ระดับชุดโฆษณา (ABO)';
    var stop = info.stop_time ? ' · สิ้นสุด ' + String(info.stop_time).slice(0, 10) : '';
    var per = [['today', 'วันนี้'], ['yesterday', 'เมื่อวาน'], ['3d', '3 วัน'], ['7d', '7 วัน'], ['30d', '30 วัน']].map(function (p) { return '<button class="' + (D.period === p[0] ? 'on' : '') + '" onclick="event.stopPropagation();fbV2.dperiod(\'' + p[0] + '\')">' + p[1] + '</button>'; }).join('');
    var k = [['ค่าแอด', a.spend ? baht(a.spend) : '฿0', ''], ['ยอดขาย (FB)', baht(a.rev), a.buy ? 'บิลละ ' + baht(a.rev / a.buy) + (fakeBuy(a, S.acc) ? ' ⚠️ ต่ำกว่าราคาโปรถูกสุด' : '') : ''], ['%ADS', a.rev ? (a.spend / a.rev * 100).toFixed(1) + '%' : '–', a.rev ? 'ค่าแอด ÷ ยอดขาย' : ''], ['คนทัก', int(a.chat), a.chat ? baht(a.cpc) + '/ทัก' : ''], ['ซื้อ', int(a.buy), a.chat ? 'ปิด ' + a.close.toFixed(0) + '%' : ''], ['ต้นทุน/ซื้อ', a.buy && a.rev ? baht(a.cpa) : '–', a.buy && a.rev && a.cpa <= 200 ? 'ไม่เกิน ฿200' : ''], ['ROAS', a.spend ? a.roas.toFixed(2) : '–', ''], ['CTR', a.imp ? a.ctr.toFixed(2) + '%' : '–', '']];
    var o = parseFloat(note.old), n = parseFloat(note['new']), chg = '', ct = 'mute';
    if (note['new'] !== undefined && note['new'] !== '') { if (isNaN(n)) chg = 'ปิด'; else if (isNaN(o)) { chg = 'ใหม่'; ct = 'good'; } else if (n > o) { chg = '+' + (n - o); ct = 'good'; } else if (n < o) { chg = '−' + (o - n); ct = 'bad'; } else chg = 'คงเดิม'; }
    var h = '<div class="v2d-top"><div><div class="v2-dim">แคมเปญ · ' + esc(S.h ? S.h.displayName : acc) + '</div><h2>' + esc(D.name) + '</h2><div class="v2-dim">' + pill(on ? (live(info) ? 'ใช้งาน' : 'จบแล้ว') : (info.status === 'PAUSED' ? 'ปิดอยู่' : (info.status || '–')), on && live(info) ? 'good' : 'mute') + ' ' + esc(budgetTxt + stop) + '</div></div><button class="v2d-x" aria-label="ปิดแผง" onclick="event.stopPropagation();fbV2.dclose()">✕</button></div>';
    h += '<div class="v2-seg v2-seg-sm" role="group" aria-label="ช่วงเวลา">' + per + '</div>';
    if (!a.spend) h += '<div class="v2-banner v2-b-mute">ช่วงนี้ยังไม่มีค่าใช้จ่าย' + (D.period !== '7d' ? ' — <button class="v2-link" onclick="event.stopPropagation();fbV2.dperiod(\'7d\')">ดู 7 วัน</button>' : '') + '</div>';
    h += '<div class="v2d-kpis">' + k.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b><em>' + esc(x[2]) + '</em></div>'; }).join('') + '</div>';
    h += '<div class="v2d-sec">ค่าแอด + ROAS รายวัน (7 วันล่าสุด)</div>' + chart(rows);
    h += '<div class="v2d-sec">AI แนะนำ (ตามกฎทีม)</div><div class="v2d-ai">' + aiAdvice(rows, info, note).map(function (x) { return '<div class="v2d-tip v2d-' + x[0] + '"><b>' + esc(x[1]) + '</b><span>' + esc(x[2]) + '</span></div>'; }).join('') + '</div>';
    h += '<div class="v2d-plan"><div class="v2d-sec" style="margin:0 0 8px">แผนงบวันนี้ (' + T + ')</div><div class="v2d-planrow"><label>ยอดเก่า<input value="' + esc(note.old || '') + '" placeholder="+ กรอก" onclick="event.stopPropagation()" onchange="fbV2.dnote(\'old\',this.value)"></label><label>ยอดใหม่<input value="' + esc(note['new'] || '') + '" placeholder="+ กรอก" onclick="event.stopPropagation()" onchange="fbV2.dnote(\'new\',this.value)"></label><span>' + (chg ? pill(chg, ct) : '') + '</span></div></div>';
    h += '<div class="v2d-btns">' + (D.id ? '<button onclick="event.stopPropagation();fbV2.budget(\'' + nm + '\',\'' + D.id + '\')">แก้ไขงบประมาณ</button><button class="v2d-danger" onclick="event.stopPropagation();fbV2.toggle(\'' + nm + '\',\'' + D.id + '\',' + on + ')">' + (on ? 'ปิดแคมเปญ' : 'เปิดแคมเปญ') + '</button>' : '<span class="v2-dim">ไม่พบ ID แคมเปญ — แก้งบ/ปิดในหน้าเดิม</span>') + '<button class="v2d-dark" onclick="event.stopPropagation();fbV2.ceo()">สรุปให้ CEO</button></div>';
    h += '<div class="v2d-sec">โฆษณาในแคมเปญนี้</div><div id="fbAdCreativesBox" class="v2d-creatives"><button class="v2-link" onclick="event.stopPropagation();fbV2.creatives()">ดึง Ad Creatives จาก Facebook</button></div>';
    h += '<div class="v2-dim" style="margin-top:14px"><button class="v2-link" onclick="event.stopPropagation();fbV2.oldDetail()">เปิดแผงแบบเดิม</button></div>';
    box.innerHTML = h;
  }
  function openDrawer(name, id) {
    D.name = name; D.id = id || (((window.fbCampaignsMap && fbCampaignsMap[S.acc]) || {})[name] || {}).id || '';
    try { fbAccount = S.acc; } catch (e) {}
    var rows = drawerPeriodRows(campRows(S.acc, name));
    window._fbDetailCamp = { name: name, id: D.id, days: 7, _agg: (typeof _fbAgg === 'function' ? _fbAgg(rows) : null) };
    var dr = document.getElementById('fbV2Drawer');
    if (!dr) {
      dr = document.createElement('div'); dr.id = 'fbV2Drawer';
      dr.innerHTML = '<div class="v2d-back" onclick="fbV2.dclose()"></div><aside class="v2d-panel v2-wrap" role="dialog" aria-label="รายละเอียดแคมเปญ" id="fbV2DrawerInner" onclick="event.stopPropagation()"></aside>';
      document.body.appendChild(dr);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fbV2.dclose(); });
    }
    dr.style.display = 'block';
    renderDrawer();
    var p = document.getElementById('fbV2DrawerInner'); if (p) p.scrollTop = 0;
  }

  // ปิด/เปิดแคมเปญแล้ว ให้บันทึกลงช่อง ยอดเก่า → ยอดใหม่ ของวันนี้ด้วย
  function noteToggle(acc, name, wasOn) {
    var want = wasOn ? 'PAUSED' : 'ACTIVE', ci = (window.fbCampaignsMap[acc] || {})[name];
    if (!ci || ci.status !== want || typeof _fbNotesSave !== 'function') return;
    var T = _fbNotesDateKey(), cur = _fbNotesGet(T, name) || {};
    var prev = '';
    if (cur['new'] && cur['new'] !== 'ปิด') prev = cur['new'];
    else if (cur.old && cur.old !== 'ปิด') prev = cur.old;
    else { var lb = _fbNotesLookback(name, 'new', T); if (lb && lb.val && lb.val !== 'ปิด') prev = lb.val; }
    if (!prev && ci.daily_budget) prev = String(Math.round(ci.daily_budget));
    var sk = window._fbNotesSkipCheck; window._fbNotesSkipCheck = true;
    try {
      if (wasOn) { _fbNotesSave(T, name, 'old', prev || cur.old || ''); _fbNotesSave(T, name, 'new', 'ปิด'); }
      else if (cur['new'] === 'ปิด' || !cur['new']) { _fbNotesSave(T, name, 'old', 'ปิด'); _fbNotesSave(T, name, 'new', prev || ''); }
    } finally { window._fbNotesSkipCheck = sk; }
  }
  function afterModal(id) { var t = setInterval(function () { if (!document.getElementById(id)) { clearInterval(t); setTimeout(render, 600); } }, 300); }
  window.fbV2 = {
    open: open, render: render,
    aiFill: function (btn) {
      var acc = S.acc, prod = prodOfAcc(acc) || (S.p && S.p.product) || '';
      if (!window.aiPlanV2 || !window.aiPlanV2.fillAcc) { alert('ระบบ AI วิเคราะห์ Ads ยังไม่พร้อม ลองโหลดหน้าใหม่'); return; }
      if (!prod) { alert('ไม่พบว่าบัญชีนี้อยู่สินค้าไหน'); return; }
      btn.disabled = true; btn.textContent = 'AI กำลังวิเคราะห์…';
      setTimeout(function () {
        window.aiPlanV2.fillAcc(prod, acc, function (i, n) { btn.textContent = 'กำลังกรอก ' + i + '/' + n + '…'; }).then(function (r) {
          btn.disabled = false; btn.textContent = '🤖 AI กรอกยอดอัตโนมัติ';
          if (r && r.err) alert(r.err);
          else if (r && !r.cancel) alert('กรอกแล้ว ' + r.done + ' แคมเปญ' + (r.fail ? ' · ไม่สำเร็จ ' + r.fail : '') + '\nงบรวม ฿' + Math.round(r.so).toLocaleString() + ' → ฿' + Math.round(r.sn).toLocaleString());
          render();
        });
      }, 30);
    },
    go: function (l) { if (l === 'root') { S.p = S.pg = S.h = S.acc = null; } if (l === 'product') { S.pg = S.h = S.acc = null; } if (l === 'page') { S.h = S.acc = null; } S.lvl = l; render(); window.scrollTo(0, 0); },
    product: function (i) { S.p = FB_HIERARCHY[i]; S.pg = S.h = S.acc = null; S.owner = ''; S.lvl = 'product'; render(); window.scrollTo(0, 0); },
    page: function (i) { S.pg = S.p.pages[i]; S.h = S.acc = null; S.lvl = 'page'; render(); window.scrollTo(0, 0); },
    acct: function (hi, acc) { S.h = S.pg.accounts[hi]; S.acc = acc; S.lvl = 'acct'; window.fbAccount = acc; try { fbAccount = acc; } catch (e) {} render(); window.scrollTo(0, 0); },
    period: function (p) { S.period = p; render(); },
    sort: function (k) { S.sort = k; render(); },
    owner: function (o) { S.owner = o; render(); },
    note: function (name, field, val) { try { fbAccount = S.acc; _fbNotesSave(today(), name, field, String(val).trim()); } catch (e) { alert('บันทึกไม่สำเร็จ: ' + e.message); } setTimeout(render, 300); },
    detail: function (name, id) { try { openDrawer(name, id); } catch (e) { alert(e.message); } },
    /* 8 ธ.ค.: ไปหน้าบัญชีของแคมเปญ (จากหน้าอื่น เช่น คัดนางฟ้า) แล้วเปิดรายละเอียดแคมเปญ */
    goCamp: function (acc, name, id) { var P = window.FB_HIERARCHY || [], pi = -1, gi = -1, hi = -1; P.forEach(function (p, a) { (p.pages || []).forEach(function (pg, b) { (pg.accounts || []).forEach(function (h, c) { if (pi < 0 && (h.adAccounts || []).indexOf(acc) >= 0) { pi = a; gi = b; hi = c; } }); }); }); if (pi < 0) { alert('ไม่พบบัญชี ' + acc + ' ในแดชบอร์ด'); return; } open(document.getElementById('sb-fbv2')); fbV2.product(pi); fbV2.page(gi); fbV2.acct(hi, acc); var t0 = Date.now(); (function wait() { if (Array.isArray((window.fbDataMap || {})[acc]) || Date.now() - t0 > 12000) { fbV2.detail(name, id); return; } setTimeout(wait, 300); })(); },
    dclose: function () { var d = document.getElementById('fbV2Drawer'); if (d) d.style.display = 'none'; },
    dperiod: function (p) { D.period = p; renderDrawer(); },
    dnote: function (field, val) { try { fbAccount = S.acc; _fbNotesSave(today(), D.name, field, String(val).trim()); } catch (e) { alert('บันทึกไม่สำเร็จ: ' + e.message); } setTimeout(function () { renderDrawer(); render(); }, 300); },
    ceo: function () { try { fbAccount = S.acc; _openCEOReport(); } catch (e) { alert(e.message); } },
    creatives: function () { try { fbAccount = S.acc; fbLoadAdCreatives(D.id); } catch (e) { alert(e.message); } },
    oldDetail: function () { fbV2.dclose(); try { fbAccount = S.acc; fbOpenCampDetail(D.name, D.id); } catch (e) { alert(e.message); } },
    budget: function (name, id) { try { fbAccount = S.acc; fbUpdateBudget(name, id); var a0 = S.acc; [5000, 12000, 25000, 45000].forEach(function (ms) { setTimeout(function () { loadBud(a0, true); }, ms); }); } catch (e) { alert(e.message); } },
    toggle: function (name, id, on) { try { fbAccount = S.acc; var acc0 = S.acc; Promise.resolve(fbToggleStatus(name, id, on)).then(function () { try { noteToggle(acc0, name, on); } catch (e) {} setTimeout(function () { render(); if (document.getElementById('fbV2Drawer') && document.getElementById('fbV2Drawer').style.display !== 'none') renderDrawer(); }, 1500); }); } catch (e) { alert(e.message); } },
    move: function (hi) { try { fbNavProduct = S.p; fbNavPage = S.pg; _fbOpenMoveAcctModal(hi); afterModal('fbAcctMoveModal'); } catch (e) { alert(e.message); } },
    status: function (hi) { try { fbNavProduct = S.p; fbNavPage = S.pg; _fbOpenStatusModal(hi); afterModal('fbStatusModal'); } catch (e) { alert(e.message); } },
    old: function () {
      var sb = document.getElementById('sb-fb');
      try { switchView('fb', sb); fbNavProduct = S.p; fbNavPage = S.pg; fbNavHolder = S.h; fbAccount = S.acc; renderFB(); } catch (e) { alert(e.message); }
    }
  };

  function install() {
    if (document.getElementById('sb-fbv2')) return;
    var sb = document.getElementById('sb-fb'), wrap = document.querySelector('.content-wrap');
    if (!sb || !wrap) return setTimeout(install, 500);
    var item = document.createElement('div');
    item.className = 'sb-item'; item.id = 'sb-fbv2';
    item.innerHTML = '<span class="sb-icon">✨</span><span>Facebook Ads (ใหม่)</span>';
    item.onclick = function () { open(item); };
    sb.parentNode.insertBefore(item, sb.nextSibling);
    var view = document.createElement('div');
    view.id = 'fbV2View'; view.style.display = 'none';
    view.innerHTML = '<div class="v2-wrap" id="fbV2Inner"></div>';
    wrap.appendChild(view);
    var css = document.createElement('style');
    css.textContent = [
      '.v2-wrap{--ink:#0F172A;--mute:#475569;--line:#E5E7EB;--bg:#F5F6FA;--blue:#2563EB;font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:var(--ink);background:var(--bg);padding:24px 28px 64px;font-variant-numeric:tabular-nums;min-height:100vh;box-sizing:border-box}',
      '.v2-wrap *{box-sizing:border-box}.v2-wrap h1{margin:0;font-size:26px;font-weight:700;color:var(--ink)}.v2-wrap h2{margin:0;font-size:16px;font-weight:600;color:var(--ink)}',
      '.v2-crumbs{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:13px;color:var(--mute);margin-bottom:12px}.v2-crumbs b{color:var(--ink)}',
      '.v2-link{border:0;background:none;padding:0;font:inherit;color:#1D4ED8;font-weight:600;cursor:pointer;text-align:left}.v2-link:hover{text-decoration:underline}',
      '.v2-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:14px;margin-bottom:16px}.v2-sub{font-size:14px;color:var(--mute);margin-top:2px}',
      '.v2-seg{display:flex;flex-wrap:wrap;gap:4px;background:#E9EDF4;padding:4px;border-radius:10px}.v2-seg button{height:36px;padding:0 14px;border:0;border-radius:7px;background:transparent;color:var(--mute);font:inherit;font-size:13px;cursor:pointer}.v2-seg button.on{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.06)}.v2-seg-sm button{height:32px;padding:0 10px}',
      '.v2-card{background:#fff;border:1px solid var(--line);border-radius:12px}.v2-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}.v2-kpi{padding:14px 16px}.v2-lbl{font-size:12px;color:var(--mute)}.v2-val{font-size:24px;font-weight:700;margin:2px 0}.v2-note{font-size:12px;color:var(--mute);min-height:16px}',
      '.v2-t-good{color:#15803D}.v2-t-warn{color:#B45309}.v2-t-bad{color:#B91C1C}.v2-t-mute{color:var(--mute)}',
      '.v2-row3{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:16px}.v2-flag{flex:1 1 200px;display:flex;gap:12px;align-items:center;border-radius:12px;padding:12px 16px;font-size:13px}.v2-flag b{font-size:24px}',
      '.v2-flag.v2-good{background:#F0FDF4;border:1px solid #BBF7D0;color:#14532D}.v2-flag.v2-warn{background:#FFFBEB;border:1px solid #FDE68A;color:#78350F}.v2-flag.v2-bad{background:#FEF2F2;border:1px solid #FECACA;color:#7F1D1D}',
      '.v2-tablecard{overflow:hidden;margin-bottom:16px}.v2-tablehead{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:12px 18px;border-bottom:1px solid var(--line)}.v2-scroll{overflow-x:auto}',
      '.v2-table{width:100%;border-collapse:collapse;font-size:13px;min-width:860px}.v2-table th{padding:10px 12px;font-size:12px;font-weight:600;color:var(--mute);text-align:left;border-bottom:1px solid var(--line);white-space:nowrap;background:#FAFBFD}.v2-table td{padding:10px 12px;border-bottom:1px solid #F0F2F6;vertical-align:middle}.v2-table .r{text-align:right}.v2-table .c{text-align:center}',
      '.v2-click{cursor:pointer}.v2-click:hover td{background:#F8FAFF}.v2-dot{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:8px}.v2-dim{color:var(--mute);font-size:12px}.v2-chev{color:#94A3B8;font-size:18px}',
      '.v2-share{display:flex;align-items:center;gap:8px}.v2-share span{width:84px;text-align:right}.v2-share i{width:90px;height:8px;background:#EEF1F6;border-radius:99px;overflow:hidden;display:block}.v2-share em{display:block;height:100%;background:#94A3B8;border-radius:99px}.v2-share small{color:var(--mute)}',
      '.v2-pill{display:inline-block;min-width:44px;text-align:center;padding:3px 9px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap}.v2-pill.v2-good{background:#DCFCE7;color:#15803D}.v2-pill.v2-warn{background:#FEF3C7;color:#B45309}.v2-pill.v2-bad{background:#FEE2E2;color:#B91C1C}.v2-pill.v2-mute{background:#F1F5F9;color:var(--mute)}',
      '.v2-foot{padding:10px 18px;font-size:12px;color:var(--mute);border-top:1px solid var(--line)}.v2-ell{max-width:440px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}.v2-tags{display:flex;gap:6px;margin-top:4px;flex-wrap:wrap}.v2-tag{font-size:11px;padding:1px 8px;border-radius:99px;background:#EFF4FF;color:#1D4ED8}.v2-tag-mute{background:#F1F5F9;color:#334155}',
      '.v2-head2{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin:8px 0 12px}.v2-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.v2-chips button{height:34px;padding:0 14px;border-radius:99px;border:1px solid #D7DBE3;background:#fff;font:inherit;font-size:13px;font-weight:600;cursor:pointer;color:var(--ink)}.v2-chips button.on{background:var(--blue);border-color:var(--blue);color:#fff}',
      '.v2-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.v2-pagecard{display:flex;flex-direction:column;gap:12px;padding:16px;text-align:left;font:inherit;color:var(--ink);cursor:pointer}.v2-pagecard:hover{border-color:#93C5FD}.v2-pc-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.v2-rbox{flex:none;display:inline-flex;flex-direction:column;align-items:flex-end;padding:6px 10px;border-radius:10px;line-height:1.1}.v2-rbox small{font-size:10px;font-weight:600;letter-spacing:.04em}.v2-rbox b{font-size:22px;font-weight:700}.v2-rb-good{background:#F0FDF4;color:#15803D}.v2-rb-warn{background:#FFFBEB;color:#B45309}.v2-rb-bad{background:#FEF2F2;color:#B91C1C}.v2-rb-mute{background:#F8FAFC;color:#475569}.v2-pc-nums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;font-weight:600;font-size:14px}.v2-pc-nums small,.v2-acct-nums small{display:block;font-size:11px;color:var(--mute);font-weight:400}.v2-more{font-size:13px;font-weight:600;color:#1D4ED8}',
      '.v2-h2{margin:8px 0 12px!important}.v2-list{display:flex;flex-direction:column;gap:10px}.v2-acct{display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding:14px 18px;text-align:left;font:inherit;color:var(--ink);cursor:pointer;width:100%}.v2-acct:hover{border-color:#93C5FD}.v2-av{width:42px;height:42px;border-radius:50%;background:#EFF4FF;color:#1D4ED8;display:flex;align-items:center;justify-content:center;font-weight:700;flex:none}',
      '.v2-acct-name{flex:1 1 200px;display:flex;flex-direction:column}.v2-acct-name small{font-size:12px;color:var(--mute)}.v2-acct-nums{display:flex;gap:22px;font-weight:600}.v2-empty{color:var(--mute);cursor:default}.v2-acct-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.v2-mini{font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;border:1px dashed #F59E0B;color:#B45309;background:#FFFBEB;cursor:pointer;line-height:1.4}.v2-mini:hover{filter:brightness(.96)}.v2-mini-red{border-color:#FCA5A5;color:#B91C1C;background:#FEF2F2}',
      '.v2-banner{padding:12px 16px;border-radius:12px;font-size:14px;margin-bottom:14px}.v2-b-bad{background:#FEF2F2;border:1px solid #FECACA;color:#7F1D1D}.v2-b-mute{background:#fff;border:1px dashed #CBD5E1;color:#334155}',
      '.v2-actions{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}.v2-actions button{height:40px;padding:0 14px;border-radius:10px;border:1px solid #D7DBE3;background:#fff;font:inherit;font-size:13px;cursor:pointer;color:var(--ink)}',
      '.v2-camp .v2-cname{max-width:320px;overflow:hidden}.v2-camp .v2-cname .v2-ell{max-width:300px}.v2-plan{background:#FFFBEB!important}.v2-plan input{width:66px;height:34px;border:1px solid #FCD34D;border-radius:6px;text-align:center;font:inherit;font-size:13px;font-weight:600;background:#fff;color:var(--ink)}',
      '.v2-btns{white-space:nowrap}.v2-btns button{height:32px;padding:0 10px;margin:0 2px;border-radius:8px;border:1px solid #D7DBE3;background:#fff;font:inherit;font-size:12px;cursor:pointer;color:var(--ink)}',
      '#fbV2Drawer{display:none;position:fixed;inset:0;z-index:2100}.v2d-back{position:absolute;inset:0;background:rgba(15,23,42,.35)}',
      '.v2d-panel{position:absolute!important;top:0;right:0;bottom:0;width:540px;max-width:100vw;min-height:0!important;background:#fff!important;overflow-y:auto;padding:20px 22px 40px!important;box-shadow:-12px 0 40px rgba(15,23,42,.2);display:flex;flex-direction:column;gap:14px}',
      '.v2d-top{display:flex;justify-content:space-between;gap:12px}.v2d-top h2{font-size:16px!important;line-height:1.45;margin:2px 0 6px!important;word-break:break-word}.v2d-x{flex:none;width:40px;height:40px;border-radius:10px;border:1px solid var(--line);background:#fff;cursor:pointer;font-size:16px}',
      '.v2d-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.v2d-kpis div{background:#F8FAFC;border-radius:10px;padding:10px 12px}.v2d-kpis small{display:block;font-size:11px;color:var(--mute)}.v2d-kpis b{display:block;font-size:18px}.v2d-kpis em{font-style:normal;font-size:11px;color:var(--mute)}',
      '.v2d-sec{font-size:13px;font-weight:600;margin-top:4px}.v2d-chart{background:#F8FAFC;border-radius:12px;padding:12px}.v2d-chart svg{width:100%;height:140px;display:block}.v2d-legend{display:flex;gap:14px;font-size:11px;color:var(--mute);margin-bottom:6px}.v2d-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:middle}.v2d-days{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:11px;color:var(--mute);margin-top:4px}',
      '.v2d-ai{display:flex;flex-direction:column;gap:8px}.v2d-tip{border-radius:12px;padding:10px 14px;display:flex;flex-direction:column;gap:2px;font-size:13px}.v2d-tip b{font-size:13px}.v2d-good{background:#F0FDF4;border:1px solid #BBF7D0;color:#14532D}.v2d-warn{background:#FFFBEB;border:1px solid #FDE68A;color:#78350F}.v2d-bad{background:#FEF2F2;border:1px solid #FECACA;color:#7F1D1D}.v2d-mute{background:#F8FAFC;border:1px solid var(--line);color:#334155}',
      '.v2d-plan{background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:12px 14px}.v2d-planrow{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end}.v2d-planrow label{font-size:12px;color:#78350F}.v2d-planrow input{display:block;width:100%;margin-top:4px;height:42px;border:1px solid #FCD34D;border-radius:8px;text-align:center;font:inherit;font-weight:700;background:#fff}',
      '.v2d-btns{display:flex;flex-wrap:wrap;gap:8px}.v2d-btns button{flex:1 1 140px;height:44px;border-radius:10px;border:1px solid #D7DBE3;background:#fff;font:inherit;font-weight:600;cursor:pointer;color:var(--ink)}.v2d-btns .v2d-danger{border-color:#FECACA;color:#B91C1C}.v2d-btns .v2d-dark{background:#0F172A;color:#fff;border-color:#0F172A}',
      '.v2d-creatives{background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:12px;padding:14px;text-align:center}',
      '@media (max-width:640px){.v2-wrap{padding:16px}.v2-acct-nums{gap:14px}}'
    ].join('\n');
    document.head.appendChild(css);
    document.addEventListener('click', function (e) { var it = e.target.closest && e.target.closest('.sb-item'); if (it && it.id !== 'sb-fbv2') { var v = document.getElementById('fbV2View'); if (v) v.style.display = 'none'; } }, true);
    var last = -1;
    setInterval(function () { var v = document.getElementById('fbV2View'); if (!v || v.style.display === 'none' || !window.fbDataMap) return; if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#fbV2View input')) return; var n = 0; for (var k in fbDataMap) n += (fbDataMap[k] || []).length; if (n !== last) { last = n; render(); } }, 15000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
