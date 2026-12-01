/* v2-autobid.js — วิเคราะห์อัตโนมัติ (ตั้งกติกาต่อเพจ) · Claude 1 ธ.ค. 2569
   Worker เช็คทุก 30 นาที (cron) → ยอดวันนี้ของแคมเปญที่เปิดอยู่ในบัญชีของเพจ → ถึงเวลาขั้นไหนและเข้าเงื่อนไข → เพิ่ม/ลด/ปิด
   โหมด "ทดลอง" = บันทึกว่าจะทำอะไร แต่ไม่เปลี่ยนจริง · "ทำจริง" = ปรับงบใน Facebook */
(function () {
  if (window.autoBidV2) return;
  var API = 'https://richbiotech-fb-proxy.ads02.workers.dev/_fb/auto/';
  var S = { d: null, err: '', ed: null, test: null, busy: false };
  function tok() { try { return localStorage.getItem('rb_auth_token'); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function post(p, body) { body = body || {}; body.token = tok(); return fetch(API + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); }
  function hier() { return window.FB_HIERARCHY || []; }
  function pagesOf(prod) { var o = []; hier().forEach(function (p) { if (p.product === prod) (p.pages || []).forEach(function (pg) { if (o.indexOf(pg.name) < 0) o.push(pg.name); }); }); return o; }
  function accsOf(prod, page) { var o = [], mv = window._fbAcctMoveMap || {}; hier().forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) { var m = mv[ac.displayName], pr = (m && m.product) || p.product, pn = (m && m.page) || pg.name; if (pr === prod && pn === page) (ac.adAccounts || []).forEach(function (a) { if (o.indexOf(a) < 0) o.push(a); }); }); }); }); return o; }
  function accObj(name) { var m = (window.FB_ACCOUNTS_META || []).filter(function (x) { return x.name === name; })[0]; var t = (window.FB_TOKENS || {})[name], key = (typeof t === 'string' && /^[A-Za-z0-9_]{2,40}$/.test(t)) ? t : name; return m ? { id: m.id, name: name, key: key } : null; }
  function spendY(name) { var y = new Date(); y.setDate(y.getDate() - 1); var ys = y.getFullYear() + '-' + ('0' + (y.getMonth() + 1)).slice(-2) + '-' + ('0' + y.getDate()).slice(-2), s = 0; ((window.fbDataMap || {})[name] || []).forEach(function (r) { if (r.date === ys) s += +r.spend || 0; }); return s; }
  var DEF_STAGES = [
    { at: '11:00', kind: 'up', minBuy: 1, minRoas: 2, newBuy: 1, spendPct: 30, pct: 10 },
    { at: '11:00', kind: 'down', minBuy: 0, minRoas: 1.4, spendPct: 30, pct: 10 },
    { at: '14:00', kind: 'up', minBuy: 1, minRoas: 2, newBuy: 1, spendPct: 45, pct: 10 },
    { at: '14:00', kind: 'down', minBuy: 0, minRoas: 1.4, spendPct: 45, stall: true, pct: 10 },
    { at: '17:00', kind: 'up', minBuy: 1, minRoas: 2, newBuy: 1, spendPct: 60, pct: 10 },
    { at: '17:00', kind: 'down', minBuy: 0, minRoas: 1.4, spendPct: 60, stall: true, pct: 10 },
    { at: '20:00', kind: 'up', minBuy: 1, minRoas: 2, newBuy: 1, spendPct: 75, pct: 10 },
    { at: '20:00', kind: 'down', minBuy: 0, minRoas: 1.4, spendPct: 75, stall: true, pct: 10 }
  ];
  function load() { post('list').then(function (j) { if (j.error) { S.err = j.error === 'auth' ? 'กรุณาล็อกอินแดชบอร์ดใหม่' : j.error; } else { S.d = j; S.err = ''; } render(); }).catch(function () { S.err = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'; render(); }); }
  function stageTxt(s) {
    var pre = (s.spendPct ? 'ใช้ไป ≥ ' + s.spendPct + '% ของงบวันนี้ และ ' : '') + (s.spendMin ? 'ใช้ไป ≥ ฿' + s.spendMin + ' และ ' : '');
    if (s.kind === 'up') return pre + 'ซื้อ ≥ ' + (s.minBuy || 0) + (s.newBuy ? ' และซื้อเพิ่มจากรอบก่อน ≥ ' + s.newBuy : '') + (s.minRoas ? ' และ ROAS ≥ ' + s.minRoas : '') + (s.maxCpa ? ' และ ฿/ซื้อ ≤ ' + s.maxCpa : '') + ' → <b class="ab-up">เพิ่ม ' + s.pct + '%</b>';
    var c = []; if (s.minBuy) c.push('ซื้อ < ' + s.minBuy); if (s.minRoas) c.push('ROAS < ' + s.minRoas); if (s.maxCpa) c.push('฿/ซื้อ > ' + s.maxCpa); if (s.stall) c.push('ซื้อไม่เพิ่มจากรอบก่อน');
    return pre + (c.length ? '(' + c.join(' หรือ ') + ')' : 'ทุกแคมเปญ') + ' → <b class="ab-dn">' + (s.kind === 'pause' ? 'ปิดแคมเปญ' : 'ลด ' + s.pct + '%') + '</b>';
  }
  function newRule() { var prods = []; hier().forEach(function (p) { if (prods.indexOf(p.product) < 0) prods.push(p.product); }); var pr = prods[0] || ''; return { id: '', prod: pr, page: pagesOf(pr)[0] || '', acts: null, stages: JSON.parse(JSON.stringify(DEF_STAGES)), from: '09:00', maxUpPct: 30, pauseIfStuck: false, newDays: 3, cheapDays: 7, cheapMsg: 0, newUpTo: 400, longBad: true, badRoas: 1.4, badSpend: 100, badDays: 3, longDays: 7, reopen: true, mode: 'test', on: true }; }
  function render() {
    var el = document.getElementById('abInner'); if (!el) return;
    var h = '<div class="ab-wrap"><div class="ab-head"><div><h1>วิเคราะห์อัตโนมัติ</h1><div class="ab-sub">ตั้งกติกาต่อเพจ · ระบบเช็คยอด<b>วันนี้</b>ของแคมเปญที่เปิดอยู่ทุก 30 นาที แล้วเพิ่ม/ลด/ปิดตามเวลาที่ตั้ง (ทำงานเองแม้ไม่ได้เปิดแดชบอร์ด) · มีการปรับเมื่อไรส่งสรุปเข้า LINE ส่วนตัว · กติกาใหม่เริ่มเป็นโหมด <b>ทดลอง</b> (บันทึกว่าจะทำอะไร ไม่เปลี่ยนจริง)</div></div>';
    if (S.d && S.d.admin) h += '<button class="ab-sw ' + (S.d.on ? 'on' : 'off') + '" onclick="autoBidV2.master()">' + (S.d.on ? '● ระบบเปิดอยู่ — กดหยุดทั้งหมด' : '■ หยุดทั้งหมดอยู่ — กดเปิด') + '</button>';
    h += '</div>';
    if (S.err) h += '<div class="ab-note bad">' + esc(S.err) + '</div>';
    if (!S.d) { el.innerHTML = h + '<div class="ab-card">กำลังโหลด…</div></div>'; return; }
    if (S.ed) { el.innerHTML = h + editor() + '</div>'; return; }
    h += '<div class="ab-bar"><button class="ab-btn" onclick="autoBidV2.add()">+ ตั้งกติกาเพจใหม่</button><span class="ab-sub">ตอนนี้ ' + esc(S.d.now.hm) + ' น. · เช็คทุก :00 และ :30</span>' + (S.d.admin ? '<span style="margin-left:auto;display:flex;gap:6px;align-items:center"><button class="ab-sw ' + (S.d.line ? 'on' : 'off') + '" style="padding:6px 12px;font-size:13px" onclick="autoBidV2.line()">' + (S.d.line ? '💬 ส่งผลเข้า LINE ส่วนตัว: เปิด' : '💬 ส่งผลเข้า LINE ส่วนตัว: ปิด') + '</button><button class="ab-btn ghost" style="padding:6px 12px;font-size:13px" onclick="autoBidV2.lineTest(this)">ส่งทดสอบ</button></span>' : '') + '</div>';
    if (!S.d.rules.length) h += '<div class="ab-card ab-empty">ยังไม่มีกติกา — กด <b>+ ตั้งกติกาเพจใหม่</b></div>';
    S.d.rules.forEach(function (r, i) {
      var st = (S.d.state || {})[r.id] || {}, nCamp = Object.keys(st).length, nAct = 0; Object.keys(st).forEach(function (k) { nAct += (st[k].done || []).length; });
      h += '<div class="ab-card"><div class="ab-rh"><div><b>' + esc(r.page) + '</b> <span class="ab-sub">' + esc(r.prod || '') + ' · ' + (r.acts || []).length + ' บัญชี · ตั้งโดย ' + esc(r.by || '-') + '</span></div><div class="ab-tags">' +
        '<span class="ab-pill ' + (r.on ? (r.mode === 'live' ? 'live' : 'test') : 'off') + '">' + (r.on ? (r.mode === 'live' ? 'ทำจริง' : 'ทดลอง') : 'ปิดอยู่') + '</span></div></div>' +
        '<div class="ab-st">' + r.stages.map(function (s) { return '<div><span class="ab-t">' + esc(s.at) + '</span> ' + stageTxt(s) + '</div>'; }).join('') + '</div>' +
        '<div class="ab-sub">เริ่มทำงาน ' + esc(r.from || '00:00') + ' น. · เพิ่มรวมไม่เกิน ' + r.maxUpPct + '% ต่อวัน · ลดไม่ได้ (ใช้ไปเกือบหมด) → ' + (r.pauseIfStuck ? 'ปิดพัก' : 'ข้าม') + (r.longBad !== false ? ' · แย่ ' + (r.badDays || 3) + ' วัน + ' + (r.longDays || 7) + ' วันแย่ (ROAS < ' + (r.badRoas == null ? 1.4 : r.badRoas) + ') → ปิดถาวร' : '') + ' · ตัวใหม่ < ' + (r.newDays == null ? 3 : r.newDays) + ' วันไม่แตะ' + (nCamp ? ' · วันนี้ทำไปแล้ว ' + nAct + ' ครั้ง ใน ' + nCamp + ' แคมเปญ' : '') + '</div>' +
        '<div class="ab-act"><button onclick="autoBidV2.test(' + i + ',this)">ทดสอบตอนนี้ (ไม่เปลี่ยนจริง)</button><button onclick="autoBidV2.edit(' + i + ')">แก้ไข</button><button onclick="autoBidV2.flip(' + i + ',\'on\')">' + (r.on ? 'ปิดกติกา' : 'เปิดกติกา') + '</button><button onclick="autoBidV2.flip(' + i + ',\'mode\')">' + (r.mode === 'live' ? 'เปลี่ยนเป็นทดลอง' : 'เปลี่ยนเป็นทำจริง') + '</button><button class="del" onclick="autoBidV2.del(' + i + ')">ลบ</button></div>';
      if (S.test && S.test.i === i) h += testBox(S.test);
      h += '</div>';
    });
    var lg = (S.d.log || []).slice().reverse().filter(function (x) { return x.date === S.d.now.date; });
    h += '<div class="ab-card"><h3>บันทึกวันนี้ (' + lg.length + ')</h3>' + (lg.length ? '<div class="ab-tw"><table class="ab-tb"><thead><tr><th>เวลา</th><th>เพจ / แคมเปญ</th><th class="n">ใช้ไป</th><th class="n">ซื้อ</th><th class="n">ROAS</th><th>ผล</th></tr></thead><tbody>' + lg.map(function (x) { return '<tr><td>' + esc(x.hm || '') + (x.dry ? '<div class="ab-pill test">ทดลอง</div>' : '') + '</td><td>' + (x.err ? '<b style="color:#B91C1C">' + esc(x.act) + ': ' + esc(x.err) + '</b>' : '<div class="ab-cn">' + esc(x.cn) + '</div><div class="ab-sub">' + esc(x.page) + ' · ' + esc(x.act) + ' · ' + esc(x.via) + '</div>') + '</td><td class="n">' + (x.spend != null ? '฿' + x.spend : '') + '</td><td class="n">' + (x.pur != null ? x.pur : '') + '</td><td class="n">' + (x.roas != null ? x.roas : '') + '</td><td>' + esc(x.res || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="ab-sub">ยังไม่มีการปรับวันนี้</div>') + '</div>';
    el.innerHTML = h + '</div>';
  }
  function testBox(t) {
    if (t.busy) return '<div class="ab-test">กำลังทดสอบกับยอดวันนี้…</div>';
    if (t.err) return '<div class="ab-test bad">' + esc(t.err) + '</div>';
    var L = t.log || [];
    return '<div class="ab-test"><b>ถ้าระบบทำตอนนี้ (' + esc(t.now) + '):</b> ' + (L.length ? L.length + ' รายการ' : 'ยังไม่มีแคมเปญเข้าเงื่อนไข') + L.map(function (x) { return '<div class="ab-tl">' + (x.err ? '<b style="color:#B91C1C">' + esc(x.act) + ': ' + esc(x.err) + '</b>' : '<span class="ab-t">' + esc(x.kind === 'up' ? 'เพิ่ม' : x.kind === 'pause' ? 'ปิด' : x.kind === 'skip' ? 'ไม่แตะ' : x.kind === 'newup' ? 'ตัวใหม่ เพิ่ม' : x.kind === 'perm' ? 'ปิดถาวร' : x.kind === 'keep' ? 'คงไว้' : x.kind === 'reopen' ? 'เปิดคืน' : 'ลด') + '</span> ' + esc(x.cn) + ' <span class="ab-sub">(' + esc(x.act) + ' · ใช้ ฿' + x.spend + (x.pur != null ? ' · ซื้อ ' + x.pur : '') + (x.newPur != null ? ' (เพิ่มจากรอบก่อน ' + x.newPur + ')' : '') + (x.kind === 'perm' || x.kind === 'keep' || x.kind === 'reopen' ? ' · ยอด 7 วัน' : '') + (x.roas != null ? ' · ROAS ' + x.roas : '') + ')</span><div class="ab-sub">→ ' + esc(x.res) + '</div>') + '</div>'; }).join('') + '<div class="ab-sub" style="margin-top:4px">ทดสอบใช้เวลาตอนนี้เทียบทุกขั้นที่ถึงเวลาแล้ว · ไม่บันทึกและไม่เปลี่ยนงบจริง</div></div>';
  }
  function editor() {
    var r = S.ed, prods = []; hier().forEach(function (p) { if (prods.indexOf(p.product) < 0) prods.push(p.product); });
    var pages = pagesOf(r.prod), accs = accsOf(r.prod, r.page), sel = r.acts ? r.acts.map(function (a) { return a.name; }) : accs;
    var h = '<div class="ab-card ab-ed"><h3>' + (r.id ? 'แก้กติกา' : 'ตั้งกติกาเพจใหม่') + '</h3><div class="ab-g">';
    h += '<label>สินค้า<select onchange="autoBidV2.f(\'prod\',this.value)">' + prods.map(function (p) { return '<option' + (p === r.prod ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>';
    h += '<label>เพจ<select onchange="autoBidV2.f(\'page\',this.value)">' + pages.map(function (p) { return '<option' + (p === r.page ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>';
    h += '<div class="full"><div class="ab-lbl">บัญชีโฆษณาของเพจนี้ (ติ๊กบัญชีที่ให้ระบบดูแล)</div><div class="ab-accs">' + (accs.length ? accs.map(function (a, i) { var on = sel.indexOf(a) >= 0, sp = spendY(a); return '<label class="ab-acc"><input type="checkbox"' + (on ? ' checked' : '') + ' onchange="autoBidV2.acc(' + i + ',this.checked)"> ' + esc(a) + (sp ? ' <span class="ab-sub">฿' + Math.round(sp).toLocaleString() + ' เมื่อวาน</span>' : '') + '</label>'; }).join('') : '<span class="ab-sub">ไม่พบบัญชีของเพจนี้ในแดชบอร์ด</span>') + '</div></div>';
    h += '</div><div class="ab-lbl" style="margin-top:12px">ขั้นตามเวลา (ดูยอด<b>สะสมของวันนี้</b> · แต่ละขั้นทำได้ครั้งเดียวต่อแคมเปญต่อวัน)</div><div class="ab-tw"><table class="ab-tb ab-stt"><thead><tr><th>เวลา</th><th>ทำ</th><th>ใช้ไป ≥ % งบวันนี้</th><th>ใช้ไป ≥ ฿</th><th>ซื้อ</th><th>ซื้อเพิ่มจากรอบก่อน</th><th>ROAS</th><th>฿/ซื้อ</th><th>%</th><th></th></tr></thead><tbody>';
    r.stages.forEach(function (s, i) {
      var up = s.kind === 'up';
      h += '<tr><td><input type="time" value="' + esc(s.at) + '" onchange="autoBidV2.s(' + i + ',\'at\',this.value)"></td>' +
        '<td><select onchange="autoBidV2.s(' + i + ',\'kind\',this.value)"><option value="up"' + (up ? ' selected' : '') + '>เพิ่มงบ</option><option value="down"' + (s.kind === 'down' ? ' selected' : '') + '>ลดงบ</option><option value="pause"' + (s.kind === 'pause' ? ' selected' : '') + '>ปิดแคมเปญ</option></select></td>' +
        '<td><input type="number" min="0" max="100" step="5" value="' + (s.spendPct || 0) + '" title="0 = ไม่ใช้" onchange="autoBidV2.s(' + i + ',\'spendPct\',+this.value)"></td>' +
        '<td><input type="number" min="0" step="50" value="' + (s.spendMin || 0) + '" title="0 = ไม่ใช้" onchange="autoBidV2.s(' + i + ',\'spendMin\',+this.value)"></td>' +
        '<td><span class="ab-op">' + (up ? '≥' : '<') + '</span><input type="number" min="0" value="' + (s.minBuy || 0) + '" onchange="autoBidV2.s(' + i + ',\'minBuy\',+this.value)"></td>' +
        '<td>' + (up ? '<span class="ab-op">≥</span><input type="number" min="0" value="' + (s.newBuy || 0) + '" title="0 = ไม่ใช้" onchange="autoBidV2.s(' + i + ',\'newBuy\',+this.value)">' : s.kind === 'down' ? '<label class="ab-chk" style="white-space:nowrap"><input type="checkbox"' + (s.stall ? ' checked' : '') + ' onchange="autoBidV2.s(' + i + ',\'stall\',this.checked)"> ไม่เพิ่ม → ลด</label>' : '<span class="ab-sub">–</span>') + '</td>' +
        '<td><span class="ab-op">' + (up ? '≥' : '<') + '</span><input type="number" min="0" step="0.1" value="' + (s.minRoas || 0) + '" onchange="autoBidV2.s(' + i + ',\'minRoas\',+this.value)"></td>' +
        '<td><span class="ab-op">' + (up ? '≤' : '>') + '</span><input type="number" min="0" step="10" value="' + (s.maxCpa || 0) + '" title="0 = ไม่ใช้" onchange="autoBidV2.s(' + i + ',\'maxCpa\',+this.value)"></td>' +
        '<td>' + (s.kind === 'pause' ? '<span class="ab-sub">–</span>' : '<input type="number" min="1" max="50" value="' + (s.pct || 10) + '" onchange="autoBidV2.s(' + i + ',\'pct\',+this.value)">') + '</td>' +
        '<td><button class="ab-x" onclick="autoBidV2.rm(' + i + ')">✕</button></td></tr>';
    });
    h += '</tbody></table></div><div class="ab-sub">ค่าเริ่มต้นอิง ROAS: <b>ROAS ≥ 2 และมีซื้อเพิ่มจากรอบก่อน → เพิ่ม 10%</b> · <b>ROAS 1.4–2 → คงไว้</b> · <b>ROAS &lt; 1.4 หรือซื้อไม่เพิ่มจากรอบก่อน → ลด 10%</b> · เช็คเมื่อใช้ไปถึง % ของงบวันนี้ที่ตั้ง (ตัวงบหลักพันก็ใช้ % เดียวกัน) · ใส่ 0 = ไม่ใช้เงื่อนไขนั้น · ลด/ปิด: เมื่อเข้าเงื่อนไขใช้ไป <b>และ</b> ซื้อน้อยกว่า <b>หรือ</b> ROAS ต่ำกว่า <b>หรือ</b> ฿/ซื้อสูงกว่า <b>หรือ</b> ซื้อไม่เพิ่ม · % คิดจากงบของวันนี้ (งบตลอดชีพ = ที่เหลือ + ที่ใช้วันนี้) ไม่ใช่งบสะสมทั้งก้อน</div>';
    h += '<button class="ab-btn ghost" style="margin-top:8px" onclick="autoBidV2.addStage()">+ เพิ่มขั้น</button>';
    h += '<div class="ab-g" style="margin-top:12px"><label>เริ่มทำงานตั้งแต่<input type="time" value="' + esc(r.from || '09:00') + '" onchange="autoBidV2.f(\'from\',this.value)"></label>' +
      '<label>เพิ่มรวมไม่เกินต่อวัน (%)<input type="number" min="5" max="100" value="' + r.maxUpPct + '" onchange="autoBidV2.f(\'maxUpPct\',+this.value)"></label>' +
      '<div class="full ab-lbl" style="margin-top:6px">แคมเปญที่ยิงใหม่</div>' +
      '<label>ไม่แตะแคมเปญอายุน้อยกว่า (วัน)<input type="number" min="0" max="14" value="' + (r.newDays == null ? 3 : r.newDays) + '" onchange="autoBidV2.f(\'newDays\',+this.value)"></label>' +
      '<label>ถ้าค่าทักถูก ปล่อยได้ถึง (วัน)<input type="number" min="0" max="14" value="' + (r.cheapDays == null ? 7 : r.cheapDays) + '" onchange="autoBidV2.f(\'cheapDays\',+this.value)"></label>' +
      '<label>ค่าทักถือว่าถูกเมื่อ ≤ ฿ (0 = ไม่ใช้)<input type="number" min="0" step="5" value="' + (r.cheapMsg || 0) + '" onchange="autoBidV2.f(\'cheapMsg\',+this.value)"></label>' +
      '<label>มีซื้อทั้งวันที่ 1 และ 2 → เพิ่มงบรายวันเป็น ฿ (0 = ไม่ใช้)<input type="number" min="0" step="100" value="' + (r.newUpTo == null ? 400 : r.newUpTo) + '" onchange="autoBidV2.f(\'newUpTo\',+this.value)"></label>' +
      '<div class="full ab-lbl" style="margin-top:6px">เช็คย้อนหลังทุกเช้า (ตอนเริ่มทำงาน)</div>' +
      '<label class="full ab-chk"><input type="checkbox"' + (r.longBad !== false ? ' checked' : '') + ' onchange="autoBidV2.f(\'longBad\',this.checked)"> แย่ติดกัน <b>' + (r.badDays || 3) + ' วัน</b> → ดูภาพรวม <b>' + (r.longDays || 7) + ' วัน</b>: ถ้ายังดี = <b>คงไว้</b> · ถ้าแย่ = <b>ปิดถาวร</b></label>' +
      '<label>วันที่ถือว่าแย่ = ROAS ต่ำกว่า<input type="number" min="0" step="0.1" value="' + (r.badRoas == null ? 1.4 : r.badRoas) + '" onchange="autoBidV2.f(\'badRoas\',+this.value)"></label>' +
      '<label>และใช้เงินวันนั้นอย่างน้อย ฿<input type="number" min="0" step="50" value="' + (r.badSpend == null ? 100 : r.badSpend) + '" onchange="autoBidV2.f(\'badSpend\',+this.value)"></label>' +
      '<label>แย่ติดกันกี่วัน<input type="number" min="1" max="7" value="' + (r.badDays || 3) + '" onchange="autoBidV2.f(\'badDays\',+this.value)"></label>' +
      '<label>ดูภาพรวมย้อนหลังกี่วัน<input type="number" min="3" max="30" value="' + (r.longDays || 7) + '" onchange="autoBidV2.f(\'longDays\',+this.value)"></label>' +
      '<label class="full ab-chk"><input type="checkbox"' + (r.reopen !== false ? ' checked' : '') + ' onchange="autoBidV2.f(\'reopen\',this.checked)"> ตัวที่ระบบ<b>ปิดพัก</b>วันนี้ → <b>เปิดคืนเช้าพรุ่งนี้</b> (ยกเว้นเข้าเกณฑ์ปิดถาวร)</label>' +
      '<label class="full ab-chk"><input type="checkbox"' + (r.pauseIfStuck ? ' checked' : '') + ' onchange="autoBidV2.f(\'pauseIfStuck\',this.checked)"> ถ้าลดงบไม่ได้เพราะใช้ไปเกือบหมดแล้ว (งบตลอดชีพลดต่ำกว่ายอดที่ใช้ไม่ได้) → <b>ปิดพักแทน</b></label>' +
      '<label>โหมด<select onchange="autoBidV2.f(\'mode\',this.value)"><option value="test"' + (r.mode !== 'live' ? ' selected' : '') + '>ทดลอง — บันทึกว่าจะทำอะไร ไม่เปลี่ยนจริง</option><option value="live"' + (r.mode === 'live' ? ' selected' : '') + '>ทำจริง — ปรับงบใน Facebook</option></select></label>' +
      '<label class="ab-chk" style="align-self:end"><input type="checkbox"' + (r.on ? ' checked' : '') + ' onchange="autoBidV2.f(\'on\',this.checked)"> เปิดใช้กติกานี้</label></div>';
    h += '<div class="ab-foot"><button class="ab-btn ghost" onclick="autoBidV2.cancel()">ยกเลิก</button><button class="ab-btn"' + (S.busy ? ' disabled' : '') + ' onclick="autoBidV2.save()">' + (S.busy ? 'กำลังบันทึก…' : 'บันทึกกติกา') + '</button></div></div>';
    return h;
  }
  window.autoBidV2 = {
    add: function () { S.ed = newRule(); render(); },
    edit: function (i) { S.ed = JSON.parse(JSON.stringify(S.d.rules[i])); render(); },
    cancel: function () { S.ed = null; render(); },
    f: function (k, v) { S.ed[k] = v; if (k === 'prod') { S.ed.page = pagesOf(v)[0] || ''; S.ed.acts = null; } if (k === 'page') S.ed.acts = null; render(); },
    acc: function (i, on) { var r = S.ed, accs = accsOf(r.prod, r.page), sel = r.acts ? r.acts.map(function (a) { return a.name; }) : accs.slice(); var n = accs[i]; if (on && sel.indexOf(n) < 0) sel.push(n); if (!on) sel = sel.filter(function (x) { return x !== n; }); r.acts = sel.map(accObj).filter(Boolean); render(); },
    s: function (i, k, v) { S.ed.stages[i][k] = v; if (k === 'kind' && v !== 'up' && !S.ed.stages[i].spendMin && !S.ed.stages[i].spendPct) S.ed.stages[i].spendPct = 40; render(); },
    rm: function (i) { S.ed.stages.splice(i, 1); render(); },
    addStage: function () { S.ed.stages.push({ at: '22:00', kind: 'up', minBuy: 1, minRoas: 2, newBuy: 1, spendPct: 85, pct: 10 }); render(); },
    save: function () {
      var r = S.ed; if (!r.acts) r.acts = accsOf(r.prod, r.page).map(accObj).filter(Boolean);
      if (!r.acts.length) { alert('เลือกบัญชีอย่างน้อย 1 บัญชี'); return; } if (!r.stages.length) { alert('ต้องมีอย่างน้อย 1 ขั้น'); return; }
      if (r.mode === 'live' && !confirm('โหมด "ทำจริง" ระบบจะปรับงบ/ปิดแคมเปญใน Facebook เองทุก 30 นาที ตามกติกานี้\nเพจ ' + r.page + ' · ' + r.acts.length + ' บัญชี\nยืนยัน?')) return;
      S.busy = true; render();
      post('save', { rule: r }).then(function (j) { S.busy = false; if (j.error) { alert(j.error); render(); return; } S.ed = null; load(); }).catch(function () { S.busy = false; alert('บันทึกไม่สำเร็จ'); render(); });
    },
    del: function (i) { var r = S.d.rules[i]; if (!confirm('ลบกติกาของเพจ "' + r.page + '" ?')) return; post('del', { id: r.id }).then(function () { load(); }); },
    flip: function (i, k) {
      var r = JSON.parse(JSON.stringify(S.d.rules[i]));
      if (k === 'on') r.on = !r.on; else { if (r.mode !== 'live' && !confirm('เปลี่ยนเป็น "ทำจริง"? ระบบจะปรับงบใน Facebook เองตามกติกาของเพจ ' + r.page)) return; r.mode = r.mode === 'live' ? 'test' : 'live'; }
      post('save', { rule: r }).then(function (j) { if (j.error) alert(j.error); load(); });
    },
    test: function (i, btn) { var r = S.d.rules[i]; S.test = { i: i, busy: true }; render(); post('run', { id: r.id, dry: true }).then(function (j) { S.test = { i: i, log: j.log || [], now: (j.now || {}).hm || '', err: j.error }; render(); }).catch(function () { S.test = { i: i, err: 'ทดสอบไม่สำเร็จ' }; render(); }); },
    line: function () { post('line', { on: !S.d.line }).then(function (j) { if (j.error) alert(j.error); load(); }); },
    lineTest: function (b) { b.disabled = true; b.textContent = 'กำลังส่ง…'; post('line', { test: 1 }).then(function (j) { b.textContent = j.error ? 'ส่งไม่สำเร็จ' : 'ส่งแล้ว ✓'; }); },
    master: function () { var on = !S.d.on; if (!on && !confirm('หยุดระบบวิเคราะห์อัตโนมัติทุกเพจ?')) return; post('on', { on: on }).then(function () { load(); }); },
    open: open
  };
  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (v) { v.style.display = 'none'; });
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('abView'); if (v) v.style.display = '';
    var it = el || document.getElementById('sb-autobid'); if (it) it.classList.add('active');
    window.scrollTo(0, 0); render(); load();
  }
  function place(item) { var a = document.getElementById('sb-alert'); if (a && item.nextSibling !== a) a.parentNode.insertBefore(item, a); }
  function install() {
    var anchor = document.getElementById('sb-alert'), wrap = document.querySelector('.content-wrap');
    if (!anchor || !wrap) { if ((install.n = (install.n || 0) + 1) < 40) setTimeout(install, 500); return; }
    if (document.getElementById('sb-autobid')) return;
    var item = document.createElement('div'); item.className = 'sb-item'; item.id = 'sb-autobid';
    item.innerHTML = '<span class="sb-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/></svg></span><span>วิเคราะห์อัตโนมัติ</span>';
    item.onclick = function () { open(item); };
    place(item); var n = 0, iv = setInterval(function () { place(item); if (++n > 30) clearInterval(iv); }, 1000);
    var view = document.createElement('div'); view.id = 'abView'; view.style.display = 'none'; view.innerHTML = '<div id="abInner"></div>'; wrap.appendChild(view);
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.sb-item'); if (t && t.id !== 'sb-autobid') { var v = document.getElementById('abView'); if (v) v.style.display = 'none'; } }, true);
  }
  var css = document.createElement('style');
  css.textContent = [
    '.ab-wrap{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A;background:#F5F6FA;padding:24px 28px 64px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:14px;max-width:1150px}',
    '.ab-wrap *{box-sizing:border-box}.ab-wrap h1{margin:0;font-size:26px}.ab-wrap h3{margin:0 0 10px;font-size:15px}.ab-sub{font-size:12px;color:#64748B;font-weight:400}',
    '.ab-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap}.ab-head .ab-sub{max-width:760px;margin-top:4px;font-size:13px}',
    '.ab-sw{font-family:inherit;font-weight:700;border-radius:10px;padding:9px 14px;cursor:pointer;border:1px solid}.ab-sw.on{background:#ECFDF5;color:#065F46;border-color:#6EE7B7}.ab-sw.off{background:#FEF2F2;color:#991B1B;border-color:#FCA5A5}',
    '.ab-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:14px 16px}.ab-empty{text-align:center;color:#475569;padding:28px}',
    '.ab-bar{display:flex;align-items:center;gap:12px}.ab-btn{background:#1877F2;color:#fff;border:0;border-radius:10px;padding:9px 16px;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit}.ab-btn.ghost{background:#fff;color:#1877F2;border:1px solid #1877F2}.ab-btn:disabled{opacity:.6}',
    '.ab-rh{display:flex;justify-content:space-between;align-items:center;gap:8px}.ab-rh b{font-size:15px}',
    '.ab-pill{display:inline-block;border-radius:999px;padding:2px 10px;font-size:11.5px;font-weight:700}.ab-pill.live{background:#DCFCE7;color:#166534}.ab-pill.test{background:#FEF3C7;color:#92400E}.ab-pill.off{background:#F1F5F9;color:#64748B}',
    '.ab-st{margin:8px 0;font-size:13px;line-height:1.8}.ab-t{display:inline-block;min-width:46px;font-weight:700;color:#1E3A8A}.ab-up{color:#15803D}.ab-dn{color:#B91C1C}',
    '.ab-act{margin-top:8px;display:flex;flex-wrap:wrap;gap:6px}.ab-act button{font-family:inherit;font-size:12.5px;border:1px solid #CBD5E1;background:#fff;border-radius:8px;padding:5px 10px;cursor:pointer}.ab-act button.del{color:#B91C1C;border-color:#FCA5A5}',
    '.ab-test{margin-top:10px;background:#F8FAFC;border:1px dashed #94A3B8;border-radius:10px;padding:10px 12px;font-size:13px}.ab-test.bad{color:#991B1B}.ab-tl{margin-top:6px}',
    '.ab-tw{overflow-x:auto}.ab-tb{width:100%;border-collapse:collapse;font-size:12.5px}.ab-tb th{text-align:left;color:#64748B;font-weight:600;padding:6px 8px;border-bottom:1px solid #E5E7EB}.ab-tb td{padding:6px 8px;border-bottom:1px solid #F1F5F9;vertical-align:top}.ab-tb .n{text-align:right}.ab-cn{max-width:420px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ab-g{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px}.ab-g label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#475569;font-weight:600}.ab-g .full{grid-column:1/-1}.ab-chk{flex-direction:row!important;align-items:center;gap:8px!important;font-weight:400!important;color:#0F172A!important}',
    '.ab-g select,.ab-g input[type=time],.ab-g input[type=number]{font-family:inherit;font-size:14px;border:1px solid #CBD5E1;border-radius:9px;padding:8px 10px;background:#fff}',
    '.ab-lbl{font-size:12.5px;color:#475569;font-weight:600;margin-bottom:6px}.ab-accs{display:flex;flex-wrap:wrap;gap:6px 14px}.ab-acc{font-size:13px;display:flex;align-items:center;gap:6px}',
    '.ab-stt input,.ab-stt select{font-family:inherit;font-size:13px;border:1px solid #CBD5E1;border-radius:7px;padding:4px 6px;width:78px}.ab-stt select{width:110px}.ab-stt input[type=time]{width:96px}.ab-op{display:inline-block;width:14px;color:#64748B}.ab-x{border:0;background:none;color:#B91C1C;cursor:pointer;font-size:14px}',
    '.ab-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}.ab-note{border-radius:10px;padding:10px 14px;font-size:14px}.ab-note.bad{background:#FEF2F2;color:#991B1B;border:1px solid #FECACA}',
    '@media(max-width:720px){.ab-g{grid-template-columns:1fr}.ab-wrap{padding:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
