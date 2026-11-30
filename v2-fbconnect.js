/* v2-fbconnect.js — เชื่อมเฟสบุ๊ค (Facebook Login) · Claude 30 พ.ย. 2569
   - ปุ่มเชื่อมเฟส → Worker /_fb/start → หน้าล็อกอิน Facebook → /_fb/callback เก็บ token (เข้ารหัส) ใน KV → กลับมาที่ #fbconnect=ok
   - หน้านี้ไม่เคยเห็นค่า token · แสดงแค่ชื่อเฟส คนเชื่อม วันหมดอายุ สิทธิ์ เพจ บัญชีโฆษณา */
(function () {
  if (window.fbConnectV2) return;
  var API = 'https://richbiotech-fb-proxy.ads02.workers.dev/_fb/';
  var NEED = ['ads_management', 'ads_read', 'business_management', 'pages_show_list', 'pages_read_engagement', 'pages_manage_ads'];
  var S = { apps: [], pick: false, list: null, err: '', msg: '', busy: false, open: {}, me: '', admin: false, now: 0 };
  function tok() { try { return localStorage.getItem('rb_auth_token'); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function post(p, body) { body = body || {}; body.token = tok(); return fetch(API + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); }
  function thd(ms) { if (!ms) return '–'; var d = new Date(ms); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + (d.getFullYear() + 543 - 2500) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function expCell(x) {
    if (x.broken) return '<span class="fbc-pill bad">ใช้ไม่ได้</span><div class="fbc-sub">' + esc(x.broken) + '</div>';
    if (!x.exp) return '<span class="fbc-pill ok">ไม่หมดอายุ</span>';
    var left = Math.floor((x.exp - S.now) / 86400);
    var cls = left <= 0 ? 'bad' : left <= 10 ? 'warn' : 'ok';
    return '<span class="fbc-pill ' + cls + '">' + (left <= 0 ? 'หมดอายุแล้ว' : 'เหลือ ' + left + ' วัน') + '</span><div class="fbc-sub">' + thd(x.exp * 1000) + '</div>';
  }
  function load() {
    S.busy = true; render();
    post('list').then(function (j) {
      S.busy = false;
      if (j.error) { S.err = j.error === 'auth' ? 'กรุณาล็อกอินแดชบอร์ดใหม่' : j.error; S.list = []; }
      else { S.err = ''; S.list = j.list || []; S.apps = j.apps || []; S.me = j.me; S.admin = j.admin; S.now = j.now; }
      render();
    }).catch(function () { S.busy = false; S.err = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'; render(); });
  }
  function connect(btn, app) {
    if (app === undefined && S.apps.length > 1) { S.pick = !S.pick; render(); return; }
    if (btn) { btn.disabled = true; btn.textContent = 'กำลังเปิด Facebook…'; }
    post('start', { app: app || '' }).then(function (j) {
      if (j.url) { location.href = j.url; return; }
      S.err = j.error || 'เริ่มเชื่อมไม่สำเร็จ'; render();
    }).catch(function () { S.err = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'; render(); });
  }
  function refresh(id, btn) { if (btn) { btn.disabled = true; btn.textContent = 'กำลังตรวจ…'; } post('refresh', { id: id }).then(function (j) { S.msg = j.ok ? 'ตรวจแล้ว ข้อมูลเป็นปัจจุบัน' : (j.error || (j.item && j.item.broken) || 'ตรวจไม่สำเร็จ'); load(); }); }
  function remove(id, name) { if (!confirm('ยกเลิกการเชื่อมเฟส "' + name + '" ?\nระบบจะลบ token ของเฟสนี้ทิ้งทันที (ต้องกดเชื่อมใหม่ถ้าจะใช้อีก)')) return; post('remove', { id: id }).then(function (j) { S.msg = j.ok ? 'ยกเลิกการเชื่อม "' + name + '" แล้ว' : (j.error || 'ไม่สำเร็จ'); load(); }); }
  function appLabel(k) { var a = S.apps.filter(function (x) { return x.key === (k || ''); })[0]; return a ? a.label : (k || 'Edwold Willcotts'); }
  function render() {
    var el = document.getElementById('fbcInner'); if (!el) return;
    var h = '<div class="fbc-wrap"><div class="fbc-head"><div><h1>เชื่อมเฟสบุ๊ค</h1><div class="fbc-hsub">ล็อกอินเฟสบุ๊คให้แดชบอร์ดใช้สิทธิ์ของเฟสนั้น (สำหรับรุมยิง / สร้างโฆษณา) · ระบบไม่เห็นรหัสผ่าน · token เก็บแบบเข้ารหัสบนเซิร์ฟเวอร์ ไม่แสดงในหน้าเว็บ</div></div>' +
      '<button class="fbc-btn" onclick="fbConnectV2.connect(this)">+ เชื่อมเฟส</button></div>';
    if (S.pick) h += '<div class="fbc-card fbc-pick"><b>เลือกแอปที่จะใช้เชื่อม</b> <span class="fbc-sub">เลือกแอปของ Business ที่เฟสนั้นอยู่ (เฟสต้องเป็นแอดมิน/นักพัฒนา/ผู้ทดสอบของแอปนั้น) · Chrome ต้องล็อกอินเฟสที่จะเชื่อมอยู่</span><div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px">' + S.apps.map(function (a) { return '<button class="fbc-btn" onclick="fbConnectV2.connect(this,\'' + esc(a.key) + '\')">แอป ' + esc(a.label) + '</button>'; }).join('') + '</div></div>';
    if (S.msg) h += '<div class="fbc-note ok">' + esc(S.msg) + '</div>';
    if (S.err) h += '<div class="fbc-note bad">' + esc(S.err) + '</div>';
    if (S.list === null || S.busy && !S.list) h += '<div class="fbc-card">กำลังโหลด…</div>';
    else if (!S.list.length) h += '<div class="fbc-card fbc-empty">ยังไม่มีเฟสที่เชื่อม — กด <b>+ เชื่อมเฟส</b> แล้วล็อกอิน Facebook ในหน้าที่เปิดขึ้นมา<br><span class="fbc-sub">ช่วงทดสอบ: เฟสต้องเป็นแอดมิน/นักพัฒนา/ผู้ทดสอบของแอปที่เลือกก่อน</span></div>';
    else {
      h += '<div class="fbc-card"><table class="fbc-t"><thead><tr><th>เฟส</th><th>เชื่อมโดย</th><th>วันหมดอายุ</th><th>สิทธิ์</th><th class="n">เพจที่ยิงได้</th><th class="n">บัญชีโฆษณา</th><th></th></tr></thead><tbody>';
      S.list.forEach(function (x) {
        var miss = NEED.filter(function (p) { return (x.scopes || []).indexOf(p) < 0; });
        var pg = (x.pages || []).filter(function (p) { return p.ads; }).length;
        var op = !!S.open[x.id];
        h += '<tr><td><b>' + esc(x.name) + '</b><div class="fbc-sub">ID ' + esc(x.id) + '</div><div class="fbc-sub">ผ่านแอป ' + esc(appLabel(x.app)) + '</div></td><td>' + esc(x.by || '–') + '<div class="fbc-sub">' + thd(x.at) + '</div></td><td>' + expCell(x) + '</td>' +
          '<td>' + (miss.length ? '<span class="fbc-pill warn">ขาด ' + miss.length + '</span><div class="fbc-sub">' + esc(miss.join(', ')) + '</div>' : '<span class="fbc-pill ok">ครบ</span>') + '</td>' +
          '<td class="n">' + pg + ' / ' + (x.pages || []).length + '</td><td class="n">' + (x.adaccounts || []).length + '</td>' +
          '<td class="fbc-act"><button onclick="fbConnectV2.toggle(\'' + esc(x.id) + '\')">' + (op ? 'ซ่อน' : 'ดูเพจ/บัญชี') + '</button><button onclick="fbConnectV2.refresh(\'' + esc(x.id) + '\',this)">ตรวจใหม่</button><button onclick="fbConnectV2.connect(this,\'' + esc(x.app || '') + '\')">เชื่อมใหม่</button><button class="del" onclick="fbConnectV2.remove(\'' + esc(x.id) + '\',\'' + esc(String(x.name).replace(/'/g, '')) + '\')">ยกเลิก</button></td></tr>';
        if (op) {
          h += '<tr class="fbc-det"><td colspan="7"><div class="fbc-cols"><div><h3>เพจ (' + (x.pages || []).length + ')</h3>' + ((x.pages || []).map(function (p) { return '<div>' + (p.ads ? '✅' : '⛔') + ' ' + esc(p.name) + ' <span class="fbc-sub">' + esc(p.id) + '</span></div>'; }).join('') || '<div class="fbc-sub">ไม่มี</div>') + '<div class="fbc-sub" style="margin-top:6px">✅ = ลงโฆษณาได้ · ⛔ = ไม่มีสิทธิ์ลงโฆษณา</div></div>' +
            '<div><h3>บัญชีโฆษณา (' + (x.adaccounts || []).length + ')</h3>' + ((x.adaccounts || []).map(function (a) { return '<div>' + (a.st === 1 ? '🟢' : '🔴') + ' ' + esc(a.name) + ' <span class="fbc-sub">' + esc(a.id) + '</span></div>'; }).join('') || '<div class="fbc-sub">ไม่มี</div>') + '</div></div></td></tr>';
        }
      });
      h += '</tbody></table></div>';
    }
    h += '<div class="fbc-foot">ยกเลิกได้ 2 ทาง: กด "ยกเลิก" ที่นี่ หรือเจ้าของเฟสไปที่ Facebook → การตั้งค่า → แอปและเว็บไซต์ → ลบแอป · เปลี่ยนรหัสผ่านเฟส = token ใช้ไม่ได้ทันที (ต้องเชื่อมใหม่)</div></div>';
    el.innerHTML = h;
  }
  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (v) { v.style.display = 'none'; });
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('fbcView'); if (v) v.style.display = '';
    var it = el || document.getElementById('sb-fbconnect'); if (it) it.classList.add('active');
    window.scrollTo(0, 0); render(); load();
  }
  window.fbConnectV2 = { open: open, connect: connect, refresh: refresh, remove: remove, toggle: function (id) { S.open[id] = !S.open[id]; render(); } };
  function install() {
    var anchor = document.getElementById('sb-usermgmt');
    var wrap = document.querySelector('.content-wrap');
    if (!anchor || !wrap) { if ((install.n = (install.n || 0) + 1) < 40) setTimeout(install, 500); return; }
    if (document.getElementById('sb-fbconnect')) return;
    var item = document.createElement('div'); item.className = 'sb-item'; item.id = 'sb-fbconnect';
    item.innerHTML = '<span class="sb-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></span><span>เชื่อมเฟสบุ๊ค</span>';
    item.onclick = function () { open(item); };
    anchor.parentNode.insertBefore(item, anchor);
    var fixN = 0, fixT = setInterval(function () { var u = document.getElementById('sb-usermgmt'); if (u && item.parentNode !== u.parentNode) { var og = item.closest('.v2nav-group'); u.parentNode.insertBefore(item, u); if (og && !og.querySelector('.sb-item')) og.style.display = 'none'; } if (++fixN > 20) clearInterval(fixT); }, 1000);
    var view = document.createElement('div'); view.id = 'fbcView'; view.style.display = 'none'; view.innerHTML = '<div id="fbcInner"></div>';
    wrap.appendChild(view);
    document.addEventListener('click', function (e) { var it = e.target.closest && e.target.closest('.sb-item'); if (it && it.id !== 'sb-fbconnect') { var v = document.getElementById('fbcView'); if (v) v.style.display = 'none'; } }, true);
    var m = /^#fbconnect=(ok|err)(?:&(n|m)=([^&]*))?/.exec(location.hash || '');
    if (m) {
      var t = ''; try { t = decodeURIComponent(m[3] || ''); } catch (e) { t = m[3] || ''; }
      if (m[1] === 'ok') S.msg = 'เชื่อมเฟส "' + t + '" สำเร็จ'; else S.err = 'เชื่อมไม่สำเร็จ: ' + t;
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      setTimeout(function () { open(item); }, 800);
    }
  }
  var css = document.createElement('style');
  css.textContent = [
    '.fbc-wrap{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A;background:#F5F6FA;padding:24px 28px 64px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:14px}',
    '.fbc-wrap *{box-sizing:border-box}.fbc-wrap h1{margin:0;font-size:26px;font-weight:700}.fbc-wrap h3{margin:0 0 6px;font-size:14px}',
    '.fbc-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px}.fbc-hsub{font-size:13px;color:#475569;margin-top:4px;max-width:760px}',
    '.fbc-btn{background:#1877F2;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit}.fbc-btn:disabled{opacity:.6}',
    '.fbc-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:14px 16px;overflow-x:auto}.fbc-empty{text-align:center;padding:36px 16px;color:#334155}',
    '.fbc-note{border-radius:10px;padding:10px 14px;font-size:14px}.fbc-note.ok{background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0}.fbc-note.bad{background:#FEF2F2;color:#991B1B;border:1px solid #FECACA}',
    '.fbc-t{width:100%;border-collapse:collapse;font-size:13.5px;min-width:760px}.fbc-t th{text-align:left;font-size:12px;color:#64748B;font-weight:600;padding:8px;border-bottom:1px solid #E5E7EB}.fbc-t td{padding:10px 8px;border-bottom:1px solid #F1F5F9;vertical-align:top}.fbc-t .n{text-align:right}',
    '.fbc-sub{font-size:11.5px;color:#64748B;margin-top:2px}.fbc-pill{display:inline-block;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700}.fbc-pill.ok{background:#DCFCE7;color:#166534}.fbc-pill.warn{background:#FEF3C7;color:#92400E}.fbc-pill.bad{background:#FEE2E2;color:#991B1B}',
    '.fbc-act{white-space:nowrap}.fbc-act button{font-family:inherit;font-size:12px;border:1px solid #CBD5E1;background:#fff;border-radius:8px;padding:4px 9px;margin:0 0 4px 4px;cursor:pointer}.fbc-act button.del{color:#B91C1C;border-color:#FCA5A5}',
    '.fbc-det td{background:#F8FAFC}.fbc-cols{display:grid;grid-template-columns:1fr 1fr;gap:18px;font-size:13px}@media(max-width:720px){.fbc-cols{grid-template-columns:1fr}.fbc-wrap{padding:16px}}',
    '.fbc-foot{font-size:12px;color:#64748B}'
  ].join('\n');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
