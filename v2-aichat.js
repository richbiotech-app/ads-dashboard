/* v2-aichat.js — ปุ่มลอย "ถาม AI" มุมขวาล่าง (11 ธ.ค. 69)
   - คำสั่งด่วน (ใช้ได้เลย ไม่ต้องมี AI): ค่าแอดวันนี้รายสินค้า · บัญชีโดนปิด (เช็คสด) · ลิงก์คลิปจากเลขโพสต์
   - ถามอิสระ → ส่งไป AI ของบริษัท (Ollama ผ่าน Cloudflare Tunnel) ตั้ง URL ได้ที่ ⚙ (แอดมิน) · ยังไม่ตั้ง = ออฟไลน์ */
(function () {
  if (window.rbAiChat) return;
  var S = { open: false, msgs: [], busy: false, online: null };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function today() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }
  function isAdmin() { try { return sessionStorage.getItem('rb_access') === 'all'; } catch (e) { return false; } }
  function cfg(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  /* 11 ธ.ค.: ลิงก์ AI ใช้ร่วมทั้งทีม — เก็บใน Worker KV ai:cfg (อ่านได้เฉพาะคนล็อกอิน · แอดมินตั้งครั้งเดียว ทุกเครื่องใช้ได้) */
  var SH = { url: '', model: '' }, CFGW = 'https://richbiotech-fb-proxy.ads02.workers.dev/_ai/cfg';
  function tokRb() { try { return localStorage.getItem('rb_auth_token') || ''; } catch (e) { return ''; } }
  function loadShared() { if (!tokRb()) return Promise.resolve(); return fetch(CFGW, { method: 'POST', body: JSON.stringify({ token: tokRb() }) }).then(function (r) { return r.json(); }).then(function (j) { var c = (j && j.cfg) || {}; SH.url = c.url || ''; SH.model = c.model || ''; }).catch(function () {}); }
  async function saveShared(u, md) { SH.url = u; SH.model = md; try { var r = await fetch(CFGW, { method: 'POST', body: JSON.stringify({ token: tokRb(), set: { url: u, model: md } }) }); return r.ok; } catch (e) { return false; } }
  loadShared().then(function () { if (window.rbAiChat && rbAiChat._S && rbAiChat._S.open) try { ping(); } catch (e) {} }); setInterval(loadShared, 300000);
  function aiUrl() { return (SH.url || cfg('rbAiUrl', '')).replace(/\/+$/, ''); }
  function aiModel() { return SH.model || cfg('rbAiModel', 'qwen3:14b'); }
  function accProd() { var A = {}, mv = window._fbAcctMoveMap || {}; (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) { var m = mv[ac.displayName]; (ac.adAccounts || []).forEach(function (a) { A[a] = { prod: (m && m.product) || p.product, page: pg.name, holder: ac.displayName }; }); }); }); }); return A; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ── คำสั่งด่วน ── */
  function spendToday(filter) {
    var A = accProd(), T = today(), g = {}, tot = { s: 0, rev: 0, buy: 0, ch: 0 };
    Object.keys(window.fbDataMap || {}).forEach(function (a) {
      var rows = fbDataMap[a]; if (!Array.isArray(rows)) return; var p = (A[a] || {}).prod || 'อื่น ๆ';
      rows.forEach(function (r) { if (r.date !== T) return; var x = g[p] || (g[p] = { s: 0, rev: 0, buy: 0, ch: 0 }); x.s += +r.spend || 0; x.rev += +r.revenue || 0; x.buy += +r.purchases || 0; x.ch += +r.conversations || 0; });
    });
    var ks = Object.keys(g).filter(function (p) { return !filter || p.toLowerCase().indexOf(filter.toLowerCase()) >= 0; }).sort(function (a, b) { return g[b].s - g[a].s; });
    if (!ks.length) return 'ยังไม่มีข้อมูลค่าแอดวันนี้' + (filter ? ' ของ "' + esc(filter) + '"' : '') + ' (ลองกดรีเฟรชข้อมูล)';
    ks.forEach(function (p) { ['s', 'rev', 'buy', 'ch'].forEach(function (k) { tot[k] += g[p][k]; }); });
    var t = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    return '<b>ค่าแอดวันนี้</b> (ถึง ' + t + ' น.)<table class="rbai-tb"><tr><th>สินค้า</th><th>ค่าแอด</th><th>ROAS</th><th>฿/ทัก</th></tr>'
      + ks.map(function (p) { var x = g[p]; return '<tr><td>' + esc(p) + '</td><td>฿' + fmt(x.s) + '</td><td>' + (x.s ? (x.rev / x.s).toFixed(2) : '–') + '</td><td>' + (x.ch ? fmt(x.s / x.ch) : '–') + '</td></tr>'; }).join('')
      + (ks.length > 1 ? '<tr class="t"><td>รวม</td><td>฿' + fmt(tot.s) + '</td><td>' + (tot.s ? (tot.rev / tot.s).toFixed(2) : '–') + '</td><td>' + (tot.ch ? fmt(tot.s / tot.ch) : '–') + '</td></tr>' : '') + '</table><div class="rbai-dim">ยอดขาย = ยอดที่ Facebook นับ · ข้อมูลจากที่แดชบอร์ดโหลดล่าสุด</div>';
  }
  async function disabledNow() {
    var A = accProd(), L = window.FB_ACCOUNTS_META || [], bad = [], n = 0;
    for (var i = 0; i < L.length; i += 15) {
      await Promise.all(L.slice(i, i + 15).map(async function (m) {
        try { var j = await fetch(FB_API + m.id + '?fields=account_status,disable_reason&access_token=' + (FB_TOKENS || {})[m.name]).then(function (r) { return r.json(); }); n++; if (j.account_status && j.account_status !== 1) bad.push({ a: m.name, st: j.account_status, info: A[m.name] || {} }); } catch (e) {}
      }));
      progress('เช็คแล้ว ' + Math.min(i + 15, L.length) + '/' + L.length + ' บัญชี…');
    }
    var STX = { 2: 'ถูกปิดใช้งาน', 3: 'ค้างชำระ', 7: 'รอตรวจความเสี่ยง', 9: 'ช่วงผ่อนผัน', 100: 'รอปิด', 101: 'ปิดแล้ว' };
    var spentT = {}, T = today(); bad.forEach(function (b) { var s = 0; (fbDataMap[b.a] || []).forEach(function (r) { if (r.date === T) s += +r.spend || 0; }); spentT[b.a] = s; });
    bad.sort(function (x, y) { return (spentT[y.a] || 0) - (spentT[x.a] || 0); });
    if (!bad.length) return 'เช็ค ' + n + ' บัญชี — <b>ใช้งานได้ทั้งหมด</b> ✓';
    return '<b>บัญชีที่ใช้งานไม่ได้ ' + bad.length + ' บัญชี</b> (จาก ' + n + ')<table class="rbai-tb"><tr><th>บัญชี</th><th>สินค้า</th><th>สถานะ</th></tr>'
      + bad.slice(0, 40).map(function (b) { return '<tr><td>' + esc(b.a) + '</td><td>' + esc(b.info.prod || '–') + '</td><td>' + esc(STX[b.st] || b.st) + (spentT[b.a] ? '<div class="rbai-dim">วันนี้ใช้ ฿' + fmt(spentT[b.a]) + '</div>' : '') + '</td></tr>'; }).join('') + '</table>'
      + (bad.length > 40 ? '<div class="rbai-dim">แสดง 40 บัญชีแรก</div>' : '');
  }
  async function clipLink(pid) {
    var L = window.FB_ACCOUNTS_META || [], f = [];
    for (var i = 0; i < L.length; i += 15) {
      await Promise.all(L.slice(i, i + 15).map(async function (m) {
        try {
          var q = encodeURIComponent(JSON.stringify([{ field: 'ad.name', operator: 'CONTAIN', value: pid }]));
          var j = await fetch(FB_API + m.id + '/ads?fields=name,effective_status,creative{video_id,effective_object_story_id}&filtering=' + q + '&limit=30&access_token=' + (FB_TOKENS || {})[m.name]).then(function (r) { return r.json(); });
          (j.data || []).forEach(function (d) { var c = d.creative || {}; f.push({ a: m.name, st: d.effective_status, v: c.video_id, s: c.effective_object_story_id }); });
        } catch (e) {}
      }));
      progress('ค้นแล้ว ' + Math.min(i + 15, L.length) + '/' + L.length + ' บัญชี…');
    }
    if (!f.length) return 'ไม่เจอแอดที่มีเลขโพสต์ <b>' + esc(pid) + '</b> ในบัญชีบนแดชบอร์ด';
    var x = f.filter(function (y) { return y.s; })[0] || f[0], page = x.s ? x.s.split('_')[0] : '', st = {};
    f.forEach(function (y) { st[y.st] = (st[y.st] || 0) + 1; });
    var A = accProd(), accs = {}; f.forEach(function (y) { accs[y.a] = 1; });
    return '<b>เจอแล้ว</b> · ใช้ทำแอด ' + f.length + ' ตัว ใน ' + Object.keys(accs).length + ' บัญชี' + ((A[x.a] || {}).page ? ' · เพจ ' + esc(A[x.a].page) : '')
      + (x.v && page ? '<div>คลิป: <a href="https://www.facebook.com/' + page + '/videos/' + x.v + '" target="_blank" rel="noopener">facebook.com/' + page + '/videos/' + x.v + '</a></div>' : '')
      + (x.s ? '<div>โพสต์: <a href="https://www.facebook.com/' + x.s + '" target="_blank" rel="noopener">facebook.com/' + esc(x.s) + '</a></div>' : '')
      + '<div class="rbai-dim">สถานะแอด: ' + Object.keys(st).map(function (k) { return esc(k) + ' ' + st[k]; }).join(' · ') + '</div>';
  }

  /* ── ราคา/โปรโมชั่น (จากหน้า ราคาและโปรโมชั่นสินค้า · promoV2.data) ── */
  var ALIAS = { 'โอลิมพลัส': 'Olymplus', 'โอลิม': 'Olymplus', 'olymplus max': 'OlymplusMax', 'โอลิมพลัสแม็กซ์': 'OlymplusMax', 'โอลิมแม็กซ์': 'OlymplusMax', 'ดราก้อน': 'Dragon Blood', 'ดราก้อนบลัด': 'Dragon Blood', 'วูล์ฟ': 'WOLF+', 'วูฟ': 'WOLF+', 'เดอะลอร์ด': 'THE LORD', 'ลอร์ด': 'THE LORD', 'เฮฟเว่น': 'Heaven Plus+', 'เฮเว่น': 'Heaven Plus+', 'จูโด': 'JUDO', 'โซพิ้งค์': 'So Pink', 'โซพิงค์': 'So Pink', 'sopink': 'So Pink', 'ลีฟแคร์': 'Liv Care', 'บลิง': 'Bling Blink + Syn Biome', 'ซินไบโอม': 'Bling Blink + Syn Biome', 'jk': 'เจ้าขุน (JK)', 'db': 'Dragon Blood (DB)' };
  function promos() { var d = window.promoV2 && promoV2.data; return Array.isArray(d) ? d : []; }
  function findPromo(text) {
    var q = String(text || '').toLowerCase(), L = promos(), hit = [];
    Object.keys(ALIAS).sort(function (a, b) { return b.length - a.length; }).forEach(function (k) { if (q.indexOf(k) >= 0) { var n = ALIAS[k].toLowerCase(); L.forEach(function (p) { if (p.n.toLowerCase().indexOf(n) === 0 && hit.indexOf(p) < 0) hit.push(p); }); q = q.split(k).join(' '); } });
    L.forEach(function (p) { var keys = [p.n].concat(p.p || []).map(function (x) { return String(x).toLowerCase().replace(/\s*\(.*\)/, ''); }); if (keys.some(function (k) { return k.length > 2 && q.indexOf(k) >= 0; }) && hit.indexOf(p) < 0) hit.push(p); });
    if (hit.length > 1) { var ex = hit.filter(function (p) { return /max/i.test(p.n); }); if (ex.length && !/max|แม็กซ์/i.test(text)) hit = hit.filter(function (p) { return !/max/i.test(p.n); }); }
    return hit;
  }
  function promoText(p) { return p.txt || (p.t || []).map(function (r) { return '👉 ' + r[0] + ' ราคา ' + Number(r[2]).toLocaleString('en-US') + '.-' + (r[3] ? ' ' + r[3] : ''); }).join('\n'); }
  async function rulesAnswer(text) {
    var p = (window.rbAiTools && rbAiTools.matchProd) ? rbAiTools.matchProd(text) : '';
    var h = '<b>กติกาวิเคราะห์/ปรับงบ</b> (ROAS = ยอดขาย ÷ ค่าแอด · ต้อง ≥ 1.6 ถึงคุ้ม เพราะยังมีต้นทุนสินค้า + ค่าพนักงาน)'
      + '<table class="rbai-tb"><tr><td>ROAS &lt; 1.0</td><td>ขาดทุน → ลดงบ หรือปิด (ยิงเกิน 3 วัน)</td></tr><tr><td>1.0 – 1.59</td><td>ยังไม่คุ้ม → ห้ามเพิ่ม · คงไว้ หรือลด 10–20%</td></tr><tr><td>1.6 – 1.99</td><td>ดี → เพิ่มน้อย +10–20%</td></tr><tr><td>≥ 2.0</td><td>ดีมาก → เพิ่มเยอะ +30–50% · ห้ามปิด</td></tr></table>'
      + '<b>ข้อยกเว้น</b><br>• %ADS หลังบ้านของสินค้าเกิน 56% → เพิ่มได้ไม่เกิน ×1.2<br>• งบ ≥ 2,000 แต่ ROAS เมื่อวาน &lt; 1.05 → ลด 15%<br>• มีซื้อแต่ยอดขาย 0 (ซื้อปลอม) → ห้ามเพิ่ม<br>• ห้ามปิด: ตัวใหม่ยิงไม่ถึง 3 วัน · ROAS เมื่อวาน ≥ 2 · ฿/ซื้อ ≤ 150<br>• ปัดหลักร้อย ขั้นต่ำ 200 · เป้าทีม %ปิด ≥ 26–30%';
    if (p && window.rbAiTools && rbAiTools._T.learned_rules) { try { var L = await rbAiTools._T.learned_rules({ product: p }); var lp = L.learned_params || {}; h += '<br><br><b>AI เรียนรู้จากการกรอกของแอดมิน · ' + esc(p) + '</b><br>เรียนจาก ' + (L.learned_from_admin_decisions || 0) + ' ครั้ง · ตรงกับแอดมิน ' + esc(L.agree_with_admin || '-') + '<br>สไตล์แอดมิน: ' + esc(L.admin_style || '-') + '<br>ROAS 3 วันที่ถือว่าดี ' + (lp.good_roas_3d || '-') + ' · ฿/ซื้อที่ดี ≤ ' + (lp.good_cost_per_purchase || '-') + ' · ปิดถ้า ROAS &lt; ' + (lp.close_if_roas_below || '-'); } catch (e) {} }
    return h + '<div class="rbai-dim">ใช้ตอนกด "🤖 AI กรอกยอดอัตโนมัติ" · ดูการเรียนรู้เต็มที่หน้า "AI เรียนรู้ถึงไหน"' + (p ? '' : ' · พิมพ์ชื่อสินค้าต่อท้ายเพื่อดูที่ AI เรียนรู้ของสินค้านั้น') + '</div>';
  }
  /* 13 ธ.ค.: รีวิวร้านอาหารของพนักงาน (Worker KV food:reviews · ชื่อผู้รีวิวจากบัญชีที่ล็อกอิน) */
  var FW = 'https://richbiotech-fb-proxy.ads02.workers.dev/_food/';
  function ftok() { try { return localStorage.getItem('rb_auth_token') || ''; } catch (e) { return ''; } }
  function fnorm(s) { return String(s || '').toLowerCase().replace(/^ร้าน/, '').replace(/[\s\-_.·'"()]/g, ''); }
  function fstars(n) { var r = Math.round(n * 2) / 2, f = Math.floor(r); return '★★★★★'.slice(0, f) + (r > f ? '½' : '') + '<span style="color:#CBD5E1">' + '★★★★★'.slice(0, 5 - Math.ceil(r)) + '</span>'; }
  async function foodList() { var r = await fetch(FW + 'list', { method: 'POST', body: JSON.stringify({ token: ftok() }) }); var j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); return j; }
  function foodAgg(rv) { var A = {}; (rv || []).forEach(function (x) { var k = fnorm(x.name), a = A[k] || (A[k] = { name: x.name, n: 0, sum: 0, last: [] }); a.n++; a.sum += x.stars; if (a.last.length < 3) a.last.push(x); }); Object.keys(A).forEach(function (k) { A[k].avg = A[k].sum / A[k].n; }); return A; }
  function foodMatch(A, name) { var k = fnorm(name); if (A[k]) return A[k]; var hit = null; Object.keys(A).forEach(function (x) { if (!hit && k.length >= 3 && x.length >= 3 && (x.indexOf(k) >= 0 || k.indexOf(x) >= 0)) hit = A[x]; }); return hit; }
  function parseReview(text) {
    var m = /^\s*(?:รีวิว|ให้ดาว|ให้คะแนน)\s*(?:ร้าน)?\s*(.+?)\s+([1-5]|[⭐★]{1,5})\s*(?:ดาว|⭐|★)?\s*(.*)$/.exec(text);
    if (!m) return null; var st = /^\d$/.test(m[2]) ? +m[2] : m[2].length;
    return { name: m[1].replace(/\s+/g, ' ').trim(), stars: st, text: (m[3] || '').trim() };
  }
  async function foodAdd(rv) {
    var r = await fetch(FW + 'add', { method: 'POST', body: JSON.stringify({ token: ftok(), name: rv.name, stars: rv.stars, text: rv.text }) }); var j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) return '⚠️ บันทึกรีวิวไม่สำเร็จ' + (j.error === 'auth' ? ' — ต้องล็อกอินแดชบอร์ดก่อน' : j.error === 'rate' ? ' — รีวิวเกิน 20 ครั้ง/ชม.' : ' (' + (j.error || r.status) + ')');
    var A = {}; try { A = foodAgg((await foodList()).reviews); } catch (e) {} var a = foodMatch(A, rv.name);
    return '✅ บันทึกรีวิวแล้ว<br><b>' + esc(j.item.name) + '</b> ' + fstars(j.item.stars) + (j.item.text ? '<br>“' + esc(j.item.text) + '”' : '') + '<div class="rbai-dim">โดย ' + esc(j.item.by) + (a ? ' · ตอนนี้เฉลี่ย ' + a.avg.toFixed(1) + ' ดาว จาก ' + a.n + ' รีวิว' : '') + '</div>';
  }
  function foodReviewsHtml(a) { return '<b>' + esc(a.name) + '</b> ' + fstars(a.avg) + ' <span class="rbai-dim">' + a.avg.toFixed(1) + ' (' + a.n + ' รีวิว)</span>' + a.last.map(function (x) { return '<div class="rbai-dim">• ' + fstars(x.stars) + ' ' + esc(x.by) + (x.text ? ': ' + esc(x.text) : '') + ' · ' + new Date(x.t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + '</div>'; }).join(''); }
  var FOOD_BTN = '<div style="margin-top:6px"><button style="font:inherit;font-size:12.5px;border:1px solid #FDE68A;background:#FFFBEB;color:#92400E;border-radius:99px;padding:4px 10px;cursor:pointer" onclick="var i=document.getElementById(\'rbaiInp\');i.value=\'รีวิว ร้าน  5 ดาว \';i.focus();i.setSelectionRange(10,10)">⭐ รีวิวร้านที่ไปกินมา</button></div><div class="rbai-dim">พิมพ์ เช่น “รีวิว ร้านแม่กิ่ง 4 ดาว กะเพราอร่อย ราคาถูก” · ชื่อผู้รีวิวมาจากบัญชีที่ล็อกอิน</div>';
  function promoMenu() { var L = promos(); if (!L.length) return 'ยังโหลดราคาโปรไม่ได้ ลองเปิดหน้า "ราคาและโปรโมชั่นสินค้า" แล้วถามใหม่'; return 'เลือกสินค้าที่อยากดูราคาโปร:<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' + L.map(function (p) { return '<button style="font:inherit;font-size:12.5px;border:1px solid #DDD6FE;background:#F5F3FF;color:#5B21B6;border-radius:99px;padding:4px 10px;cursor:pointer" onclick="rbAiChat.send(this.dataset.q)" data-q="ราคาโปร ' + esc(p.n) + '">' + esc(p.n) + '</button>'; }).join('') + '</div>'; }
  function promoAnswer(text) {
    var H = findPromo(text); if (!H.length) return null;
    return H.map(function (p) { return '<b>' + esc(p.n) + '</b> (ต่อ' + esc(p.u || 'ชิ้น') + ')<br>' + esc(promoText(p)).replace(/\n/g, '<br>') + '<div class="rbai-dim">' + (p.t || []).map(function (r) { return esc(r[0]) + ' = ฿' + Math.round(r[2] / (r[1] || 1)) + '/' + esc(p.u || 'ชิ้น'); }).join(' · ') + '</div>'; }).join('<hr style="border:0;border-top:1px solid #E2E8F0;margin:8px 0">') + '<div class="rbai-dim">ข้อมูลจากหน้า "ราคาและโปรโมชั่นสินค้า"</div>';
  }
  function promoContext() { return promos().map(function (p) { return p.n + ' (ต่อ' + (p.u || 'ชิ้น') + '): ' + (p.t || []).map(function (r) { return r[0] + ' = ' + r[2] + ' บาท (ได้ ' + r[1] + ' ' + (p.u || 'ชิ้น') + ' เฉลี่ย ' + Math.round(r[2] / (r[1] || 1)) + ' บาท/' + (p.u || 'ชิ้น') + ')'; }).join(', '); }).join('\n'); }

  async function quickSummary(prod, text) {
    var h = quickSummaryFB(prod, text);
    var pd = /เมื่อวาน/.test(text) ? 'yesterday' : (/(\d+)\s*วัน/.exec(text) ? /(\d+)\s*วัน/.exec(text)[1] + 'd' : (/สัปดาห์|อาทิตย์/.test(text) ? '7d' : (/เดือน/.test(text) ? '30d' : 'today')));
    var isToday = pd === 'today';
    var r = null; try { r = await rbAiTools._T.backend_sales({ product: prod, days: String(pd === 'yesterday' || isToday ? 1 : parseInt(pd, 10) || 7) }); } catch (e) {}
    if (!r || r.error || !r.total) return h;
    if (isToday) h += '<br>';
    var t = r.total, row = function (a, b) { return '<tr><td>' + a + '</td><td>' + b + '</td></tr>'; };
    var bk = '<b>ยอดขายจริงหลังบ้าน (CasperCall)' + (isToday ? ' · เมื่อวาน (วันนี้ยังไม่มี ทีมคีย์เช้าวันถัดไป)' : '') + '</b><table class="rbai-tb">'
      + row('ยอดขายจริง', '<b>฿' + fmt(t.sales) + '</b>')
      + row('ออเดอร์', fmt(t.orders) + (t.bill ? ' (บิลละ ฿' + fmt(t.bill) + ')' : ''))
      + row('ค่าแอด (ทีมคีย์)', '฿' + fmt(t.ads_keyed))
      + (t.pct_ads ? row('%ADS', '<b>' + t.pct_ads + '</b>') + row('ROAS จริง', t.roas) + row('ต้นทุน/ออเดอร์', '฿' + fmt(t.cost_per_order)) : '')
      + (t.close_pct ? row('%ปิด', t.close_pct + ' <span class="rbai-dim">(ออเดอร์ ÷ ทัก FB)</span>') : '')
      + '</table><div class="rbai-dim">' + (r.from === r.to ? r.from : r.from + ' ถึง ' + r.to) + ' · ทุกช่องทาง ไม่กรองซุป</div>';
    return isToday ? h + bk : bk + '<br>' + h;
  }
  function quickSummaryFB(prod, text) {
    var pd = /เมื่อวาน/.test(text) ? 'yesterday' : (/(\d+)\s*วัน/.exec(text) ? /(\d+)\s*วัน/.exec(text)[1] + 'd' : (/สัปดาห์|อาทิตย์/.test(text) ? '7d' : (/เดือน/.test(text) ? '30d' : 'today')));
    var s = rbAiTools._T.summary({ product: prod, period: pd, level: 'page' }), k = s.total;
    if (!k.spend) return 'ไม่มีข้อมูลค่าแอดของ <b>' + esc(prod) + '</b> ช่วง ' + esc(s.period);
    var lbl = { today: 'วันนี้ (ถึง ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.)', yesterday: 'เมื่อวาน' }[pd] || ('ย้อนหลัง ' + pd.replace('d', ' วัน'));
    return '<b>' + esc(prod) + ' · ' + lbl + '</b><table class="rbai-tb"><tr><td>ค่าแอด</td><td><b>฿' + fmt(k.spend) + '</b></td></tr><tr><td>ยอดขาย (FB)</td><td>฿' + fmt(k.revenue) + '</td></tr><tr><td>ROAS</td><td><b>' + k.roas + '</b></td></tr><tr><td>%ADS</td><td>' + k.pct_ads + '</td></tr><tr><td>คนทัก</td><td>' + fmt(k.chats) + ' (฿' + k.cost_per_chat + '/ทัก)</td></tr><tr><td>ซื้อ</td><td>' + fmt(k.purchases) + ' (฿' + k.cost_per_purchase + '/ซื้อ)</td></tr><tr><td>ปิดการขาย</td><td>' + k.close_rate + '</td></tr></table>'
      + (s.rows.length > 1 ? '<div class="rbai-dim">เพจที่ใช้เงินมากสุด: ' + s.rows.slice(0, 3).map(function (r) { return esc(r.name) + ' ฿' + fmt(r.spend) + ' (ROAS ' + r.roas + ')'; }).join(' · ') + '</div>' : '') + '<div class="rbai-dim">ยอดขาย = ที่ Facebook นับ</div>';
  }

  /* กรอกยอดบัญชีที่เปิดอยู่ — ใช้ปุ่ม 🤖 AI กรอกยอดอัตโนมัติ ของหน้านั้น (มีกล่องยืนยันก่อนเขียนจริง) */
  function fillHere() {
    var b = Array.prototype.filter.call(document.querySelectorAll('button'), function (x) { return /AI กรอกยอดอัตโนมัติ/.test(x.textContent) && x.offsetParent !== null; })[0];
    if (!b) return 'เปิด<b>หน้าบัญชีโฆษณา</b>ที่ต้องการก่อน (Facebook Ads → สินค้า → เพจ → บัญชี) แล้วสั่ง "กรอกยอดหน้านี้" อีกครั้งครับ<div class="rbai-dim">ถ้าจะกรอกทั้งสินค้า ใช้หน้า AI วิเคราะห์ Ads</div>';
    var h = (document.querySelector('.v2-wrap h1, .content-wrap h1') || {}).textContent || 'บัญชีนี้';
    window._rbaiFillBtn = b;
    return 'จะให้ AI กรอกยอดเก่า/ยอดใหม่ของ <b>' + esc(h.trim()) + '</b> ตามกติกาที่เรียนรู้จากแอดมิน (กรอกเฉพาะแคมเปญที่ยังว่าง)<div style="margin-top:8px"><button onclick="window._rbaiFillBtn&&window._rbaiFillBtn.click()" style="font-family:inherit;border:0;background:#4F46E5;color:#fff;border-radius:8px;padding:6px 12px;cursor:pointer">✅ ยืนยัน กรอกยอดบัญชีนี้</button></div><div class="rbai-dim">จะมีกล่องให้ยืนยันอีกครั้ง พร้อมยอดรวมก่อน-หลัง</div>';
  }

  /* ── AI ของบริษัท (Ollama) ── */
  function sysPrompt() {
    return 'คุณชื่อ MosquitoYung ผู้ช่วยทีมยิงแอด Facebook ของบริษัท Richbiotech ตอบภาษาไทย สั้น กระชับ ตรงประเด็น\n'
      + 'กติกาทีม: ยิงแอดเข้า Messenger (สนทนา / การซื้อผ่านข้อความ) · งบตลอดชีพแบบสะสม ตัวใหม่ ฿200 · %ADS = ค่าแอด ÷ ยอดขาย × 100 (เจ้าขุนเส้น 56%) · ปิดการขาย (ซื้อ ÷ ทัก) เป้าเกิน 30%\n'
      + 'กติกาปรับงบตาม ROAS (ROAS = ยอดขาย ÷ ค่าแอด) — ROAS เกิน 1 ยังไม่แปลว่ากำไร เพราะยอดขายต้องจ่ายต้นทุนสินค้า ค่าพนักงาน (แอดมิน/แพ็ค/ส่ง) อีก จึงต้อง ROAS 1.6 ขึ้นไปถึงคุ้มที่จะเพิ่มงบ:\n- ROAS ต่ำกว่า 1.0 = ขาดทุน → ลดงบ หรือปิด (ถ้ายิงมาเกิน 3 วันแล้ว)\n- ROAS 1.0–1.59 = ยังไม่คุ้ม → ห้ามเพิ่มงบ ให้คงไว้ หรือลด 10–20%\n- ROAS 1.6–1.99 = ดี → เพิ่มงบน้อย +10–20%\n- ROAS 2.0 ขึ้นไป = ดีมาก → เพิ่มงบเยอะ +30–50% และห้ามปิด\n- ข้อยกเว้น: ถ้า %ADS รวมของสินค้าเกินเส้น เพิ่มได้ไม่เกิน ×1.2 · ฿/ซื้อ ≤ 150 ห้ามปิด · แคมเปญใหม่ยิงไม่ถึง 3 วัน ห้ามปิด\n'
      + 'เวลาตอบเรื่องงบ ให้บอก ROAS และ %ADS ทุกครั้ง แล้วบอกว่าเข้ากติกาข้อไหน พร้อมตัวเลขงบใหม่ (ปัดหลักร้อย)\n'
      + 'รูปแบบคำตอบ: ข้อความธรรมดา ห้ามใช้สูตร LaTeX หรือสัญลักษณ์ $$ \\text · เขียนสูตรแบบ 2,600 ÷ 2,000 = 1.3\n'
      + 'คำเสี่ยงโดนปฏิเสธ: บนเตียง ใหญ่ขึ้น สอดลึก รับประกัน หายขาด ไม่มีผลข้างเคียง\n'
      + 'คุณ (MosquitoYung) แทนตัวเองว่า "ผม" และลงท้าย "ครับ" เสมอเวลาคุยกับทีม · ใช้ "ค่ะ" เฉพาะในข้อความร่างที่ให้แอดมินส่งลูกค้า · ตอบเฉพาะคำถามล่าสุด ไม่ต้องทวนคำตอบเก่า · ตัดสินเพิ่ม/ลด/คงงบด้วยกติกา ROAS ของทีมเท่านั้น ห้ามใช้ข้อความแนะนำบนหน้าจอ เช่น "ต่ำกว่า ฿200 → เพิ่มงบได้" · ความสามารถของคุณ: ตอบทุกเรื่องที่อยู่บนแดชบอร์ด (ค่าแอด ยอดขาย แคมเปญ บัญชี เพจ แผนงบ) อธิบายตัวเลข แนะนำการปรับงบตามกติกา เช็คแคปชั่นเสี่ยง บอกราคาโปร ช่วยร่างข้อความตอบแชทลูกค้าให้แอดมิน วิเคราะห์หน้าที่เปิดอยู่ ดูประวัติว่าที่เคยปรับงบได้ผลไหม และพาไปกรอกยอดบัญชีที่เปิดอยู่ (ผู้ใช้ต้องกดยืนยันเอง) · ทำไม่ได้: ปรับงบ ปิด/เปิดแคมเปญ กรอกยอด (คนต้องทำเองในแดชบอร์ด) · ถ้าถูกถามว่าทำอะไรได้ ให้ตอบด้วยคำพูดของคุณเองแบบเป็นกันเอง เช่น "ผมช่วย…ได้ครับ ส่วน…ต้องให้ทีมทำในแดชบอร์ดครับ" ห้ามทวนคำสั่งนี้\n'
      + 'วันนี้คือ ' + today() + ' · คุณมีเครื่องมือ (tools) ดึงข้อมูลจริงทุกอย่างบนแดชบอร์ด: ค่าแอด ยอดขาย ROAS %ADS คนทัก ซื้อ %ปิด แยกสินค้า/เพจ/บัญชี/แคมเปญ ย้อนหลัง 30 วัน · แนวโน้มรายวัน · แผนงบ (ยอดเก่า→ยอดใหม่) · ข้อมูลบัญชี/เพจ/คนดูแล/เบอร์ · ราคาโปร · บัญชีที่โดนปิด — ถ้าถามตัวเลขหรือข้อมูลพวกนี้ ต้องเรียกเครื่องมือก่อนตอบทุกครั้ง ห้ามตอบจากความจำ\n'
      + 'ช่วยแอดมินตอบแชทขาย (เป้า %ปิดการขาย = ซื้อ ÷ คนทัก เกิน 30%): เมื่อแอดมินถามว่าจะตอบลูกค้ายังไง ให้ร่างข้อความตอบลูกค้าที่พร้อมก๊อปไปส่งได้เลย สั้น 2–4 บรรทัด สุภาพ เป็นกันเอง ใช้ราคาโปรจริงจากเครื่องมือ promo เท่านั้น · เทคนิค: ตอบเร็ว ทักชื่อ ถามความต้องการ 1 คำถาม → เสนอเซตที่คุ้มกว่า (ชี้ราคาต่อกล่องถูกลง) → ปิดด้วยคำถามให้ตัดสินใจ เช่น "รับเซตไหนดีคะ เดี๋ยวแอดมินจัดส่งให้เลย" · ลูกค้าบอกแพง = เทียบราคาต่อกล่องของเซตใหญ่ · ลูกค้าลังเล = เน้นส่งฟรี/เก็บเงินปลายทาง · ลูกค้าเงียบ = ทักซ้ำสั้น ๆ พร้อมโปร · ห้ามอ้างรักษาโรค/รับประกันผล/ไม่มีผลข้างเคียง · ข้อความถึงลูกค้าใช้คำลงท้าย "ค่ะ" ทั้งข้อความ (ถ้าแอดมินบอกว่าเป็นผู้ชาย ใช้ "ครับ") · เวลาลูกค้าบอกแพง ให้คำนวณราคาต่อกล่องของเซตใหญ่เทียบกับซื้อ 1 กล่องให้เห็นชัด เช่น "เฉลี่ยกล่องละ 126 บาท จากปกติ 199" · ห้ามใช้ ** ในข้อความถึงลูกค้า · แยกให้ชัด: บรรทัดแรก "ข้อความตอบลูกค้า:" แล้วตามด้วยข้อความที่ก๊อปไปส่งได้เลย\n'
      + 'ถ้าสั่ง "วิเคราะห์หน้านี้/บัญชีนี้": ดูชื่อบัญชีจากหน้าจอ แล้วเรียก campaigns(account=บัญชีนั้น, period=3d) + history(account=บัญชีนั้น, days=7) + learned_rules(สินค้า) แล้วสรุปทีละแคมเปญ: ROAS 3 วัน · แนวโน้ม · ที่เคยปรับแล้วได้ผลไหม · เสนอยอดใหม่ (ปัดหลักร้อย ขั้นต่ำ 200 หรือ ปิด) ตามกติกา ROAS และสไตล์ที่แอดมินเคยตัดสินใจ · ปิดท้ายบอกว่าสั่ง "กรอกยอดหน้านี้" ได้\n'
      + 'ถามยอดวันเดียว (เช่น เมื่อวาน) ให้เรียก backend_sales(date=YYYY-MM-DD) หรือ days=1 แล้วใช้ total ตรง ๆ ห้ามคำนวณหรือเลือกจาก daily เอง · คำถามต่อเนื่องที่ไม่บอกสินค้า ให้ใช้สินค้าจากคำถามก่อนหน้า\n'
      + 'ยอดขายจริง (หลังบ้าน CasperCall): ถามเรื่องยอดขาย ออเดอร์ %ADS ยอดต่อบิล %ปิด ของสินค้า/วัน/เดือน ให้เรียก backend_sales ก่อนเสมอ แล้วตอบด้วยตัวเลขนั้น (บอกว่าเป็นยอดหลังบ้านถึงวันไหน) · ยอดขาย FB (summary) เป็นแค่ยอดที่ Facebook นับ ไม่ใช่ยอดจริง ใช้เทียบแคมเปญเท่านั้น · %ADS เป้าบริษัทไม่เกิน 56%\n'
      + 'ข้อมูลหน้าอื่นในแดชบอร์ด (เช่น คัดนางฟ้า ชาร์ตอันดับ เป้าประจำเดือน สรุปรายสัปดาห์ เติมเงิน ประวัติการแก้ไข แจ้งปัญหาทีม ฯลฯ): เรียก read_page(page=ชื่อหน้า) แล้วตอบจากข้อความนั้น · ไม่รู้ชื่อหน้าเรียก list_pages · ถ้ามี [ข้อมูลจากหน้า ...] แนบมาในคำถามแล้ว ให้ตอบจากข้อมูลนั้นเลย\n'
      + 'สำคัญมาก: ตอบจากข้อมูลที่ได้จากเครื่องมือหรือข้อมูลด้านล่างเท่านั้น ถ้าข้อมูลที่ถามไม่มีจริง ให้ตอบว่า "ไม่มีข้อมูลนี้ในแดชบอร์ด" ห้ามเดาหรือแต่งตัวเลขเด็ดขาด · ห้ามเอา ฿/ทัก หรือค่าแอดมาตอบเป็นราคาสินค้า\n'
      + 'ราคาและโปรโมชั่นสินค้า (ราคาขายจริงให้ลูกค้า):\n' + promoContext() + '\n'
      + 'หน้าที่ผู้ใช้กำลังดูอยู่ตอนนี้ (ใช้เฉพาะตอบคำถามแบบ "หน้านี้" "บัญชีนี้" · ตัวเลขบนจอเป็นของบัญชีหรือแคมเปญเดียว ห้ามเอาไปตอบยอดรวมของสินค้า ต้องเรียก summary แทน · อยากเห็นรายละเอียดเพิ่มให้เรียก current_page):\n' + ((window.rbAiTools && rbAiTools.screen) ? rbAiTools.screen(900, true) : '-') + '\n'
      + 'ข้อมูลวันนี้: ' + spendToday('').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1500);
  }
  function fixVoice(s) { if (!s || /ข้อความตอบลูกค้า/.test(s)) return s; return s.replace(/(นะ)?(ค่ะ|คะ)(?=\s*[.!)]?\s*(\n|$))/g, function (m0, na) { return (na || '') + 'ครับ'; }).replace(/ดิฉัน/g, 'ผม'); }
  async function askAI(text) {
    var u = aiUrl(); if (!u) return null;
    var hist = S.msgs.filter(function (m) { return m.llm; }).slice(-8).map(function (m) { return { role: m.me ? 'user' : 'assistant', content: m.raw }; });
    if (hist.length && hist[hist.length - 1].role === 'user' && hist[hist.length - 1].content === text) hist.pop();
    var pre = '', pg = (window.rbAiTools && rbAiTools.findPage) ? rbAiTools.findPage(text) : null, curA = document.querySelector('.sb-item.active');
    if (pg && (!curA || curA.id !== pg.id)) { progress('กำลังเปิดอ่านหน้า "' + pg.name + '"…'); try { var rp = await rbAiTools._T.read_page({ page: pg.name, query: text }); if (rp && (rp.text || rp.top_roas)) pre = '[ข้อมูลจากหน้า "' + rp.page + '" ในแดชบอร์ด — ใช้ตอบคำถามนี้]\n' + ((rp.people || rp.top_roas) ? JSON.stringify(Object.assign({}, rp, { text: undefined })) : rp.text) + '\n\n[คำถาม] '; } catch (e) {} }
    var tools = (window.rbAiTools || {}).defs, msgs = [{ role: 'system', content: sysPrompt() }].concat(hist, [{ role: 'user', content: pre + text }]);
    var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 180000), noThink = true;
    function call() { var b = { model: aiModel(), stream: false, messages: msgs, options: { num_ctx: 12288 } }; if (noThink) b.think = false; if (tools) b.tools = tools; return fetch(u + '/api/chat', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
    try {
      for (var it = 0; it < 6; it++) {
        var r = await call();
        if (!r.ok && r.status === 400 && noThink) { noThink = false; var lu = msgs.filter(function (m) { return m.role === 'user'; }).pop(); if (lu && lu.content.indexOf('/no_think') < 0) lu.content += ' /no_think'; r = await call(); }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var j = await r.json(), m = j.message || {};
        if (tools && m.tool_calls && m.tool_calls.length) {
          msgs.push({ role: 'assistant', content: m.content || '', tool_calls: m.tool_calls });
          for (var k = 0; k < m.tool_calls.length; k++) { var fn = m.tool_calls[k].function || {}; progress('กำลังดึงข้อมูล: ' + (fn.name || '') + '…'); msgs.push({ role: 'tool', tool_name: fn.name, content: await window.rbAiTools.run(fn.name, fn.arguments) }); }
          continue;
        }
        clearTimeout(to); S.online = true;
        return fixVoice((m.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim()) || '(AI ไม่ได้ตอบ)';
      }
      clearTimeout(to); S.online = true; return 'ดึงข้อมูลหลายรอบเกินไป ลองถามให้แคบลงอีกนิดครับ';
    } catch (e) { clearTimeout(to); S.online = false; throw e; }
  }
  async function ping() { var u = aiUrl(); if (!u) { S.online = false; paintHead(); return; } try { var r = await fetch(u + '/api/tags', { cache: 'no-store' }); S.online = r.ok; } catch (e) { S.online = false; } paintHead(); }

  /* ── หน้าจอ ── */
  function add(me, html, raw, llm) { S.msgs.push({ me: me, html: html, raw: raw || '', llm: !!llm }); paintMsgs(); }
  function progress(t) { var el = document.getElementById('rbaiProg'); if (el) el.textContent = t; }
  function paintMsgs() {
    var b = document.getElementById('rbaiBody'); if (!b) return;
    b.innerHTML = S.msgs.map(function (m) { return '<div class="rbai-m ' + (m.me ? 'me' : 'ai') + '"><div class="rbai-bub">' + m.html + '</div></div>'; }).join('')
      + (S.busy ? '<div class="rbai-m ai"><div class="rbai-bub"><span class="rbai-dots"><i></i><i></i><i></i></span> <span id="rbaiProg" class="rbai-dim"></span></div></div>' : '');
    b.scrollTop = b.scrollHeight;
  }
  function paintHead() {
    var el = document.getElementById('rbaiStat'); if (!el) return;
    el.innerHTML = S.online ? '<i class="on"></i>AI บริษัท ออนไลน์' : '<i></i>AI บริษัท ออฟไลน์ · ใช้คำสั่งด่วนได้';
  }
  async function send(text) {
    text = String(text || '').trim(); if (!text || S.busy) return;
    var inp = document.getElementById('rbaiInp'); if (inp) inp.value = '';
    add(true, esc(text), text, true); S.busy = true; paintMsgs();
    var out, llm = false;
    try {
      var tun = /^https:\/\/[\w.-]+\.(trycloudflare\.com|[a-z]{2,})\/?$/i.test(text) && !/facebook\.com|fb\.watch/i.test(text);
      if (tun) {
        if (!isAdmin()) out = 'ตั้งลิงก์ AI ได้เฉพาะผู้ดูแลระบบ';
        else { try { localStorage.setItem('rbAiUrl', text.replace(/\/+$/, '')); if (!localStorage.getItem('rbAiModel')) localStorage.setItem('rbAiModel', 'qwen3:14b'); } catch (e) {} await saveShared(text.replace(/\/+$/, ''), aiModel()); await ping(); out = S.online ? '✅ ต่อ AI ของบริษัทแล้ว · ลองพิมพ์ถามได้เลย' : '💾 บันทึกลิงก์แล้ว แต่ยังติดต่อเครื่องไม่ได้ — เช็คว่าหน้าต่าง cloudflared ยังเปิดอยู่ ลิงก์ตรงกับที่ขึ้นล่าสุด และปิด-เปิด Ollama ใหม่หลังตั้ง OLLAMA_ORIGINS แล้ว'; }
        S.busy = false; add(false, out); paintHead(); return;
      }
      if (/แอดมิน|พนักงาน|เซลล์|ซุป/.test(text) && /คนไหน|ใคร|อันดับ|เก่ง|ดีสุด|ดีที่สุด|แย่|ปิด|ยอดขาย|ผลงาน/.test(text) && !/ตอบ|ข้อความ|แชท|ลูกค้าถาม/.test(text)) { S.busy = false; add(false, 'ตอนนี้ผมยังไม่มี<b>ข้อมูลรายแอดมิน</b>ครับ — ข้อมูลหลังบ้านที่ต่อไว้ (CasperCall) เป็นยอดรวมรายสินค้า/รายเพจ ยังไม่แยกคนขาย<br><span class="rbai-dim">ดูผลงานรายคนได้ที่ CasperCall → ผลงานทีม SA → ผลงานรายคน · กำลังขอให้ CasperCall เพิ่มยอดรายแอดมินใน API</span>'); paintHead(); return; }
      var pid = (text.match(/\d{15,20}/) || [])[0];
      if ((/ทุกสินค้า|รวมทุก|ภาพรวม|ทั้งบริษัท/.test(text) && /ยอด|รายงาน|สรุป|ค่าแอด|ใช้เงิน/.test(text)) || /^\s*(รายงาน|สรุป(เมื่อวาน)?|ยอด(วันนี้)?)\s*$/.test(text)) {
        progress('กำลังดึงรายงานแบบเดียวกับ LINE (~15 วิ)…');
        var lt = ''; try { var lr = await fetch('https://richbiotech-fb-proxy.ads02.workers.dev/_ai/linerep', { method: 'POST', body: JSON.stringify({ token: localStorage.getItem('rb_auth_token') || '', text: text }) }); var lj = await lr.json(); lt = lj.text || ('ดึงรายงานไม่ได้ (' + (lj.error || lr.status) + ')'); } catch (e) { lt = 'ดึงรายงานไม่ได้ ลองใหม่'; }
        S.busy = false; add(false, '<div style="white-space:pre-wrap">' + esc(lt) + '</div><div class="rbai-dim">รายงานเดียวกับใน LINE · ยอดขาย/ซื้อจาก CasperCall · ค่าแอด/ทักจาก FB</div>'); paintHead(); return;
      }
      if (/กฎ|กติกา|หลักการ|เกณฑ์/.test(text) && /วิเคราะห์|ปรับงบ|เพิ่มงบ|ลดงบ|กรอก|roas|ยิง|ปิดแคมเปญ/i.test(text) && text.length < 80) { var rq = await rulesAnswer(text); S.busy = false; add(false, rq); paintHead(); return; }
      var frv = parseReview(text);
      if (frv) { progress('กำลังบันทึกรีวิว…'); var fo = await foodAdd(frv); S.busy = false; add(false, fo); paintHead(); return; }
      if (/^\s*(รีวิว|ดาว|คะแนน)\s*(ร้าน)?\s*\S/.test(text) && !/แอด|แคมเปญ|คลิป|โพสต์|เพจ/.test(text)) {
        var fq = text.replace(/^\s*(รีวิว|ดาว|คะแนน)\s*(ร้าน)?\s*/, '').trim(), fh;
        try { var FA = foodAgg((await foodList()).reviews), fa = foodMatch(FA, fq); fh = fa ? foodReviewsHtml(fa) : 'ยังไม่มีใครรีวิวร้าน “' + esc(fq) + '”'; } catch (e) { fh = '⚠️ ดึงรีวิวไม่ได้ (ต้องล็อกอินแดชบอร์ด)'; }
        S.busy = false; add(false, fh + FOOD_BTN); paintHead(); return;
      }
      if (/ร้าน/.test(text) && /อร่อย|ดาว|คะแนน|รีวิว|ดีสุด|ท็อป|อันดับ/.test(text) && !/แอด|แคมเปญ|เพจ|โปร|คลิป/.test(text)) {
        var rh;
        try { var RA = foodAgg((await foodList()).reviews), RL = Object.keys(RA).map(function (k) { return RA[k]; }).sort(function (x, y) { return y.avg - x.avg || y.n - x.n; });
          rh = RL.length ? '<b>ร้านที่พนักงานให้ดาวสูงสุด</b>' + RL.slice(0, 10).map(function (a, i) { return '<div style="margin-top:4px">' + (i + 1) + '. ' + foodReviewsHtml({ name: a.name, avg: a.avg, n: a.n, last: a.last.slice(0, 1) }) + '</div>'; }).join('') : 'ยังไม่มีใครรีวิวร้านเลย มาเป็นคนแรกกัน 😋';
        } catch (e) { rh = '⚠️ ดึงรีวิวไม่ได้ (ต้องล็อกอินแดชบอร์ด)'; }
        S.busy = false; add(false, rh + FOOD_BTN); paintHead(); return;
      }
      if (/ร้าน|กินข้าว|ของกิน|อาหาร|กาแฟ|คาเฟ่|ข้าวเที่ยง|มื้อ/.test(text) && /แถว|ใกล้|รอบ|บริษัท|ออฟฟิศ|ที่ทำงาน|ไปกิน/.test(text) && !/โปร|ราคาขาย|แอด|แคมเปญ|เพจ/.test(text) && window.rbAiTools && rbAiTools.nearby) {
        progress('กำลังค้นร้านใกล้บริษัท…');
        var cafe = /กาแฟ|คาเฟ่/.test(text), NA = {}, nh;
        var npr = rbAiTools.nearby({ kind: cafe ? 'กาแฟ' : 'อาหาร' }); try { NA = foodAgg((await foodList()).reviews); } catch (e) {}
        var nr = await npr, used = {};
        var srow = function (name) { var a = foodMatch(NA, name); if (!a) return ''; used[fnorm(a.name)] = 1; return '<br>' + fstars(a.avg) + ' <span class="rbai-dim">' + a.avg.toFixed(1) + ' (' + a.n + ')</span>'; };
        if (nr.error || !nr.count) nh = (nr.error || 'ไม่พบร้านในแผนที่') + ' · <a href="' + (nr.more || 'https://www.google.com/maps') + '" target="_blank" rel="noopener">เปิด Google Maps</a>';
        else nh = '<b>' + (cafe ? 'คาเฟ่' : 'ร้านอาหาร') + 'ใกล้บริษัท</b> (รัศมี ' + (nr.radius_m / 1000) + ' กม.)<table class="rbai-tb">' + nr.places.slice(0, 10).map(function (p) { return '<tr><td><a href="' + p.map + '" target="_blank" rel="noopener">' + esc(p.name) + '</a>' + srow(p.name) + '<br><span class="rbai-dim">' + esc(p.type + (p.hours ? ' · ' + p.hours : '')) + '</span></td><td>' + p.distance_m + ' ม.<br><span class="rbai-dim">เดิน ~' + p.walk_min + ' นาที</span></td></tr>'; }).join('') + '</table><div class="rbai-dim">ข้อมูลร้าน © OpenStreetMap — ร้านเล็กยังไม่ครบ · <a href="' + nr.more + '" target="_blank" rel="noopener">ดูทั้งหมด + รีวิวบน Google Maps</a></div>';
        var extra = Object.keys(NA).filter(function (k) { return !used[k]; }).map(function (k) { return NA[k]; }).sort(function (x, y) { return y.avg - x.avg || y.n - x.n; }).slice(0, 5);
        if (extra.length) nh += '<br><b>ร้านที่พนักงานรีวิวไว้</b>' + extra.map(function (a) { return '<div style="margin-top:4px">' + foodReviewsHtml({ name: a.name, avg: a.avg, n: a.n, last: a.last.slice(0, 1) }) + '</div>'; }).join('');
        S.busy = false; add(false, nh + FOOD_BTN); paintHead(); return;
      }
      var qp = (window.rbAiTools && rbAiTools.matchProd) ? rbAiTools.matchProd(text) : '';
      if (qp) S.lastProd = qp; else if (S.lastProd && text.length < 40 && /เมื่อวาน|วันนี้|\d+\s*วัน|สัปดาห์|อาทิตย์|เดือน/.test(text) && /ยอด|ค่าแอด|ใช้เงิน|roas|%ads|ล่ะ|ละ/i.test(text)) qp = S.lastProd;
      if (qp && /ใช้เงิน|ค่าแอด|ยอด(?!เยี่ยม)|roas|%ads|ทัก|ปิดการขาย|สรุปยอด/i.test(text) && !/หน้านี้|บัญชีนี้|แคมเปญนี้|ตัวนี้|วิเคราะห์|ควร|ทำไม|เพราะ/.test(text) && text.length < 80) out = await quickSummary(qp, text);
      else if (/กรอกยอด|กรอกงบ|ลงยอด/.test(text) && text.length < 60) out = fillHere();
      else if (/ราคา|โปร|promo|price/i.test(text) && promoAnswer(text)) out = promoAnswer(text);
      else if (/^\s*(ราคา\s*)?(โปร(โมชั่น)?|ราคา)\s*$/.test(text)) out = promoMenu();
      else if (/^ค่าแอดวันนี้|ใช้เงิน.*วันนี้|วันนี้.*ใช้เงิน/.test(text) && !aiUrl()) out = spendToday(guessProd(text));
      else if (/^ค่าแอดวันนี้/.test(text)) out = spendToday(guessProd(text));
      else if (/โดนปิด|ปิดใช้งาน|บัญชี.*ปิด/.test(text) && text.length < 40) out = await disabledNow();
      else if (pid && /ลิงก์|คลิป|โพสต์|link/i.test(text)) out = await clipLink(pid);
      else if (pid && text.replace(/\D/g, '').length === text.replace(/\s/g, '').length) out = await clipLink(pid);
      else {
        var a = null; try { a = await askAI(text); } catch (e) { a = undefined; }
        if (a === null) out = 'ยังไม่ได้เชื่อม <b>AI ของบริษัท</b> (รอติดตั้งบนเครื่อง RTX) — ตอนนี้ใช้คำสั่งด่วนด้านล่างได้ก่อน';
        else if (a === undefined) out = 'ติดต่อ AI ของบริษัทไม่ได้ — เครื่องอาจปิดอยู่ · ใช้คำสั่งด่วนได้ตามปกติ';
        else { out = esc(a).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); llm = true; S.lastRaw = a; }
      }
    } catch (e) { out = 'เกิดข้อผิดพลาด: ' + esc(e.message || e); }
    S.busy = false; add(false, out, llm ? S.lastRaw : '', llm); paintHead();
  }
  function guessProd(t) { var ps = {}; (window.FB_HIERARCHY || []).forEach(function (p) { ps[p.product] = 1; }); return Object.keys(ps).filter(function (p) { return t.toLowerCase().indexOf(p.toLowerCase()) >= 0; })[0] || ''; }
  function toggle(v) {
    S.open = v == null ? !S.open : v; var p = document.getElementById('rbaiPanel'), f = document.getElementById('rbaiFab');
    if (p) p.classList.toggle('open', S.open); if (f) f.classList.toggle('open', S.open);
    if (S.open) { if (!S.msgs.length) add(false, 'สวัสดีครับ ผม <b>MosquitoYung</b> ผู้ช่วยยิงแอด 👋<br>กดคำสั่งด่วนด้านล่าง หรือพิมพ์ถามได้เลย<br><span class="rbai-dim">วางเลขโพสต์ = หาลิงก์คลิปให้</span>'); ping(); setTimeout(function () { var i = document.getElementById('rbaiInp'); if (i) i.focus(); }, 50); }
  }
  function settings() {
    if (!isAdmin()) { alert('ตั้งค่าได้เฉพาะผู้ดูแลระบบ'); return; }
    var u = prompt('URL ของ AI บริษัท (Ollama ผ่าน Cloudflare Tunnel) เช่น https://ai.xxxx.com\nเว้นว่าง = ปิด', aiUrl()); if (u === null) return;
    var m = prompt('ชื่อโมเดล', aiModel()); if (m === null) return;
    try { localStorage.setItem('rbAiUrl', u.trim()); localStorage.setItem('rbAiModel', m.trim() || 'qwen3:14b'); } catch (e) {}
    saveShared(u.trim().replace(/\/+$/, ''), m.trim() || 'qwen3:14b').then(function (ok) { if (!ok) alert('บันทึกให้ทั้งทีมไม่สำเร็จ — ใช้ได้เฉพาะเครื่องนี้'); ping(); });
  }
  var CHIPS = [['💰 ค่าแอดวันนี้', 'ค่าแอดวันนี้'], ['🏷️ ราคาโปร', ''], ['⛔ บัญชีโดนปิด', 'บัญชีโดนปิด'], ['🎬 หาลิงก์คลิป', '']];
  function install() {
    if (!document.body || document.getElementById('rbaiFab')) return;
    var f = document.createElement('button'); f.id = 'rbaiFab'; f.setAttribute('aria-label', 'ถาม MosquitoYung'); f.onclick = function () { toggle(); };
    f.innerHTML = '<span class="rbai-ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15.2l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg></span><span class="rbai-x">✕</span><span class="rbai-lbl">ถาม AI</span>';
    var p = document.createElement('div'); p.id = 'rbaiPanel';
    p.innerHTML = '<div class="rbai-head"><div class="rbai-av">MY</div><div style="flex:1;min-width:0"><b>MosquitoYung</b><div id="rbaiStat" class="rbai-stat"></div></div><button title="ตั้งค่า AI บริษัท" onclick="rbAiChat.settings()">⚙</button><button title="ปิด" onclick="rbAiChat.toggle(false)">✕</button></div>'
      + '<div id="rbaiBody" class="rbai-body"></div>'
      + '<div class="rbai-chips">' + CHIPS.map(function (c) { return '<button onclick="' + (c[1] ? 'rbAiChat.send(\'' + c[1] + '\')' : (/ราคา/.test(c[0]) ? 'var i=document.getElementById(\'rbaiInp\');i.value=\'ราคาโปร \';i.focus()' : 'var i=document.getElementById(\'rbaiInp\');i.placeholder=\'วางเลขโพสต์ เช่น 122157878468986570\';i.focus()')) + '">' + c[0] + '</button>'; }).join('') + '</div>'
      + '<form class="rbai-in" onsubmit="rbAiChat.send(document.getElementById(\'rbaiInp\').value);return false"><input id="rbaiInp" autocomplete="off" placeholder="พิมพ์ถาม… เช่น ค่าแอดวันนี้ ขุนแผน"><button type="submit" aria-label="ส่ง">➤</button></form>';
    document.body.appendChild(p); document.body.appendChild(f); paintHead();
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.open) toggle(false); });
  }
  window.rbAiChat = { toggle: toggle, send: send, settings: settings, _S: S };
  var css = document.createElement('style');
  css.textContent = [
    '#rbaiFab{position:fixed;right:22px;bottom:22px;z-index:99990;width:58px;height:58px;border-radius:50%;border:0;cursor:pointer;color:#fff;background:linear-gradient(135deg,#6D28D9,#2563EB);box-shadow:0 8px 24px rgba(79,70,229,.45);display:flex;align-items:center;justify-content:center;transition:transform .15s}',
    '#rbaiFab:hover{transform:scale(1.06)}#rbaiFab .rbai-x{display:none;font-size:20px}#rbaiFab.open .rbai-x{display:block}#rbaiFab.open .rbai-ico,#rbaiFab.open .rbai-lbl{display:none}',
    '#rbaiFab .rbai-lbl{position:absolute;right:68px;white-space:nowrap;background:#fff;color:#1E1B4B;font:600 13px "IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;padding:7px 12px;border-radius:99px;box-shadow:0 4px 14px rgba(15,23,42,.15);opacity:0;pointer-events:none;transition:opacity .15s}#rbaiFab:hover .rbai-lbl{opacity:1}',
    '#rbaiFab::after{content:"";position:absolute;inset:-4px;border-radius:50%;border:2px solid rgba(124,58,237,.45);animation:rbaiPulse 2.4s infinite}#rbaiFab.open::after{display:none}@keyframes rbaiPulse{0%{transform:scale(1);opacity:.9}100%{transform:scale(1.35);opacity:0}}',
    '#rbaiPanel{position:fixed;right:22px;bottom:92px;z-index:99991;width:380px;max-width:calc(100vw - 32px);height:560px;max-height:calc(100vh - 120px);background:#fff;border-radius:18px;box-shadow:0 24px 64px rgba(15,23,42,.28);display:none;flex-direction:column;overflow:hidden;font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A}#rbaiPanel.open{display:flex}',
    '.rbai-head{display:flex;align-items:center;gap:10px;padding:12px 12px 12px 14px;background:linear-gradient(135deg,#6D28D9,#2563EB);color:#fff}.rbai-head b{font-size:15px}.rbai-head button{background:rgba(255,255,255,.15);border:0;color:#fff;width:30px;height:30px;border-radius:8px;cursor:pointer;font-size:14px}',
    '.rbai-av{width:34px;height:34px;border-radius:50%;background:#fff;color:#6D28D9;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center}.rbai-stat{font-size:11.5px;opacity:.9;display:flex;align-items:center;gap:5px}.rbai-stat i{width:7px;height:7px;border-radius:50%;background:#FCA5A5;display:inline-block}.rbai-stat i.on{background:#4ADE80}',
    '.rbai-body{flex:1;overflow-y:auto;padding:14px;background:#F8FAFC;display:flex;flex-direction:column;gap:10px}.rbai-m{display:flex}.rbai-m.me{justify-content:flex-end}.rbai-bub{max-width:88%;padding:9px 12px;border-radius:14px;font-size:13.5px;line-height:1.6;background:#fff;border:1px solid #E2E8F0;word-break:break-word}.rbai-m.me .rbai-bub{background:#4F46E5;color:#fff;border-color:#4F46E5;border-bottom-right-radius:4px}.rbai-m.ai .rbai-bub{border-bottom-left-radius:4px}',
    '.rbai-bub a{color:#2563EB}.rbai-dim{font-size:11.5px;color:#64748B}.rbai-tb{width:100%;border-collapse:collapse;margin:6px 0;font-size:12.5px}.rbai-tb th,.rbai-tb td{text-align:left;padding:4px 6px;border-bottom:1px solid #F1F5F9}.rbai-tb th{color:#64748B;font-weight:600;font-size:11.5px}.rbai-tb tr.t td{font-weight:700;border-top:1px solid #CBD5E1}',
    '.rbai-chips{display:flex;gap:6px;padding:8px 10px 0;flex-wrap:wrap;background:#fff}.rbai-chips button{font-family:inherit;font-size:12.5px;border:1px solid #DDD6FE;background:#F5F3FF;color:#5B21B6;border-radius:99px;padding:5px 10px;cursor:pointer}',
    '.rbai-in{display:flex;gap:8px;padding:10px;background:#fff}.rbai-in input{flex:1;font-family:inherit;font-size:14px;border:1px solid #CBD5E1;border-radius:99px;padding:9px 14px;outline:none;min-width:0}.rbai-in input:focus{border-color:#6D28D9}.rbai-in button{width:40px;height:40px;border-radius:50%;border:0;background:#4F46E5;color:#fff;cursor:pointer;font-size:15px}',
    '.rbai-dots i{display:inline-block;width:6px;height:6px;margin:0 1px;border-radius:50%;background:#94A3B8;animation:rbaiDot 1s infinite}.rbai-dots i:nth-child(2){animation-delay:.15s}.rbai-dots i:nth-child(3){animation-delay:.3s}@keyframes rbaiDot{0%,80%,100%{opacity:.3}40%{opacity:1}}',
    '@media (max-width:520px){#rbaiPanel{right:16px;left:16px;width:auto;bottom:88px}#rbaiFab{right:16px;bottom:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  function boot() { if (window.FB_ACCOUNTS_META && document.querySelector('.content-wrap')) install(); if (!document.getElementById('rbaiFab')) setTimeout(boot, 1000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
