/* v2-howto.js — หน้า "วิธียิง Facebook" (9 ธ.ค. 69 · v2 10 ธ.ค. เพิ่มคลิปสอน)
   - แบบที่ทีมยิงได้ (จากชุดโฆษณาที่เปิดอยู่จริงทุกบัญชี + ผล 7 วัน ณ 9 ธ.ค.)
   - ขั้นตอนตั้งค่าใน Ads Manager ทีละขั้น พร้อมภาพจำลองหน้าจอ (สลับแบบได้)
   - เช็คเพจ: บัญชีที่ผูกกับเพจ สถานะบัญชี และแบบที่ยิงอยู่ตอนนี้ */
(function () {
  if (window.howtoV2) return;
  var S = { t: 'conv', page: '', res: null, busy: false, vids: null, vmsg: '' };
  /* คลิปสอน (10 ธ.ค.) — เก็บเป็นลิงก์ใน howto-videos.json · YouTube / Google Drive / Facebook เล่นในหน้าได้ */
  var VURL = 'https://api.github.com/repos/richbiotech-app/ads-dashboard/contents/howto-videos.json';
  function pat() { return localStorage.getItem('_ghPAT') || (window._nw || []).join(''); }
  function isAdmin() { try { return sessionStorage.getItem('rb_access') === 'all'; } catch (e) { return false; } }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function loadVids() {
    try { var r = await fetch(VURL + '?t=' + Date.now(), { headers: { Authorization: 'token ' + pat(), Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' }); S.vids = r.ok ? ((await r.json()).videos || []) : []; } catch (e) { S.vids = []; }
    render();
  }
  async function saveVids(fn) {
    for (var n = 0; n < 4; n++) {
      var meta = await fetch(VURL + '?t=' + Date.now(), { headers: { Authorization: 'token ' + pat() }, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; });
      var j = { videos: [] }; if (meta && meta.content) j = JSON.parse(decodeURIComponent(escape(atob(meta.content.replace(/\s/g, ''))))); j.videos = j.videos || [];
      fn(j.videos); j.updated = new Date().toISOString();
      var body = { message: 'howto-videos · ' + (sessionStorage.getItem('rb_username') || ''), content: btoa(unescape(encodeURIComponent(JSON.stringify(j, null, 1)))) }; if (meta && meta.sha) body.sha = meta.sha;
      var r = await fetch(VURL, { method: 'PUT', headers: { Authorization: 'token ' + pat(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) { S.vids = j.videos; return true; }
      if (r.status !== 409 && r.status !== 422) return false; await sleep(1200);
    }
    return false;
  }
  function embed(u) {
    u = String(u || '').trim(); var m;
    if ((m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/.exec(u))) return { k: 'yt', src: 'https://www.youtube.com/embed/' + m[1] };
    if ((m = /drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/.exec(u))) return { k: 'drive', src: 'https://drive.google.com/file/d/' + m[1] + '/preview' };
    if (/facebook\.com|fb\.watch/.test(u)) return { k: 'fb', src: 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(u) + '&show_text=false' };
    return null;
  }
  var VTAG = { all: 'ทั่วไป', conv: 'สนทนา', buy: 'การซื้อผ่านข้อความ', sales: 'ยอดขาย → ข้อความ', lead: 'ข้อมูลลูกค้า → ข้อความ' };
  function vidCard(v, i) {
    var e = embed(v.url);
    return '<div class="ht-vid">' + (e ? '<div class="ht-vbox"><iframe src="' + esc(e.src) + '" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>' : '<a class="ht-vlink" href="' + esc(v.url) + '" target="_blank" rel="noopener">▶ เปิดคลิป</a>')
      + '<div class="ht-vt"><b>' + esc(v.title || 'คลิปสอน') + '</b><span class="ht-vtag">' + esc(VTAG[v.tag] || 'ทั่วไป') + '</span></div>'
      + (v.note ? '<div class="ht-sub">' + esc(v.note) + '</div>' : '')
      + '<div class="ht-sub">' + esc(v.by || '') + (v.at ? ' · ' + new Date(v.at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : '') + ' · <a href="' + esc(v.url) + '" target="_blank" rel="noopener">เปิดลิงก์</a>' + (isAdmin() ? ' · <a href="#" onclick="howtoV2.delVid(' + i + ');return false" style="color:#B91C1C">ลบ</a>' : '') + '</div></div>';
  }
  function vidBox() {
    var L = S.vids, h = '<section class="ht-card"><h2>คลิปสอน</h2><div class="ht-sub">วางลิงก์ YouTube (ตั้งเป็น "ไม่เป็นสาธารณะ" ได้) / Google Drive (แชร์ "ทุกคนที่มีลิงก์") / Facebook แล้วเล่นในหน้านี้ได้เลย</div>';
    if (L === null) h += '<div class="ht-sub" style="margin-top:8px">กำลังโหลด…</div>';
    else if (!L.length) h += '<div class="ht-sub" style="margin-top:8px">ยังไม่มีคลิปสอน</div>';
    else {
      var f = L.map(function (v, i) { return [v, i]; }), cur = f.filter(function (x) { return x[0].tag === S.t; }), other = f.filter(function (x) { return x[0].tag !== S.t; });
      h += '<div class="ht-vids">' + cur.concat(other).map(function (x) { return vidCard(x[0], x[1]); }).join('') + '</div>';
    }
    if (isAdmin()) {
      h += '<div class="ht-vform"><input id="htVUrl" placeholder="ลิงก์คลิป (YouTube / Google Drive / Facebook)"><input id="htVTitle" placeholder="ชื่อคลิป เช่น ยิงแบบสนทนาตั้งแต่ต้นจนจบ"><select id="htVTag">'
        + Object.keys(VTAG).map(function (k) { return '<option value="' + k + '"' + (k === S.t ? ' selected' : '') + '>' + esc(VTAG[k]) + '</option>'; }).join('')
        + '</select><input id="htVNote" placeholder="หมายเหตุ (ไม่บังคับ)"><button class="ht-btn pri" style="margin:0" onclick="howtoV2.addVid()">+ เพิ่มคลิป</button></div><div class="ht-sub" id="htVMsg">' + esc(S.vmsg) + '</div>';
    }
    return h + '</section>';
  }
  async function addVid() {
    var u = (document.getElementById('htVUrl') || {}).value || '', t = (document.getElementById('htVTitle') || {}).value || '', tag = (document.getElementById('htVTag') || {}).value || 'all', note = (document.getElementById('htVNote') || {}).value || '';
    u = u.trim(); if (!/^https?:\/\//.test(u)) { S.vmsg = 'ใส่ลิงก์ที่ขึ้นต้นด้วย https://'; render(); return; }
    S.vmsg = 'กำลังบันทึก…'; render();
    var ok = await saveVids(function (L) { L.unshift({ url: u, title: t.trim(), tag: tag, note: note.trim(), by: sessionStorage.getItem('rb_username') || '', at: new Date().toISOString() }); });
    S.vmsg = ok ? 'เพิ่มคลิปแล้ว' + (embed(u) ? '' : ' (ลิงก์นี้เล่นในหน้าไม่ได้ จะเปิดเป็นลิงก์แทน)') : 'บันทึกไม่สำเร็จ ลองใหม่'; render();
  }
  async function delVid(i) {
    var v = (S.vids || [])[i]; if (!v || !confirm('ลบคลิป "' + (v.title || v.url) + '" ?')) return;
    S.vmsg = 'กำลังลบ…'; render();
    var ok = await saveVids(function (L) { var k = L.findIndex(function (x) { return x.url === v.url && x.at === v.at; }); if (k >= 0) L.splice(k, 1); });
    S.vmsg = ok ? 'ลบแล้ว' : 'ลบไม่สำเร็จ'; render();
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }

  /* แบบที่ยิงได้ · ตัวเลข = ชุดโฆษณาทั้งหมดในแดชบอร์ด 7 วันล่าสุด (เก็บ 9 ธ.ค. 69) */
  var TYPES = {
    conv: { name: 'สนทนา', tag: 'แนะนำ · ใช้มากสุด', color: '#1877F2', obj: 'การมีส่วนร่วม', loc: 'แอพรับส่งข้อความ → Messenger', goal: 'เพิ่มจำนวนการสนทนาให้ได้มากที่สุด', api: 'OUTCOME_ENGAGEMENT · CONVERSATIONS', attr: 'คลิก 7 วัน + ดู 1 วัน (ถ้า Facebook แจ้งว่ารองรับแค่ 1 วัน → เลือกคลิก 1 วัน)', n: 4774, spend: 1690196, roas: 1.45, chat: 48, buy: 178,
      when: ['อยากได้คนทักเยอะ ต้นทุนต่อทักถูก', 'คลิปใหม่ / ทดสอบคอนเทนต์ (ตัวละ 200)', 'เพจที่ทีมแอดมินปิดการขายเก่ง'], warn: 'คนทักเยอะแต่บางส่วนแค่ถามราคา → ดู %ปิดการขายควบคู่' },
    buy: { name: 'การซื้อผ่านข้อความ', tag: 'คลิปที่ขายได้แล้ว', color: '#0F9D58', obj: 'การมีส่วนร่วม', loc: 'แอพรับส่งข้อความ → Messenger', goal: 'เพิ่มจำนวนการซื้อผ่านข้อความให้ได้มากที่สุด', api: 'OUTCOME_ENGAGEMENT · MESSAGING_PURCHASE_CONVERSION', attr: 'คลิก 1 วัน', n: 3416, spend: 1333827, roas: 1.39, chat: 55, buy: 192,
      when: ['คลิปที่มียอดซื้อแล้ว อยากให้ Facebook หาคนที่ "ซื้อจริง"', 'ยิงคู่กับแบบสนทนา (รุมยิง "สนทนา + การซื้อ")'], warn: 'Facebook ต้องรู้ว่าใครซื้อ → แอดมินต้องบันทึกการซื้อในแชท ไม่งั้นระบบเรียนรู้ไม่ได้' },
    sales: { name: 'ยอดขาย → ข้อความ', tag: 'ทางเลือก', color: '#B45309', obj: 'ยอดขาย', loc: 'แอพรับส่งข้อความ → Messenger', goal: 'เพิ่มการสนทนา หรือ เพิ่มการซื้อผ่านข้อความ', api: 'OUTCOME_SALES · CONVERSATIONS / MESSAGING_PURCHASE_CONVERSION', attr: 'สนทนา = คลิก 7 วัน + ดู 1 วัน · การซื้อ = คลิก 1 วัน', n: 222, spend: 14153, roas: 1.61, chat: 88, buy: 161,
      when: ['ทดลองเทียบกับแบบการมีส่วนร่วม', 'ตอนเลือก "ยอดขาย" จะเจอคำเตือน "ต้องมีพิกเซล" → ไม่ต้องมี ถ้าเลือกตำแหน่งเป็นแอพรับส่งข้อความ'], warn: 'ตัวอย่างยังน้อย (ใช้เงิน 7 วันแค่ ฿14k) — ตัวเลขยังไม่นิ่ง' },
    lead: { name: 'ข้อมูลลูกค้า → ข้อความ', tag: 'ทดลอง', color: '#7C3AED', obj: 'ข้อมูลลูกค้า', loc: 'แอพรับส่งข้อความ → Messenger', goal: 'เพิ่มจำนวนลีดให้ได้มากที่สุด', api: 'OUTCOME_LEADS · LEAD_GENERATION', attr: 'คลิก 7 วัน + ดู 1 วัน', n: 21, spend: 49109, roas: 1.81, chat: 64, buy: 138,
      when: ['อยากได้ลูกค้าที่ตอบคำถาม/ทิ้งเบอร์ในแชท', 'ทดลองกับเพจที่ต้นทุนทักแพง'], warn: 'ใช้อยู่ไม่กี่ชุด — ลองตัวละ 200 ก่อน' }
  };
  var BAD = [['การมีส่วนร่วมกับโพสต์ (ไลก์/คอมเมนต์)', 'ROAS 7 วัน 0.22 · ได้ยอดไลก์แต่ไม่ได้คนทัก'], ['การรับรู้ / จำนวนผู้เข้าชม', 'ไม่ได้ทัก ไม่ได้ขาย · ใช้เฉพาะงานแบรนด์']];

  /* ภาพจำลองหน้าจอ Ads Manager */
  function win(title, body) { return '<div class="ht-win"><div class="ht-wbar"><i></i><i></i><i></i><span>' + esc(title) + '</span></div><div class="ht-wbody">' + body + '</div></div>'; }
  function radios(list, on) { return list.map(function (x) { var a = x === on; return '<div class="ht-rad' + (a ? ' on' : '') + '"><span class="ht-dot"></span>' + esc(x) + (a ? '<b class="ht-pick">เลือกอันนี้</b>' : '') + '</div>'; }).join(''); }
  function field(label, val, hi, note) { return '<div class="ht-f' + (hi ? ' hi' : '') + '"><div class="ht-fl">' + esc(label) + '</div><div class="ht-fv">' + val + '</div>' + (note ? '<div class="ht-fn">' + esc(note) + '</div>' : '') + '</div>'; }
  function toggle(label, on, note) { return '<div class="ht-f hi"><div class="ht-tg"><span class="ht-sw' + (on ? ' on' : '') + '"></span><b>' + esc(label) + '</b><em>' + (on ? 'เปิด' : 'ปิด') + '</em></div>' + (note ? '<div class="ht-fn">' + esc(note) + '</div>' : '') + '</div>'; }

  function steps(k) {
    var T = TYPES[k], objs = ['การรับรู้', 'จำนวนผู้เข้าชม', 'การมีส่วนร่วม', 'ข้อมูลลูกค้า', 'การโปรโมทแอพ', 'ยอดขาย'];
    var L = [];
    L.push(['เลือกวัตถุประสงค์แคมเปญ', 'Ads Manager → + สร้าง → ประเภทการซื้อ "การประมูล" → เลือก <b>' + esc(T.obj) + '</b>' + (k === 'sales' ? '<br><span class="ht-warn">จะขึ้นกล่องเหลือง "ต้องมีพิกเซลของ Meta" — กดดำเนินการต่อได้ ไม่ต้องตั้งพิกเซล เพราะเราจะเลือกปลายทางเป็นข้อความ</span>' : ''),
      win('สร้างแคมเปญใหม่', field('เลือกประเภทการซื้อ', 'การประมูล ▾') + '<div class="ht-fl" style="margin:8px 0 4px">เลือกวัตถุประสงค์แคมเปญ</div>' + radios(objs, T.obj))]);
    L.push(['ตั้งค่าระดับแคมเปญ', 'ตั้งชื่อแคมเปญตามรูปแบบทีม · <b>ปิดงบประมาณแคมเปญ Advantage+</b> เพื่อไปตั้งงบที่ชุดโฆษณา (ABO) — ทีมใช้งบแยกต่อชุด แดชบอร์ดจึงปรับงบรายตัวได้' + (k === 'sales' ? ' · ถ้าเห็น "แคมเปญยอดขาย Advantage+ เปิดอยู่" ให้ปิด เพื่อเลือกตั้งค่าเอง' : ''),
      win('แคมเปญ', field('ชื่อแคมเปญ', '(01.) ชื่อคอนเทนต์ Noeditting 9/12/69 ver 1 [เลขโพสต์] ' + esc(T.name) + ' (ชื่อคนยิง)', true) + field('หมวดโฆษณาพิเศษ', 'ไม่มี') + toggle('งบประมาณแคมเปญ Advantage+', false, 'ปิด → ตั้งงบที่ชุดโฆษณา'))]);
    L.push(['ปลายทาง (ตำแหน่ง Conversion)', 'ในชุดโฆษณา เลือก <b>แอพรับส่งข้อความ</b> แล้วติ๊กเฉพาะ <b>Messenger</b> · เลือกเพจที่จะยิง',
      win('ชุดโฆษณา', '<div class="ht-fl" style="margin-bottom:4px">ตำแหน่ง Conversion</div>' + radios(['เว็บไซต์', 'แอพ', 'แอพรับส่งข้อความ', 'การโทร'], 'แอพรับส่งข้อความ') + '<div class="ht-chk"><span class="on">✓ Messenger</span><span>Instagram</span><span>WhatsApp</span></div>' + field('เพจ', 'เลือกเพจที่จะยิง ▾', true))]);
    L.push(['เป้าหมายประสิทธิภาพ', 'เลือก <b>' + esc(T.goal) + '</b><br><span class="ht-sub">(API: ' + esc(T.api) + ')</span>',
      win('ชุดโฆษณา', field('เป้าหมายประสิทธิภาพ', esc(T.goal) + ' ▾', true) + field('กลยุทธ์ราคาประมูล', 'ปริมาณสูงสุด (ไม่ตั้งเพดาน)') + field('คุณจะถูกเรียกเก็บเงินสำหรับ', 'การแสดงผล'))]);
    L.push(['งบประมาณ & กำหนดการ', 'ใช้ <b>งบตลอดชีพ</b> · ตัวใหม่เริ่มที่ <b>฿200</b> · เริ่มพรุ่งนี้ 00:00 จบ 23:59 วันเดียวกัน<br><span class="ht-sub">วันต่อไป ไม่ต้องสร้างใหม่ — กดต่อวันจบ + เพิ่มงบที่แดชบอร์ด (งบสะสม เช่น วันที่ 2 = ฿400)</span>',
      win('ชุดโฆษณา', field('งบประมาณ', 'งบประมาณตลอดอายุการใช้งาน ▾   ฿200', true) + field('วันที่เริ่ม', 'พรุ่งนี้ 00:00') + field('วันที่สิ้นสุด', 'พรุ่งนี้ 23:59', true))]);
    L.push(['การระบุที่มา', '<b>' + esc(T.attr) + '</b>',
      win('ชุดโฆษณา › การระบุที่มา', field('หน้าต่างการระบุที่มา', esc(T.attr) + ' ▾', true))]);
    L.push(['กลุ่มเป้าหมาย', '<b>ก๊อปจากชุดโฆษณาที่ขายดีของเพจเดียวกัน</b> (หน้าสร้างโฆษณามีช่อง "กลุ่มเป้าหมาย: ก๊อปจาก…") · ประเทศไทย · ตำแหน่งโฆษณา Advantage+',
      win('ชุดโฆษณา › กลุ่มเป้าหมาย', field('ตำแหน่งที่ตั้ง', 'ไทย') + field('อายุ / เพศ', 'ตามแคมเปญต้นแบบ', true) + field('ตำแหน่งการจัดวาง', 'ตำแหน่งการจัดวาง Advantage+'))]);
    L.push(['ข้อบังคับประเทศไทย', 'ต้องเลือก <b>ผู้ลงโฆษณา</b> และ <b>ผู้ชำระเงิน</b> ที่ยืนยันแล้ว (ใช้คนเดียวกับชุดโฆษณาเดิมของบัญชีนั้น) — ไม่เลือกจะเผยแพร่ไม่ได้',
      win('ชุดโฆษณา › ข้อบังคับระดับภูมิภาค', field('ผู้ลงโฆษณา', 'ชื่อที่ยืนยันแล้ว ▾', true) + field('ผู้ชำระเงิน', 'ชื่อที่ยืนยันแล้ว ▾', true))]);
    L.push(['โฆษณา', 'เลือก <b>ใช้โพสต์ที่มีอยู่</b> → ใส่เลขโพสต์ (คลิป Noeditting) · ปุ่ม <b>ส่งข้อความ</b> · ใช้เทมเพลตข้อความต้อนรับของเพจ',
      win('โฆษณา', field('ตั้งค่าโฆษณา', 'ใช้โพสต์ที่มีอยู่ ▾', true) + field('โพสต์', 'เลขโพสต์ 1221…', true) + field('ปุ่มกระตุ้นการตัดสินใจ', 'ส่งข้อความ') + field('เทมเพลตข้อความ', 'ข้อความต้อนรับของเพจ'))]);
    L.push(['ตรวจก่อนเผยแพร่', 'แคปชั่นห้ามมีคำ: บนเตียง · ใหญ่ขึ้น · สอดลึก · รับประกัน · ไม่มีผลข้างเคียง · หายขาด → เสี่ยงโดนปฏิเสธ / บัญชีโดนคำเตือน<br>เปิด <b>เผยแพร่</b> แล้วกรอก "ยอดใหม่" ของตัวนี้ในแดชบอร์ด',
      win('ตรวจสอบ', '<div class="ht-ok">✓ คะแนนแคมเปญ 100</div><div class="ht-btnrow"><span class="ht-b">ปิด</span><span class="ht-b pri">เผยแพร่</span></div>')]);
    return L;
  }

  function typeCard(k) {
    var T = TYPES[k], on = S.t === k;
    return '<button class="ht-type' + (on ? ' on' : '') + '" style="--c:' + T.color + '" onclick="howtoV2.t(\'' + k + '\')"><div class="ht-th"><b>' + esc(T.name) + '</b><span>' + esc(T.tag) + '</span></div>'
      + '<div class="ht-path">' + esc(T.obj) + ' → ' + esc(T.loc.split(' → ')[0]) + ' → ' + esc(T.goal) + '</div>'
      + '<div class="ht-kp"><div><small>ROAS 7 วัน</small><b>' + T.roas.toFixed(2) + '</b></div><div><small>฿/ทัก</small><b>' + T.chat + '</b></div><div><small>฿/ซื้อ</small><b>' + T.buy + '</b></div><div><small>ใช้เงิน 7 วัน</small><b>฿' + fmt(T.spend) + '</b></div></div>'
      + '<div class="ht-sub">ชุดโฆษณาที่เปิดอยู่ ' + fmt(T.n) + ' ชุด</div></button>';
  }

  function pagesList() { var o = []; (window.FB_HIERARCHY || []).forEach(function (p) { (p.pages || []).forEach(function (pg) { var a = []; (pg.accounts || []).forEach(function (ac) { (ac.adAccounts || []).forEach(function (x) { a.push(x); }); }); if (a.length) o.push({ k: p.product + ' › ' + pg.name, prod: p.product, name: pg.name, accs: a }); }); }); return o; }
  var GOAL = { CONVERSATIONS: 'สนทนา', MESSAGING_PURCHASE_CONVERSION: 'การซื้อผ่านข้อความ', LEAD_GENERATION: 'ข้อมูลลูกค้า', POST_ENGAGEMENT: 'การมีส่วนร่วมกับโพสต์', VALUE: 'มูลค่าการซื้อ', AD_RECALL_LIFT: 'การรับรู้' };
  var OBJ = { OUTCOME_ENGAGEMENT: 'การมีส่วนร่วม', OUTCOME_SALES: 'ยอดขาย', OUTCOME_LEADS: 'ข้อมูลลูกค้า', OUTCOME_AWARENESS: 'การรับรู้', OUTCOME_TRAFFIC: 'จำนวนผู้เข้าชม' };
  var AST = { 1: 'ใช้งานได้', 2: 'ถูกปิดใช้งาน', 3: 'ค้างชำระ', 7: 'รอตรวจความเสี่ยง', 9: 'ช่วงผ่อนผัน', 100: 'รอปิด', 101: 'ปิดแล้ว' };
  async function check() {
    var P = pagesList().filter(function (x) { return x.k === S.page; })[0]; if (!P) return;
    S.busy = true; S.res = null; render();
    var rows = [], types = {};
    await Promise.all(P.accs.map(async function (a) {
      var m = (window.FB_ACCOUNTS_META || []).filter(function (x) { return x.name === a; })[0], tk = (window.FB_TOKENS || {})[a];
      if (!m || !tk) { rows.push({ a: a, st: 'ไม่มีในระบบ / ไม่มี Token', bad: true, n: 0 }); return; }
      try {
        var acc = await fetch(FB_API + m.id + '?fields=account_status,name&access_token=' + tk).then(function (r) { return r.json(); });
        var j = await fetch(FB_API + m.id + '/adsets?fields=campaign{objective},optimization_goal&effective_status=["ACTIVE"]&limit=200&access_token=' + tk).then(function (r) { return r.json(); });
        var n = 0; (j.data || []).forEach(function (s) { n++; var k = (OBJ[(s.campaign || {}).objective] || (s.campaign || {}).objective || '?') + ' → ' + (GOAL[s.optimization_goal] || s.optimization_goal); types[k] = (types[k] || 0) + 1; });
        rows.push({ a: a, fb: acc.name || '', st: acc.error ? 'อ่านไม่ได้: ' + acc.error.message : (AST[acc.account_status] || ('สถานะ ' + acc.account_status)), bad: !!acc.error || acc.account_status !== 1, n: n });
      } catch (e) { rows.push({ a: a, st: 'เชื่อมต่อไม่ได้', bad: true, n: 0 }); }
    }));
    S.res = { P: P, rows: rows, types: types }; S.busy = false; render();
  }
  function pageBox() {
    var L = pagesList(), h = '<section class="ht-card"><h2>เพจนี้ยิงแบบไหนอยู่ / ยิงได้ไหม</h2><div class="ht-sub">เลือกเพจ → ดูบัญชีโฆษณาที่ผูกกับเพจ สถานะบัญชี และแบบที่กำลังยิงอยู่ตอนนี้</div>'
      + '<div class="ht-row"><select onchange="howtoV2.page(this.value)"><option value="">— เลือกเพจ —</option>' + L.map(function (x) { return '<option' + (x.k === S.page ? ' selected' : '') + '>' + esc(x.k) + '</option>'; }).join('') + '</select><button class="ht-btn" ' + (S.page && !S.busy ? '' : 'disabled') + ' onclick="howtoV2.check()">' + (S.busy ? 'กำลังเช็ค…' : 'เช็ค') + '</button></div>';
    var R = S.res;
    if (R) {
      var tk = Object.keys(R.types).sort(function (a, b) { return R.types[b] - R.types[a]; });
      h += '<div class="ht-two"><div><div class="ht-fl">บัญชีที่ผูกกับเพจ (' + R.rows.length + ')</div><table class="ht-tb"><tr><th>บัญชี</th><th>สถานะ</th><th class="r">ชุดที่เปิด</th></tr>'
        + R.rows.map(function (r) { return '<tr><td>' + esc(r.a) + (r.fb && r.fb !== r.a ? '<div class="ht-sub">' + esc(r.fb) + '</div>' : '') + '</td><td><span class="ht-pill ' + (r.bad ? 'bad' : 'ok') + '">' + esc(r.st) + '</span></td><td class="r">' + r.n + '</td></tr>'; }).join('') + '</table></div>'
        + '<div><div class="ht-fl">แบบที่ยิงอยู่บนบัญชีของเพจนี้</div>' + (tk.length ? '<table class="ht-tb"><tr><th>วัตถุประสงค์ → เป้าหมาย</th><th class="r">ชุด</th></tr>' + tk.map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="r">' + R.types[k] + '</td></tr>'; }).join('') + '</table>' : '<div class="ht-sub">ยังไม่มีชุดโฆษณาที่เปิดอยู่</div>')
        + '<div class="ht-sub" style="margin-top:8px">ทุกบัญชีที่สถานะ "ใช้งานได้" ยิงได้ทั้ง 4 แบบด้านบน · ถ้าเพจโดนจำกัดการโฆษณา จะยิงไม่ได้ทุกแบบ (เช็คที่ คุณภาพบัญชี ของเพจ)</div>'
        + '<button class="ht-btn pri" onclick="document.getElementById(\'sb-adcreate\')&&document.getElementById(\'sb-adcreate\').click()">ไปหน้าสร้างโฆษณา →</button></div></div>';
    }
    return h + '</section>';
  }

  function render() {
    var v = document.getElementById('htView'); if (!v) return;
    var T = TYPES[S.t], L = steps(S.t);
    var h = '<div class="ht-wrap"><div><h1>วิธียิง Facebook</h1><div class="ht-sub">แบบที่ทีมยิงได้ · ตั้งค่ายังไงใน Ads Manager ทีละขั้น · ตัวเลขจากทุกบัญชีในแดชบอร์ด 7 วันล่าสุด (เก็บ 9 ธ.ค. 69) · ทุกแบบยิงเข้า Messenger ให้แอดมินปิดการขายในแชท</div></div>';
    h += vidBox();
    h += '<section><h2>1 · เลือกแบบที่จะยิง</h2><div class="ht-types">' + Object.keys(TYPES).map(typeCard).join('') + '</div>'
      + '<div class="ht-bad">' + BAD.map(function (b) { return '<span>✕ <b>' + esc(b[0]) + '</b> — ' + esc(b[1]) + '</span>'; }).join('') + '</div></section>';
    h += '<section class="ht-card" style="--c:' + T.color + '"><h2>2 · ตั้งค่าแบบ "' + esc(T.name) + '" ทีละขั้น</h2>'
      + '<div class="ht-sum"><div><small>ใช้เมื่อ</small><ul>' + T.when.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div><div><small>ระวัง</small><p>' + esc(T.warn) + '</p></div></div>'
      + '<ol class="ht-steps">' + L.map(function (s, i) { return '<li><div class="ht-sn">' + (i + 1) + '</div><div class="ht-st"><b>' + s[0] + '</b><p>' + s[1] + '</p></div><div class="ht-sv">' + s[2] + '</div></li>'; }).join('') + '</ol>'
      + '<div class="ht-tip">ทางลัด: หน้า <b>สร้างโฆษณา</b> / <b>รุมยิง</b> ในแดชบอร์ดตั้งค่าทั้งหมดนี้ให้อัตโนมัติ (แบบ สนทนา / การซื้อ / ทั้งสองแบบ) — ใช้คู่มือนี้ตอนยิงเองใน Ads Manager หรือสอนคนใหม่</div></section>';
    h += pageBox();
    v.innerHTML = h + '</div>';
  }
  function open(el) {
    document.querySelectorAll('[id$="View"]').forEach(function (x) { x.style.display = 'none'; });
    var db = document.querySelector('.dbar'); if (db) db.style.display = 'none';
    document.querySelectorAll('.sb-item').forEach(function (i) { i.classList.remove('active'); });
    var v = document.getElementById('htView'); if (v) v.style.display = '';
    var it = el || document.getElementById('sb-howto'); if (it) it.classList.add('active');
    window.scrollTo(0, 0); render(); if (S.vids === null) loadVids();
  }
  window.howtoV2 = { open: open, t: function (k) { S.t = k; render(); }, page: function (k) { S.page = k; S.res = null; render(); }, check: check, addVid: addVid, delVid: delVid, reloadVids: loadVids, _S: S };
  function place(item) { var a = document.getElementById('sb-adcreate'); if (a && a.nextSibling !== item) a.parentNode.insertBefore(item, a.nextSibling); }
  function install() {
    var anchor = document.getElementById('sb-adcreate'), wrap = document.querySelector('.content-wrap');
    if (!anchor || !wrap) { if ((install.n = (install.n || 0) + 1) < 40) setTimeout(install, 500); return; }
    if (document.getElementById('sb-howto')) return;
    var item = document.createElement('div'); item.className = 'sb-item'; item.id = 'sb-howto';
    item.innerHTML = '<span class="sb-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7M9 11h5"/></svg></span><span>วิธียิง Facebook</span>';
    item.onclick = function () { open(item); };
    place(item); var n = 0, iv = setInterval(function () { place(item); if (++n > 30) clearInterval(iv); }, 1000);
    var view = document.createElement('div'); view.id = 'htView'; view.style.display = 'none'; wrap.appendChild(view);
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.sb-item'); if (t && t.id !== 'sb-howto') { var v = document.getElementById('htView'); if (v) v.style.display = 'none'; } }, true);
  }
  var css = document.createElement('style');
  css.textContent = [
    '.ht-wrap{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#0F172A;background:#F5F6FA;padding:24px 28px 64px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:18px}',
    '.ht-wrap *{box-sizing:border-box}.ht-wrap h1{margin:0 0 4px;font-size:26px}.ht-wrap h2{margin:0 0 10px;font-size:17px}.ht-sub{font-size:12.5px;color:#64748B;line-height:1.6}',
    '.ht-types{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}',
    '.ht-type{font-family:inherit;text-align:left;background:#fff;border:1px solid #E2E8F0;border-top:4px solid var(--c);border-radius:14px;padding:14px;cursor:pointer;display:flex;flex-direction:column;gap:8px}.ht-type.on{box-shadow:0 0 0 2px var(--c)}',
    '.ht-th{display:flex;justify-content:space-between;align-items:center;gap:6px}.ht-th b{font-size:16px}.ht-th span{font-size:11px;font-weight:700;color:var(--c);background:#F1F5F9;border-radius:99px;padding:2px 8px}',
    '.ht-path{font-size:12.5px;color:#334155;line-height:1.5}.ht-kp{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.ht-kp div{background:#F8FAFC;border-radius:8px;padding:6px}.ht-kp small{display:block;font-size:10.5px;color:#64748B}.ht-kp b{font-size:14px}',
    '.ht-bad{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:10px;font-size:12.5px;color:#991B1B}',
    '.ht-card{background:#fff;border:1px solid #E2E8F0;border-radius:16px;padding:18px 20px}',
    '.ht-sum{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px}.ht-sum small{font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase}.ht-sum ul{margin:4px 0 0;padding-left:18px;font-size:13.5px;line-height:1.7}.ht-sum p{margin:4px 0 0;font-size:13.5px;background:#FFF7ED;border-radius:8px;padding:8px 10px;color:#9A3412}',
    '.ht-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}.ht-steps li{display:grid;grid-template-columns:34px minmax(0,1fr) minmax(0,1.15fr);gap:14px;align-items:start;padding:12px 0;border-top:1px solid #F1F5F9}',
    '.ht-sn{width:30px;height:30px;border-radius:50%;background:var(--c,#1877F2);color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center}.ht-st b{font-size:15px}.ht-st p{margin:4px 0 0;font-size:13.5px;line-height:1.7;color:#334155}',
    '.ht-warn{display:inline-block;margin-top:6px;background:#FEF3C7;color:#92400E;border-radius:6px;padding:4px 8px;font-size:12.5px}',
    '.ht-win{border:1px solid #CBD5E1;border-radius:10px;overflow:hidden;background:#fff;box-shadow:0 4px 14px rgba(15,23,42,.08);font-size:12.5px}.ht-wbar{display:flex;align-items:center;gap:5px;background:#F1F5F9;padding:6px 10px;border-bottom:1px solid #E2E8F0}.ht-wbar i{width:8px;height:8px;border-radius:50%;background:#CBD5E1}.ht-wbar span{margin-left:6px;font-weight:700;color:#334155}.ht-wbody{padding:10px 12px;display:flex;flex-direction:column;gap:6px}',
    '.ht-rad{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;color:#334155}.ht-rad.on{background:#E7F0FD;color:#0B4FB3;font-weight:700;outline:2px solid #1877F2}.ht-dot{width:13px;height:13px;border-radius:50%;border:2px solid #94A3B8;flex:none}.ht-rad.on .ht-dot{border:4px solid #1877F2}',
    '.ht-pick{margin-left:auto;font-size:10.5px;background:#1877F2;color:#fff;border-radius:99px;padding:1px 8px}',
    '.ht-f{border:1px solid #E2E8F0;border-radius:8px;padding:6px 8px}.ht-f.hi{border-color:#1877F2;background:#F5F9FF}.ht-fl{font-size:11px;color:#64748B;font-weight:600}.ht-fv{font-weight:600;color:#0F172A;word-break:break-word}.ht-fn{font-size:11px;color:#1877F2;margin-top:2px}',
    '.ht-tg{display:flex;align-items:center;gap:8px}.ht-tg em{margin-left:auto;font-style:normal;font-size:11px;color:#64748B}.ht-sw{width:30px;height:16px;border-radius:99px;background:#CBD5E1;position:relative;flex:none}.ht-sw::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff}.ht-sw.on{background:#1877F2}.ht-sw.on::after{left:16px}',
    '.ht-chk{display:flex;gap:6px;flex-wrap:wrap}.ht-chk span{border:1px solid #CBD5E1;border-radius:6px;padding:2px 8px;color:#94A3B8}.ht-chk span.on{border-color:#1877F2;color:#0B4FB3;font-weight:700;background:#E7F0FD}',
    '.ht-ok{color:#047857;font-weight:700}.ht-btnrow{display:flex;justify-content:flex-end;gap:8px}.ht-b{border:1px solid #CBD5E1;border-radius:6px;padding:4px 12px}.ht-b.pri{background:#1877F2;color:#fff;border-color:#1877F2;outline:3px solid #BFDBFE}',
    '.ht-tip{margin-top:14px;background:#EEF2FF;border-radius:10px;padding:10px 12px;font-size:13px;color:#3730A3}',
    '.ht-row{display:flex;gap:8px;margin:10px 0}.ht-row select{flex:1;max-width:520px;font-family:inherit;font-size:13.5px;padding:7px 10px;border:1px solid #CBD5E1;border-radius:8px}',
    '.ht-btn{font-family:inherit;font-size:13px;border:1px solid #CBD5E1;background:#fff;border-radius:8px;padding:6px 14px;cursor:pointer}.ht-btn.pri{background:#1877F2;color:#fff;border-color:#1877F2;margin-top:10px}.ht-btn:disabled{opacity:.5;cursor:default}',
    '.ht-two{display:grid;grid-template-columns:1fr 1fr;gap:16px}.ht-tb{width:100%;border-collapse:collapse;font-size:13px;margin-top:4px}.ht-tb th,.ht-tb td{text-align:left;padding:6px 8px;border-bottom:1px solid #F1F5F9;vertical-align:top}.ht-tb th{font-size:11.5px;color:#64748B}.ht-tb .r{text-align:right}',
    '.ht-pill{font-size:11.5px;border-radius:99px;padding:2px 8px;font-weight:600}.ht-pill.ok{background:#DCFCE7;color:#166534}.ht-pill.bad{background:#FEE2E2;color:#991B1B}',
    '.ht-vids{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;margin-top:10px}.ht-vid{display:flex;flex-direction:column;gap:6px}.ht-vbox{position:relative;padding-top:56.25%;border-radius:10px;overflow:hidden;background:#0F172A}.ht-vbox iframe{position:absolute;inset:0;width:100%;height:100%;border:0}',
    '.ht-vlink{display:flex;align-items:center;justify-content:center;height:150px;border-radius:10px;background:#EEF2FF;color:#3730A3;font-weight:700;text-decoration:none}.ht-vt{display:flex;justify-content:space-between;gap:8px;align-items:center}.ht-vtag{font-size:11px;background:#F1F5F9;border-radius:99px;padding:2px 8px;color:#475569;white-space:nowrap}',
    '.ht-vform{display:grid;grid-template-columns:2fr 2fr 1fr 1.5fr auto;gap:8px;margin-top:14px}.ht-vform input,.ht-vform select{font-family:inherit;font-size:13px;padding:7px 10px;border:1px solid #CBD5E1;border-radius:8px;min-width:0}',
    '@media (max-width:900px){.ht-vform{grid-template-columns:1fr}.ht-steps li{grid-template-columns:34px 1fr}.ht-sv{grid-column:2}.ht-sum,.ht-two{grid-template-columns:1fr}.ht-wrap{padding:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
