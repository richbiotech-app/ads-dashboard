/* v2-ailearn.js — หน้า "AI เรียนรู้ถึงไหน" (8 ธ.ค. 69)
   - สรุปรายสินค้า: AI ตรงกับแอดมินกี่ % (เทียบกติกาเริ่มต้น) · เรียนจากกี่การตัดสินใจ (แอดมินแก้จาก AI / กรอกเอง)
   - แอดมินยอมรับค่าที่ AI กรอกกี่ % รายวัน (จาก ai-fills.json เทียบ daily-notes)
   - หลักวิเคราะห์ตอนนี้ (กติกาใน v2-aiplan + ค่าที่เรียนรู้แล้วของสินค้านั้น) · ที่แอดมินแก้ล่าสุด
   ใช้ aiPlanV2._learn / _S จาก v2-aiplan.js (ต้องโหลดก่อน) */
(function () {
  if (window.aiLearnV2) return;
  var DEF = { up: 1.2, gR3: 1.75, gCpa: 210, cR: 1.0, c200: 1.5, midR: 1.5 };
  var S = { sel: '', res: {}, busy: false, prog: '', at: 0 };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function pct(x) { return Math.round((x || 0) * 100) + '%'; }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addD(s, k) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + k); return ymd(d); }
  function today() { return ymd(new Date()); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function N(v) { return v === 'ปิด' ? 0 : (+String(v).replace(/,/g, '') || 0); }
  function products() { var o = []; (window.FB_HIERARCHY || []).forEach(function (p) { if (o.indexOf(p.product) < 0) o.push(p.product); }); return o; }
  function accProd() { var A = {}, mv = window._fbAcctMoveMap || {}; (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) { var m = mv[ac.displayName]; (ac.adAccounts || []).forEach(function (a) { A[a] = (m && m.product) || p.product; }); }); }); }); return A; }
  function prodNames() { var A = accProd(), out = {}; Object.keys(window.fbDataMap || {}).forEach(function (a) { var p = A[a]; if (!p || !Array.isArray(fbDataMap[a])) return; var s = out[p] || (out[p] = {}); fbDataMap[a].forEach(function (r) { s[r.campaign] = 1; }); }); return out; }
  function loadedRatio() { var A = accProd(), all = Object.keys(A), ok = all.filter(function (a) { return Array.isArray((window.fbDataMap || {})[a]); }); return { ok: ok.length, all: all.length }; }
  function kickLoad() {
    var A = accProd(); Object.keys(A).forEach(function (n) {
      if (Array.isArray(fbDataMap[n]) || _fbLoadingMap[n]) return;
      var meta = (window.FB_ACCOUNTS_META || []).filter(function (m) { return m.name === n; })[0];
      if (meta && typeof _loadFBFromAPI === 'function') { _fbLoadingMap[n] = true; try { _loadFBFromAPI(meta, n); } catch (e) {} }
    });
  }

  /* แอดมินยอมรับค่าที่ AI กรอกแค่ไหน (รายวัน) */
  function accept(prod, names) {
    var log = (window.aiPlanV2 && aiPlanV2._S.aiLog) || {}, notes = window._fbNotes || {}, T = today(), days = [];
    Object.keys(log).sort().forEach(function (D) {
      if (D < addD(T, -14) || D > T) return;
      var r = { D: D, n: 0, same: 0, up: 0, dn: 0, close: 0, open: 0, upSum: 0, dnSum: 0 };
      Object.keys(log[D]).forEach(function (nm) {
        if (!names[nm]) return; var v = (notes[D] || {})[nm]; if (!v || !v.new) return;
        var a = String(log[D][nm]), f = String(v.new); r.n++;
        if (a === f) { r.same++; return; }
        var an = N(a), fn = N(f);
        if (an === 0 && fn > 0) r.open++; else if (an > 0 && fn === 0) r.close++; else if (fn > an) { r.up++; r.upSum += fn - an; } else { r.dn++; r.dnSum += an - fn; }
      });
      if (r.n) days.push(r);
    });
    return days;
  }

  async function compute() {
    if (S.busy || !window.aiPlanV2) return; S.busy = true; render();
    var lr = loadedRatio(), w = 0;
    while (lr.ok < lr.all * 0.9 && w < 90) { if (w % 10 === 0) kickLoad(); S.prog = 'กำลังโหลดข้อมูลแอด ' + lr.ok + '/' + lr.all + ' บัญชี…'; render(); await sleep(1000); w++; lr = loadedRatio(); }
    var w2 = 0; while (!aiPlanV2._S.aiLog && w2 < 20) { S.prog = 'กำลังโหลดประวัติที่ AI กรอก…'; render(); await sleep(500); w2++; }
    var names = prodNames(), ps = products(), A = aiPlanV2._S, keep = A.prod;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i]; S.prog = 'กำลังวิเคราะห์ ' + p + ' (' + (i + 1) + '/' + ps.length + ')…'; render(); await sleep(30);
      try { A.prod = p; var L = aiPlanV2._learn(p); S.res[p] = { L: L, days: accept(p, names[p] || {}) }; } catch (e) { S.res[p] = { err: e.message }; }
    }
    A.prod = keep; S.busy = false; S.prog = ''; S.at = Date.now();
    if (!S.sel) { var best = ps.filter(function (p) { return S.res[p] && S.res[p].L && S.res[p].L.n; }).sort(function (a, b) { return S.res[b].L.n - S.res[a].L.n; })[0]; S.sel = best || ps[0]; }
    render();
  }

  function sumDays(days, k) { return days.reduce(function (a, d) { return a + (d[k] || 0); }, 0); }
  function card(p) {
    var r = S.res[p] || {}, L = r.L || {}, d = r.days || [], n = sumDays(d, 'n'), same = sumDays(d, 'same'), last = d.slice(-3), ln = sumDays(last, 'n'), ls = sumDays(last, 'same');
    var lv = !L.n ? ['ยังเรียนไม่พอ', 'gr'] : L.n < 30 ? ['เริ่มเรียน', 'y'] : L.acc >= 0.7 ? ['เข้าใจแอดมินดี', 'g'] : L.acc >= 0.55 ? ['พอใช้', 'y'] : ['ยังต่างจากแอดมินมาก', 'r'];
    return '<button class="al-card' + (S.sel === p ? ' on' : '') + '" onclick="aiLearnV2.sel(\'' + esc(p).replace(/'/g, '') + '\')"><div class="al-ch"><b>' + esc(p) + '</b><span class="al-chip ' + lv[1] + '">' + lv[0] + '</span></div>' +
      '<div class="al-big">' + (L.n ? pct(L.acc) : '–') + '<small> ตรงกับแอดมิน</small></div>' +
      '<div class="al-sub">' + (L.n ? 'กติกาเริ่มต้น ' + pct(L.base) + ' · ' + (L.acc > L.base ? '<b class="g">ดีขึ้น +' + Math.round((L.acc - L.base) * 100) + '</b>' : 'ยังเท่าเดิม') : 'ยังไม่มียอดที่แอดมินกรอก/แก้เองพอ') + '</div>' +
      '<div class="al-sub">เรียนจาก ' + fmt(L.n) + ' การตัดสินใจ' + (L.n ? ' (แก้จาก AI ' + fmt(L.nFix) + ' · กรอกเอง ' + fmt(L.nAdmin) + ')' : '') + '</div>' +
      (n ? '<div class="al-sub">แอดมินยอมรับค่าที่ AI กรอก <b>' + pct(same / n) + '</b> (14 วัน · ' + fmt(n) + ' แคมเปญ)' + (ln ? ' · 3 วันล่าสุด ' + pct(ls / ln) : '') + '</div>' : '<div class="al-sub">AI ยังไม่ได้กรอกสินค้านี้</div>') + '</button>';
  }
  var CUR = { rp: {} };
  function pv(k, v, unit, fmtv) { var d = DEF[k], set = CUR.rp[k] != null && CUR.rp[k] !== '', diff = v !== d; return '<b class="al-p' + (set ? ' set' : diff ? ' ch' : '') + '">' + (fmtv ? fmtv(v) : v) + (unit || '') + '</b>' + (set ? '<span class="al-was">ตั้งเอง</span>' : diff ? '<span class="al-was">AI เรียนรู้ · เริ่มต้น ' + (fmtv ? fmtv(d) : d) + (unit || '') + '</span>' : ''); }
  function isAdmin() { try { return sessionStorage.getItem('rb_access') === 'all'; } catch (e) { return false; } }
  function rulesAll() { return (window.aiPlanV2 && aiPlanV2._S.rules) || {}; }
  var FIELDS = [['up', 'เพิ่มงบตัวดี (×)', '1.2–2'], ['gR3', 'ตัวดี: ROAS 3 วัน ≥', ''], ['gCpa', 'ตัวดี: ฿/ซื้อ ≤', ''], ['cR', 'ปิดเมื่อ ROAS 3 และ 7 วัน <', ''], ['c200', 'งบ 200 ปิดเมื่อ ROAS 3 วัน <', ''], ['midR', 'ลดทีละขั้นเมื่อ ROAS <', '']];
  var EXTRA = [['capUp', 'เพิ่มงบได้สูงสุดต่อวัน (×)', 'ว่าง = ไม่จำกัด'], ['keepR1', 'ไม่ปิดตัวที่ ROAS เมื่อวาน ≥', 'ว่าง = ปิดได้'], ['newDays', 'ไม่ปิดตัวใหม่ที่ยังไม่ครบ (วัน)', 'ว่าง = ตามกติกา'], ['chatCost', 'ต้นทุนต่อทักสูงสุด (฿)', 'ว่าง = ไม่ใช้'], ['chatDays', 'ต้นทุนทักเกิน เปิดได้กี่วัน', 'เช่น 2 = เกิน 2 วันติดปิด'], ['adsLine', 'เส้น %ADS ต่อวัน (เกิน = คุมงบ)', 'ว่าง = เป้าในหน้าเป้า']];
  function settings(p, L) {
    var r = rulesAll()[p] || {}, rp = r.P || {}, ad = isAdmin(), dis = ad ? '' : ' disabled';
    var inp = function (k, lab, ph, val, learned) { return '<label>' + lab + '<input' + dis + ' data-k="' + k + '" type="number" step="0.01" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(learned != null ? 'AI: ' + learned : ph) + '"></label>'; };
    return '<div class="al-box" id="alSet"><h2>ตั้งค่าหลักการให้ AI — ' + esc(p) + '</h2><div class="al-sub">ช่องว่าง = ให้ AI เรียนรู้เอง (ค่าจางในช่องคือค่าที่ AI ใช้ตอนนี้) · ใส่ตัวเลข = AI ใช้ค่านี้เสมอ ไม่เปลี่ยนตามการเรียนรู้ · มีผลกับการกรอกยอดครั้งถัดไป (หน้า AI วิเคราะห์ Ads และปุ่ม AI กรอกยอดในหน้าบัญชี)' + (ad ? '' : ' · <b>แก้ได้เฉพาะแอดมิน</b>') + '</div>' +
      '<div class="al-form"><div class="al-fh">ตัวเลขในกติกา</div>' + FIELDS.map(function (f) { return inp(f[0], f[1], f[2], rp[f[0]], L && L.P ? L.P[f[0]] : DEF[f[0]]); }).join('') +
      '<div class="al-fh">กติกาเสริม</div>' + EXTRA.map(function (f) { return inp(f[0], f[1], f[2], r[f[0]], null); }).join('') + '</div>' +
      '<label class="al-full">หมายเหตุ (ทำไมตั้งแบบนี้)<input' + dis + ' data-k="note" type="text" value="' + esc(r.note || '') + '"></label>' +
      (r.by ? '<div class="al-sub">ตั้งล่าสุดโดย ' + esc(r.by) + ' · ' + esc(String(r.at || '').slice(0, 16).replace('T', ' ')) + '</div>' : '') +
      (ad ? '<div class="al-bar"><button class="al-btn pri" onclick="aiLearnV2.save()">บันทึกหลักการ</button><button class="al-btn" onclick="aiLearnV2.clear()">ล้าง (ให้ AI เรียนรู้เองทั้งหมด)</button><span class="al-sub" id="alMsg"></span></div>' : '') + '</div>';
  }
  async function saveRules(p, obj) {
    var pat = localStorage.getItem('_ghPAT') || (window._nw || []).join(''), url = 'https://api.github.com/repos/richbiotech-app/ads-dashboard/contents/ai-rules.json';
    for (var n = 0; n < 4; n++) {
      var meta = await fetch(url + '?ref=main&t=' + Date.now(), { headers: { Authorization: 'token ' + pat }, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; });
      var j = { prods: {} }; if (meta && meta.content) j = JSON.parse(decodeURIComponent(escape(atob(meta.content.replace(/\s/g, ''))))); j.prods = j.prods || {};
      if (obj) j.prods[p] = obj; else delete j.prods[p]; j.updated = new Date().toISOString();
      var body = { message: 'ai-rules ' + p + ' · ' + (sessionStorage.getItem('rb_username') || ''), content: btoa(unescape(encodeURIComponent(JSON.stringify(j, null, 1)))) }; if (meta && meta.sha) body.sha = meta.sha;
      var r = await fetch(url, { method: 'PUT', headers: { Authorization: 'token ' + pat, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) { if (window.aiPlanV2) { aiPlanV2._S.rules = j.prods; aiPlanV2._S.learn = {}; } return true; }
      if (r.status !== 409 && r.status !== 422) return false; await sleep(1200);
    }
    return false;
  }
  function rules(P) {
    var b = function (x) { return '฿' + x; }, xx = function (x) { return '×' + x; };
    var R = [
      ['ตัวดี → เพิ่มงบ', 'ROAS 3 วัน ≥ ' + pv('gR3', P.gR3) + ' · ฿/ซื้อ ≤ ' + pv('gCpa', P.gCpa, '', b) + ' · ROAS 7 วัน ≥ 1.4 · ROAS เมื่อวาน ≥ 1.2 · ใช้งบเมื่อวานได้ ≥ ครึ่ง → เพิ่ม ' + pv('up', P.up, '', xx) + ' (อย่างน้อย +200)'],
      ['แย่ต่อเนื่อง → ปิด', 'ROAS 3 วัน และ 7 วัน < ' + pv('cR', P.cR) + ' (ใช้เงิน 7 วัน ≥ ฿600) → ปิด'],
      ['งบ 200 ยังไม่ดี → ปิด', 'งบ 200 และ ROAS 3 วัน < ' + pv('c200', P.c200) + ' (และ ROAS 7 วัน < 1.2 หรือ ROAS 3 วัน < 1) → ปิด'],
      ['กลาง ๆ → ลดทีละขั้น', 'ROAS 3 วัน และ 7 วัน < ' + pv('midR', P.midR) + ' → งบ ≥ 1,000 ลด 400 · ≥ 600 ลด 200 · ≥ 400 ลด 100 · 200 ปิด'],
      ['ต้นทุนแพง + เมื่อวานอ่อน → ลด 30%', 'งบ ≥ 500 · ฿/ซื้อ > 230 · ROAS เมื่อวาน < 1.4'],
      ['ตัวใหม่ (เริ่มไม่เกิน 3 วัน)', 'ใช้ 3 วัน ≥ ฿400 + ROAS 3 วัน ≥ 2.5 + ฿/ซื้อ ≤ 200 → เพิ่ม · ยิงแล้ว ≥ ฿180 ยังไม่มีซื้อเลย → ปิด · อื่น ๆ รอดู'],
      ['%ADS เกินเป้าเดือน', 'เพิ่มได้ไม่เกิน ×1.2 · งบ ≥ 2,000 ที่ ROAS เมื่อวาน < 1.05 → ลด 15% (ใช้ %ADS จาก Facebook 3 วัน เทียบเป้าในหน้าเป้าประจำเดือน)'],
      ['ข้อยกเว้น', '฿/ซื้อ ≤ 150 ไม่ปิด · เคยสั่งปิดแต่ยังวิ่งและมีขาย → คง · ⚠️ ซื้ออาจไม่จริง (บิลเฉลี่ย < 80% ของราคาโปรถูกสุด) → ไม่ใช้ ฿/ซื้อ ตัดสิน · กลุ่ม "ปลุกตื่น" / Patthadon / Katillaug ดู ฿/ซื้อ แทน ROAS']
    ];
    return '<ol class="al-rules">' + R.map(function (r) { return '<li><b>' + r[0] + '</b><div>' + r[1] + '</div></li>'; }).join('') + '</ol>' +
      '<div class="al-note"><b>กติกาเสริมตอนให้ Claude กรอก (เจ้าขุน / Dragon Blood):</b> ถ้า %ADS หลังบ้านเมื่อวานเกินเส้น (เจ้าขุน 56%/วัน เพื่อให้ทั้งรอบ 58%) → เพิ่มไม่เกิน ×1.2 · งบ ≥ 2,000 ที่ ROAS เมื่อวาน < 1.05 ลด 15% · ตัวใหม่ไม่ถึง 3 วันไม่ปิด · เมื่อวาน ROAS ≥ 2 ไม่ปิด · ซื้ออาจไม่จริงไม่เพิ่ม</div>';
  }
  function detail(p) {
    var r = S.res[p]; if (!r) return '';
    if (r.err) return '<div class="al-box">วิเคราะห์ไม่สำเร็จ: ' + esc(r.err) + '</div>';
    var L = r.L || {}, d = r.days || [], kc = L.kc || { U: 0, D: 0, K: 0, X: 0 }, RU = rulesAll()[p] || {};
    CUR.rp = RU.P || {}; var P = (window.aiPlanV2 && aiPlanV2._applyP) ? aiPlanV2._applyP(p, L.P || DEF) : (L.P || DEF);
    var ex = []; if (+RU.capUp > 0) ex.push('เพิ่มงบได้ไม่เกิน ×' + RU.capUp + '/วัน'); if (+RU.keepR1 > 0) ex.push('ไม่ปิดตัวที่ ROAS เมื่อวาน ≥ ' + RU.keepR1); if (+RU.newDays > 0) ex.push('ไม่ปิดตัวใหม่ที่ยังไม่ครบ ' + RU.newDays + ' วัน'); if (+RU.adsLine > 0) ex.push('เส้น %ADS ' + RU.adsLine + '%'); if (+RU.chatCost > 0 && +RU.chatDays > 0) ex.push('ต้นทุนทัก > ฿' + RU.chatCost + ' ติดกัน ' + RU.chatDays + ' วัน → ปิด');
    var h = '<div class="al-box"><h2>' + esc(p) + ' — หลักวิเคราะห์ตอนนี้</h2><div class="al-sub">สีส้ม = ค่าที่ AI ปรับจากการเรียนรู้แอดมิน · สีน้ำเงิน = ค่าที่ตั้งเอง (AI ไม่เปลี่ยน) · เรียนใหม่ทุกวันจากยอด 14 วันล่าสุด</div>' + rules(P) + (ex.length ? '<div class="al-note" style="background:#DBEAFE"><b>กติกาที่ตั้งเองของสินค้านี้:</b> ' + esc(ex.join(' · ')) + (RU.note ? ' — ' + esc(RU.note) : '') + '</div>' : '') + '</div>' + settings(p, L);
    h += '<div class="al-box"><h2>แอดมินตัดสินใจยังไง (14 วัน · ' + fmt(L.n) + ' ครั้ง)</h2><div class="al-kc">' +
      [['เพิ่ม', kc.U, 'g'], ['ลด', kc.D, 'y'], ['คง', kc.K, 'gr'], ['ปิด', kc.X, 'r']].map(function (x) { var t = L.n || 1; return '<div><span class="al-dot ' + x[2] + '"></span>' + x[0] + ' <b>' + fmt(x[1]) + '</b> <small>' + Math.round(x[1] / t * 100) + '%</small></div>'; }).join('') + '</div></div>';
    if (d.length) {
      var up = sumDays(d, 'up'), dn = sumDays(d, 'dn'), cl = sumDays(d, 'close'), op = sumDays(d, 'open'), us = sumDays(d, 'upSum'), ds = sumDays(d, 'dnSum');
      h += '<div class="al-box"><h2>แอดมินแก้ค่าที่ AI กรอกยังไง</h2><div class="al-sub">' +
        (up + dn + cl + op ? 'ให้งบมากกว่า AI <b>' + up + '</b> ครั้ง (+' + fmt(us) + ') · น้อยกว่า <b>' + dn + '</b> ครั้ง (−' + fmt(ds) + ') · AI เปิดแต่แอดมินปิด <b>' + cl + '</b> · AI ปิดแต่แอดมินเปิดต่อ <b>' + op + '</b>' + (up > dn * 1.5 ? ' → <b>แอดมินกล้าเพิ่มงบมากกว่า AI</b>' : dn > up * 1.5 ? ' → <b>แอดมินระวังกว่า AI</b>' : '') : 'แอดมินยังไม่แก้ค่าที่ AI กรอก') + '</div>' +
        '<table class="al-t"><thead><tr><th>วันที่</th><th class="n">AI กรอก</th><th class="n">แอดมินไม่แก้</th><th class="n">ให้มากกว่า</th><th class="n">ให้น้อยกว่า</th><th class="n">ปิดเพิ่ม</th><th class="n">เปิดคืน</th></tr></thead><tbody>' +
        d.slice().reverse().map(function (x) { return '<tr><td>' + esc(x.D.slice(8) + '/' + x.D.slice(5, 7)) + '</td><td class="n">' + x.n + '</td><td class="n"><b>' + pct(x.same / x.n) + '</b></td><td class="n">' + (x.up || '–') + '</td><td class="n">' + (x.dn || '–') + '</td><td class="n">' + (x.close || '–') + '</td><td class="n">' + (x.open || '–') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    if (L.fixes && L.fixes.length) h += '<div class="al-box"><h2>ที่แอดมินแก้จาก AI ล่าสุด</h2>' + L.fixes.map(function (f) { return '<div class="al-fix"><span>' + esc(f.D.slice(8) + '/' + f.D.slice(5, 7)) + '</span><span class="al-cn">' + esc(f.n) + '</span><span>AI ' + esc(f.ai) + ' → แอดมิน <b>' + esc(f.v) + '</b></span></div>'; }).join('') + '</div>';
    return h;
  }
  function render() {
    var v = document.getElementById('alInner'); if (!v) return;
    var ps = products(), h = '<div class="al-wrap"><div><h1>AI เรียนรู้ถึงไหน</h1><div class="al-sub">AI กรอกยอดใหม่ตามกติกาด้านล่าง แล้วเรียนรู้ทุกวันจากยอดที่แอดมินกรอก/แก้เองในหน้า Facebook Ads (ตัวที่ AI กรอกแล้วไม่มีใครแก้ ไม่นับ · แอดมินแก้จาก AI นับหนัก 3 เท่า) · ปรับตัวเลขในกติกาให้ตรงกับแอดมินมากที่สุด แยกรายสินค้า</div></div>';
    if (S.busy) h += '<div class="al-box">' + esc(S.prog || 'กำลังวิเคราะห์…') + '</div>';
    else if (!S.at) h += '<div class="al-box">กำลังเตรียมข้อมูล…</div>';
    else {
      h += '<div class="al-bar"><span class="al-sub">คำนวณเมื่อ ' + new Date(S.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + '</span><button class="al-btn" onclick="aiLearnV2.reload()">คำนวณใหม่</button></div>';
      h += '<div class="al-grid">' + ps.filter(function (p) { return S.res[p]; }).sort(function (a, b) { return ((S.res[b].L || {}).n || 0) - ((S.res[a].L || {}).n || 0); }).map(card).join('') + '</div>';
      h += detail(S.sel);
    }
    v.innerHTML = h + '</div>';
  }
  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (x) { x.style.display = 'none'; });
    var db = document.querySelector('.dbar'); if (db) db.style.display = 'none';
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('alView'); if (v) v.style.display = '';
    var it = el || document.getElementById('sb-ailearn'); if (it) it.classList.add('active');
    window.scrollTo(0, 0); render(); if (!S.at || Date.now() - S.at > 30 * 60000) compute();
  }
  function readForm() { var o = { P: {} }, any = false; Array.prototype.forEach.call(document.querySelectorAll('#alSet [data-k]'), function (el) { var k = el.getAttribute('data-k'), v = el.value.trim(); if (k === 'note') { if (v) o.note = v; return; } if (v === '') return; var x = +v; if (isNaN(x)) return; any = true; if (DEF[k] != null) o.P[k] = x; else o[k] = x; }); return any || o.note ? o : null; }
  window.aiLearnV2 = { open: open, sel: function (p) { S.sel = p; render(); },
    save: async function () { var p = S.sel, o = readForm(), m = document.getElementById('alMsg'); if (o) { o.by = sessionStorage.getItem('rb_username') || ''; o.at = new Date().toISOString(); } if (m) m.textContent = 'กำลังบันทึก…'; var ok = await saveRules(p, o); if (m) m.textContent = ok ? 'บันทึกแล้ว · มีผลกับการกรอกยอดครั้งถัดไป' : 'บันทึกไม่สำเร็จ ลองใหม่'; if (ok) { var keep = m && m.textContent; render(); var m2 = document.getElementById('alMsg'); if (m2) m2.textContent = keep; } },
    clear: async function () { if (!confirm('ล้างหลักการที่ตั้งเองของ ' + S.sel + ' แล้วให้ AI เรียนรู้เองทั้งหมด?')) return; var ok = await saveRules(S.sel, null); render(); var m = document.getElementById('alMsg'); if (m) m.textContent = ok ? 'ล้างแล้ว' : 'ไม่สำเร็จ'; }, reload: function () { S.res = {}; S.at = 0; try { localStorage.removeItem('aipLearn'); } catch (e) {} compute(); }, _S: S };
  function place(item) { var a = document.getElementById('sb-adsai'); if (a && a.nextSibling !== item) a.parentNode.insertBefore(item, a.nextSibling); }
  function install() {
    var anchor = document.getElementById('sb-adsai'), wrap = document.querySelector('.content-wrap');
    if (!anchor || !wrap || !window.aiPlanV2) { if ((install.n = (install.n || 0) + 1) < 40) setTimeout(install, 500); return; }
    if (document.getElementById('sb-ailearn')) return;
    var item = document.createElement('div'); item.className = 'sb-item'; item.id = 'sb-ailearn';
    item.innerHTML = '<span class="sb-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-6"/><circle cx="20" cy="8" r="1.5"/></svg></span><span>AI เรียนรู้ถึงไหน</span>';
    item.onclick = function () { open(item); };
    place(item); var n = 0, iv = setInterval(function () { place(item); if (++n > 30) clearInterval(iv); }, 1000);
    var view = document.createElement('div'); view.id = 'alView'; view.style.display = 'none'; view.innerHTML = '<div id="alInner"></div>'; wrap.appendChild(view);
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.sb-item'); if (t && t.id !== 'sb-ailearn') { var v = document.getElementById('alView'); if (v) v.style.display = 'none'; } }, true);
  }
  var css = document.createElement('style');
  css.textContent = [
    '.al-wrap{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A;background:#F5F6FA;padding:24px 28px 64px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:14px}',
    '.al-wrap *{box-sizing:border-box}.al-wrap h1{margin:0 0 4px;font-size:26px}.al-wrap h2{margin:0 0 6px;font-size:16px}.al-sub{font-size:12.5px;color:#64748B;line-height:1.6}',
    '.al-bar{display:flex;align-items:center;gap:10px}.al-btn{font-family:inherit;font-size:12.5px;border:1px solid #CBD5E1;background:#fff;border-radius:8px;padding:5px 12px;cursor:pointer}',
    '.al-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}',
    '.al-card{font-family:inherit;text-align:left;background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:14px;cursor:pointer;display:flex;flex-direction:column;gap:3px}.al-card.on{border-color:#1E3A8A;box-shadow:0 0 0 2px #C7D2FE}',
    '.al-ch{display:flex;justify-content:space-between;align-items:center;gap:6px}.al-ch b{font-size:15px}.al-big{font-size:28px;font-weight:700;margin:4px 0 0}.al-big small{font-size:12px;font-weight:500;color:#64748B}',
    '.al-chip{font-size:11px;border-radius:999px;padding:2px 8px;white-space:nowrap}.al-chip.g{background:#DCFCE7;color:#166534}.al-chip.y{background:#FEF3C7;color:#92400E}.al-chip.r{background:#FEE2E2;color:#991B1B}.al-chip.gr{background:#F1F5F9;color:#475569}',
    '.al-sub b.g,.g{color:#15803D}.al-box{background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:16px 18px}',
    '.al-rules{margin:10px 0 0;padding-left:20px;display:flex;flex-direction:column;gap:8px;font-size:13.5px}.al-rules li div{color:#334155;line-height:1.6}',
    '.al-p{background:#F1F5F9;border-radius:6px;padding:0 5px}.al-p.ch{background:#FFEDD5;color:#9A3412}.al-p.set{background:#DBEAFE;color:#1E40AF}.al-btn.pri{background:#1E3A8A;color:#fff;border-color:#1E3A8A}',
    '.al-form{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px 14px;margin:12px 0}.al-fh{grid-column:1/-1;font-size:12px;font-weight:700;color:#475569;margin-top:4px}.al-form label,.al-full{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:#334155}.al-form input,.al-full input{font-family:inherit;font-size:13px;border:1px solid #CBD5E1;border-radius:8px;padding:6px 8px}.al-full{margin-bottom:10px}.al-was{font-size:11px;color:#94A3B8;margin:0 4px}',
    '.al-note{margin-top:12px;background:#EEF2FF;border-radius:10px;padding:8px 12px;font-size:12.5px;line-height:1.6}',
    '.al-kc{display:flex;flex-wrap:wrap;gap:8px 22px;font-size:14px}.al-kc small{color:#64748B}.al-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}.al-dot.g{background:#22C55E}.al-dot.y{background:#F59E0B}.al-dot.gr{background:#94A3B8}.al-dot.r{background:#EF4444}',
    '.al-t{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}.al-t th,.al-t td{padding:6px 8px;border-bottom:1px solid #F1F5F9;text-align:left}.al-t th{color:#64748B;font-weight:600;font-size:12px}.al-t .n{text-align:right}',
    '.al-fix{display:grid;grid-template-columns:56px 1fr auto;gap:10px;font-size:12.5px;padding:5px 0;border-bottom:1px solid #F1F5F9}.al-cn{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#334155}',
    '@media (max-width:640px){.al-wrap{padding:16px}.al-fix{grid-template-columns:44px 1fr}.al-fix span:last-child{grid-column:2}}'
  ].join('');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
