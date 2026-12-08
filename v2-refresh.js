/* v2-refresh.js — ปุ่ม "รีเฟรชข้อมูล" ในเมนู (8 ธ.ค. 69)
   เดิมกดแล้วไปหน้าภารกิจเก่า (view 'top') · ตอนนี้: ดึงข้อมูลใหม่โดยไม่เปลี่ยนหน้า
   - ค่าแอด Facebook ทุกบัญชี: ดึงใหม่ 8 วันล่าสุด (ข้อมูลเก่ากว่านั้นเก็บไว้) ทีละ 8 บัญชี
   - โน้ตยอดเก่า/ยอดใหม่ (daily-notes) · งบที่เปลี่ยนวันนี้ · ยอด CasperCall ในหน้าเป้า */
(function () {
  if (window.rbRefreshAll) return;
  var BUSY = false, LAST = 0, PAR = 8, RECENT = 8;
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return ymd(d); }
  function hm(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function item() { return Array.prototype.filter.call(document.querySelectorAll('.sb-item'), function (e) { return /รีเฟรชข้อมูล/.test(e.textContent); })[0]; }
  function badge(txt, live) {
    var it = item(); if (!it) return;
    var b = it.querySelector('.sb-badge'); if (!b) { b = document.createElement('span'); b.className = 'sb-badge'; it.appendChild(b); }
    b.textContent = txt; b.classList.toggle('live', !!live);
  }
  function upd(txt) { try { var u = document.getElementById('upd'); if (u) u.textContent = txt; } catch (e) {} }
  function rerender() { try { if (typeof renderFB === 'function') renderFB(); } catch (e) {} }
  function accounts() {
    var out = [], seen = {};
    (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (h) { (h.adAccounts || []).forEach(function (n) { if (!seen[n]) { seen[n] = 1; out.push(n); } }); }); }); });
    return out;
  }
  function one(n) {
    var meta = (window.FB_ACCOUNTS_META || []).filter(function (a) { return a.name === n; })[0];
    if (!meta || typeof _fetchFBPage !== 'function') return Promise.resolve();
    var cur = fbDataMap[n];
    if (!Array.isArray(cur)) { fbLoadedMap[n] = false; _fbLoadingMap[n] = false; return Promise.resolve(); } // ยังไม่เคยโหลด → ให้หน้าเว็บโหลดเองตามปกติ
    var cut = daysAgo(RECENT - 1), since90 = daysAgo(89);
    var old = cur.filter(function (r) { return r.date >= since90 && r.date < cut; });
    var tr = encodeURIComponent('{"since":"' + cut + '","until":"' + ymd(new Date()) + '"}');
    var url = FB_API + meta.id + '/insights?fields=campaign_name,adset_name,spend,impressions,reach,clicks,actions,action_values&level=adset&time_range=' + tr + '&time_increment=1&limit=500&access_token=' + (FB_TOKENS[n] || FB_TOKEN);
    _fbLoadingMap[n] = true;
    _fetchFBPage(url, old, n);
    return new Promise(function (res) { var t0 = Date.now(); (function wait() { if (!_fbLoadingMap[n] || Date.now() - t0 > 90000) return res(); setTimeout(wait, 300); })(); });
  }
  window.rbRefreshAll = async function () {
    if (BUSY) { if (typeof showBanner === 'function') showBanner('⏳ กำลังรีเฟรชข้อมูลอยู่…'); return; }
    BUSY = true;
    var list = accounts(), done = 0;
    badge('0/' + list.length, false); upd('กำลังรีเฟรชข้อมูล…');
    // งบที่เปลี่ยนวันนี้ + โน้ต + CasperCall
    try { Object.keys(fbBudgetChangesToday || {}).forEach(function (k) { delete fbBudgetChangesToday[k]; }); } catch (e) {}
    try { Object.keys(window._fbBudgetFetching || {}).forEach(function (k) { delete _fbBudgetFetching[k]; }); } catch (e) {}
    try { if (typeof _fbNotesLoad === 'function') _fbNotesLoad(); } catch (e) {}
    try { if (window._kpiCasperReset) window._kpiCasperReset(); } catch (e) {}
    try {
      var i = 0;
      async function worker() { while (i < list.length) { var n = list[i++]; try { await one(n); } catch (e) {} done++; if (done % 4 === 0 || done === list.length) badge(done + '/' + list.length, false); } }
      var ws = []; for (var k = 0; k < PAR; k++) ws.push(worker());
      await Promise.all(ws);
    } finally {
      BUSY = false; LAST = Date.now();
      badge('อัปเดต ' + hm(LAST), true); upd('รีเฟรชแล้ว ' + hm(LAST));
      rerender();
      if (typeof showBanner === 'function') showBanner('✅ รีเฟรชข้อมูลแล้ว ' + list.length + ' บัญชี · ' + hm(LAST));
    }
  };
  /* หน้าอื่น ๆ ซ่อนตัวเองเมื่อกดเมนูใดก็ได้ (ฟังแบบ capture ที่ document) → ดักที่ window ก่อน ไม่ให้หน้าที่เปิดอยู่หายไป */
  window.addEventListener('click', function (e) { var t = e.target && e.target.closest && e.target.closest('.sb-item'); if (t && /รีเฟรชข้อมูล/.test(t.textContent || '')) { e.stopPropagation(); e.preventDefault(); window.rbRefreshAll(); } }, true);
  /* 8 ธ.ค.: กันหน้าแรกแบบเก่า (view 'top' = หน้าภารกิจ + แถบช่วงเวลา Today/7D/All Time) โผล่มา
     เช่น ปุ่ม "← หน้าหลัก" ในหน้าค่าคอม/อื่น ๆ หรือกด "หน้าแรก" ก่อนหน้าใหม่ติดตั้งเสร็จ → ไปหน้า Facebook Ads แบบใหม่แทน */
  (function guardTop(n) {
    var orig = window.switchView;
    if (typeof orig !== 'function') { if ((n || 0) < 60) setTimeout(function () { guardTop((n || 0) + 1); }, 500); return; }
    if (orig._noTop) return;
    function goHome(el, tries) {
      var fb = document.getElementById('sb-fbv2'); /* หน้าหลัก = Facebook Ads แบบใหม่ (เมนูแรก) */
      if (fb && document.getElementById('fbV2View') && fb.offsetParent !== null) { fb.click(); return; }
      if ((tries || 0) < 40) { var db = document.querySelector('.dbar'); if (db) db.style.display = 'none'; setTimeout(function () { goHome(el, (tries || 0) + 1); }, 250); return; }
      orig.call(window, 'top', el); /* หน้าใหม่ไม่มา (เช่น สิทธิ์จำกัด) → ใช้แบบเดิม */
    }
    var wrapped = function (view, el) { if (view === 'top') return goHome(el, 0); return orig.apply(this, arguments); };
    wrapped._noTop = true; window.switchView = wrapped;
  })(0);
})();
