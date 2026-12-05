/* v2-season.js — ช่วงเวลาขายดีแต่ละสินค้า · Claude 5 ธ.ค. 2569 (v2: เพิ่มแหล่ง CasperCall ยอดจริง เป็นค่าเริ่มต้น)
   ข้อมูล: season-data.json (สร้างจาก Facebook Insights รายเดือน ระดับแคมเปญ ย้อนหลัง ~24 เดือน)
   แยกสินค้าต่อแคมเปญ: ชื่อแคมเปญมีชื่อสินค้า → ใช้เลย · ไม่มี → ดูเพจที่ชุดโฆษณาลงชื่อ (page_id) แล้วเทียบเพจ→สินค้าที่เรียนจากแคมเปญอื่น · ไม่ได้ → "ไม่ทราบสินค้า"
   (บัญชีที่สลับไปยิงหลายสินค้า นับตามเพจ/ชื่อของแต่ละแคมเปญในเดือนนั้น ไม่ใช่ตามบัญชี) */
(function () {
  if (window.seasonV2) return;
  var S = { data: null, err: '', metric: 'v', range: 12, sel: '', src: 'casper' };
  try { var sv = JSON.parse(localStorage.getItem('rb_season_v1') || '{}'); ['metric', 'range', 'src'].forEach(function (k) { if (sv[k] != null) S[k] = sv[k]; }); } catch (e) {}
  function keep() { try { localStorage.setItem('rb_season_v1', JSON.stringify({ metric: S.metric, range: S.range, src: S.src })); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function kfmt(n) { n = n || 0; if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M'; if (n >= 1e3) return Math.round(n / 1e3) + 'k'; return String(Math.round(n)); }
  var MN = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  function mTH(m) { return MN[+m.slice(5, 7) - 1] + ' ' + String(+m.slice(0, 4) + 543).slice(2); }
  var FEST = { '01': 'ปีใหม่', '02': 'วาเลนไทน์', '04': 'สงกรานต์', '10': 'ออกพรรษา · 10.10', '11': '11.11 · ลอยกระทง', '12': '12.12 · ปีใหม่' };
  var DOW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  var MET_FB = { v: ['ยอดขาย (FB)', 1], s: ['ค่าแอด', 1], roas: ['ROAS', 1], cpa: ['ต้นทุน/ซื้อ', -1], b: ['จำนวนซื้อ', 1] };
  var MET_CP = { v: ['ยอดขายจริง', 1], s: ['ค่าแอด (คีย์)', 1], pads: ['%ADS', -1], roas: ['ROAS', 1], cpa: ['ต้นทุน/ออเดอร์', -1], b: ['ออเดอร์', 1] };
  var MET = MET_CP;
  /* แหล่งข้อมูล: casper = ยอดขายจริงจาก CasperCall (แยกตามสินค้าในออเดอร์) · fb = ยอดที่ Facebook นับ (ย้อนหลังยาวกว่า) */
  function SD() { var d = S.data; if (!d) return null; if (S.src === 'casper' && d.casper) return d.casper; return d; }
  function isCP() { return S.src === 'casper' && S.data && S.data.casper; }
  function val(x, k) { if (!x) return null; var s = x[0], v = x[1], b = x[2]; if (k === 'v') return v; if (k === 's') return s; if (k === 'b') return b; if (k === 'roas') return s >= 3000 && v > 0 ? v / s : null; if (k === 'pads') return s >= 3000 && v > 0 ? s / v * 100 : null; if (k === 'cpa') return b >= 5 ? s / b : null; return null; }
  function vtxt(n, k) { if (n == null) return '–'; if (k === 'roas') return n.toFixed(2); if (k === 'pads') return n.toFixed(1) + '%'; if (k === 'cpa') return '฿' + fmt(n); if (k === 'b') return fmt(n); return kfmt(n); }
  function load() {
    S.err = ''; render();
    fetch('season-data.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) { S.data = j; render(); }).catch(function (e) { S.err = 'ยังโหลดข้อมูลไม่ได้ (' + e.message + ')'; render(); });
  }
  function months() { var D = SD(), all = {}; Object.keys(D.products).forEach(function (p) { Object.keys(D.products[p].m).forEach(function (m) { all[m] = 1; }); }); var L = Object.keys(all).sort(); return S.range ? L.slice(-S.range) : L; }
  function prodRows(ms) {
    var D = SD();
    return Object.keys(D.products).map(function (p) { var M = D.products[p].m, tv = 0, ts = 0; ms.forEach(function (m) { if (M[m]) { tv += M[m][1]; ts += M[m][0]; } }); return { p: p, M: M, tv: tv, ts: ts, dow: D.products[p].dow }; }).filter(function (r) { return isCP() ? r.tv > 0 : r.ts > 0; }).sort(function (a, b) { return b.tv - a.tv; });
  }
  function peaks(r, ms, cur) {
    var full = ms.filter(function (m) { return m !== cur; });
    var best = null, roasB = null, roasW = null;
    full.forEach(function (m) { var x = r.M[m]; if (!x) return; if (!best || x[1] > r.M[best][1]) best = m; var ro = val(x, 'roas'); if (ro != null && x[0] >= Math.max(5000, r.ts / full.length * 0.3)) { if (!roasB || ro > val(r.M[roasB], 'roas')) roasB = m; if (!roasW || ro < val(r.M[roasW], 'roas')) roasW = m; } });
    var dB = null; if (r.dow) { r.dow.forEach(function (d, i) { if (d[0] >= 1000) { var ro = d[1] / d[0]; if (dB == null || ro > r.dow[dB][1] / r.dow[dB][0]) dB = i; } }); }
    return { best: best, roasB: roasB, roasW: roasW, dow: dB };
  }
  function render() {
    var box = document.getElementById('ssInner'); if (!box) return;
    var h = '<div class="ss-wrap"><div><h1>ช่วงเวลาขายดีแต่ละสินค้า</h1><div class="ss-sub">' + (isCP() ? 'ยอดขายจริงและค่าแอดที่ทีมคีย์จาก CasperCall รายเดือน แยกตามสินค้าในออเดอร์ (ไม่ขึ้นกับบัญชีโฆษณา)' : 'ยอดจาก Facebook รายเดือน แยกสินค้าที่ระดับแคมเปญ (ดูจากชื่อแคมเปญ และเพจที่ยิงจริงในเดือนนั้น) — บัญชีที่สลับไปยิงหลายสินค้าจึงนับถูกสินค้า') + ' · สีเข้ม = เดือนที่ดีที่สุดของสินค้านั้นเอง (เทียบในแถวเดียวกัน) · ยอดขึ้นกับงบที่ยิงด้วย ให้ดู ' + (isCP() ? '%ADS / ' : '') + 'ROAS ประกอบ</div></div>';
    if (S.err) { box.innerHTML = h + '<div class="ss-card ss-empty">' + esc(S.err) + '</div></div>'; return; }
    if (!S.data) { box.innerHTML = h + '<div class="ss-card ss-empty">กำลังโหลด…</div></div>'; return; }
    MET = isCP() ? MET_CP : MET_FB; if (!MET[S.metric]) S.metric = 'v';
    var D = SD(), ms = months(), cur = D.partial || '', R = prodRows(ms);
    h += '<div class="ss-bar"><div class="ss-chips ss-src"><button class="' + (isCP() ? 'on' : '') + '" onclick="seasonV2.set(\'src\',\'casper\')"' + (S.data.casper ? '' : ' disabled') + '>CasperCall (ยอดจริง)</button><button class="' + (!isCP() ? 'on' : '') + '" onclick="seasonV2.set(\'src\',\'fb\')">Facebook</button></div><div class="ss-chips">' + Object.keys(MET).map(function (k) { return '<button class="' + (S.metric === k ? 'on' : '') + '" onclick="seasonV2.set(\'metric\',\'' + k + '\')">' + MET[k][0] + '</button>'; }).join('') + '</div><label>ช่วง<select onchange="seasonV2.set(\'range\',+this.value)"><option value="12"' + (S.range === 12 ? ' selected' : '') + '>12 เดือนล่าสุด</option><option value="0"' + (!S.range ? ' selected' : '') + '>ทั้งหมดที่มี</option></select></label><span class="ss-sub">อัปเดตข้อมูล ' + esc(String(D.updated || '').slice(0, 10)) + ' · ' + esc(D.note || '') + '</span></div>';
    /* การ์ดสรุปต่อสินค้า */
    h += '<div class="ss-cards">' + R.slice(0, 13).map(function (r) {
      var pk = peaks(r, ms, cur);
      return '<div class="ss-pc"><div class="ss-pn">' + esc(r.p) + '</div>' +
        '<div class="ss-row"><span>ขายมากสุด</span><b>' + (pk.best ? mTH(pk.best) : '–') + '</b></div>' +
        '<div class="ss-row"><span>คุ้มสุด (ROAS)</span><b class="g">' + (pk.roasB ? mTH(pk.roasB) + ' · ' + val(r.M[pk.roasB], 'roas').toFixed(2) : '–') + '</b></div>' +
        '<div class="ss-row"><span>ขายยากสุด</span><b class="r">' + (pk.roasW && pk.roasW !== pk.roasB ? mTH(pk.roasW) + ' · ' + val(r.M[pk.roasW], 'roas').toFixed(2) : '–') + '</b></div>' +
        '<div class="ss-row"><span>วันขายคุ้มสุด' + (isCP() ? '' : ' (90 วัน)') + '</span><b>' + (pk.dow != null ? DOW[pk.dow] : '–') + '</b></div>' +
        '<div class="ss-sub">ยอด ' + kfmt(r.tv) + ' · ค่าแอด ' + kfmt(r.ts) + ' · ROAS ' + (r.ts ? (r.tv / r.ts).toFixed(2) : '–') + (isCP() && r.tv ? ' · %ADS ' + (r.ts / r.tv * 100).toFixed(1) + '%' : '') + '</div></div>';
    }).join('') + '</div>';
    /* ตารางสี */
    var k = S.metric, dir = MET[k][1];
    h += '<div class="ss-card"><div class="ss-tt"><b>' + MET[k][0] + ' รายเดือน</b><span class="ss-sub">' + (k === 'roas' || k === 'pads' ? 'แสดงเฉพาะเดือนที่ค่าแอด ≥ ฿3,000' + (isCP() ? ' (เดือนที่ยังไม่ได้คีย์ค่าแอดจะเป็น –)' : '') : k === 'cpa' ? 'แสดงเฉพาะเดือนที่ซื้อ ≥ 5' : '') + (cur ? ' · ' + mTH(cur) + ' ยังไม่จบเดือน' : '') + '</span></div><div class="ss-tw"><table class="ss-tb"><thead><tr><th class="ss-ph">สินค้า</th>' + ms.map(function (m) { var f = FEST[m.slice(5, 7)]; return '<th class="c' + (m === cur ? ' ss-cur' : '') + '">' + mTH(m) + (f ? '<div class="ss-fest">' + f + '</div>' : '') + '</th>'; }).join('') + '<th class="c">รวม</th></tr></thead><tbody>';
    R.forEach(function (r) {
      var vals = ms.map(function (m) { return m === cur && (k === 'v' || k === 's' || k === 'b') ? null : val(r.M[m], k); }), nums = vals.filter(function (x) { return x != null; });
      var mx = Math.max.apply(null, nums.concat([0])), mn = Math.min.apply(null, nums.concat([mx]));
      h += '<tr><td class="ss-ph"><b>' + esc(r.p) + '</b></td>' + ms.map(function (m, i) {
        var x = m === cur ? val(r.M[m], k) : vals[i], t = x == null ? 0 : (mx === mn ? 1 : (x - mn) / (mx - mn)); if (dir < 0) t = 1 - t;
        var bg = x == null ? 'transparent' : 'rgba(22,119,242,' + (0.06 + t * 0.74).toFixed(2) + ')', fg = t > 0.55 ? '#fff' : '#0F172A';
        var raw = r.M[m], tip = raw ? mTH(m) + ' · ยอด ' + fmt(raw[1]) + ' · ค่าแอด ' + fmt(raw[0]) + ' · ROAS ' + (raw[0] ? (raw[1] / raw[0]).toFixed(2) : '–') + ' · ซื้อ ' + fmt(raw[2]) : '';
        return '<td class="c ss-cell' + (m === cur ? ' ss-cur' : '') + '" style="background:' + (m === cur ? 'transparent' : bg) + ';color:' + (m === cur ? '#64748B' : fg) + '" title="' + esc(tip) + '">' + vtxt(x, k) + '</td>';
      }).join('') + '<td class="c"><b>' + vtxt(k === 'roas' ? (r.ts ? r.tv / r.ts : null) : k === 'pads' ? (r.tv ? r.ts / r.tv * 100 : null) : k === 'cpa' ? null : k === 'v' ? r.tv : k === 's' ? r.ts : null, k) + '</b></td></tr>';
    });
    if (D.unknown) { h += '<tr class="ss-unk"><td class="ss-ph">ไม่ทราบสินค้า</td>' + ms.map(function (m) { var x = D.unknown[m], tot = 0; R.forEach(function (r) { if (r.M[m]) tot += r.M[m][0]; }); return '<td class="c">' + (x ? Math.round(x[0] / (tot + x[0]) * 100) + '%' : '–') + '</td>'; }).join('') + '<td class="c ss-sub">% ของค่าแอด</td></tr>'; }
    h += '</tbody></table></div></div>';
    /* วันในสัปดาห์ */
    h += '<div class="ss-card"><div class="ss-tt"><b>ROAS ตามวันในสัปดาห์</b><span class="ss-sub">' + (isCP() ? 'ทุกวันในช่วงข้อมูล CasperCall' : '90 วันล่าสุด') + ' · สีเข้ม = วันที่คุ้มสุดของสินค้านั้น</span></div><div class="ss-tw"><table class="ss-tb"><thead><tr><th class="ss-ph">สินค้า</th>' + DOW.map(function (d) { return '<th class="c">' + d + '</th>'; }).join('') + '</tr></thead><tbody>';
    R.forEach(function (r) { if (!r.dow) return; var ro = r.dow.map(function (d) { return d[0] >= 1000 ? d[1] / d[0] : null; }), nn = ro.filter(function (x) { return x != null; }); if (!nn.length) return; var mx = Math.max.apply(null, nn), mn = Math.min.apply(null, nn); h += '<tr><td class="ss-ph"><b>' + esc(r.p) + '</b></td>' + ro.map(function (x, i) { var t = x == null ? 0 : (mx === mn ? 1 : (x - mn) / (mx - mn)); return '<td class="c" style="background:' + (x == null ? 'transparent' : 'rgba(22,163,74,' + (0.06 + t * 0.7).toFixed(2) + ')') + ';color:' + (t > 0.55 ? '#fff' : '#0F172A') + '" title="ยอด ' + fmt(r.dow[i][1]) + ' · ค่าแอด ' + fmt(r.dow[i][0]) + '">' + (x == null ? '–' : x.toFixed(2)) + '</td>'; }).join('') + '</tr>'; });
    h += '</tbody></table></div></div>';
    h += '<div class="ss-sub">' + (isCP() ? 'แหล่งข้อมูล: ' : 'วิธีแยกสินค้า: ') + esc(D.method || '') + '</div></div>';
    box.innerHTML = h;
  }
  window.seasonV2 = { set: function (k, v) { S[k] = v; keep(); render(); }, reload: load, open: open, _S: S };
  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (v) { v.style.display = 'none'; });
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('ssView'); if (v) v.style.display = '';
    var it = el || document.getElementById('sb-season'); if (it) it.classList.add('active');
    window.scrollTo(0, 0); if (!S.data) load(); else render();
  }
  function place(item) { var a = document.getElementById('sb-topup') || document.getElementById('sb-launched') || document.getElementById('sb-alert'); if (a && a.nextSibling !== item) a.parentNode.insertBefore(item, a.nextSibling); }
  function install() {
    var anchor = document.getElementById('sb-alert'), wrap = document.querySelector('.content-wrap');
    if (!anchor || !wrap) { if ((install.n = (install.n || 0) + 1) < 40) setTimeout(install, 500); return; }
    if (document.getElementById('sb-season')) return;
    var item = document.createElement('div'); item.className = 'sb-item'; item.id = 'sb-season';
    item.innerHTML = '<span class="sb-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/><path d="M8 14h2M14 14h2M8 18h2"/></svg></span><span>ช่วงเวลาขายดี</span>';
    item.onclick = function () { open(item); };
    place(item); var n = 0, iv = setInterval(function () { place(item); if (++n > 30) clearInterval(iv); }, 1000);
    var view = document.createElement('div'); view.id = 'ssView'; view.style.display = 'none'; view.innerHTML = '<div id="ssInner"></div>'; wrap.appendChild(view);
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.sb-item'); if (t && t.id !== 'sb-season') { var v = document.getElementById('ssView'); if (v) v.style.display = 'none'; } }, true);
  }
  var css = document.createElement('style');
  css.textContent = [
    '.ss-wrap{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A;background:#F5F6FA;padding:24px 28px 64px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:14px}',
    '.ss-wrap *{box-sizing:border-box}.ss-wrap h1{margin:0;font-size:26px}.ss-sub{font-size:12px;color:#64748B}',
    '.ss-bar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end}.ss-bar label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;font-weight:600}.ss-bar select{font-family:inherit;font-size:13px;border:1px solid #CBD5E1;border-radius:8px;padding:6px 8px;background:#fff}',
    '.ss-chips{display:flex;flex-wrap:wrap;gap:6px}.ss-chips button{font-family:inherit;font-size:13px;font-weight:600;border:1px solid #CBD5E1;background:#fff;border-radius:999px;padding:6px 14px;cursor:pointer}.ss-chips button.on{background:#1877F2;color:#fff;border-color:#1877F2}.ss-src button.on{background:#0F172A;border-color:#0F172A}.ss-chips button[disabled]{opacity:.4;cursor:not-allowed}',
    '.ss-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}.ss-pc{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:4px}.ss-pn{font-weight:700;font-size:15px;color:#1E3A8A;margin-bottom:2px}',
    '.ss-row{display:flex;justify-content:space-between;gap:8px;font-size:13px}.ss-row span{color:#64748B}.ss-row b.g{color:#166534}.ss-row b.r{color:#991B1B}',
    '.ss-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:14px 16px}.ss-empty{color:#64748B;text-align:center}.ss-tt{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin-bottom:8px}',
    '.ss-tw{overflow:auto}.ss-tb{border-collapse:separate;border-spacing:2px;font-size:12px;min-width:100%}.ss-tb th{color:#64748B;font-weight:600;padding:4px 6px;white-space:nowrap;vertical-align:bottom}.ss-tb td{padding:6px 6px;border-radius:6px;white-space:nowrap}.ss-tb .c{text-align:center}',
    '.ss-ph{position:sticky;left:0;background:#fff;z-index:2;text-align:left;min-width:120px}.ss-fest{font-size:10px;font-weight:500;color:#B45309;white-space:nowrap}.ss-cur{font-style:italic;color:#94A3B8}.ss-cell{cursor:default;min-width:54px}.ss-unk td{color:#94A3B8;font-size:11px}',
    '@media(max-width:720px){.ss-wrap{padding:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
