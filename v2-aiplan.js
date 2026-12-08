/* v2-aiplan.js — แผนงบอัตโนมัติในหน้า "AI วิเคราะห์ Ads" · Claude 1 ธ.ค. 2569
   - เลือกคนวิเคราะห์ → สินค้า → เพจ แล้วระบบเสนอยอดเก่า/ยอดใหม่ (เพิ่ม/ลด/คง/ปิด) ตามกติกาที่ใช้กรอกเจ้าขุน/Dragon Blood
   - เรียนรู้ทุกวัน: ย้อนดูยอดที่ทีมกรอกจริงใน Facebook Ads 14 วันล่าสุด (daily-notes) แล้วปรับค่ากติกาให้ตรงกับที่คนวิเคราะห์ตัดสินใจมากที่สุด (แยกรายสินค้า)
   - กรอกได้เฉพาะตัวที่ยังไม่มีโน้ตของวันนั้น (ไม่ทับที่แอดมินกรอก)
   - v6 (6 ธ.ค.): เรียนรู้เฉพาะยอดที่แอดมินกรอก/แก้เอง — ทุกครั้งที่ AI กรอก จะบันทึกค่าที่ AI ใส่ลง ai-fills.json · ตอนเรียนรู้ ตัวที่ AI กรอกแล้วไม่มีใครแก้ = ไม่นับ · แอดมินแก้จาก AI = นับ ×3 · แอดมินกรอกเอง = นับ ×1 */
(function () {
  if (window.aiPlanV2) return;
  var DEF = { up: 1.2, gR3: 1.75, gCpa: 210, cR: 1.0, c200: 1.5, midR: 1.5 };
  var GRID = { up: [1.2, 1.35, 1.5, 2], gR3: [1.5, 1.75, 2.0], gCpa: [180, 210, 250], cR: [0.8, 1.0, 1.2], c200: [1.2, 1.5, 1.8], midR: [1.2, 1.5] };
  var S = { who: '', prod: '', pages: null, day: 0, targets: null, learn: {}, rows: null, edits: {}, busy: false, msg: '', open: true, aiLog: null, rules: null };
  try { var sv = JSON.parse(localStorage.getItem('aipPrefs') || '{}'); if (sv.prod) S.prod = sv.prod; if (sv.who) S.who = sv.who; if (sv.open === false) S.open = false; } catch (e) {}
  function savePrefs() { try { localStorage.setItem('aipPrefs', JSON.stringify({ prod: S.prod, who: S.who, open: S.open })); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addD(s, k) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + k); return ymd(d); }
  function today() { return ymd(new Date()); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function R100(v) { return Math.max(200, Math.round(v / 100) * 100); }

  /* ── ข้อมูล ── */
  function accInfo() { var A = {}, mv = window._fbAcctMoveMap || {}; (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) { var m = mv[ac.displayName]; (ac.adAccounts || []).forEach(function (a) { A[a] = { prod: (m && m.product) || p.product, page: (m && m.page) || pg.name }; }); }); }); }); return A; }
  function products() { var o = []; (window.FB_HIERARCHY || []).forEach(function (p) { if (o.indexOf(p.product) < 0) o.push(p.product); }); return o; }
  function whoOf(prod) { var it = ((S.targets || {}).items || []).filter(function (i) { return i.product === prod; })[0]; return it ? it.who : ''; }
  function targetAds(prod) { var it = ((S.targets || {}).items || []).filter(function (i) { return i.product === prod; })[0]; return it ? +it.ads : 0; }
  function loadTargets() { var m = today().slice(0, 7); fetch('monthly-targets.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (j) { S.targets = (j.months || {})[m] || null; render(); }).catch(function () {}); }
  /* รวมข้อมูลรายแคมเปญของสินค้า: {a, n, page, first, d:{date:[spend,rev,pur]}} */
  /* ── บันทึกค่าที่ AI กรอก (ai-fills.json: { D: { ชื่อแคมเปญ: ยอดใหม่ } }) เพื่อแยกว่าตัวไหนแอดมินกรอก/แก้เอง ── */
  function loadAiLog() { fetch('https://raw.githubusercontent.com/richbiotech-app/ads-dashboard/main/ai-fills.json?t=' + Date.now()).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (j) { S.aiLog = (j && j.days) || {}; S.learn = {}; if (S.prod && S.rows) { try { learn(S.prod); build(); } catch (e) {} render(); } }); }
  /* 8 ธ.ค.: หลักการที่แอดมินตั้งเอง (ai-rules.json แก้ในหน้า "AI เรียนรู้ถึงไหน") — ค่าที่ตั้ง = ใช้แทนค่าที่ AI เรียนรู้ */
  function loadRules() { fetch('https://raw.githubusercontent.com/richbiotech-app/ads-dashboard/main/ai-rules.json?t=' + Date.now()).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (j) { S.rules = (j && j.prods) || {}; if (S.prod && S.rows) { try { build(); } catch (e) {} render(); } }); }
  function ruleOf(prod) { return (S.rules || {})[prod] || {}; }
  function applyP(prod, P) { var r = ruleOf(prod), o = {}; Object.keys(P || DEF).forEach(function (k) { o[k] = (r.P && r.P[k] != null && r.P[k] !== '') ? +r.P[k] : (P || DEF)[k]; }); return o; }
  async function pushAiLog(D, map) {
    var keys = Object.keys(map); if (!keys.length) return;
    S.aiLog = S.aiLog || {}; S.aiLog[D] = S.aiLog[D] || {}; keys.forEach(function (k) { S.aiLog[D][k] = map[k]; });
    var pat = localStorage.getItem('_ghPAT') || (window._nw || []).join(''), url = 'https://api.github.com/repos/richbiotech-app/ads-dashboard/contents/ai-fills.json';
    for (var n = 0; n < 4; n++) {
      try {
        var meta = await fetch(url + '?ref=main&t=' + Date.now(), { headers: { Authorization: 'token ' + pat }, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; });
        var j = { days: {} }; if (meta && meta.content) j = JSON.parse(decodeURIComponent(escape(atob(meta.content.replace(/\s/g, ''))))); j.days = j.days || {};
        var cut = addD(today(), -45); Object.keys(j.days).forEach(function (d) { if (d < cut) delete j.days[d]; });
        j.days[D] = j.days[D] || {}; keys.forEach(function (k) { j.days[D][k] = map[k]; }); j.updated = new Date().toISOString();
        var body = { message: 'ai-fills ' + D + ' · ' + keys.length + ' · ' + (sessionStorage.getItem('rb_username') || ''), content: btoa(unescape(encodeURIComponent(JSON.stringify(j)))) }; if (meta && meta.sha) body.sha = meta.sha;
        var r = await fetch(url, { method: 'PUT', headers: { Authorization: 'token ' + pat, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (r.ok) return; if (r.status !== 409 && r.status !== 422) return;
      } catch (e) { }
      await sleep(1500);
    }
  }
  function campaigns(prod) {
    var A = accInfo(), C = {};
    Object.keys(window.fbDataMap || {}).forEach(function (a) {
      if (!A[a] || A[a].prod !== prod) return;
      (fbDataMap[a] || []).forEach(function (r) {
        var k = a + '|' + r.campaign, c = C[k] || (C[k] = { a: a, n: r.campaign, page: A[a].page, first: r.date, d: {} });
        if (r.date < c.first) c.first = r.date;
        var v = c.d[r.date] || (c.d[r.date] = [0, 0, 0, 0]); v[0] += +r.spend || 0; v[1] += +r.revenue || 0; v[2] += +r.purchases || 0; v[3] += +r.conversations || 0;
      });
    });
    return Object.keys(C).map(function (k) { return C[k]; });
  }
  function sum(c, from, to) { var s = [0, 0, 0]; Object.keys(c.d).forEach(function (d) { if (d >= from && d <= to) { var v = c.d[d]; s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; } }); return s; }
  function metrics(c, D) {
    var y = addD(D, -1), t = c.d[D] || [0, 0, 0], y1 = sum(c, y, y), d3 = sum(c, addD(D, -3), y), d7 = sum(c, addD(D, -7), y);
    var rr = function (x) { return x[0] ? x[1] / x[0] : 0; };
    return { t: t, y: y1, d3: d3, d7: d7, r1: rr(y1), r3: rr(d3), r7: rr(d7), cpa: d3[2] ? d3[0] / d3[2] : 9999, isNew: c.first >= addD(D, -3), newOld: c.first <= addD(D, -2), allS: d7[0] + t[0], allP: d7[2] + t[2] };
  }
  function notes() { return window._fbNotes || {}; }
  function lastNew(name, D) { var N = notes(), ds = Object.keys(N).filter(function (d) { return d < D; }).sort(); for (var i = ds.length - 1; i >= 0; i--) { var v = (N[ds[i]] || {})[name]; if (v && v.new) return v.new; } return null; }
  function cpaGroup(c) { return /ปลุกตื่น/.test(c.n) || /Patthadon|Katillaug/.test(c.a); }

  /* ── กติกา (ชุดเดียวกับที่ Claude ใช้กรอกทุกวัน) · P = ค่าที่เรียนรู้ ── */
  var MIN_PRICE = { 'เจ้าขุน': 350, 'Heavenplus+': 199, 'Olymplus': 199, 'JUDO': 538, 'THE LORD': 199, 'Dragon Blood': 290, 'ขุนแผน': 199, 'OlymplusMax': 249, 'LIV CARE': 350, 'BLING&SYN': 249, 'Sopink': 199, 'Wolf': 199 };
  function fakeBuy(m) { var mp = MIN_PRICE[S.prod], b = m.d3[2], r = m.d3[1]; if (!mp || !(b >= 2)) return 0; var bill = r / b; return bill < mp * 0.8 ? String(Math.round(bill)) : 0; }
  function decide(c, m, old, closedRun, P, over) {
    var r0 = decide0(c, m, old, closedRun, P, over), fk = fakeBuy(m);
    if (fk) r0.why = '⚠️ ซื้ออาจไม่จริง (บิลเฉลี่ย ฿' + fk + ' < ราคาโปรถูกสุด) · ' + r0.why;
    return r0;
  }
  function decide0(c, m, old, closedRun, P, over) {
    var nw = old, why = 'คง', up = over ? Math.min(P.up, 1.2) : P.up, fk0 = fakeBuy(m);
    if (cpaGroup(c) && !fk0) {
      if (m.d3[0] >= 600 && m.d3[2] === 0 && !closedRun) { nw = old <= 200 ? 'ปิด' : R100(old * 0.7); why = 'กลุ่มดู ฿/ซื้อ · 3 วันไม่มีซื้อ'; }
      else if (m.cpa <= 150 && m.y[0] >= 0.5 * old) { nw = Math.max(R100(old * up), old + 200); why = 'กลุ่มดู ฿/ซื้อ · ฿' + Math.round(m.cpa) + '/ซื้อ'; }
      else if (m.cpa > 260 && old >= 400) { nw = R100(old * 0.7); why = 'กลุ่มดู ฿/ซื้อ · ฿/ซื้อสูง'; }
    } else if (m.isNew) {
      if (m.d3[0] >= 400 && m.r3 >= 2.5 && (fk0 || m.cpa <= 200)) { nw = R100(old * Math.max(up, 1.2)); why = 'ตัวใหม่ติดเร็ว'; }
      else if (m.newOld && m.allS >= 180 && m.allP === 0) { nw = 'ปิด'; why = 'ตัวใหม่ยิงแล้วไม่มีซื้อ'; }
      else why = 'ตัวใหม่ รอดูก่อน';
    } else if (m.r3 < P.cR && m.r7 < P.cR && m.d7[0] >= 600) { nw = 'ปิด'; why = 'ROAS 3 วัน/7 วัน < ' + P.cR; }
    else if (old === 200 && m.r3 < P.c200 && (m.r7 < 1.2 || m.r3 < 1)) { nw = 'ปิด'; why = 'งบ 200 ยังไม่ดี'; }
    else if (m.r3 < P.midR && m.r7 < P.midR) { if (old >= 1000) nw = old - 400; else if (old >= 600) nw = old - 200; else if (old >= 400) nw = Math.max(300, old - 100); else if (old === 200) nw = 'ปิด'; why = 'กลาง ๆ ลดทีละขั้น'; }
    else if (m.cpa <= P.gCpa && m.r3 >= P.gR3 && m.r7 >= 1.4 && m.r1 >= 1.2 && m.y[0] >= 0.5 * old) { nw = Math.max(R100(old * up), old + 200); why = 'ดี · ×' + up + (over ? ' (%ADS เกินเป้า)' : ''); }
    else if (old >= 500 && m.cpa > 230 && m.r1 < 1.4) { nw = R100(old * 0.7); why = '฿/ซื้อสูง + เมื่อวานอ่อน'; }
    if (over && typeof nw === 'number' && nw === old && old >= 2000 && m.r1 < 1.05) { nw = R100(old * 0.85); why = 'งบใหญ่ เมื่อวานอ่อน · %ADS เกินเป้า'; }
    if (nw === 'ปิด' && m.cpa <= 150 && m.d3[2] > 0) { nw = old; why = '฿/ซื้อต่ำ (มูลค่าซื้ออาจไม่ครบ) → คง'; }
    if (nw === 'ปิด' && closedRun && m.y[2] > 0) { nw = old; why = 'เคยสั่งปิดแต่ยังวิ่งและมีขาย → คง'; }
    if (nw === 'ปิด' && /LiupoldFlatdagger3/.test(c.a) && /3\.ยำคลิป/.test(c.n)) { nw = Math.max(200, old - 100); why = 'ข้อยกเว้น (เคยเลือกเก็บไว้)'; }
    return { nw: nw, why: why };
  }
  function cls(old, nw) { if (nw === 'ปิด') return 'X'; if (nw > old * 1.05) return 'U'; if (nw < old * 0.95) return 'D'; return 'K'; }

  /* ── เรียนรู้: ย้อน 14 วันจากโน้ตที่ทีมกรอกจริง แล้วหาค่ากติกาที่ตรงที่สุด ── */
  function trainSet(prod) {
    var N = notes(), C = campaigns(prod), byName = {}, T = today(), out = [];
    C.forEach(function (c) { (byName[c.n] = byName[c.n] || []).push(c); });
    Object.keys(N).filter(function (d) { return d < T && d >= addD(T, -14); }).forEach(function (D) {
      Object.keys(N[D] || {}).forEach(function (name) {
        var v = N[D][name], cs = byName[name]; if (!cs || !v || !v.new) return;
        var nv = v.new === 'ปิด' ? 'ปิด' : +v.new; if (nv !== 'ปิด' && !(nv > 0)) return;
        var c = cs[0], m = metrics(c, D); if (!(m.d7[0] > 0)) return;
        var ln = lastNew(name, D), old = +v.old || +ln || 200, closedRun = ln === 'ปิด';
        if (!(old > 0)) return;
        var ai = ((S.aiLog || {})[D] || {})[name], src = ai == null ? 'admin' : String(ai) === String(v.new) ? 'ai' : 'fix';
        if (src === 'ai') { out.skip = (out.skip || 0) + 1; return; }
        out.push({ c: c, m: m, old: old, closedRun: closedRun, nv: nv, k: cls(old, nv), w: src === 'fix' ? 3 : 1, src: src, D: D, ai: ai, n: name });
      });
    });
    return out;
  }
  function score(set, P, over) { var hit = 0, near = 0, wh = 0, wt = 0; set.forEach(function (x) { var w = x.w || 1, r = decide(x.c, x.m, x.old, x.closedRun, P, over), k = cls(x.old, r.nw); wt += w; if (k === x.k) { hit++; wh += w; if (k === 'U' && Math.abs(r.nw - x.nv) / x.old < 0.25) near += w; } }); return { hit: hit, near: near, wh: wh, wt: wt, s: wh + near * 0.5 }; }
  function learn(prod) {
    var key = prod + '|' + today(), cached = null;
    try { cached = JSON.parse(localStorage.getItem('aipLearn') || '{}')[key]; } catch (e) {}
    if (cached && cached.v === 3 && S.aiLog && cached.ai === Object.keys(S.aiLog).length) { S.learn[prod] = cached; return cached; }
    var set = trainSet(prod), base = score(set, DEF), best = { P: DEF, sc: base };
    if (set.length >= 15) {
      GRID.up.forEach(function (up) { GRID.gR3.forEach(function (gR3) { GRID.gCpa.forEach(function (gCpa) { GRID.cR.forEach(function (cR) { GRID.c200.forEach(function (c200) { GRID.midR.forEach(function (midR) {
        var P = { up: up, gR3: gR3, gCpa: gCpa, cR: cR, c200: c200, midR: midR }, sc = score(set, P);
        if (sc.s > best.sc.s + 0.01) best = { P: P, sc: sc };
      }); }); }); }); }); });
    }
    var kc = { U: 0, D: 0, K: 0, X: 0 }, nFix = 0, fixes = []; set.forEach(function (x) { kc[x.k]++; if (x.src === 'fix') { nFix++; fixes.push({ D: x.D, n: x.n, ai: x.ai, v: x.nv }); } });
    fixes.sort(function (a, b) { return a.D < b.D ? 1 : -1; });
    var res = { v: 3, ai: S.aiLog ? Object.keys(S.aiLog).length : -1, n: set.length, nFix: nFix, nAdmin: set.length - nFix, skip: set.skip || 0, fixes: fixes.slice(0, 12), P: best.P, acc: best.sc.wt ? best.sc.wh / best.sc.wt : 0, base: base.wt ? base.wh / base.wt : 0, kc: kc };
    S.learn[prod] = res;
    try { var all = JSON.parse(localStorage.getItem('aipLearn') || '{}'); Object.keys(all).forEach(function (k) { if (k.split('|')[1] !== today()) delete all[k]; }); all[key] = res; localStorage.setItem('aipLearn', JSON.stringify(all)); } catch (e) {}
    return res;
  }

  /* ── แผนวันนี้ ── */
  function build() {
    if (!S.prod) { S.rows = []; return; }
    var D = addD(today(), S.day), L = S.learn[S.prod] || learn(S.prod), P = applyP(S.prod, L.P), RU = ruleOf(S.prod), N = notes()[D] || {};
    var C = campaigns(S.prod), rows = [], yS = 0, yR = 0;
    C.forEach(function (c) { var m = metrics(c, D === today() ? D : today()); if (!(m.y[0] > 0 || m.t[0] > 0)) return; yS += m.d3[0]; yR += m.d3[1]; });
    var ta = +RU.adsLine || targetAds(S.prod), over = !!(ta && yR && yS / yR * 100 > ta);
    S.over = over; S.fbAds = yR ? yS / yR * 100 : 0;
    C.forEach(function (c) {
      var m = metrics(c, today()); if (!(m.y[0] > 0 || m.t[0] > 0)) return;
      var ln = lastNew(c.n, D), old = +ln || 200, closedRun = ln === 'ปิด';
      var r = decide(c, m, old, closedRun, P, over), ex = N[c.n];
      if (+RU.capUp > 0 && typeof r.nw === 'number' && r.nw > old && r.nw > Math.ceil(old * RU.capUp / 100) * 100) { r.nw = Math.max(old, Math.ceil(old * RU.capUp / 100) * 100); r.why += ' · เพิ่มได้ไม่เกิน ×' + RU.capUp + ' (ตั้งค่า)'; }
      if (+RU.chatCost > 0 && +RU.chatDays > 0 && r.nw !== 'ปิด') { var _run = 0, _d = addD(today(), -1); for (var _k = 0; _k < 30; _k++) { var _v = c.d[_d]; if (!_v || !(_v[0] > 0)) break; var _cc = _v[3] > 0 ? _v[0] / _v[3] : _v[0]; if (_cc > +RU.chatCost) { _run++; _d = addD(_d, -1); } else break; } if (_run >= +RU.chatDays) { r.nw = 'ปิด'; r.why = 'ต้นทุนทัก > ฿' + RU.chatCost + ' ติดกัน ' + _run + ' วัน → ปิด (ตั้งค่า)'; } }
      if (+RU.keepR1 > 0 && r.nw === 'ปิด' && m.r1 >= +RU.keepR1) { r.nw = old; r.why = 'ROAS เมื่อวาน ' + m.r1.toFixed(2) + ' ≥ ' + RU.keepR1 + ' → ไม่ปิด (ตั้งค่า)'; }
      if (+RU.newDays > 0 && r.nw === 'ปิด' && c.first > addD(today(), -RU.newDays)) { r.nw = old; r.why = 'ตัวใหม่ยังไม่ครบ ' + RU.newDays + ' วัน → ไม่ปิด (ตั้งค่า)'; }
      rows.push({ c: c, m: m, old: old, nw: r.nw, why: r.why, noOld: !ln, closedRun: closedRun, ex: ex && (ex.old || ex.new) ? ex : null });
    });
    rows.sort(function (a, b) { return b.m.y[0] - a.m.y[0]; });
    S.rows = rows; S.D = D;
  }
  function pageOn(pg) { return !S.pages || S.pages[pg] !== false; }
  function finalNew(r) { var k = r.c.a + '|' + r.c.n; return S.edits[k] != null ? S.edits[k] : r.nw; }

  /* ── กรอก ── */
  async function fill() {
    if (S.busy) return;
    var rows = (S.rows || []).filter(function (r) { return pageOn(r.c.page) && !r.ex; });
    if (!rows.length) { S.msg = 'ไม่มีแคมเปญให้กรอก (กรอกครบแล้ว หรือไม่ได้เลือกเพจ)'; render(); return; }
    var so = 0, sn = 0; rows.forEach(function (r) { var v = finalNew(r); so += r.old; sn += v === 'ปิด' ? 0 : +v; });
    if (!confirm('กรอกยอดเก่า/ยอดใหม่ ' + rows.length + ' แคมเปญ · ' + S.prod + ' · วันที่ ' + S.D + '\nงบรวม ฿' + fmt(so) + ' → ฿' + fmt(sn) + '\n(ไม่ทับตัวที่มีโน้ตแล้ว) ยืนยัน?')) return;
    if (!window._fbNotesSave) { S.msg = 'ระบบบันทึกโน้ตยังไม่พร้อม ลองโหลดหน้าใหม่'; render(); return; }
    S.busy = true; S.prog = 0; S.msg = ''; render();
    var prevA = window.fbAccount, prevC = window._fbNotesSkipCheck, D = S.D, fail = 0;
    window._fbNotesSkipCheck = true;
    async function put(r) { window.fbAccount = r.c.a; await window._fbNotesSave(D, r.c.n, 'old', String(r.old)); await sleep(1200); await window._fbNotesSave(D, r.c.n, 'new', String(finalNew(r))); await sleep(1200); }
    for (var i = 0; i < rows.length; i++) { var cur = (notes()[D] || {})[rows[i].c.n]; if (!(cur && (cur.old || cur.new))) { try { await put(rows[i]); } catch (e) { fail++; } } S.prog = i + 1; render(); }
    await sleep(3000);
    var miss = rows.filter(function (r) { var v = (notes()[D] || {})[r.c.n]; return !(v && String(v.new) === String(finalNew(r))); });
    for (var j = 0; j < miss.length; j++) { try { await put(miss[j]); } catch (e) {} }
    window.fbAccount = prevA; window._fbNotesSkipCheck = prevC;
    var lgm = {}; rows.forEach(function (r) { lgm[r.c.n] = String(finalNew(r)); }); await pushAiLog(D, lgm);
    try { var lg = JSON.parse(localStorage.getItem('aipFillLog') || '[]'); lg.push({ t: Date.now(), prod: S.prod, D: D, n: rows.length }); localStorage.setItem('aipFillLog', JSON.stringify(lg.slice(-60))); } catch (e) {}
    S.busy = false; S.msg = 'กรอกแล้ว ' + rows.length + ' แคมเปญ' + (fail ? ' · ไม่สำเร็จ ' + fail + ' (ลองกดอีกครั้ง)' : '') + ' · พรุ่งนี้ระบบจะเทียบกับที่คนวิเคราะห์แก้ แล้วเรียนรู้ต่อ';
    build(); render();
  }

  /* ── หน้าจอ ── */
  function chip(on, label, fn, color) { return '<button class="aip-chip' + (on ? ' on' : '') + '" onclick="' + fn + '">' + (color ? '<span class="aip-dot" style="background:' + color + '"></span>' : '') + esc(label) + '</button>'; }
  var WHO_C = { 'ปาย': '#2563EB', 'พิม': '#0EA5E9', 'มอส': '#6366F1', 'บุ๋มบิ๋ม': '#14B8A6' };
  function render() {
    var host = document.getElementById('aipPanel'); if (!host) return;
    var h = '<div class="aip-head"><div><b>แผนงบอัตโนมัติ</b> <span class="aip-sub">เลือกสินค้า/เพจ → ระบบเสนอยอดเก่า/ยอดใหม่ ตามกติกาทีม · เรียนรู้จากยอดที่แอดมินกรอก/แก้เองในหน้า Facebook Ads ทุกวัน</span></div><button class="aip-x" onclick="aiPlanV2.toggle()">' + (S.open ? 'ซ่อน' : 'เปิด') + '</button></div>';
    if (!S.open) { host.innerHTML = h; return; }
    var whos = ['ปาย', 'พิม', 'มอส', 'บุ๋มบิ๋ม'], prods = products().filter(function (p) { return !S.who || whoOf(p) === S.who; });
    h += '<div class="aip-row">' + chip(!S.who, 'ทุกคน', "aiPlanV2.who('')") + whos.map(function (w) { return chip(S.who === w, w, "aiPlanV2.who('" + w + "')", WHO_C[w]); }).join('') + '</div>';
    h += '<div class="aip-row">' + prods.map(function (p) { return chip(S.prod === p, p, "aiPlanV2.prod('" + esc(p).replace(/'/g, '') + "')"); }).join('') + '</div>';
    if (!S.prod) { host.innerHTML = h + '<div class="aip-empty">เลือกสินค้าเพื่อดูแผนงบ</div>'; return; }
    if (S.rows === null) { host.innerHTML = h + '<div class="aip-empty">กำลังวิเคราะห์และเรียนรู้จากยอดที่แอดมินกรอก 14 วัน…</div>'; return; }
    var pages = []; S.rows.forEach(function (r) { if (pages.indexOf(r.c.page) < 0) pages.push(r.c.page); });
    h += '<div class="aip-row"><span class="aip-lbl">เพจ</span>' + chip(!S.pages, 'ทุกเพจ', 'aiPlanV2.allPages()') + pages.map(function (pg, i) { return chip(S.pages && S.pages[pg] !== false, pg, 'aiPlanV2.page(' + i + ')'); }).join('') + '</div>';
    var L = S.learn[S.prod] || {}, P = applyP(S.prod, L.P || DEF), ta = +ruleOf(S.prod).adsLine || targetAds(S.prod);
    h += '<div class="aip-learn"><b>เรียนรู้แล้ว:</b> ' + (!S.aiLog ? 'กำลังโหลดประวัติที่ AI กรอก…' : L.n ? 'ยอดที่แอดมินตัดสินใจเอง ' + L.n + ' ตัว (14 วัน · <b>แอดมินแก้จาก AI ' + L.nFix + '</b> นับ ×3 · แอดมินกรอกเอง ' + L.nAdmin + ' · ไม่นับที่ AI กรอกแล้วไม่มีคนแก้ ' + L.skip + ') · เพิ่ม ' + L.kc.U + ' · ลด ' + L.kc.D + ' · คง ' + L.kc.K + ' · ปิด ' + L.kc.X + ' · ตรงกับแอดมิน <b>' + Math.round(L.acc * 100) + '%</b>' + (L.acc > L.base ? ' (กติกาเริ่มต้น ' + Math.round(L.base * 100) + '%)' : '') : 'ยังไม่มียอดที่แอดมินกรอก/แก้เองพอ ใช้กติกาเริ่มต้น' + (L.skip ? ' (AI กรอก ' + L.skip + ' ตัวที่ยังไม่มีคนแก้)' : '')) +
      (L.fixes && L.fixes.length ? '<details style="margin-top:4px"><summary class="aip-sub" style="cursor:pointer">ที่แอดมินแก้จาก AI ล่าสุด (' + L.nFix + ')</summary>' + L.fixes.map(function (f) { return '<div class="aip-sub">' + esc(f.D.slice(5)) + ' · ' + esc(String(f.n).slice(0, 40)) + ' · AI ' + esc(f.ai) + ' → แอดมิน <b>' + esc(f.v) + '</b></div>'; }).join('') + '</details>' : '') +
      '<br><span class="aip-sub">ค่าที่ใช้: ตัวดี = ROAS 3 วัน ≥ ' + P.gR3 + ' และ ฿/ซื้อ ≤ ' + P.gCpa + ' → เพิ่ม ×' + P.up + ' · ปิดเมื่อ ROAS 3/7 วัน < ' + P.cR + ' · งบ 200 ปิดเมื่อ ROAS 3 วัน < ' + P.c200 + ' · ลดทีละขั้นเมื่อ ROAS < ' + P.midR + '</span>' +
      (ta ? '<br><span class="aip-sub">%ADS (FB 3 วัน) ≈ ' + Math.round(S.fbAds) + '% · เป้า ≤ ' + ta + '%' + (S.over ? ' → <b style="color:#B91C1C">เกินเป้า</b> เพิ่มงบแค่ ×1.2 และตัดตัวใหญ่ที่อ่อน' : '') + ' (ยอดขาย FB อาจต่ำกว่าหลังบ้าน)</span>' : '') + '</div>';
    var vis = S.rows.filter(function (r) { return pageOn(r.c.page); }), so = 0, sn = 0, cnt = { U: 0, D: 0, K: 0, X: 0 }, todo = 0;
    vis.forEach(function (r) { var v = finalNew(r); so += r.old; sn += v === 'ปิด' ? 0 : +v; cnt[cls(r.old, v)]++; if (!r.ex) todo++; });
    h += '<div class="aip-row aip-sum">วันที่ ' + chip(S.day === 0, 'วันนี้', 'aiPlanV2.day(0)') + chip(S.day === 1, 'พรุ่งนี้', 'aiPlanV2.day(1)') + '<span>' + vis.length + ' แคมเปญ · งบรวม ฿' + fmt(so) + ' → <b>฿' + fmt(sn) + '</b> · เพิ่ม ' + cnt.U + ' · ลด ' + cnt.D + ' · คง ' + cnt.K + ' · ปิด ' + cnt.X + '</span>' +
      '<button class="aip-btn"' + (S.busy || !todo ? ' disabled' : '') + ' onclick="aiPlanV2.fill()">' + (S.busy ? 'กำลังกรอก ' + S.prog + '/' + todo + '…' : 'กรอกยอด ' + todo + ' แคมเปญ') + '</button></div>';
    if (S.msg) h += '<div class="aip-msg">' + esc(S.msg) + '</div>';
    h += '<div class="aip-tw"><table class="aip-t"><thead><tr><th>แคมเปญ</th><th class="n">วันนี้</th><th class="n">เมื่อวาน</th><th class="n">3 วัน</th><th class="n">7 วัน</th><th class="n">฿/ซื้อ</th><th class="n">ใช้เมื่อวาน</th><th class="n">ยอดเก่า</th><th class="n">ยอดใหม่</th><th>เหตุผล</th></tr></thead><tbody>';
    vis.forEach(function (r) {
      var v = finalNew(r), k = cls(r.old, v), rc = function (x) { return '<span class="aip-r ' + (x >= 1.75 ? 'g' : x >= 1.2 ? 'y' : 'r') + '">' + x.toFixed(2) + '</span>'; };
      h += '<tr class="' + (r.ex ? 'ex' : '') + '"><td><div class="aip-cn" title="' + esc(r.c.n) + '">' + esc(r.c.n) + '</div><div class="aip-sub">' + esc(r.c.a) + ' · ' + esc(r.c.page) + (r.closedRun ? ' · <b style="color:#B45309">เคยสั่งปิดแต่ยังวิ่ง</b>' : '') + '</div></td>' +
        '<td class="n">' + (r.m.t && r.m.t[0] > 0 ? rc(r.m.t[1] / r.m.t[0]) + '<div class="aip-sub">฿' + fmt(Math.round(r.m.t[0])) + ' · ซื้อ ' + (r.m.t[2] || 0) + '</div>' : '<span class="aip-sub">ยังไม่ใช้เงิน</span>') + '</td>' +
        '<td class="n">' + rc(r.m.r1) + '</td><td class="n">' + rc(r.m.r3) + '</td><td class="n">' + rc(r.m.r7) + '</td><td class="n">' + (r.m.cpa < 9999 ? '฿' + Math.round(r.m.cpa) : '–') + '</td><td class="n">฿' + fmt(r.m.y[0]) + '</td><td class="n">' + fmt(r.old) + (r.noOld ? '<div class="aip-sub">ไม่มีโน้ต</div>' : '') + '</td>' +
        '<td class="n">' + (r.ex ? '<span class="aip-sub">มีโน้ตแล้ว: ' + esc(r.ex.old || '-') + '→' + esc(r.ex.new || '-') + '</span>' : '<input class="aip-in k' + k + '" value="' + esc(v) + '" onchange="aiPlanV2.edit(' + S.rows.indexOf(r) + ',this.value)">') + '</td><td class="aip-why">' + esc(r.why) + '</td></tr>';
    });
    h += '</tbody></table></div><div class="aip-sub" style="margin-top:6px">แก้ช่องยอดใหม่ได้ก่อนกดกรอก (ตัวเลขหลักร้อย หรือพิมพ์ "ปิด") · แถวสีเทา = มีโน้ตของวันนั้นแล้ว ระบบไม่ทับ · ปิด = แอดมินต้องไปปิดใน Facebook เอง</div>';
    host.innerHTML = h;
  }
  function refresh() { S.rows = null; S.edits = {}; render(); setTimeout(function () { try { if (S.prod) learn(S.prod); build(); } catch (e) { S.rows = []; S.msg = 'วิเคราะห์ไม่สำเร็จ: ' + e.message; } render(); }, 30); }
  window.aiPlanV2 = {
    who: function (w) { S.who = w; if (S.prod && w && whoOf(S.prod) !== w) { S.prod = ''; S.rows = []; } savePrefs(); render(); },
    prod: function (p) { S.prod = p; S.pages = null; savePrefs(); refresh(); },
    /* ใช้จากหน้าบัญชี (Facebook Ads): คิดแผนของสินค้า แล้วกรอกเฉพาะแคมเปญของบัญชีนั้นที่ยังไม่มีโน้ตวันนี้ */
    fillAcc: async function (prod, acc, onProg) {
      if (S.busy) return { err: 'AI กำลังกรอกอยู่ รอสักครู่' };
      S.day = 0; S.prod = prod; S.pages = null; S.edits = {};
      try { learn(prod); build(); } catch (e) { return { err: 'วิเคราะห์ไม่สำเร็จ: ' + e.message }; }
      var rows = (S.rows || []).filter(function (r) { return r.c.a === acc && !r.ex; });
      if (!rows.length) return { err: 'ไม่มีแคมเปญให้กรอก — กรอกครบแล้ว หรือแคมเปญยังไม่เคยใช้เงิน' };
      var so = 0, sn = 0, up = 0, dn = 0, x = 0; rows.forEach(function (r) { var v = finalNew(r), o = +r.old || 0; so += o; sn += v === 'ปิด' ? 0 : +v; if (v === 'ปิด') x++; else if (+v > o) up++; else if (+v < o) dn++; });
      if (!confirm('🤖 AI กรอกยอดเก่า/ยอดใหม่ ' + rows.length + ' แคมเปญ\nบัญชี ' + acc + ' · ' + prod + ' · วันที่ ' + S.D + '\nเพิ่ม ' + up + ' · ลด ' + dn + ' · ปิด ' + x + ' · คง ' + (rows.length - up - dn - x) + '\nงบรวม ฿' + fmt(so) + ' → ฿' + fmt(sn) + '\n(ไม่ทับตัวที่มีโน้ตแล้ว · ใช้กติกาเดียวกับหน้า AI วิเคราะห์ Ads) ยืนยัน?')) return { cancel: true };
      if (!window._fbNotesSave) return { err: 'ระบบบันทึกโน้ตยังไม่พร้อม ลองโหลดหน้าใหม่' };
      S.busy = true; var prevA = window.fbAccount, prevC = window._fbNotesSkipCheck, D = S.D, fail = 0, done = 0;
      window._fbNotesSkipCheck = true;
      try {
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i], cur = (notes()[D] || {})[r.c.n];
          if (!(cur && (cur.old || cur.new))) { try { window.fbAccount = r.c.a; await window._fbNotesSave(D, r.c.n, 'old', String(r.old)); await sleep(1200); await window._fbNotesSave(D, r.c.n, 'new', String(finalNew(r))); await sleep(1200); done++; } catch (e) { fail++; } }
          if (onProg) onProg(i + 1, rows.length);
        }
      } finally { window.fbAccount = prevA; window._fbNotesSkipCheck = prevC; S.busy = false; }
      var lgm = {}; rows.forEach(function (r) { lgm[r.c.n] = String(finalNew(r)); }); try { await pushAiLog(D, lgm); } catch (e) {}
      return { done: done, fail: fail, so: so, sn: sn };
    },
    allPages: function () { S.pages = null; render(); },
    page: function (i) { var pages = []; (S.rows || []).forEach(function (r) { if (pages.indexOf(r.c.page) < 0) pages.push(r.c.page); }); var pg = pages[i]; if (!S.pages) { S.pages = {}; pages.forEach(function (x) { S.pages[x] = false; }); } S.pages[pg] = S.pages[pg] === false; if (pages.every(function (x) { return S.pages[x] !== false; })) S.pages = null; render(); },
    day: function (d) { S.day = d; refresh(); },
    edit: function (i, v) { var rr = (S.rows || [])[i]; if (!rr) return; var k = rr.c.a + '|' + rr.c.n; v = String(v).trim(); S.edits[k] = /ปิด/.test(v) ? 'ปิด' : R100(+v.replace(/[^\d]/g, '') || 200); render(); },
    fill: fill, _pushAiLog: pushAiLog, _reloadAiLog: loadAiLog, _reloadRules: loadRules, _applyP: applyP, _DEF: DEF, toggle: function () { S.open = !S.open; savePrefs(); render(); }, _learn: learn, _S: S
  };
  /* ใส่แผงไว้บนสุดของหน้า AI วิเคราะห์ Ads (หน้านี้วาดใหม่เมื่อเปิด → เช็คทุก 1 วิ) */
  function mount() {
    var v = document.getElementById('adsaiView'); if (!v || v.style.display === 'none' || !v.firstElementChild) return;
    var host = document.getElementById('aipPanel');
    if (!host || host.parentNode !== v) { host = document.createElement('div'); host.id = 'aipPanel'; host.className = 'aip'; v.insertBefore(host, v.firstElementChild); if (!S.targets) loadTargets(); if (S.prod && S.rows === null) refresh(); else render(); }
  }
  loadAiLog(); loadRules();
  setInterval(mount, 1000);
  if (S.prod) S.rows = null;
  var css = document.createElement('style');
  css.textContent = [
    '.aip{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;background:#fff;border:1px solid #C7D2FE;border-radius:14px;padding:14px 16px;margin:12px 16px 16px;color:#0F172A;box-shadow:0 1px 3px rgba(15,23,42,.06)}',
    '.aip *{box-sizing:border-box}.aip-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.aip-head b{font-size:16px}',
    '.aip-sub{font-size:11.5px;color:#64748B;font-weight:400}.aip-x{font-family:inherit;font-size:12px;border:1px solid #CBD5E1;background:#fff;border-radius:8px;padding:4px 10px;cursor:pointer}',
    '.aip-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}.aip-lbl{font-size:12px;color:#475569;margin-right:2px}',
    '.aip-chip{font-family:inherit;font-size:12.5px;border:1px solid #E2E8F0;background:#fff;border-radius:999px;padding:4px 11px;cursor:pointer;display:inline-flex;align-items:center;gap:5px}.aip-chip.on{background:#1E3A8A;color:#fff;border-color:#1E3A8A}.aip-dot{width:8px;height:8px;border-radius:50%;display:inline-block}',
    '.aip-learn{margin-top:10px;background:#EEF2FF;border-radius:10px;padding:8px 12px;font-size:13px;line-height:1.6}',
    '.aip-sum{justify-content:flex-start}.aip-sum>span{font-size:13px;margin:0 8px}.aip-btn{margin-left:auto;background:#1877F2;color:#fff;border:0;border-radius:10px;padding:8px 16px;font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit}.aip-btn:disabled{opacity:.55;cursor:default}',
    '.aip-msg{margin-top:8px;background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;border-radius:10px;padding:8px 12px;font-size:13px}',
    '.aip-empty{margin-top:12px;color:#64748B;font-size:13px}',
    '.aip-tw{margin-top:10px;max-height:560px;overflow:auto;border:1px solid #F1F5F9;border-radius:10px}.aip-t{width:100%;border-collapse:collapse;font-size:12.5px;min-width:900px}.aip-t th{position:sticky;top:0;background:#F8FAFC;text-align:left;font-weight:600;color:#475569;padding:7px 8px;border-bottom:1px solid #E2E8F0;z-index:1}.aip-t td{padding:6px 8px;border-bottom:1px solid #F1F5F9;vertical-align:top}.aip-t .n{text-align:right;white-space:nowrap}.aip-t tr.ex td{background:#F8FAFC;color:#94A3B8}',
    '.aip-cn{max-width:420px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:500}.aip-why{font-size:12px;color:#475569;max-width:230px}',
    '.aip-r{display:inline-block;min-width:40px;text-align:center;border-radius:999px;padding:1px 7px;font-weight:600;font-size:11.5px}.aip-r.g{background:#DCFCE7;color:#166534}.aip-r.y{background:#FEF3C7;color:#92400E}.aip-r.r{background:#FEE2E2;color:#991B1B}',
    '.aip-in{width:78px;text-align:right;font-family:inherit;font-size:13px;border:1px solid #CBD5E1;border-radius:7px;padding:4px 6px;font-weight:600}.aip-in.kU{background:#DCFCE7;border-color:#86EFAC}.aip-in.kD{background:#FEF3C7;border-color:#FCD34D}.aip-in.kX{background:#FEE2E2;border-color:#FCA5A5;color:#991B1B}'
  ].join('\n');
  document.head.appendChild(css);
})();
