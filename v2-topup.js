/* v2-topup.js — เติมเงินบัญชีโฆษณา · Claude 3 ธ.ค. 2569
   ต้องเติม = (ยอดใหม่รวม − ใช้ไปแล้ววันนี้) + ยอดใหม่ × 0.6 (เผื่อถึงเช้าอีกวัน) − ยอดคงเหลือ · ปัดขึ้นหลักร้อย · ไม่ติดลบ (แก้ 3 ธ.ค.: ผู้ใช้ "ยอดที่ใช้ไปแล้ว ต้องใช้ให้จบด้วย")
   ยอดใหม่ต่อแคมเปญ: โน้ตวันนี้ "ยอดใหม่" (ปิด = 0) → ไม่มีใช้ "ยอดเก่า" → ไม่มีโน้ตแต่แคมเปญเปิดอยู่ ยังไม่ถึงวันสิ้นสุด และใช้เงินเมื่อวาน/วันนี้ ใช้ค่าแอดวันล่าสุด (ขั้นต่ำ 200)
   ยอดคงเหลือ: Graph API act?fields=funding_source_details ("Available balance (฿x)") · วงเงินใช้จ่ายที่เหลือ = spend_cap − amount_spent */
(function () {
  if (window.topupV2) return;
  var PEOPLE = ['MOS', 'DOM', 'JAM', 'NUNE', 'TER', 'BALL'];
  var MULT = 1.6;
  var S = { who: '', prod: '', only: 'need', bal: {}, at: 0, busy: false, prog: 0, tot: 0, err: '' };
  try { var sv = JSON.parse(localStorage.getItem('rb_topup_v1') || '{}'); ['who', 'prod', 'only'].forEach(function (k) { if (sv[k] != null) S[k] = sv[k]; }); } catch (e) {}
  function keep() { try { localStorage.setItem('rb_topup_v1', JSON.stringify({ who: S.who, prod: S.prod, only: S.only })); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jsq(s) { return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function today() { return ymd(new Date()); }
  function yday() { var d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); }
  function up100(x) { return Math.ceil(x / 100) * 100; }

  var _ids = null;
  function actIds() {
    if (_ids) return _ids; _ids = {};
    var html = document.documentElement.innerHTML, re = /\{\s*name\s*:\s*'([^']+)'\s*,\s*id\s*:\s*'(act_\d+)'/g, m;
    while ((m = re.exec(html))) { if (!_ids[m[1]]) _ids[m[1]] = m[2]; }
    return _ids;
  }
  function accMap() {
    var o = {}, mv = window._fbAcctMoveMap || {}, pgOwner = {};
    (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { pgOwner[p.product + '|' + pg.name] = pg.manager || ''; }); });
    (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) {
      var m = mv[ac.displayName], pr = (m && m.product) || p.product, pn = (m && m.page) || pg.name;
      (ac.adAccounts || []).forEach(function (a) { if (!o[a]) o[a] = { prod: pr, page: pn, who: pgOwner[pr + '|' + pn] || '', dn: ac.displayName }; });
    }); }); });
    return o;
  }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : null; }
  /* แผนต่อบัญชีจากโน้ตวันนี้ */
  function plans() {
    var am = accMap(), cm = window.fbCampaignsMap || {}, dm = window.fbDataMap || {}, N = (window._fbNotes || {})[today()] || {}, out = [];
    Object.keys(am).forEach(function (acc) {
      var camps = cm[acc] || {}, last = {}, lastD = {}, spToday = 0, T = today(), Y = yday();
      (dm[acc] || []).forEach(function (r) { if (!lastD[r.campaign] || r.date > lastD[r.campaign]) { lastD[r.campaign] = r.date; last[r.campaign] = 0; } if (r.date === lastD[r.campaign]) last[r.campaign] += +r.spend || 0; if (r.date === T) spToday += +r.spend || 0; });
      var plan = 0, n = 0, est = 0;
      Object.keys(camps).forEach(function (cn) {
        var c = camps[cn], nt = N[cn], v = null;
        if (nt && /ปิด/.test(nt.new || '')) return;
        if (nt) v = num(nt.new) != null ? num(nt.new) : num(nt.old);
        if (v == null) { if (c.status !== 'ACTIVE' || (c.stop_time && String(c.stop_time) < T) || !lastD[cn] || lastD[cn] < Y) return; v = Math.max(200, up100(last[cn] || 0)); est++; }
        if (!v) return; plan += v; n++;
      });
      out.push({ acc: acc, info: am[acc], plan: plan, n: n, est: est, spToday: spToday });
    });
    return out;
  }
  function parseBal(fs) {
    var s = (fs && fs.display_string) || '', m = /[฿$]?\s*([\d,]+(?:\.\d+)?)/.exec(s.replace(/^[^(]*\(/, ''));
    return m ? parseFloat(m[1].replace(/,/g, '')) : null;
  }
  async function fetchOne(acc) {
    var id = actIds()[acc]; if (!id) return { err: 'ไม่พบไอดีบัญชี' };
    var tok = (window.FB_TOKENS && window.FB_TOKENS[acc]) || window.FB_TOKEN;
    try {
      var r = await fetch(window.FB_API + id + '?fields=account_status,is_prepay_account,funding_source_details,spend_cap,amount_spent,currency&access_token=' + encodeURIComponent(tok)).then(function (x) { return x.json(); });
      if (r.error) return { err: (r.error.message || 'error').slice(0, 80) };
      var cap = +r.spend_cap || 0, spent = +r.amount_spent || 0;
      return { pre: !!r.is_prepay_account, bal: r.is_prepay_account ? parseBal(r.funding_source_details) : null, capLeft: cap ? (cap - spent) / 100 : null, st: r.account_status, fs: (r.funding_source_details && r.funding_source_details.display_string) || '' };
    } catch (e) { return { err: 'ดึงไม่ได้' }; }
  }
  async function refresh() {
    if (S.busy) return;
    var L = plans().filter(function (p) { return p.plan > 0; });
    S.busy = true; S.prog = 0; S.tot = L.length; S.err = ''; render();
    var i = 0;
    async function worker() { while (i < L.length) { var p = L[i++]; S.bal[p.acc] = await fetchOne(p.acc); S.prog++; if (S.prog % 6 === 0) render(); } }
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    S.busy = false; S.at = Date.now(); render();
  }
  function rows() {
    return plans().filter(function (p) { return p.plan > 0; }).map(function (p) {
      var b = S.bal[p.acc] || null, left = Math.max(0, p.plan - p.spToday), buf = p.plan * (MULT - 1), want = left + buf, need = null, note = '';
      if (b && !b.err) {
        if (b.pre && b.bal != null) need = Math.max(0, up100(want - b.bal));
        else if (!b.pre) note = 'ตัดบัตร/วงเงิน (ไม่ใช่บัญชีเติมเงิน)';
        if (b.capLeft != null && Math.abs(b.capLeft - (b.bal || 0)) > 1 && b.capLeft < want) note = (note ? note + ' · ' : '') + 'วงเงินใช้จ่ายเหลือ ฿' + fmt(b.capLeft) + ' ไม่พอ';
        if (b.st && b.st !== 1) note = (note ? note + ' · ' : '') + 'บัญชีสถานะ ' + b.st;
      }
      return { p: p, b: b, left: left, buf: buf, want: want, need: need, note: note };
    });
  }
  function render() {
    var box = document.getElementById('tuInner'); if (!box) return;
    var R = rows(), prods = {};
    R.forEach(function (r) { if (!S.who || r.p.info.who === S.who) prods[r.p.info.prod] = 1; });
    var F = R.filter(function (r) { return (!S.who || r.p.info.who === S.who) && (!S.prod || r.p.info.prod === S.prod) && (S.only !== 'need' || !S.at || r.need == null || r.need > 0 || r.note); });
    F.sort(function (a, b) { return (b.need || 0) - (a.need || 0) || b.p.plan - a.p.plan; });
    var okN = R.filter(function (r) { return (!S.who || r.p.info.who === S.who) && (!S.prod || r.p.info.prod === S.prod) && r.need === 0 && !r.note; }).length;
    var totNeed = 0, totPlan = 0, cntNeed = 0; F.forEach(function (r) { totPlan += r.p.plan; if (r.need > 0) { totNeed += r.need; cntNeed++; } });
    var h = '<div class="tu-wrap"><div><h1>เติมเงิน</h1><div class="tu-sub">ต้องเติม = (ยอดใหม่รวมวันนี้ ' + today() + ' − ที่ใช้ไปแล้ววันนี้) + เผื่อพรุ่งนี้ ' + Math.round((MULT - 1) * 100) + '% ของยอดใหม่ − ยอดคงเหลือ · ปัดขึ้นหลักร้อย · = ใช้วันนี้ให้จบ แล้ววิ่งต่อถึงเช้าอีกวัน (รวมเท่ากับ ×' + MULT + ' ของยอดใหม่) · แคมเปญที่ยังไม่กรอกแต่เปิดอยู่และใช้เงินเมื่อวาน/วันนี้ ใช้ค่าแอดวันล่าสุดแทน (ติดป้าย ~)</div></div>';
    h += '<div class="tu-chips"><button class="' + (!S.who ? 'on' : '') + '" onclick="topupV2.set(\'who\',\'\')">ทุกคน</button>' + PEOPLE.map(function (w) { return '<button class="' + (S.who === w ? 'on' : '') + '" onclick="topupV2.set(\'who\',\'' + w + '\')">' + w + '</button>'; }).join('') + '</div>';
    h += '<div class="tu-bar"><label>สินค้า<select onchange="topupV2.set(\'prod\',this.value)"><option value="">ทั้งหมด</option>' + Object.keys(prods).sort().map(function (p) { return '<option' + (S.prod === p ? ' selected' : '') + ' value="' + esc(p) + '">' + esc(p) + '</option>'; }).join('') + '</select></label>';
    h += '<label>แสดง<select onchange="topupV2.set(\'only\',this.value)"><option value="need"' + (S.only === 'need' ? ' selected' : '') + '>เฉพาะที่ต้องเติม</option><option value="all"' + (S.only === 'all' ? ' selected' : '') + '>ทุกบัญชีที่มีแผนวันนี้</option></select></label>';
    h += '<button class="tu-btn" onclick="topupV2.refresh()"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'กำลังดึงยอดคงเหลือ ' + S.prog + '/' + S.tot : (S.at ? '↻ ดึงยอดคงเหลือใหม่' : 'ดึงยอดคงเหลือจาก Facebook')) + '</button>';
    if (S.at) h += '<span class="tu-sub">ดึงล่าสุด ' + new Date(S.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.</span>';
    h += '</div>';
    h += '<div class="tu-cards"><div class="tu-card"><div class="tu-sub">ต้องเติมรวม</div><div class="tu-big">฿' + fmt(totNeed) + '</div><div class="tu-sub">' + cntNeed + ' บัญชี</div></div><div class="tu-card"><div class="tu-sub">ยอดใหม่รวม (บัญชีที่แสดง)</div><div class="tu-big">฿' + fmt(totPlan) + '</div><div class="tu-sub">' + F.length + ' บัญชีที่แสดง</div></div></div>';
    if (S.at && S.only === 'need' && okN) h += '<div class="tu-card tu-ok2">✅ เงินพอแล้ว ' + okN + ' บัญชี' + (S.who ? ' ของ ' + esc(S.who) : '') + ' (ซ่อนไว้) · <a href="#" onclick="topupV2.set(\'only\',\'all\');return false">ดูทุกบัญชี</a></div>';
    if (!S.at && !S.busy) h += '<div class="tu-card tu-empty">กด "ดึงยอดคงเหลือจาก Facebook" เพื่อคำนวณยอดที่ต้องเติม</div>';
    h += '<div class="tu-card"><div class="tu-tw"><table class="tu-tb"><thead><tr><th>บัญชี</th><th>สินค้า</th><th>เพจ</th><th>คนดูแล</th><th class="n">แคมเปญ</th><th class="n">ยอดใหม่รวม</th><th class="n">ใช้ไปแล้ววันนี้</th><th class="n">เหลือวันนี้</th><th class="n">เผื่อพรุ่งนี้</th><th class="n">ควรมีในบัญชี</th><th class="n">คงเหลือ</th><th class="n">ต้องเติม</th><th>หมายเหตุ</th></tr></thead><tbody>';
    F.forEach(function (r) {
      var b = r.b, bal = !b ? '…' : b.err ? '<span class="tu-bad" title="' + esc(b.err) + '">ดึงไม่ได้</span>' : (b.bal != null ? '฿' + fmt(b.bal) : '-');
      var nd = r.need == null ? '-' : r.need > 0 ? '<span class="tu-need">฿' + fmt(r.need) + '</span>' : '<span class="tu-ok">พอแล้ว</span>';
      h += '<tr><td class="nw"><b>' + esc(r.p.info.dn || r.p.acc) + '</b></td><td class="nw">' + esc(r.p.info.prod) + '</td><td class="tu-pg">' + esc(r.p.info.page) + '</td><td>' + esc(r.p.info.who || '-') + '</td><td class="n">' + r.p.n + (r.p.est ? ' <span class="tu-sub" title="ยังไม่กรอก ใช้ค่าแอดวันล่าสุด">(~' + r.p.est + ')</span>' : '') + '</td><td class="n">฿' + fmt(r.p.plan) + '</td><td class="n">฿' + fmt(r.p.spToday) + '</td><td class="n">฿' + fmt(r.left) + '</td><td class="n">฿' + fmt(r.buf) + '</td><td class="n">฿' + fmt(r.want) + '</td><td class="n">' + bal + '</td><td class="n">' + nd + '</td><td class="tu-note">' + esc(r.note) + '</td></tr>';
    });
    if (!F.length) h += '<tr><td colspan="13" class="tu-empty">ไม่มีบัญชีที่ต้องเติม</td></tr>';
    h += '</tbody></table></div></div></div>';
    box.innerHTML = h;
  }
  window.topupV2 = {
    set: function (k, v) { S[k] = v; if (k === 'who') S.prod = ''; keep(); render(); },
    refresh: refresh, open: open, _S: S
  };
  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (v) { v.style.display = 'none'; });
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('tuView'); if (v) v.style.display = '';
    var it = el || document.getElementById('sb-topup'); if (it) it.classList.add('active');
    window.scrollTo(0, 0); render();
    if (!S.at && !S.busy && Object.keys(window.fbDataMap || {}).length) refresh();
  }
  function place(item) { var a = document.getElementById('sb-launched') || document.getElementById('sb-autobid') || document.getElementById('sb-alert'); if (a && a.nextSibling !== item) a.parentNode.insertBefore(item, a.nextSibling); }
  function install() {
    var anchor = document.getElementById('sb-alert'), wrap = document.querySelector('.content-wrap');
    if (!anchor || !wrap) { if ((install.n = (install.n || 0) + 1) < 40) setTimeout(install, 500); return; }
    if (document.getElementById('sb-topup')) return;
    var item = document.createElement('div'); item.className = 'sb-item'; item.id = 'sb-topup';
    item.innerHTML = '<span class="sb-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20"/><path d="M12 14v3M10.5 15.5h3"/></svg></span><span>เติมเงิน</span>';
    item.onclick = function () { open(item); };
    place(item); var n = 0, iv = setInterval(function () { place(item); if (++n > 30) clearInterval(iv); }, 1000);
    var view = document.createElement('div'); view.id = 'tuView'; view.style.display = 'none'; view.innerHTML = '<div id="tuInner"></div>'; wrap.appendChild(view);
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.sb-item'); if (t && t.id !== 'sb-topup') { var v = document.getElementById('tuView'); if (v) v.style.display = 'none'; } }, true);
  }
  var css = document.createElement('style');
  css.textContent = [
    '.tu-wrap{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A;background:#F5F6FA;padding:24px 28px 64px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:14px}',
    '.tu-wrap *{box-sizing:border-box}.tu-wrap h1{margin:0;font-size:26px}.tu-sub{font-size:12px;color:#64748B}',
    '.tu-chips{display:flex;flex-wrap:wrap;gap:6px}.tu-chips button{font-family:inherit;font-size:13px;font-weight:600;border:1px solid #CBD5E1;background:#fff;border-radius:999px;padding:6px 14px;cursor:pointer}.tu-chips button.on{background:#1877F2;color:#fff;border-color:#1877F2}',
    '.tu-bar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end}.tu-bar label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;font-weight:600}.tu-bar select{font-family:inherit;font-size:13px;border:1px solid #CBD5E1;border-radius:8px;padding:6px 8px;background:#fff;min-width:150px}',
    '.tu-btn{font-family:inherit;font-size:13px;font-weight:600;border:0;background:#1877F2;color:#fff;border-radius:8px;padding:8px 14px;cursor:pointer}.tu-btn[disabled]{opacity:.6;cursor:wait}',
    '.tu-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}.tu-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:14px 16px}.tu-big{font-size:26px;font-weight:700}.tu-empty{color:#64748B;text-align:center}',
    '.tu-tw{overflow:auto;max-height:calc(100vh - 120px)}.tu-tb{width:100%;border-collapse:collapse;font-size:12.5px}.tu-tb thead th{position:sticky;top:0;z-index:3;background:#F8FAFC;box-shadow:inset 0 -1px 0 #E5E7EB;text-align:left;color:#64748B;font-weight:600;padding:6px 8px;white-space:nowrap}.tu-tb td{padding:6px 8px;border-bottom:1px solid #F1F5F9;vertical-align:top}.tu-tb .n{text-align:right;white-space:nowrap}.tu-tb .nw{white-space:nowrap}',
    '.tu-ok2{color:#166534;background:#F0FDF4;border-color:#BBF7D0;font-weight:600}.tu-ok2 a{color:#1877F2}',
    '.tu-pg{max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tu-note{color:#92400E;font-size:12px}.tu-need{display:inline-block;background:#FEE2E2;color:#991B1B;font-weight:700;border-radius:6px;padding:1px 8px}.tu-ok{color:#166534;font-weight:600}.tu-bad{color:#991B1B}',
    '@media(max-width:720px){.tu-wrap{padding:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
