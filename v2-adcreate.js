/* v2-adcreate.js — สร้างโฆษณาใหม่ด้วยเฟสที่เชื่อม · Claude 30 พ.ย. 2569
   - แหล่งโฆษณา: โพสต์เดิมบนเพจ / อัปคลิปใหม่ / อัปรูปใหม่ (โพสต์ที่ไม่ขึ้นหน้าเพจ)
   - แบบ: สนทนา / การซื้อ / ทั้งสอง (Engagement → Messenger · ต่างกันแค่ optimization_goal)
   - สร้างผ่าน Worker /_fb/graph + /_fb/upload (token เฟสไม่เคยมาที่หน้าเว็บ) · ค่าเริ่มต้น = ปิดไว้ก่อน */
(function () {
  if (window.adCreateV2) return;
  var API = 'https://richbiotech-fb-proxy.ads02.workers.dev/_fb/';
  var GOAL = { conv: 'CONVERSATIONS', buy: 'MESSAGING_PURCHASE_CONVERSION' };
  var CTA = { type: 'MESSAGE_PAGE', value: { app_destination: 'MESSENGER' } };
  var S = { list: null, err: '', fb: '', page: '', act: '', src: 'post', post: '', file: null, msg: '', head: '', mode: 'buy', n: 2, budget: 200, when: 'now', status: 'PAUSED', tpl: '', tpls: null, tplsFor: '', ageMin: 25, ageMax: 65, gender: '', base: '', log: [], busy: false, done: false };
  try { var sv = JSON.parse(localStorage.getItem('acPrefs') || '{}'); ['fb', 'page', 'mode', 'n', 'budget', 'status', 'when'].forEach(function (k) { if (sv[k] != null) S[k] = sv[k]; }); } catch (e) {}
  function savePrefs() { try { localStorage.setItem('acPrefs', JSON.stringify({ fb: S.fb, page: S.page, mode: S.mode, n: S.n, budget: S.budget, status: S.status, when: S.when })); } catch (e) {} }
  function tok() { try { return localStorage.getItem('rb_auth_token'); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function normN(s) { return String(s || '').replace(/[\s_\-.]/g, '').toLowerCase(); }
  function ymd(off) { var d = new Date(); d.setDate(d.getDate() + (off || 0)); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function beDate(off) { var d = new Date(); d.setDate(d.getDate() + (off || 0)); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + String(d.getFullYear() + 543).slice(-2); }
  function post(p, body) { body = body || {}; body.token = tok(); return fetch(API + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); }
  function errMsg(j) { var e = j && j.error; if (!e) return ''; return e.error_user_msg || e.error_user_title || e.message || 'ผิดพลาด'; }
  function isRate(e) { var c = +(e && e.code); return [4, 17, 32, 613].indexOf(c) >= 0 || (c >= 80000 && c <= 80014) || /กระตุ้นมากเกินไป|too many|rate limit|request limit/i.test((e && (e.message + ' ' + (e.error_user_msg || ''))) || ''); }
  async function G(method, path, body) {
    for (var a = 0; ; a++) {
      var j = await post('graph', { id: S.fb, method: method, path: path, body: body });
      if (j && j.error) {
        if (isRate(j.error) && a < 3 && S.busy) { var w = [45, 90, 180][a]; S.log.push({ t: 'Facebook จำกัดความถี่การเรียกของบัญชีนี้ — รอ ' + w + ' วิแล้วลองใหม่ (' + (a + 1) + '/3)', c: '' }); render(); await sleep(w * 1000); continue; }
        if (isRate(j.error)) throw new Error('Facebook จำกัดความถี่ของบัญชีนี้ชั่วคราว — รอ 10–15 นาทีแล้วกดสร้างอีกครั้ง (ระบบจำคลิปและครีเอทีฟไว้ ไม่ต้องอัปใหม่)');
        throw new Error(errMsg(j));
      }
      return j;
    }
  }
  async function UP(path, fields) { var fd = new FormData(); fd.append('token', tok()); fd.append('id', S.fb); fd.append('path', path); Object.keys(fields).forEach(function (k) { var v = fields[k]; if (Array.isArray(v)) fd.append(k, v[0], v[1]); else fd.append(k, v); }); var r = await fetch(API + 'upload', { method: 'POST', body: fd }); var j; try { j = await r.json(); } catch (e) { throw new Error('อัปโหลดไม่สำเร็จ (HTTP ' + r.status + ')'); } if (j && j.error) throw new Error(errMsg(j)); return j; }

  /* ── ข้อมูลแดชบอร์ด: ชื่อบัญชี/สินค้า/เพจ ── */
  function dashAcc() { var A = {}, mv = window._fbAcctMoveMap || {}; (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { (pg.accounts || []).forEach(function (ac) { var m = mv[ac.displayName]; (ac.adAccounts || []).forEach(function (a) { A[a] = { prod: (m && m.product) || p.product, page: (m && m.page) || pg.name }; }); }); }); }); return A; }
  function nameById() { var o = {}; (window.FB_ACCOUNTS_META || []).forEach(function (m) { o[m.id] = m.name; }); return o; }
  function spendY(name) { var y = ymd(-1), s = 0; ((window.fbDataMap || {})[name] || []).forEach(function (r) { if (r.date === y) s += +r.spend || 0; }); return s; }
  function curFb() { return (S.list || []).filter(function (x) { return x.id === S.fb; })[0]; }
  function curPage() { var f = curFb(); return f ? (f.pages || []).filter(function (p) { return p.id === S.page; })[0] : null; }
  function accOptions() {
    var f = curFb(); if (!f) return [];
    var A = dashAcc(), NB = nameById(), pg = curPage(), pk = pg ? normN(pg.name) : '';
    var nameMap = {}; Object.keys(A).forEach(function (n) { nameMap[normN(n)] = n; });
    return (f.adaccounts || []).map(function (a) {
      var dn = NB[a.id] || nameMap[normN(a.name)] || nameMap[normN(a.name).replace('biz', '')] || '';
      var info = dn ? A[dn] : null, k = info ? normN(info.page) : '';
      var same = !!(pk && k && (k === pk || (k.length > 5 && pk.indexOf(k) >= 0) || (pk.length > 5 && k.indexOf(pk) >= 0)));
      return { id: a.id, fbName: a.name, dn: dn, prod: info ? info.prod : '', dpage: info ? info.page : '', same: same, on: a.st === 1, sp: dn ? spendY(dn) : 0 };
    }).filter(function (o) { return o.on; }).sort(function (x, y) { return (y.same - x.same) || (y.sp - x.sp) || String(x.dn || x.fbName).localeCompare(String(y.dn || y.fbName)); });
  }
  function modeKeys() { return S.mode === 'both' ? ['conv', 'buy'] : [S.mode]; }
  function swapGoal(base, k) { if (k === 'conv') { return /การซื้อ/.test(base) ? base.replace(/การซื้อ/g, 'สนทนา') : (/สนทนา/.test(base) ? base : base + ' สนทนา'); } return /สนทนา/.test(base) ? base.replace(/สนทนา/g, 'การซื้อ') : (/การซื้อ/.test(base) ? base : base + ' การซื้อ'); }
  function postNum() { if (S.pid) return S.pid; if (S.src === 'post' && curPage()) { var st = parsePost(S.post, curPage().id); if (st) return st.split('_')[1]; } return S.busy ? '' : '[เลขโพสต์]'; }
  function withId(s, pid) { if (!pid || s.indexOf(pid) >= 0) return s; var m = /(สนทนา|การซื้อ)(?!.*(สนทนา|การซื้อ))/.exec(s); return m ? s.slice(0, m.index) + pid + ' ' + s.slice(m.index) : s + ' ' + pid; }
  /* เลขลำดับต่อจากโพสต์เดิม: นับจากแคมเปญในบัญชีที่ชื่อมีเลขโพสต์นี้ + ที่เพิ่งสร้างในหน้านี้ */
  try { S.seq = JSON.parse(localStorage.getItem('acSeq') || '{}'); } catch (e) { S.seq = {}; }
  S.cnt = {};
  function startNo() { var pid = postNum(); if (!pid || pid.charAt(0) === '[') return 1; return Math.max((S.seq || {})[pid] || 0, S.cnt[S.act + '|' + pid] || 0) + 1; }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function loadCount() {
    var pid = postNum(); if (!S.act || !pid || pid.charAt(0) === '[') return; var key = S.act + '|' + pid; if (S.cnt[key] != null) return; S.cnt[key] = 0;
    G('GET', S.act + '/campaigns?fields=name&limit=200&filtering=' + encodeURIComponent(JSON.stringify([{ field: 'name', operator: 'CONTAIN', value: pid }]))).then(function (j) {
      var mx = 0; (j.data || []).forEach(function (c) { var m = /^\(?\(?0*(\d+)\.\)/.exec(c.name); mx = Math.max(mx, m ? +m[1] : 1); }); mx = Math.max(mx, (j.data || []).length);
      S.cnt[key] = mx; if (mx) render();
    }).catch(function () {});
  }
  function plan() { var out = [], no = startNo() - 1, b = (S.base || '').trim() || 'โฆษณาใหม่', tail = ' (ระบบ)', pid = postNum(); modeKeys().forEach(function (k) { for (var i = 1; i <= S.n; i++) { no++; out.push({ name: ('(' + pad(no) + '.) ' + withId(swapGoal(b, k), pid) + tail).trim(), goal: GOAL[k] }); } }); return out; }
  function parsePost(v, pageId) {
    v = String(v || '').trim(); if (!v) return null;
    if (/^\d+_\d+$/.test(v)) return v;
    if (/^\d+$/.test(v)) return pageId + '_' + v;
    var m = /(?:story_fbid|fbid)=(\d+)/.exec(v) || /\/(?:posts|videos|reel|permalink|photos)\/(?:[^\/?#]*\/)?(\d{6,})/.exec(v) || /\/(\d{10,})\/?(?:[?#]|$)/.exec(v);
    return m ? pageId + '_' + m[1] : null;
  }

  /* ── โหลด ── */
  function load() {
    post('list').then(function (j) {
      if (j.error) { S.err = j.error === 'auth' ? 'กรุณาล็อกอินแดชบอร์ดใหม่' : j.error; S.list = []; render(); return; }
      S.list = j.list || [];
      if (!curFb() && S.list.length) S.fb = S.list[0].id;
      if (!curPage()) { var f = curFb(); var pg = f ? (f.pages || []).filter(function (p) { return p.ads; })[0] : null; S.page = pg ? pg.id : ''; }
      pickAct(); render();
    }).catch(function () { S.err = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'; S.list = []; render(); });
  }
  function pickAct() { var o = accOptions(); if (!o.some(function (a) { return a.id === S.act; })) S.act = o.length ? o[0].id : ''; loadTpls(); }
  /* โหลดกลุ่มเป้าหมายต้นแบบไว้ก่อนกดสร้าง → ตอนสร้างเรียก Facebook น้อยลง (บัญชีที่ไม่มีแอดวิ่งได้โควตาน้อย) */
  function preTpl() { if (!S.tpl) return; S.tplCache = S.tplCache || {}; if (S.tplCache[S.tpl]) return; var id = S.tpl; G('GET', id + '/adsets?fields=targeting,attribution_spec,regional_regulated_categories,regional_regulation_identities&limit=1').then(function (j) { S.tplCache[id] = j; }).catch(function () {}); }
  function loadTpls() {
    if (!S.act || S.tplsFor === S.fb + S.act) return;
    S.tplsFor = S.fb + S.act; S.tpls = null; S.tpl = '';
    G('GET', S.act + '/campaigns?fields=name&effective_status=["ACTIVE"]&limit=100').then(function (j) {
      S.tpls = (j.data || []).map(function (c) { return { id: c.id, name: c.name }; });
      var pg = curPage(), best = S.tpls.filter(function (c) { return /การซื้อ/.test(c.name); })[0] || S.tpls[0];
      S.tpl = best ? best.id : ''; render(); preTpl();
    }).catch(function (e) { S.tpls = []; S.tplErr = e.message; render(); });
  }

  /* ── สร้าง ── */
  function log(t, cls) { S.log.push({ t: t, c: cls || '' }); render(); }
  async function uploadVideo(file) {
    var st = await UP(S.act + '/advideos', { upload_phase: 'start', file_size: String(file.size) });
    var sid = st.upload_session_id, vid = st.video_id, a = +st.start_offset, b = +st.end_offset, tries = 0;
    while (a < b) {
      try { var tr = await UP(S.act + '/advideos', { upload_phase: 'transfer', upload_session_id: sid, start_offset: String(a), video_file_chunk: [file.slice(a, b), 'chunk'] }); a = +tr.start_offset; b = +tr.end_offset; tries = 0; S.log[S.log.length - 1].t = 'อัปคลิป ' + Math.min(100, Math.round(a / file.size * 100)) + '%'; render(); }
      catch (e) { if (++tries > 3) throw e; await sleep(2000); }
    }
    await UP(S.act + '/advideos', { upload_phase: 'finish', upload_session_id: sid, title: (S.base || file.name).slice(0, 90) });
    return vid;
  }
  async function waitVideo(vid) {
    for (var i = 0; i < 45; i++) {
      var j = await G('GET', vid + '?fields=status,thumbnails{uri,is_preferred}');
      var vs = j.status && j.status.video_status;
      if (vs === 'error') throw new Error('Facebook ประมวลผลคลิปไม่ผ่าน');
      var th = (j.thumbnails && j.thumbnails.data) || [], pref = th.filter(function (x) { return x.is_preferred; })[0] || th[0];
      if (vs === 'ready' && pref) return pref.uri;
      S.log[S.log.length - 1].t = 'รอ Facebook ประมวลผลคลิป… ' + (i * 8) + ' วิ' + (j.status && j.status.processing_progress ? ' (' + j.status.processing_progress + '%)' : ''); render();
      await sleep(8000);
    }
    throw new Error('รอประมวลผลคลิปนานเกิน 6 นาที — ลองกดสร้างใหม่อีกครั้ง (คลิปอัปแล้ว)');
  }
  async function run() {
    if (S.busy || S.done) return;
    var f = curFb(), pg = curPage(), pl = plan();
    if (!f || !pg || !S.act) { toast('เลือกเฟส เพจ และบัญชีก่อน'); return; }
    if (!(S.budget >= 100)) { toast('งบต่อตัวต้องอย่างน้อย 100'); return; }
    if (S.src === 'post' && !parsePost(S.post, pg.id)) { toast('ใส่ลิงก์โพสต์หรือเลขโพสต์ที่เป็นตัวเลข'); return; }
    if (S.src !== 'post' && !S.file && !(S.src === 'video' && S.vidId)) { toast('เลือกไฟล์คลิปหรือรูปก่อน'); return; }
    if (S.src !== 'post' && !S.msg.trim()) { toast('ใส่แคปชันโฆษณาก่อน'); return; }
    if (!confirm('สร้าง ' + pl.length + ' แคมเปญ ในบัญชี ' + (accLabel(S.act)) + '\nเพจ ' + pg.name + ' · งบตลอดชีพตัวละ ฿' + fmt(S.budget) + ' · ' + (S.status === 'ACTIVE' ? 'เปิดวิ่งทันที' : 'ปิดไว้ก่อน') + '\nยืนยัน?')) return;
    S.busy = true; S.log = []; S.pid = ''; S.lastStory = ''; S.objs = []; render();
    var created = [];
    try {
      var off = S.when === 'tomorrow' ? 1 : 0, end = new Date(), start = null; end.setDate(end.getDate() + off); end.setHours(23, 59, 0, 0);
      if (off) { start = new Date(); start.setDate(start.getDate() + 1); start.setHours(0, 0, 0, 0); }
      /* 1) ครีเอทีฟ */
      var creative;
      if (S.src === 'post') {
        var story = parsePost(S.post, pg.id); log('ใช้โพสต์ ' + story);
        creative = { name: pl[0].name, object_story_id: story };
      } else if (S.src === 'video') {
        var vkey = S.vidId ? 'id:' + S.vidId : S.act + '|' + S.file.name + '|' + S.file.size, vid;
        if (S.vidId) { vid = S.vidId; log('ใช้คลิปที่อัปไว้แล้ว (video ' + vid + ') — ไม่ต้องอัปใหม่', 'ok'); }
        else if (S.vidCache && S.vidCache.key === vkey) { vid = S.vidCache.id; log('ใช้คลิปที่อัปไว้แล้ว (video ' + vid + ') — ไม่ต้องอัปซ้ำ', 'ok'); }
        else { log('อัปคลิป 0%'); vid = await uploadVideo(S.file); S.vidCache = { key: vkey, id: vid }; log('อัปคลิปเสร็จ (video ' + vid + ')', 'ok'); }
        log('รอ Facebook ประมวลผลคลิป…'); var thumb = await waitVideo(vid); log('คลิปพร้อมใช้', 'ok');
        var vd = { video_id: vid, message: S.msg, image_url: thumb, call_to_action: CTA }; if (S.head.trim()) vd.title = S.head.trim();
        creative = { name: pl[0].name, object_story_spec: { page_id: pg.id, video_data: vd } };
      } else {
        log('อัปรูป…'); var im = await UP(S.act + '/adimages', { filename: [S.file, S.file.name || 'image.jpg'] }); var k0 = Object.keys(im.images || {})[0], hash = k0 && im.images[k0].hash; if (!hash) throw new Error('อัปรูปไม่สำเร็จ');
        log('อัปรูปเสร็จ', 'ok');
        var ld = { message: S.msg, image_hash: hash, link: 'https://fb.com/messenger_doc/', call_to_action: CTA }; if (S.head.trim()) ld.name = S.head.trim();
        creative = { name: pl[0].name, object_story_spec: { page_id: pg.id, link_data: ld } };
      }
      var ckey = S.act + '|' + pg.id + '|' + JSON.stringify(creative.object_story_spec || creative.object_story_id), cr;
      if (S.crCache && S.crCache.key === ckey) { cr = { id: S.crCache.id }; log('ใช้ครีเอทีฟที่สร้างไว้แล้ว (' + cr.id + ')', 'ok'); }
      else { log('สร้างครีเอทีฟ…'); try { cr = await G('POST', S.act + '/adcreatives', creative); S.crCache = { key: ckey, id: cr.id }; } catch (e) { var dev = /โหมดพัฒนา|development mode/i.test(e.message); throw new Error(dev ? 'แอปของเฟสนี้ยังอยู่ในโหมดพัฒนา — Facebook ไม่ให้สร้างโฆษณาจากคลิป/รูปใหม่จนกว่าจะเปิดแอปเป็นสาธารณะ (Live) · ใช้ "โพสต์เดิม" ได้ตามปกติ · ยังไม่ได้สร้างแคมเปญใด ๆ' : 'สร้างครีเอทีฟไม่ได้: ' + e.message + ' · ยังไม่ได้สร้างแคมเปญใด ๆ'); }
      S.log[S.log.length - 1] = { t: 'ครีเอทีฟพร้อม (' + cr.id + ')', c: 'ok' }; render(); }
      /* เลขโพสต์ของโฆษณา → ใส่ในชื่อแคมเปญ + ใช้รุมยิงต่อ */
      if (S.src !== 'post') { for (var tr = 0; tr < 6 && !S.pid; tr++) { if (tr) { log('รอ Facebook สร้างโพสต์ของคลิป/รูป… (' + tr + '/5)'); await sleep(5000); } try { var cs0 = await G('GET', cr.id + '?fields=effective_object_story_id,object_story_id'); S.lastStory = cs0.effective_object_story_id || cs0.object_story_id || ''; S.pid = S.lastStory.split('_')[1] || ''; } catch (e) {} } }
      else { S.lastStory = parsePost(S.post, pg.id) || ''; S.pid = S.lastStory.split('_')[1] || ''; }
      pl = plan(); if (S.pid) log('เลขโพสต์ ' + S.pid + ' (ใส่ในชื่อแคมเปญแล้ว)', 'ok');
      /* 2) กลุ่มเป้าหมาย + ผู้ลงโฆษณาที่ยืนยันแล้ว (ข้อบังคับไทย) */
      var tg = null, reg = null, attr = null;
      if (S.tpl) { var ts = (S.tplCache || {})[S.tpl] || await G('GET', S.tpl + '/adsets?fields=targeting,attribution_spec,regional_regulated_categories,regional_regulation_identities&limit=1'); var t0 = (ts.data || [])[0]; if (t0) { tg = t0.targeting; attr = t0.attribution_spec; if (t0.regional_regulated_categories) reg = t0; } }
      if (!tg) { tg = { geo_locations: { countries: ['TH'] }, age_min: +S.ageMin || 20, age_max: +S.ageMax || 65 }; if (S.gender) tg.genders = [+S.gender]; }
      /* Facebook บังคับระบุ Advantage+ audience (เปิด/ปิด) · ไม่มีในต้นแบบ → 0 = ใช้กลุ่มเป้าหมายตามที่ตั้งเป๊ะ ๆ */
      if (!tg.targeting_automation || tg.targeting_automation.advantage_audience == null) { tg = Object.assign({}, tg, { targeting_automation: Object.assign({}, tg.targeting_automation || {}, { advantage_audience: 0 }) }); }
      if (!reg) { try { var rr = await G('GET', S.act + '/adsets?fields=regional_regulated_categories,regional_regulation_identities&limit=15'); reg = (rr.data || []).filter(function (x) { return x.regional_regulated_categories && x.regional_regulation_identities; })[0] || null; } catch (e) {} }
      if (!reg) {
        /* บัญชีนี้ยังไม่เคยมีชุดโฆษณาที่ระบุผู้ลงโฆษณา → ใช้ผู้ลงโฆษณาที่ยืนยันแล้วจากบัญชีอื่นของเฟสนี้ (บัญชีที่ผูกเพจเดียวกันก่อน) */
        log('บัญชีนี้ยังไม่มีผู้ลงโฆษณาที่ยืนยันแล้ว — หาจากบัญชีอื่นของเฟสนี้…');
        var cnt = {}, cand = accOptions().filter(function (a) { return a.id !== S.act; }).slice(0, 4);
        for (var q = 0; q < cand.length; q++) { try { var r2 = await G('GET', cand[q].id + '/adsets?fields=regional_regulated_categories,regional_regulation_identities&limit=25'); (r2.data || []).forEach(function (x) { if (x.regional_regulated_categories && x.regional_regulation_identities) { var kk = JSON.stringify(x.regional_regulation_identities); cnt[kk] = cnt[kk] || { n: 0, x: x, from: cand[q].dn || cand[q].fbName }; cnt[kk].n += cand[q].same ? 3 : 1; } }); } catch (e) {} }
        var bestK = Object.keys(cnt).sort(function (a, b) { return cnt[b].n - cnt[a].n; })[0];
        if (bestK) { reg = cnt[bestK].x; S.log[S.log.length - 1] = { t: 'ใช้ผู้ลงโฆษณาที่ยืนยันแล้ว ID ' + (reg.regional_regulation_identities.universal_beneficiary || '') + ' (จากบัญชี ' + cnt[bestK].from + ')', c: 'ok' }; render(); }
        else { S.log[S.log.length - 1] = { t: 'ไม่พบผู้ลงโฆษณาที่ยืนยันแล้วในบัญชีของเฟสนี้ — ต้องยืนยันผู้ลงโฆษณาใน Ads Manager ของบัญชีนี้ก่อน', c: 'bad' }; render(); }
      }
      /* 3) แคมเปญ → ชุดโฆษณา → โฆษณา */
      for (var i = 0; i < pl.length; i++) {
        var p = pl[i], cid = null;
        try {
          var cc = await G('POST', S.act + '/campaigns', { name: p.name, objective: 'OUTCOME_ENGAGEMENT', special_ad_categories: [], buying_type: 'AUCTION', is_adset_budget_sharing_enabled: false, status: S.status }); cid = cc.id;
          var body = { name: p.name, campaign_id: cid, optimization_goal: p.goal, billing_event: 'IMPRESSIONS', bid_strategy: 'LOWEST_COST_WITHOUT_CAP', destination_type: 'MESSENGER', promoted_object: { page_id: pg.id }, targeting: tg, lifetime_budget: Math.round(S.budget * 100), end_time: Math.floor(end.getTime() / 1000), status: S.status };
          if (start) body.start_time = Math.floor(start.getTime() / 1000);
          if (attr) body.attribution_spec = (p.goal === 'CONVERSATIONS') ? [{ event_type: 'CLICK_THROUGH', window_days: 1 }] : attr; /* 8 ธ.ค. สนทนา รองรับแค่คลิก 1 วัน */
          if (reg) { body.regional_regulated_categories = reg.regional_regulated_categories; body.regional_regulation_identities = reg.regional_regulation_identities; }
          var as; try { as = await G('POST', S.act + '/adsets', body); } catch (eA) { if (!/attribution|ระบุที่มา/i.test(String(eA && eA.message || eA))) throw eA; log('ปรับช่วงการระบุที่มาเป็นคลิก 1 วัน แล้วลองใหม่'); body.attribution_spec = [{ event_type: 'CLICK_THROUGH', window_days: 1 }]; as = await G('POST', S.act + '/adsets', body); }
          var ad0 = await G('POST', S.act + '/ads', { name: p.name, adset_id: as.id, creative: { creative_id: cr.id }, status: S.status });
          (S.objs = S.objs || []).push({ c: cid, s: as.id, a: ad0 && ad0.id, n: p.name });
          created.push(p.name); log('✓ ' + p.name, 'ok');
          if (S.pid) { var mm = /^\((\d+)\.\)/.exec(p.name); if (mm) { S.seq[S.pid] = Math.max(S.seq[S.pid] || 0, +mm[1]); try { localStorage.setItem('acSeq', JSON.stringify(S.seq)); } catch (e) {} } }
        } catch (e) {
          log('✗ ' + p.name + ' — ' + e.message, 'bad');
          if (cid) { try { await G('POST', cid, { status: 'DELETED' }); } catch (e2) {} }
          if (i === 0) break;
        }
      }
      /* 3.5) ถ้ายังไม่ได้เลขโพสต์ (คลิปยังประมวลผล) → รอแล้วเปลี่ยนชื่อแคมเปญที่สร้างให้มีเลขโพสต์ */
      if (!S.pid && S.src !== 'post' && created.length) {
        for (var tr2 = 0; tr2 < 6 && !S.pid; tr2++) { log('รอเลขโพสต์จาก Facebook เพื่อใส่ในชื่อ… (' + (tr2 + 1) + '/6)'); await sleep(10000); try { var cs1 = await G('GET', cr.id + '?fields=effective_object_story_id,object_story_id'); S.lastStory = cs1.effective_object_story_id || cs1.object_story_id || ''; S.pid = S.lastStory.split('_')[1] || ''; } catch (e) {} }
        if (S.pid) {
          for (var q = 0; q < (S.objs || []).length; q++) { var o = S.objs[q], nn = withId(o.n, S.pid); try { await G('POST', o.c, { name: nn }); if (o.s) await G('POST', o.s, { name: nn }); if (o.a) await G('POST', o.a, { name: nn }); var ci = created.indexOf(o.n); if (ci >= 0) created[ci] = nn; o.n = nn; var mq = /^\((\d+)\.\)/.exec(nn); if (mq) { S.seq[S.pid] = Math.max(S.seq[S.pid] || 0, +mq[1]); } } catch (e) { log('เปลี่ยนชื่อไม่สำเร็จ: ' + e.message, 'bad'); } }
          try { localStorage.setItem('acSeq', JSON.stringify(S.seq)); } catch (e) {}
          log('เลขโพสต์ ' + S.pid + ' (ใส่ในชื่อแคมเปญแล้ว)', 'ok');
        } else { log('Facebook ยังไม่ส่งเลขโพสต์ — ชื่อแคมเปญยังไม่มีเลขโพสต์ (เปลี่ยนเองใน Ads Manager ได้)', 'bad'); }
      }
      S.objs = [];
      /* 4) กรอกยอดเก่า/ยอดใหม่ ให้ตัวที่สร้าง */
      if (created.length && window._fbNotesSave) {
        var prev = window.fbAccount, prevChk = window._fbNotesSkipCheck, ao = accOptions().filter(function (a) { return a.id === S.act; })[0];
        try {
          window._fbNotesSkipCheck = true; window.fbAccount = (ao && ao.dn) || prev;
          for (var k = 0; k < created.length; k++) { await window._fbNotesSave(ymd(off), created[k], 'old', String(S.budget)); await sleep(400); await window._fbNotesSave(ymd(off), created[k], 'new', String(S.budget)); await sleep(400); }
          log('กรอกยอดเก่า/ยอดใหม่ ' + S.budget + ' ให้ ' + created.length + ' ตัวแล้ว', 'ok');
        } catch (e) { log('กรอกยอดเก่า/ยอดใหม่ไม่สำเร็จ — ให้กรอกเอง', 'bad'); }
        finally { window.fbAccount = prev; window._fbNotesSkipCheck = prevChk; }
      }
      log(created.length ? 'เสร็จ ' + created.length + '/' + pl.length + ' แคมเปญ' + (S.status === 'PAUSED' ? ' · ปิดไว้ก่อน — ไปตรวจแล้วกดเปิดใน Ads Manager' : ' · เปิดวิ่งแล้ว') : 'ไม่ได้สร้างแคมเปญ', created.length ? 'ok' : 'bad');
    } catch (e) { log('✗ ' + e.message, 'bad'); }
    S.busy = false; S.done = created.length > 0; render();
    if (!S.done && S.src === 'video' && S.vidCache) { S.log.push({ t: 'คลิปอยู่ในคลังวิดีโอของบัญชีแล้ว — กดสร้างอีกครั้งจะไม่อัปซ้ำ · หรือเลือกคลิปนี้เองใน Ads Manager ได้', c: '' }); render(); }
  }
  function toast(t) { if (window.showToast) { try { window.showToast(t); return; } catch (e) {} } alert(t); }
  function accLabel(id) { var a = accOptions().filter(function (x) { return x.id === id; })[0]; return a ? (a.dn || a.fbName) : id; }

  /* ── หน้าจอ ── */
  function sel(k, opts, cur, dis) { return '<select' + (dis ? ' disabled' : '') + ' onchange="adCreateV2.set(\'' + k + '\',this.value)">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + (o[2] ? ' disabled' : '') + (o[3] ? ' data-s="' + esc(String(o[3]).toLowerCase()) + '"' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
  /* 8 ธ.ค. — ช่องพิมพ์ค้นหาเหนือ dropdown (บัญชีโฆษณา / เพจ) */
  function selQ(k, opts, cur, dis) { window._acQ = window._acQ || {}; var qv = window._acQ[k] || '', q = qv.trim().toLowerCase(); var list = q ? opts.filter(function (o) { return String(o[0]) === String(cur) || (String(o[3] || '') + ' ' + o[1]).toLowerCase().indexOf(q) >= 0; }) : opts; return '<input class="ac-q" type="search" placeholder="🔎 พิมพ์ค้นหา · ชื่อบัญชี / ชื่อเจ้าของ / สินค้า / เลขบัญชี"' + (dis ? ' disabled' : '') + ' value="' + esc(qv) + '" oninput="adCreateV2._q(this,\'' + k + '\')" style="display:block;width:100%;box-sizing:border-box;margin:4px 0 6px;padding:7px 10px;border:1px solid #d0d7e2;border-radius:8px;font:inherit;font-weight:400">' + sel(k, list, cur, dis).replace('<select', '<select data-q="' + k + '"'); }
  function render() {
    var el = document.getElementById('acInner'); if (!el) return;
    var h = '<div class="ac-wrap"><div class="ac-head"><div><h1>สร้างโฆษณา</h1><div class="ac-sub">สร้างแคมเปญใหม่ด้วยเฟสที่เชื่อมไว้ · ใช้โพสต์เดิม หรืออัปคลิป/รูปใหม่ · แบบสนทนา / การซื้อ · ค่าเริ่มต้นสร้างแบบ <b>ปิดไว้ก่อน</b> ให้ตรวจใน Ads Manager แล้วค่อยเปิด</div></div></div>';
    if (S.err) h += '<div class="ac-note bad">' + esc(S.err) + '</div>';
    if (S.list === null) { el.innerHTML = h + '<div class="ac-card">กำลังโหลด…</div></div>'; return; }
    if (!S.list.length) { el.innerHTML = h + '<div class="ac-card">ยังไม่มีเฟสที่คุณใช้ได้ — ไปที่ <b>ตั้งค่า → เชื่อมเฟสบุ๊ค</b> ก่อน</div></div>'; return; }
    var f = curFb(), dis = S.busy || S.done, pages = f ? (f.pages || []).filter(function (p) { return p.ads; }) : [], accs = accOptions(), pl = plan();
    h += '<div class="ac-card"><div class="ac-g">';
    h += '<label>ยิงด้วย' + sel('fb', S.list.map(function (x) { return [x.id, 'เฟส ' + x.name]; }), S.fb, dis) + '</label>';
    h += '<label>เพจ (ที่เฟสนี้ลงโฆษณาได้)' + selQ('page', pages.map(function (p) { return [p.id, p.name, false, p.name + ' ' + p.id]; }), S.page, dis) + '</label>';
    h += '<label class="full">บัญชีโฆษณา' + selQ('act', accs.map(function (a) { return [a.id, (a.same ? '★ ' : '') + (a.dn || a.fbName) + (a.fbName && a.dn && a.fbName !== a.dn ? ' (' + a.fbName + ')' : '') + (a.prod ? ' · ' + a.prod : '') + (a.sp ? ' · ใช้ ฿' + fmt(a.sp) + ' เมื่อวาน' : ''), false, [a.dn, a.fbName, a.prod, a.id, String(a.id).replace('act_', '')].join(' ')]; }), S.act, dis) + '<span class="ac-hint">★ = บัญชีที่แดชบอร์ดผูกกับเพจนี้ · แสดงเฉพาะบัญชีที่เฟสนี้มีสิทธิ์และเปิดใช้งาน</span></label>';
    h += '</div></div>';
    h += '<div class="ac-card"><h3>โฆษณา</h3><div class="ac-tabs">' + [['post', 'ใช้โพสต์เดิม'], ['video', 'อัปคลิปใหม่'], ['image', 'อัปรูปใหม่']].map(function (o) { return '<button' + (dis ? ' disabled' : '') + ' class="' + (S.src === o[0] ? 'on' : '') + '" onclick="adCreateV2.set(\'src\',\'' + o[0] + '\')">' + o[1] + '</button>'; }).join('') + '</div><div class="ac-g">';
    if (S.src === 'post') {
      var ps = curPage() ? parsePost(S.post, curPage().id) : null;
      h += '<label class="full">ลิงก์โพสต์ หรือเลขโพสต์<input' + (dis ? ' disabled' : '') + ' value="' + esc(S.post) + '" placeholder="เช่น https://www.facebook.com/…/posts/122… หรือ 122101179657330415" oninput="adCreateV2.set(\'post\',this.value,1)"><span class="ac-hint">' + (S.post ? (ps ? 'จะใช้โพสต์ ' + esc(ps) : '<b style="color:#B91C1C">อ่านเลขโพสต์ไม่ได้</b> — ลิงก์แบบ pfbid ใช้ไม่ได้ ให้กด ⋯ ที่โพสต์ → คัดลอกลิงก์ หรือใช้เลขโพสต์จากชื่อแคมเปญเดิม') : 'โพสต์ต้องอยู่ในเพจที่เลือก') + '</span></label>';
    } else {
      h += '<div class="full ac-warn">⚠ อัปคลิป/รูปใหม่ใช้ได้เมื่อแอปของเฟส (Edwold Willcotts Token / NayTam) <b>เปิดเป็นสาธารณะ (Live)</b> แล้ว — ตอนนี้แอปยังอยู่โหมดพัฒนา Facebook จะไม่ให้สร้างโฆษณาจากไฟล์ใหม่ (อัปไฟล์ได้ แต่สร้างครีเอทีฟไม่ผ่าน)</div>';
      h += '<label class="full">' + (S.src === 'video' ? 'ไฟล์คลิป (mp4/mov)' : 'ไฟล์รูป (jpg/png)') + '<input type="file"' + (dis ? ' disabled' : '') + (S.file ? ' style="color:transparent"' : '') + ' title="เลือกไฟล์ใหม่" accept="' + (S.src === 'video' ? 'video/*' : 'image/*') + '" onchange="adCreateV2.file(this)"><span class="ac-hint">' + (S.file ? '<b style="color:#15803D">✓ เลือกไฟล์แล้ว:</b> ' + esc(S.file.name) + ' · ' + (S.file.size / 1048576).toFixed(1) + ' MB' + (S.src === 'video' && S.file.size > 200 * 1048576 ? ' · <b style="color:#B45309">ไฟล์ใหญ่ อัปนาน แนะนำย่อก่อน</b>' : '') : 'ยังไม่ได้เลือกไฟล์') + ' · โพสต์แบบไม่ขึ้นหน้าเพจ · ปุ่ม "ส่งข้อความ" ไป Messenger</span></label>';
      if (S.src === 'video') h += '<label class="full">หรือใช้คลิปที่อัปไว้แล้ว — ใส่ video ID (ไม่ต้องอัปใหม่ · เปลี่ยนแคปชันได้)<input' + (dis ? ' disabled' : '') + ' value="' + esc(S.vidId || '') + '" placeholder="เช่น 1949193833114137" oninput="adCreateV2.set(\'vidId\',this.value.replace(/\\D/g,\'\'),1)"><span class="ac-hint">' + (S.vidId ? '<b style="color:#15803D">✓ จะใช้ video ' + esc(S.vidId) + '</b> — ไม่ต้องเลือกไฟล์' : 'คลิปต้องอยู่ในบัญชีโฆษณาที่เลือก · ดู video ID ได้จากบันทึกตอนอัป') + '</span></label>';
      if (S.file && S.fileUrl) h += '<div class="full ac-pv">' + (S.src === 'video' ? '<video src="' + S.fileUrl + '" controls muted playsinline preload="metadata"></video>' : '<img src="' + S.fileUrl + '" alt="">') + '<div class="ac-hint">พรีวิวไฟล์ในเครื่อง · ระบบจะอัปขึ้น Facebook ตอนกด <b>สร้าง</b> (มีแถบ % ให้ดูด้านล่าง)</div></div>';
      h += '<label class="full">แคปชัน<textarea rows="5"' + (dis ? ' disabled' : '') + ' oninput="adCreateV2.set(\'msg\',this.value,1)" placeholder="ข้อความโฆษณา">' + esc(S.msg) + '</textarea></label>';
      h += '<label class="full">หัวข้อ (ไม่บังคับ)<input' + (dis ? ' disabled' : '') + ' value="' + esc(S.head) + '" oninput="adCreateV2.set(\'head\',this.value,1)"></label>';
    }
    h += '</div></div>';
    h += '<div class="ac-card"><h3>ตั้งค่า</h3><div class="ac-g">';
    h += '<label>แบบแคมเปญ' + sel('mode', [['buy', 'การซื้อ'], ['conv', 'สนทนา'], ['both', 'สนทนา + การซื้อ (อย่างละ ' + S.n + ' ตัว)']], S.mode, dis) + '</label>';
    h += '<label>จำนวนตัว' + sel('n', [1, 2, 3, 4, 5, 6].map(function (k) { return [k, k + ' ตัว']; }), S.n, dis) + '</label>';
    h += '<label>งบต่อตัว (บาท · งบตลอดชีพ)<input type="number" min="100" step="100"' + (dis ? ' disabled' : '') + ' value="' + esc(S.budget) + '" oninput="adCreateV2.set(\'budget\',+this.value,1)"></label>';
    h += '<label>เวลายิง' + sel('when', [['now', 'เริ่มทันที · จบ 23:59 วันนี้'], ['tomorrow', 'พรุ่งนี้ 00:00 – 23:59']], S.when, dis) + '</label>';
    h += '<label>หลังสร้างเสร็จ' + sel('status', [['PAUSED', 'ปิดไว้ก่อน (ไปกดเปิดเองใน Ads Manager)'], ['ACTIVE', 'เปิดวิ่งทันที']], S.status, dis) + '</label>';
    var tOpts = [['', 'ตั้งเอง (ไทยทั้งประเทศ)']]; (S.tpls || []).forEach(function (c) { tOpts.push([c.id, 'ก๊อปจาก: ' + c.name.slice(0, 70)]); });
    h += '<label>กลุ่มเป้าหมาย' + (S.tpls === null && S.act ? '<select disabled><option>กำลังโหลดแคมเปญในบัญชี…</option></select>' : sel('tpl', tOpts, S.tpl, dis)) + '</label>';
    if (!S.tpl) h += '<label>อายุ<span class="ac-row"><input type="number" min="18" max="65"' + (dis ? ' disabled' : '') + ' value="' + S.ageMin + '" oninput="adCreateV2.set(\'ageMin\',this.value,1)"> – <input type="number" min="18" max="65"' + (dis ? ' disabled' : '') + ' value="' + S.ageMax + '" oninput="adCreateV2.set(\'ageMax\',this.value,1)"></span></label><label>เพศ' + sel('gender', [['', 'ทุกเพศ'], ['1', 'ชาย'], ['2', 'หญิง']], S.gender, dis) + '</label>';
    h += '<label class="full">ชื่อแคมเปญ (ระบบเติมเลขนำหน้า + แบบ + (ระบบ) ให้)<input' + (dis ? ' disabled' : '') + ' value="' + esc(S.base) + '" placeholder="เช่น ผู้เชี่ยวชาญ (ดล) wild horse X Noedit" oninput="adCreateV2.set(\'base\',this.value,1)"></label>';
    h += '</div><div class="ac-prev"><div class="ac-hint">จะสร้าง ' + pl.length + ' แคมเปญ · งบรวม ฿' + fmt(pl.length * S.budget) + ' · ' + (S.status === 'ACTIVE' ? '<b style="color:#B91C1C">เริ่มใช้เงินทันที</b>' : 'ปิดไว้ก่อน') + '</div>' + pl.map(function (p) { return '<div>• ' + esc(p.name) + '</div>'; }).join('') + '</div>';
    if (S.log.length) h += '<div class="ac-log">' + S.log.map(function (l) { return '<div class="' + l.c + '">' + esc(l.t) + '</div>'; }).join('') + '</div>';
    h += '<div class="ac-foot">' + (S.done ? '<a class="ac-btn ghost" target="_blank" rel="noopener" href="https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=' + esc(String(S.act).replace('act_', '')) + '">เปิด Ads Manager</a>' + (S.lastStory ? '<button class="ac-btn ghost" onclick="adCreateV2.again()">รุมยิงโพสต์นี้ต่อ</button>' : '') + '<button class="ac-btn" onclick="adCreateV2.reset()">สร้างอีกชุด</button>' : '<button class="ac-btn"' + (S.busy ? ' disabled' : '') + ' onclick="adCreateV2.run()">' + (S.busy ? 'กำลังสร้าง…' : 'สร้าง ' + pl.length + ' แคมเปญ') + '</button>') + '</div></div>';
    h += '<div class="ac-foot-note">หมายเหตุ: ใช้ได้กับบัญชี/เพจที่เฟสมีสิทธิ์เท่านั้น · คลิปหรือข้อความที่อ้างผลเกินจริง (เช่น ไม่มีผลข้างเคียง, รับประกันขยาย) เสี่ยงโฆษณาถูกปฏิเสธหรือบัญชีถูกจำกัด — ตรวจก่อนเปิดวิ่งทุกครั้ง</div></div>';
    var ae = document.activeElement, fid = ae && ae.getAttribute && ae.getAttribute('oninput'), pos = ae && ae.selectionStart;
    el.innerHTML = h;
    if (fid) { var n2 = el.querySelector('[oninput="' + fid.replace(/"/g, '\\"') + '"]'); if (n2) { n2.focus(); try { n2.setSelectionRange(pos, pos); } catch (e) {} } }
  }
  function set(k, v, quiet) {
    if ((S.busy || S.done) && k !== 'post') return;
    if (k === 'n') v = +v;
    S[k] = v;
    if (k === 'fb') { S.page = ''; var f = curFb(); var pg = f ? (f.pages || []).filter(function (p) { return p.ads; })[0] : null; S.page = pg ? pg.id : ''; S.tplsFor = ''; pickAct(); }
    if (k === 'page') { S.tplsFor = ''; pickAct(); }
    if (k === 'act') { loadTpls(); }
    if (k === 'tpl') { preTpl(); }
    if (k === 'post' || k === 'act' || k === 'page' || k === 'src') { clearTimeout(set.lc); set.lc = setTimeout(loadCount, 600); }
    if (k === 'src') { S.file = null; S.fileUrl = ''; }
    savePrefs();
    if (quiet && (k === 'vidId' || k === 'post' || k === 'msg' || k === 'head' || k === 'base' || k === 'ageMin' || k === 'ageMax' || k === 'budget')) { clearTimeout(set.t); set.t = setTimeout(render, k === 'msg' ? 600 : 250); return; }
    render();
  }
  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (v) { v.style.display = 'none'; });
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('acView'); if (v) v.style.display = '';
    var it = el || document.getElementById('sb-adcreate'); if (it) it.classList.add('active');
    window.scrollTo(0, 0); render(); load();
  }
  window.adCreateV2 = { open: open, set: set, run: run, _q: function (inp, k) { window._acQ = window._acQ || {}; window._acQ[k] = inp.value; var q = (inp.value || '').trim().toLowerCase(); var s = inp.parentNode.querySelector('select[data-q="' + k + '"]'); if (!s) return; var n = 0; [].forEach.call(s.options, function (o) { var ok = !q || ((o.getAttribute('data-s') || '') + ' ' + o.text.toLowerCase()).indexOf(q) >= 0; o.hidden = !ok; if (ok) n++; }); s.size = q ? Math.min(8, Math.max(2, n)) : 0; }, file: function (inp) { if (S.fileUrl) { try { URL.revokeObjectURL(S.fileUrl); } catch (e) {} } S.file = inp.files && inp.files[0] || null; S.fileUrl = S.file ? URL.createObjectURL(S.file) : ''; if (S.file && !S.base) S.base = S.file.name.replace(/\.[^.]+$/, ''); render(); }, again: function () { var st = S.lastStory, m = S.mode; S.done = false; S.log = []; S.file = null; S.fileUrl = ''; S.src = 'post'; S.post = st; S.pid = ''; S.mode = m === 'conv' ? 'buy' : m === 'buy' ? 'conv' : 'buy'; S.lastStory = ''; loadCount(); render(); window.scrollTo(0, 0); }, reset: function () { var st = S.lastStory; S.pid = ''; S.lastStory = ''; S.done = false; S.log = []; S.file = null; S.fileUrl = ''; S.vidId = ''; S.post = st || ''; if (st) { S.src = 'post'; loadCount(); } render(); window.scrollTo(0, 0); } };
  function place(item) { var a = document.getElementById('sb-alert'); if (a && item.nextSibling !== a) a.parentNode.insertBefore(item, a); }
  function install() {
    var anchor = document.getElementById('sb-alert'), wrap = document.querySelector('.content-wrap');
    if (!anchor || !wrap) { if ((install.n = (install.n || 0) + 1) < 40) setTimeout(install, 500); return; }
    if (document.getElementById('sb-adcreate')) return;
    var item = document.createElement('div'); item.className = 'sb-item'; item.id = 'sb-adcreate';
    item.innerHTML = '<span class="sb-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg></span><span>สร้างโฆษณา</span>';
    item.onclick = function () { open(item); };
    place(item); var n = 0, iv = setInterval(function () { place(item); if (++n > 30) clearInterval(iv); }, 1000);
    var view = document.createElement('div'); view.id = 'acView'; view.style.display = 'none'; view.innerHTML = '<div id="acInner"></div>'; wrap.appendChild(view);
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.sb-item'); if (t && t.id !== 'sb-adcreate') { var v = document.getElementById('acView'); if (v) v.style.display = 'none'; } }, true);
  }
  var css = document.createElement('style');
  css.textContent = [
    '.ac-wrap{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A;background:#F5F6FA;padding:24px 28px 64px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:14px;max-width:1100px}',
    '.ac-wrap *{box-sizing:border-box}.ac-wrap h1{margin:0;font-size:26px;font-weight:700}.ac-wrap h3{margin:0 0 10px;font-size:15px}.ac-sub{font-size:13px;color:#475569;margin-top:4px;max-width:820px}',
    '.ac-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:16px 18px}',
    '.ac-g{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px}.ac-g label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#475569;font-weight:600}.ac-g .full{grid-column:1/-1}',
    '.ac-g select,.ac-g input,.ac-g textarea{font-family:inherit;font-size:14px;color:#0F172A;border:1px solid #CBD5E1;border-radius:9px;padding:9px 11px;background:#fff;width:100%;font-weight:400}.ac-g textarea{resize:vertical}',
    '.ac-row{display:flex;align-items:center;gap:8px}.ac-row input{width:90px}',
    '.ac-hint{font-size:11.5px;color:#64748B;font-weight:400}',
    '.ac-tabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}.ac-tabs button{font-family:inherit;font-size:13px;border:1px solid #CBD5E1;background:#fff;border-radius:999px;padding:6px 14px;cursor:pointer}.ac-tabs button.on{background:#1877F2;color:#fff;border-color:#1877F2}',
    '.ac-prev{margin-top:14px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.7}',
    '.ac-log{margin-top:12px;font-size:13px;line-height:1.7}.ac-log .ok{color:#15803D}.ac-log .bad{color:#B91C1C}',
    '.ac-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}.ac-btn{background:#1877F2;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit;text-decoration:none}.ac-btn:disabled{opacity:.6}.ac-btn.ghost{background:#fff;color:#1877F2;border:1px solid #1877F2}',
    '.ac-note{border-radius:10px;padding:10px 14px;font-size:14px}.ac-note.bad{background:#FEF2F2;color:#991B1B;border:1px solid #FECACA}',
    '.ac-foot-note{font-size:12px;color:#64748B}.ac-pv{grid-column:1/-1;display:flex;flex-direction:column;gap:6px}.ac-pv video,.ac-pv img{max-width:320px;max-height:360px;border-radius:10px;background:#000;border:1px solid #E5E7EB}.ac-warn{grid-column:1/-1;background:#FFFBEB;border:1px solid #FCD34D;color:#92400E;border-radius:10px;padding:9px 12px;font-size:12.5px}',
    '@media(max-width:720px){.ac-g{grid-template-columns:1fr}.ac-wrap{padding:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
