/* v2-aitools.js — เครื่องมือให้ MosquitoYung ดึงข้อมูลทุกอย่างบนแดชบอร์ด (11 ธ.ค. 69)
   ใช้กับ Ollama tool calling · ข้อมูลจาก fbDataMap (FB รายแคมเปญรายวัน) · FB_HIERARCHY (สินค้า/เพจ/บัญชี/คนดูแล)
   · _fbNotes (ยอดเก่า/ยอดใหม่) · promoV2 (ราคาโปร) · FB API สด (สถานะบัญชี / ลิงก์คลิป) */
(function () {
  if (window.rbAiTools) return;
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function today() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }
  function addD(s, k) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + k); return ymd(d); }
  function r0(n) { return Math.round(n || 0); }
  function r2(n) { return Math.round((n || 0) * 100) / 100; }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\s._\-+()]/g, ''); }
  var ALIAS = { 'โอลิมพลัสแม็กซ์': 'OlymplusMax', 'โอลิมแม็กซ์': 'OlymplusMax', 'โอลิมพลัส': 'Olymplus', 'โอลิม': 'Olymplus', 'ดราก้อนบลัด': 'Dragon Blood', 'ดราก้อน': 'Dragon Blood', 'วูล์ฟ': 'Wolf', 'วูฟ': 'Wolf', 'เดอะลอร์ด': 'THE LORD', 'ลอร์ด': 'THE LORD', 'เฮฟเว่น': 'Heavenplus+', 'เฮเว่น': 'Heavenplus+', 'จูโด': 'JUDO', 'โซพิ้งค์': 'Sopink', 'โซพิงค์': 'Sopink', 'ลีฟแคร์': 'LIV CARE', 'บลิง': 'BLING&SYN', 'ซินไบโอม': 'BLING&SYN', 'ไอชัวร์': 'I SURE PLUS', 'jk': 'เจ้าขุน', 'db': 'Dragon Blood' };

  /* โครงสร้าง: บัญชี → สินค้า / เพจ / คนดูแล / ชื่อเจ้าของบัญชี */
  var _map = null, _mapAt = 0;
  function accMap() {
    if (_map && Date.now() - _mapAt < 60000) return _map;
    var A = {}, mv = window._fbAcctMoveMap || {};
    (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) { var m = mv[ac.displayName]; (ac.adAccounts || []).forEach(function (a) { A[a] = { prod: (m && m.product) || p.product, page: (m && m.page) || pg.name, mgr: pg.manager || '', phone: pg.phone || '', holder: ac.displayName }; }); }); }); });
    _map = A; _mapAt = Date.now(); return A;
  }
  function products() { var o = {}; Object.values(accMap()).forEach(function (x) { o[x.prod] = 1; }); return Object.keys(o); }
  function matchProd(q) {
    if (!q) return ''; var s = String(q).toLowerCase();
    var ks = Object.keys(ALIAS).sort(function (a, b) { return b.length - a.length; }); for (var i = 0; i < ks.length; i++) if (s.indexOf(ks[i]) >= 0) { s = ALIAS[ks[i]]; break; }
    var P = products(), n = norm(s);
    return P.filter(function (p) { return norm(p) === n; })[0] || P.filter(function (p) { return norm(p).indexOf(n) >= 0 || n.indexOf(norm(p)) >= 0; }).sort(function (a, b) { return b.length - a.length; })[0] || '';
  }
  function matchAcc(q) {
    var A = accMap(), n = norm(q); if (!n) return [];
    var meta = window.FB_ACCOUNTS_META || [];
    return Object.keys(A).filter(function (a) { var x = A[a], m = meta.filter(function (z) { return z.name === a; })[0]; return norm(a).indexOf(n) >= 0 || norm(x.holder).indexOf(n) >= 0 || (m && m.id.replace('act_', '').indexOf(n) >= 0); });
  }
  function period(p) {
    var T = today(), k = String(p || 'today').toLowerCase();
    if (/yesterday|เมื่อวาน/.test(k)) return [addD(T, -1), addD(T, -1)];
    var m = /(\d+)/.exec(k); if (m && +m[1] > 1) return [addD(T, -(+m[1] - 1)), T];
    if (/^\d{4}-\d{2}-\d{2}$/.test(k)) return [k, k];
    return [T, T];
  }
  function blank() { return { spend: 0, revenue: 0, purchases: 0, chats: 0, clicks: 0, impressions: 0 }; }
  function addRow(x, r) { x.spend += +r.spend || 0; x.revenue += +r.revenue || 0; x.purchases += +r.purchases || 0; x.chats += +r.conversations || 0; x.clicks += +r.clicks || 0; x.impressions += +r.impressions || 0; }
  function kpi(x) { return { spend: r0(x.spend), revenue: r0(x.revenue), roas: x.spend ? r2(x.revenue / x.spend) : 0, pct_ads: x.revenue ? r0(x.spend / x.revenue * 100) + '%' : '-', chats: r0(x.chats), cost_per_chat: x.chats ? r0(x.spend / x.chats) : '-', purchases: r0(x.purchases), cost_per_purchase: x.purchases ? r0(x.spend / x.purchases) : '-', close_rate: x.chats ? r0(x.purchases / x.chats * 100) + '%' : '-', ctr: x.impressions ? r2(x.clicks / x.impressions * 100) + '%' : '-' }; }
  function eachRow(fn, from, to) { var A = accMap(); Object.keys(window.fbDataMap || {}).forEach(function (a) { var rows = fbDataMap[a]; if (!Array.isArray(rows)) return; var info = A[a] || { prod: 'อื่น ๆ', page: '', holder: a }; rows.forEach(function (r) { if (r.date >= from && r.date <= to) fn(a, info, r); }); }); }

  /* หน้าที่ผู้ใช้กำลังดู (อ่านจากจอ) */
  function screen(max, noDetail) {
    var w = document.querySelector('.content-wrap') || document.body, vis = null;
    Array.prototype.forEach.call(w.querySelectorAll('[id$="View"], .v2-wrap, .v2d, .al-wrap, .ht-wrap'), function (el) { if (!vis && el.offsetParent !== null && el.innerText && el.innerText.trim().length > 40) vis = el; });
    var act = document.querySelector('.sb-item.active'), detail = Array.prototype.filter.call(document.querySelectorAll('.v2d, [class*="drawer"], [class*="panel"]'), function (el) { return el.offsetParent !== null && el.id !== 'rbaiPanel' && !el.closest('#rbaiPanel') && el.innerText.length > 80; })[0];
    var txt = (vis || w).innerText.replace(/\n{2,}/g, '\n').replace(/[ \t]{2,}/g, ' ');
    var out = 'เมนู: ' + (act ? act.innerText.trim().replace(/\s+/g, ' ') : '-') + '\n' + txt.slice(0, max || 3000);
    if (!noDetail && detail && (!vis || !vis.contains(detail))) out += '\n[หน้าต่างรายละเอียดที่เปิดอยู่]\n' + detail.innerText.replace(/\n{2,}/g, '\n').slice(0, 1500);
    return out;
  }

  /* ── เครื่องมือ ── */
  var T = {
    current_page: function () { return { screen: screen(7000) }; },
    history: function (a) {
      var n = Math.min(+a.days || 7, 28), T0 = today(), prod = matchProd(a.product), accs = a.account ? matchAcc(a.account) : null, q = norm(a.name_contains), N = window._fbNotes || {}, g = {};
      eachRow(function (acc, info, r) { if (prod && info.prod !== prod) return; if (accs && accs.indexOf(acc) < 0) return; if (q && norm(r.campaign).indexOf(q) < 0) return; var c = g[r.campaign] || (g[r.campaign] = { account: acc, days: {} }); var d = c.days[r.date] || (c.days[r.date] = blank()); addRow(d, r); }, addD(T0, -(n - 1)), T0);
      var rows = Object.keys(g).map(function (c) { var x = g[c], tot = blank(); var days = Object.keys(x.days).sort().map(function (d) { var k = x.days[d]; ['spend', 'revenue', 'purchases', 'chats'].forEach(function (f) { tot[f] += k[f]; }); var nt = (N[d] || {})[c] || {}; return d.slice(5) + ' แผน ' + (nt.old || '-') + '→' + (nt.new || '-') + ' · ใช้ ' + r0(k.spend) + ' · ขาย ' + r0(k.revenue) + ' · ROAS ' + (k.spend ? r2(k.revenue / k.spend) : 0) + ' · ทัก ' + r0(k.chats) + ' · ซื้อ ' + r0(k.purchases); }); return { campaign: c.slice(0, 80), account: x.account, total: kpi(tot), days: days, _s: tot.spend }; }).sort(function (x, y) { return y._s - x._s; }).slice(0, Math.min(+a.limit || 8, 15));
      rows.forEach(function (r) { delete r._s; });
      return { note: 'แผน = ยอดเก่า→ยอดใหม่ ที่ทีม/AI กรอกไว้วันนั้น เทียบกับผลจริงวันนั้น ใช้ดูว่าที่เคยปรับแล้วได้ผลไหม', rows: rows };
    },
    learned_rules: function (a) {
      var prod = matchProd(a.product); if (!prod) return { error: 'ระบุสินค้า' };
      var L = {}; try { L = (window.aiPlanV2 && aiPlanV2._learn) ? aiPlanV2._learn(prod) : {}; } catch (e) {}
      var rules = ((window.aiPlanV2 && aiPlanV2._S && aiPlanV2._S.rules) || {})[prod] || null;
      return { product: prod, learned_from_admin_decisions: L.n || 0, agree_with_admin: L.acc ? Math.round(L.acc * 100) + '%' : '-', admin_style: L.kc ? 'เพิ่ม ' + L.kc.U + ' · ลด ' + L.kc.D + ' · คง ' + L.kc.K + ' · ปิด ' + L.kc.X + ' ครั้ง' : '-', learned_params: L.P ? { increase_factor: L.P.up, good_roas_3d: L.P.gR3, good_cost_per_purchase: L.P.gCpa, close_if_roas_below: L.P.cR } : null, admin_set_rules: rules, team_roas_rule: 'ROAS <1.0 ลด/ปิด · 1.0–1.59 ห้ามเพิ่ม · 1.6–1.99 +10–20% · ≥2.0 +30–50%' };
    },
    list_products: function () { return { products: products(), note: 'ชื่อสินค้าที่ใช้ในแดชบอร์ด' }; },
    summary: function (a) {
      var pr = period(a.period), prod = matchProd(a.product), lv = a.level || (prod ? 'page' : 'product'), g = {}, tot = blank();
      eachRow(function (acc, info, r) { if (prod && info.prod !== prod) return; var k = lv === 'account' ? acc : lv === 'page' ? info.page : info.prod; addRow(g[k] || (g[k] = blank()), r); addRow(tot, r); }, pr[0], pr[1]);
      var rows = Object.keys(g).sort(function (x, y) { return g[y].spend - g[x].spend; }).slice(0, +a.limit || 25).map(function (k) { var o = kpi(g[k]); o.name = k; return o; });
      return { period: pr[0] + ' ถึง ' + pr[1], product: prod || 'ทุกสินค้า', level: lv, total: kpi(tot), rows: rows, note: 'ยอดขาย = ยอดที่ Facebook นับ (อาจต่างจากหลังบ้าน CasperCall)' };
    },
    daily_trend: function (a) {
      var n = Math.min(+a.days || 7, 30), prod = matchProd(a.product), T0 = today(), g = {};
      eachRow(function (acc, info, r) { if (prod && info.prod !== prod) return; addRow(g[r.date] || (g[r.date] = blank()), r); }, addD(T0, -(n - 1)), T0);
      return { product: prod || 'ทุกสินค้า', days: Object.keys(g).sort().map(function (d) { var o = kpi(g[d]); o.date = d; return o; }) };
    },
    campaigns: function (a) {
      var pr = period(a.period), prod = matchProd(a.product), accs = a.account ? matchAcc(a.account) : null, q = norm(a.name_contains), g = {}, notes = (window._fbNotes || {})[today()] || {};
      eachRow(function (acc, info, r) { if (prod && info.prod !== prod) return; if (accs && accs.indexOf(acc) < 0) return; if (q && norm(r.campaign).indexOf(q) < 0) return; var k = acc + '|' + r.campaign; var x = g[k] || (g[k] = Object.assign(blank(), { acc: acc, camp: r.campaign, prod: info.prod, page: info.page })); addRow(x, r); }, pr[0], pr[1]);
      var L = Object.values(g), s = a.sort || 'spend';
      L.sort(function (x, y) { if (s === 'roas') return (y.spend > 300 ? y.revenue / y.spend : 0) - (x.spend > 300 ? x.revenue / x.spend : 0); if (s === 'worst') return (x.spend > 300 ? x.revenue / x.spend : 9) - (y.spend > 300 ? y.revenue / y.spend : 9); if (s === 'chats') return y.chats - x.chats; return y.spend - x.spend; });
      return { period: pr[0] + ' ถึง ' + pr[1], count: L.length, rows: L.slice(0, Math.min(+a.limit || 10, 25)).map(function (x) { var o = kpi(x); o.campaign = x.camp.slice(0, 90); o.account = x.acc; o.product = x.prod; o.page = x.page; var nt = notes[x.camp]; if (nt) o.plan_today = (nt.old || '-') + ' → ' + (nt.new || '-'); return o; }) };
    },
    account_info: function (a) {
      var L = matchAcc(a.query), A = accMap(), T0 = today();
      return { found: L.length, accounts: L.slice(0, 10).map(function (n) { var x = A[n] || {}, s = blank(), y = blank(); (fbDataMap[n] || []).forEach(function (r) { if (r.date === T0) addRow(s, r); if (r.date === addD(T0, -1)) addRow(y, r); }); var m = (window.FB_ACCOUNTS_META || []).filter(function (z) { return z.name === n; })[0]; return { account: n, ad_account_id: m && m.id, holder: x.holder, product: x.prod, page: x.page, manager: x.mgr, phone: x.phone, today: kpi(s), yesterday: kpi(y) }; }) };
    },
    pages: function (a) {
      var prod = matchProd(a.product), out = {}; (window.FB_HIERARCHY || []).forEach(function (p) { if (prod && p.product !== prod) return; (p.pages || []).forEach(function (pg) { (out[p.product] = out[p.product] || []).push({ page: pg.name, manager: pg.manager, phone: pg.phone, accounts: (pg.accounts || []).map(function (ac) { return ac.displayName + ' [' + (ac.adAccounts || []).join(',') + ']'; }) }); }); });
      return out;
    },
    budget_plan: function (a) {
      var D = a.date || today(), N = (window._fbNotes || {})[D] || {}, prod = matchProd(a.product), A = accMap(), byCamp = {};
      Object.keys(window.fbDataMap || {}).forEach(function (acc) { (fbDataMap[acc] || []).forEach(function (r) { if (!byCamp[r.campaign]) byCamp[r.campaign] = acc; }); });
      var rows = Object.keys(N).map(function (c) { var acc = byCamp[c], info = A[acc] || {}; return { campaign: c.slice(0, 90), account: acc || '-', product: info.prod || '-', old: N[c].old || '-', new: N[c].new || '-' }; }).filter(function (r) { return !prod || r.product === prod; });
      var tot = { old: 0, new: 0, close: 0 }; rows.forEach(function (r) { tot.old += +String(r.old).replace(/,/g, '') || 0; if (/ปิด/.test(r.new)) tot.close++; else tot.new += +String(r.new).replace(/,/g, '') || 0; });
      return { date: D, product: prod || 'ทุกสินค้า', count: rows.length, total_old: tot.old, total_new: tot.new, closed: tot.close, rows: rows.slice(0, +a.limit || 15) };
    },
    promo: function (a) { var d = (window.promoV2 && promoV2.data) || [], q = norm(matchProd(a.product) || a.product); var L = d.filter(function (p) { return !q || norm(p.n).indexOf(q) >= 0 || (p.p || []).some(function (x) { return norm(x) === q; }); }); return { promos: L.map(function (p) { return { product: p.n, unit: p.u, sets: (p.t || []).map(function (r) { return { set: r[0], qty: r[1], price: r[2], per_unit: r0(r[2] / (r[1] || 1)), note: r[3] || '' }; }) }; }) }; },
    disabled_accounts: async function () {
      var L = window.FB_ACCOUNTS_META || [], A = accMap(), bad = [], act = 0, unk = 0;
      for (var i = 0; i < L.length; i += 20) await Promise.all(L.slice(i, i + 20).map(async function (m) { try { var j = await fetch(FB_API + m.id + '?fields=account_status&access_token=' + (FB_TOKENS || {})[m.name]).then(function (r) { return r.json(); }); if (j.account_status === 1) act++; else if (!j.account_status) unk++; if (j.account_status && j.account_status !== 1) bad.push({ account: m.name, status: { 2: 'ถูกปิดใช้งาน', 3: 'ค้างชำระ', 7: 'รอตรวจ', 9: 'ช่วงผ่อนผัน', 100: 'รอปิด', 101: 'ปิดแล้ว' }[j.account_status] || j.account_status, product: (A[m.name] || {}).prod }); } catch (e) { unk++; } }));
      var by = {}; bad.forEach(function (x) { by[x.status] = (by[x.status] || 0) + 1; }); return { note: 'นับจากบัญชีทั้งหมดในแดชบอร์ด · active = ใช้งานได้ · unreadable = เช็กไม่ได้ (token/สิทธิ์) ไม่ใช่ใช้งานได้', checked: L.length, active: act, not_active: bad.length, by_status: by, unreadable: unk, accounts_sample: bad.slice(0, 40) };
    },
    backend_sales: async function (a) {
      var W = 'https://richbiotech-fb-proxy.ads02.workers.dev';
      var tok = ''; try { tok = localStorage.getItem('rb_auth_token') || ''; } catch (e) {}
      if (!tok) return { error: 'ต้องล็อกอินแดชบอร์ดก่อน' };
      var p = matchProd(a.product || '');
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      var ymd = function (d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
      var now = new Date(Date.now() + 7 * 3600000), dates = [];
      var mo = /^\d{4}-\d{2}$/.test(String(a.month || '')) ? String(a.month) : '';
      if (mo) {
        var y = +mo.slice(0, 4), mm = +mo.slice(5, 7), nd = new Date(Date.UTC(y, mm, 0)).getUTCDate();
        for (var i = 1; i <= nd; i++) dates.push(mo + '-' + pad(i));
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(String(a.date || ''))) {
        dates.push(String(a.date));
      } else {
        var days = Math.min(Math.max(parseInt(a.days, 10) || 7, 1), 62);
        for (var k = days; k >= 1; k--) dates.push(ymd(new Date(now.getTime() - k * 86400000)));
      }
      var months = {}; dates.forEach(function (d) { months[d.slice(0, 7)] = 1; });
      var C = window._rbCasperCache || (window._rbCasperCache = {}), daily = {}, through = '', adsThrough = '';
      for (var m in months) {
        var c = C[m];
        if (!c || Date.now() - c.t > 600000) {
          var r = await fetch(W + '/_casper/month', { method: 'POST', body: JSON.stringify({ token: tok, m: m }) });
          var j = await r.json();
          if (!r.ok || j.error) return { error: 'ดึง CasperCall ไม่ได้ (' + (j.error || r.status) + ')' };
          c = C[m] = { t: Date.now(), j: j };
        }
        Object.assign(daily, c.j.daily || {});
        if ((c.j.through || '') > through) through = c.j.through || '';
        if ((c.j.adsThrough || '') > adsThrough) adsThrough = c.j.adsThrough || '';
      }
      var A = accMap(), chats = {};
      Object.keys(window.fbDataMap || {}).forEach(function (acc) {
        var pr = (A[acc] || {}).prod; if (!pr) return;
        (window.fbDataMap[acc] || []).forEach(function (r) { if (!r.date) return; var key = r.date + '|' + pr; chats[key] = (chats[key] || 0) + (+r.conversations || 0); });
      });
      var R = function (x) { return Math.round(x); }, R2 = function (x) { return Math.round(x * 100) / 100; };
      var calc = function (o) {
        var x = { sales: R(o.s), orders: o.o, ads_keyed: R(o.a) };
        if (o.a > 0) { x.pct_ads = R2(o.a / Math.max(o.s, 1) * 100) + '%'; x.roas = R2(o.s / o.a); x.cost_per_order = o.o ? R(o.a / o.o) : null; }
        if (o.o) x.bill = R(o.s / o.o);
        if (o.ch > 0) { x.fb_chats = o.ch; x.close_pct = R2(o.o / o.ch * 100) + '%'; }
        return x;
      };
      var use = dates.filter(function (d) { return daily[d]; });
      var tot = { s: 0, o: 0, a: 0, ch: 0 }, byP = {}, rows = [];
      use.forEach(function (d) {
        var day = { s: 0, o: 0, a: 0, ch: 0 };
        Object.keys(daily[d]).forEach(function (pr) {
          if (p && pr !== p) return;
          var v = daily[d][pr], ch = chats[d + '|' + pr] || 0;
          var b = byP[pr] || (byP[pr] = { s: 0, o: 0, a: 0, ch: 0 });
          b.s += v.s || 0; b.o += v.o || 0; b.a += v.a || 0; b.ch += ch;
          day.s += v.s || 0; day.o += v.o || 0; day.a += v.a || 0; day.ch += ch;
        });
        tot.s += day.s; tot.o += day.o; tot.a += day.a; tot.ch += day.ch;
        var x = calc(day); x.date = d; rows.push(x);
      });
      if (!use.length) return { error: 'ไม่มีข้อมูล CasperCall ของช่วงนี้ (มีถึง ' + through + ')' };
      var out = {
        source: 'CasperCall หลังบ้าน = ยอดขายจริง (ทุกช่องทาง ไม่กรองซุป) · ค่าแอด = ที่ทีมคีย์ · %ปิด = ออเดอร์ ÷ คนทัก FB (ประมาณ)',
        product: p || 'ทุกสินค้า', from: use[0], to: use[use.length - 1], data_through: through, ads_keyed_through: adsThrough,
        note: 'ยอดวันนี้ยังไม่มี (ทีมคีย์ค่าแอดเช้าวันถัดไป) · ถ้าผู้ใช้ถามยอดขาย/%ADS ให้ใช้ตัวเลขชุดนี้ ไม่ใช่ยอดขาย FB',
        total: calc(tot)
      };
      if (!p) out.by_product = Object.keys(byP).map(function (k) { var x = calc(byP[k]); x.product = k; return x; }).sort(function (x, y) { return y.sales - x.sales; });
      if (!p) { var rk = out.by_product.filter(function (x) { return x.pct_ads; }).map(function (x) { return { p: x.product, v: parseFloat(x.pct_ads), s: x.sales }; }).sort(function (x, y) { return y.v - x.v; }); out.ranking_pct_ads_worst_first = rk.map(function (x, i) { return (i + 1) + '. ' + x.p + ' ' + x.v + '%'; }); out.ranking_sales_most_first = out.by_product.map(function (x, i) { return (i + 1) + '. ' + x.product + ' ฿' + x.sales; }); out.how_to_rank = 'ใช้ลำดับใน ranking_* ได้เลย เรียงให้แล้ว ห้ามเรียงใหม่เอง · %ADS ยิ่งสูงยิ่งแย่'; }
      out.daily = rows.slice(p ? -31 : -10);
      return out;
    },
    list_pages: function () { return { pages: sbItems().map(function (e) { return e.name; }) }; },
    read_page: async function (a) {
      var it = findPage(a.page || a.name || '');
      if (it && it.id === 'sb-angel') { var agS = angelSummary(a); if (agS) return agS; }
      if (!it) return { error: 'ไม่พบหน้าชื่อนี้', pages: sbItems().map(function (e) { return e.name; }) };
      var cur = document.querySelector('.sb-item.active'), same = cur && cur.id === it.id;
      if (!same) it.el.click();
      var last = '', stable = 0, txt = '';
      for (var i = 0; i < 25; i++) {
        await new Promise(function (r) { setTimeout(r, 800); });
        txt = screen(9000, true);
        if (txt.length > 300 && txt === last && !/กำลังโหลด|กำลังดึง|Loading/i.test(txt.slice(0, 1500))) { if (++stable >= 2) break; } else stable = 0;
        last = txt;
      }
      if (!same && cur) { try { cur.click(); } catch (e) {} }
      if (it.id === 'sb-mgrcom') {
        var L = txt.split('\n').map(function (x) { return x.trim(); }), ppl = [];
        for (var j = 0; j < L.length - 2; j++) { var m2 = /^฿([\d,]+)$/.exec(L[j + 1]), m3 = /^ยิง ฿([\d,]+) · ได้คอม (\d+) วัน-สินค้า/.exec(L[j + 2]); if (m2 && m3 && L[j] && !/ไม่ระบุ/.test(L[j])) ppl.push({ person: L[j], commission: +m2[1].replace(/,/g, ''), ad_spend: +m3[1].replace(/,/g, ''), commission_days: +m3[2] }); }
        if (ppl.length) { ppl.sort(function (x, y) { return y.commission - x.commission; }); return { page: it.name, note: 'ค่าคอมทีมกราฟิก (คนดูแลเพจ) รอบ 26–25 ที่หน้าเลือกอยู่ (ปกติ = รอบปัจจุบัน 26 พ.ย. – 25 ธ.ค.) · เรียงค่าคอมมาก→น้อยแล้ว · ไม่นับแถว ไม่ระบุ', total_commission: ppl.reduce(function (s, x) { return s + x.commission; }, 0), total_ad_spend: ppl.reduce(function (s, x) { return s + x.ad_spend; }, 0), people: ppl, text: txt.slice(0, 1500) }; }
      }
      var q = String(a.query || '').trim(), out = txt;
      if (q) {
        var words = q.split(/\s+/).filter(function (w) { return w.length > 1; });
        var hit = txt.split('\n').filter(function (l) { return words.some(function (w) { return l.indexOf(w) >= 0; }); });
        out = txt.slice(0, 2500) + (hit.length ? '\n[บรรทัดที่เกี่ยวกับ "' + q + '"]\n' + hit.slice(0, 60).join('\n') : '');
      }
      return { page: it.name, text: out.slice(0, 5500), note: 'ข้อความจากหน้าจอแดชบอร์ด (ตามตัวกรองที่ตั้งไว้ล่าสุดของหน้านั้น) · ตารางเรียงตามที่หน้าแสดง' };
    }
  };
  var PAGE_ALIAS = { 'นางฟ้า': 'sb-angel', 'โปรโมชั่น': 'sb-promo', 'ราคาโปร': 'sb-promo', 'ช่วงขายดี': 'sb-season', 'ขายดีแต่ละ': 'sb-season', 'เติมเงิน': 'sb-topup', 'แจ้งปัญหาทีม': 'sb-issues', 'วันหยุด': 'sb-leave', 'ค่าคอม': 'sb-comm', 'ชาร์ตอันดับ': 'sb-chartrank', 'benchmark': 'sb-benchmark', 'มาตรวัด': 'sb-benchmark', 'ตัวรุมยิง': 'sb-swarm', 'รายสัปดาห์': 'sb-weekly', 'เป้าประจำเดือน': 'sb-kpiv2', 'เป้าเดือน': 'sb-kpiv2', 'ประวัติการแก้ไข': 'sb-budgetlog', 'โดนปิดใช้งาน': 'sb-fbdisabled', 'คนทักรายเพจ': 'sb-chatpage', 'ข้อมูลผู้ซื้อ': 'sb-buyerdemo', 'แอดที่ยิง': 'sb-launched', 'เพจที่ใช้งาน': 'sb-activepages', 'ทีมกราฟิก': 'sb-mgrcom', 'งานรายวัน': 'sb-daily', 'เสนอคอนเทนต์': 'sb-ideas', 'แนะนำคอนเทนต์': 'sb-ai', 'วิเคราะห์วีดีโอ': 'sb-videoai', 'วิเคราะห์วิดีโอ': 'sb-videoai', 'ติดตามผล': 'sb-track', 'การแจ้งเตือน': 'sb-alert', 'กลุ่มเป้าหมาย': 'sb-home', 'เรียนรู้ถึงไหน': 'sb-ailearn', 'วิธียิง': 'sb-howto', 'วิเคราะห์อัตโนมัติ': 'sb-autobid' };
  function angelSummary(a) {
    if (!window.angelV2 || !angelV2.data) return null;
    var R = null; try { R = angelV2.data(); } catch (e) { return null; }
    if (!R) return null;
    var A = accMap(), p = matchProd((a && (a.product || a.query)) || '');
    var pr = function (acc) { return (A[acc] || {}).prod || ''; };
    var r0 = function (x) { return Math.round(x || 0); };
    var ch = (R.chat || []).filter(function (x) { return !p || pr(x.c.acc) === p; }).map(function (x) {
      return { campaign: x.c.name, account: x.c.acc, product: pr(x.c.acc), grade: (Array.isArray(x.grade) ? x.grade[0] : x.grade) || '-', spend_5d: r0(x.s), chats_5d: x.ch, cost_per_chat: r0(x.cpc), days_counted: x.n, done: !!x.done };
    });
    var GI = { 'A+': 0, A: 1, B: 2 };
    ch.sort(function (x, y) { var gx = GI[x.grade] !== undefined ? GI[x.grade] : 9, gy = GI[y.grade] !== undefined ? GI[y.grade] : 9; return gx - gy || x.cost_per_chat - y.cost_per_chat; });
    var ro = (R.roas || []).filter(function (x) { return !p || pr(x.c.acc) === p; }).map(function (x) {
      var g = x.b.grade; return { campaign: x.c.name, account: x.c.acc, product: pr(x.c.acc), grade: Array.isArray(g) ? g[0] : g, roas_3d: Math.round(x.b.ro * 100) / 100, spend_3d: r0(x.b.s), sales_3d_fb: r0(x.b.v), from: x.b.from };
    });
    ro.sort(function (x, y) { return y.roas_3d - x.roas_3d; });
    return {
      page: 'คัดนางฟ้า', product: p || 'ทุกสินค้า',
      note: 'เกณฑ์ 1 = ทักถูก (ค่าแอด/ทัก 5 วันแรก เกรด A+/A/B ยิ่งถูกยิ่งดี) · เกณฑ์ 2 = ROAS 3 วันติดกัน (ยอดขาย FB) · รายการเรียงให้แล้ว ใช้ลำดับนี้ตอบ ห้ามเรียงเอง',
      criteria1_count: ch.length, criteria2_count: ro.length,
      top_cheap_chat: ch.slice(0, 12),
      top_roas: ro.slice(0, 12)
    };
  }
  /* 13 ธ.ค.: ร้านอาหาร/คาเฟ่ใกล้บริษัท — OpenStreetMap (Overpass · ฟรี ไม่ต้องใช้คีย์) */
  var OFFICE = { name: 'บริษัท รวยไบโอเทค จำกัด', addr: '38/6 ซ.งามวงศ์วาน 47 แยก 28 ทุ่งสองห้อง หลักสี่ กรุงเทพฯ 10210', lat: 13.866043, lon: 100.5578946 };
  var NEAR = {};
  async function nearbyPlaces(a) {
    var kind = String((a && a.kind) || ''), rad = Math.min(Math.max(parseInt(a && a.radius, 10) || 1500, 300), 3000);
    var am = /กาแฟ|คาเฟ่|cafe|coffee/i.test(kind) ? 'cafe' : 'restaurant|cafe|fast_food|food_court';
    var key = am + '|' + rad;
    if (!NEAR[key] || Date.now() - NEAR[key].t > 6 * 3600000) {
      var q = '[out:json][timeout:25];(nwr(around:' + rad + ',' + OFFICE.lat + ',' + OFFICE.lon + ')[amenity~"' + am + '"];);out center tags;';
      var els = null, urls = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
      for (var i = 0; i < urls.length && !els; i++) {
        try { var r = await fetch(urls[i], { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }); var t = await r.text(); if (t.trim()[0] === '{') els = JSON.parse(t).elements || []; } catch (e) {}
      }
      if (!els) return { error: 'ค้นแผนที่ไม่สำเร็จ ลองใหม่อีกครั้ง', office: OFFICE };
      NEAR[key] = { t: Date.now(), els: els };
    }
    var p = Math.PI / 180, list = NEAR[key].els.map(function (e) {
      var la = e.lat || (e.center || {}).lat, lo = e.lon || (e.center || {}).lon, x = (lo - OFFICE.lon) * p * Math.cos(OFFICE.lat * p), y = (la - OFFICE.lat) * p, d = Math.round(Math.sqrt(x * x + y * y) * 6371000), g = e.tags || {};
      return { name: g['name:th'] || g.name || '(ไม่มีชื่อ)', type: { restaurant: 'ร้านอาหาร', cafe: 'คาเฟ่', fast_food: 'ร้านด่วน/ตามสั่ง', food_court: 'ศูนย์อาหาร' }[g.amenity] || g.amenity, cuisine: g.cuisine || '', hours: g.opening_hours || '', distance_m: d, walk_min: Math.max(1, Math.round(d / 80)), map: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((g.name || '') + ' ' + la + ',' + lo) };
    }).filter(function (x) { return x.name !== '(ไม่มีชื่อ)'; }).sort(function (x, y) { return x.distance_m - y.distance_m; });
    return { office: OFFICE.name + ' · ' + OFFICE.addr, radius_m: rad, count: list.length, places: list.slice(0, 20), more: 'https://www.google.com/maps/search/' + encodeURIComponent(am === 'cafe' ? 'คาเฟ่' : 'ร้านอาหาร') + '/@' + OFFICE.lat + ',' + OFFICE.lon + ',16z', source: 'OpenStreetMap (ข้อมูลร้านเล็กในไทยยังไม่ครบ · ไม่มีรีวิว)' };
  }
  T.nearby_places = function (a) { return nearbyPlaces(a || {}); };
  function sbItems() {
    return Array.prototype.filter.call(document.querySelectorAll('[id^="sb-"].sb-item'), function (e) { return e.offsetParent !== null || e.getClientRects().length; })
      .map(function (e) { return { id: e.id, el: e, name: e.textContent.trim().replace(/\s+/g, ' ') }; });
  }
  function findPage(q) {
    var s = String(q || '').toLowerCase().replace(/\s+/g, ''); if (!s) return null;
    var L = sbItems(), best = null;
    L.forEach(function (it) { var n = it.name.toLowerCase().replace(/\s+/g, ''); if (n.length >= 4 && (s.indexOf(n) >= 0 || (s.length >= 4 && n.indexOf(s) >= 0)) && (!best || n.length > best.k)) best = { it: it, k: n.length }; });
    if (best) return best.it;
    for (var k in PAGE_ALIAS) { if (s.indexOf(k.toLowerCase()) >= 0) { var f = L.filter(function (x) { return x.id === PAGE_ALIAS[k]; })[0]; if (f) return f; } }
    return null;
  }
  var DEFS = [
    ['list_products', 'รายชื่อสินค้าทั้งหมดในแดชบอร์ด', {}],
    ['summary', 'สรุปค่าแอด ยอดขาย ROAS %ADS คนทัก ซื้อ แยกตามสินค้า/เพจ/บัญชี', { product: 'ชื่อสินค้า (ไทยหรืออังกฤษ) เว้นว่าง = ทุกสินค้า', level: 'product | page | account', period: 'today | yesterday | 3d | 7d | 14d | 30d | YYYY-MM-DD', limit: 'จำนวนแถว' }],
    ['daily_trend', 'แนวโน้มรายวัน ค่าแอด ยอดขาย ROAS ย้อนหลัง', { product: 'ชื่อสินค้า เว้นว่าง = ทุกสินค้า', days: 'จำนวนวัน (สูงสุด 30)' }],
    ['campaigns', 'รายการแคมเปญพร้อมผลลัพธ์ เรียงตามค่าแอด/ROAS ดีสุด/แย่สุด/คนทัก + แผนงบวันนี้', { product: 'ชื่อสินค้า', account: 'ชื่อบัญชีโฆษณา', name_contains: 'คำในชื่อแคมเปญ เช่น ชื่อคลิป', period: 'today | yesterday | 3d | 7d | 14d | 30d', sort: 'spend | roas | worst | chats', limit: 'จำนวน (สูงสุด 25)' }],
    ['account_info', 'ข้อมูลบัญชีโฆษณา: สินค้า เพจ คนดูแล เบอร์ ค่าแอดวันนี้/เมื่อวาน', { query: 'ชื่อบัญชี ชื่อเจ้าของ หรือเลขบัญชี' }],
    ['pages', 'รายชื่อเพจของแต่ละสินค้า คนดูแล เบอร์โทร และบัญชีที่ผูก', { product: 'ชื่อสินค้า เว้นว่าง = ทั้งหมด' }],
    ['budget_plan', 'แผนงบที่กรอกไว้ (ยอดเก่า → ยอดใหม่) ของวันใดวันหนึ่ง', { date: 'YYYY-MM-DD เว้นว่าง = วันนี้', product: 'ชื่อสินค้า', limit: 'จำนวนแถว' }],
    ['promo', 'ราคาและโปรโมชั่นขายจริงของสินค้า', { product: 'ชื่อสินค้า เว้นว่าง = ทั้งหมด' }],
    ['disabled_accounts', 'เช็คสดว่าบัญชีโฆษณาไหนถูกปิด/ใช้งานไม่ได้ (ช้า ~20 วิ)', {}]
    ,['backend_sales', 'ยอดขายจริงหลังบ้าน CasperCall: ยอดขาย ออเดอร์ ค่าแอดที่ทีมคีย์ %ADS ROAS ยอดต่อบิล %ปิด รายวัน/รายสินค้า (ข้อมูลถึงเมื่อวาน) ใช้ตอบเรื่องยอดขายจริง %ADS กำไร', { product: 'ชื่อสินค้า เว้นว่าง = ทุกสินค้า', days: 'ย้อนหลังกี่วัน (ค่าเริ่มต้น 7 สูงสุด 62)', date: 'YYYY-MM-DD วันเดียว', month: 'YYYY-MM ทั้งเดือน' }]
    ,['history', 'ประวัติย้อนหลังรายวันของแคมเปญ: แผนงบที่เคยกรอก (ยอดเก่า→ยอดใหม่) เทียบผลจริงแต่ละวัน ใช้เรียนรู้ว่าที่เคยปรับได้ผลไหม', { product: 'ชื่อสินค้า', account: 'ชื่อบัญชี', name_contains: 'คำในชื่อแคมเปญ', days: 'จำนวนวัน (สูงสุด 28)', limit: 'จำนวนแคมเปญ (สูงสุด 15)' }]
    ,['learned_rules', 'สิ่งที่ AI กรอกยอดเรียนรู้จากการตัดสินใจของแอดมินมาแล้ว + กติกาที่ตั้งไว้ของสินค้า', { product: 'ชื่อสินค้า' }]
    ,['list_pages', 'รายชื่อหน้า/เมนูทั้งหมดในแดชบอร์ด', {}]
    ,['read_page', 'เปิดอ่านข้อมูลบนหน้าใดก็ได้ในแดชบอร์ด (เช่น คัดนางฟ้า, ชาร์ตอันดับ, เป้าประจำเดือน, สรุปรายสัปดาห์, เติมเงิน, ประวัติการแก้ไข) แล้วคืนข้อความบนหน้านั้น ใช้เมื่อถามถึงข้อมูลของหน้าอื่นที่ไม่ได้เปิดอยู่', { page: 'ชื่อหน้า/เมนู', query: 'คำที่อยากหาในหน้านั้น (ไม่ใส่ก็ได้)' }]
    ,['nearby_places', 'ร้านอาหาร/คาเฟ่ใกล้บริษัท รวยไบโอเทค (หลักสี่ งามวงศ์วาน 47) จาก OpenStreetMap พร้อมระยะทางเดิน', { kind: 'อาหาร | กาแฟ', radius: 'รัศมีเมตร (ค่าเริ่มต้น 1500 สูงสุด 3000)' }]
    ,['current_page', 'อ่านหน้าจอแดชบอร์ดที่ผู้ใช้กำลังดูอยู่ตอนนี้ (ชื่อหน้า ตัวเลขบนการ์ด ตารางแคมเปญ หน้าต่างรายละเอียด)', {}]
  ].map(function (d) { var props = {}; Object.keys(d[2]).forEach(function (k) { props[k] = { type: 'string', description: d[2][k] }; }); return { type: 'function', function: { name: d[0], description: d[1], parameters: { type: 'object', properties: props, required: [] } } }; });
  async function run(name, args) {
    var f = T[name]; if (!f) return { error: 'ไม่มีเครื่องมือ ' + name };
    if (typeof args === 'string') { try { args = JSON.parse(args); } catch (e) { args = {}; } }
    try { var out = await f(args || {}); var s = JSON.stringify(out); return s.length > 6000 ? s.slice(0, 6000) + '…(ตัดเหลือ 6000 ตัวอักษร)' : s; } catch (e) { return JSON.stringify({ error: String(e && e.message || e) }); }
  }
  window.rbAiTools = { defs: DEFS, run: run, _T: T, matchProd: matchProd, screen: screen, findPage: findPage, pages: sbItems, nearby: nearbyPlaces };
})();
