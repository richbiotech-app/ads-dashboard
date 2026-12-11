/* MosquitoYung: แจ้งปัญหาแดชบอร์ด (แนบรูปหน้าจอ) → LINE ส่วนตัวผู้ดูแล */
(function () {
  var W = 'https://richbiotech-fb-proxy.ads02.workers.dev';
  var R = { open: false, imgs: [], busy: false, msg: '' };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pageName() {
    var a = document.querySelector('[id^="sb-"].sb-item.active');
    var t = a ? a.textContent.trim().replace(/\s+/g, ' ') : '';
    return (t || document.title || '').slice(0, 60) + (location.hash ? ' ' + location.hash.slice(0, 30) : '');
  }
  function compress(file) {
    return new Promise(function (ok, bad) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var max = 1600, q = 0.82, out = '';
          for (var k = 0; k < 6; k++) {
            var sc = Math.min(1, max / Math.max(im.width, im.height));
            var cv = document.createElement('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
            var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
            out = cv.toDataURL('image/jpeg', q);
            if (out.length * 0.75 < 900000) break;
            max = Math.round(max * 0.8); q = Math.max(0.6, q - 0.06);
          }
          ok(out);
        };
        im.onerror = function () { bad(new Error('อ่านรูปไม่ได้')); };
        im.src = fr.result;
      };
      fr.onerror = function () { bad(new Error('อ่านไฟล์ไม่ได้')); };
      fr.readAsDataURL(file);
    });
  }
  async function addFiles(files) {
    var list = [].slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); });
    if (!list.length) return false;
    if (!R.open) openBox();
    for (var i = 0; i < list.length && R.imgs.length < 3; i++) {
      try { R.imgs.push(await compress(list[i])); } catch (e) { R.msg = '⚠️ ' + e.message; }
    }
    if (list.length && R.imgs.length >= 3) R.msg = 'แนบได้สูงสุด 3 รูป';
    paint(); return true;
  }
  function openBox() {
    R.open = true; R.msg = '';
    var p = document.getElementById('rbaiPanel');
    if (p && !p.classList.contains('open') && window.rbAiChat && rbAiChat._S && !rbAiChat._S.open) { try { rbAiChat.toggle(); } catch (e) {} }
    paint();
    setTimeout(function () { var t = document.getElementById('rbrepTxt'); if (t) t.focus(); }, 60);
  }
  function closeBox() { R.open = false; R.imgs = []; R.msg = ''; paint(); }
  function paint() {
    var p = document.getElementById('rbaiPanel'); if (!p) return;
    var box = document.getElementById('rbrepBox');
    if (!R.open) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div'); box.id = 'rbrepBox';
      var chips = p.querySelector('.rbai-chips');
      if (chips) p.insertBefore(box, chips); else p.appendChild(box);
    }
    var txt = document.getElementById('rbrepTxt'); var keep = txt ? txt.value : '';
    box.innerHTML = '<div class="rbrep-h"><b>🆘 แจ้งปัญหาแดชบอร์ด</b><button class="rbrep-x" onclick="rbAiReport.close()" aria-label="ปิด">✕</button></div>'
      + '<div class="rbrep-tip">แคปหน้าจอที่เจอปัญหา แล้วกด <b>Ctrl+V</b> วางในช่องด้านล่าง หรือกด 📎 อัปรูป (สูงสุด 3 รูป) — ส่งเข้า LINE ผู้ดูแลทันที</div>'
      + '<div class="rbrep-imgs">' + R.imgs.map(function (d, i) { return '<div class="rbrep-th"><img src="' + d + '" alt=""><button onclick="rbAiReport.rm(' + i + ')" aria-label="ลบรูป">✕</button></div>'; }).join('')
      + (R.imgs.length < 3 ? '<label class="rbrep-add">📎<br>อัปรูป<input type="file" accept="image/*" multiple onchange="rbAiReport.files(this.files);this.value=\'\'"></label>' : '') + '</div>'
      + '<textarea id="rbrepTxt" rows="2" placeholder="เล่าปัญหาสั้น ๆ เช่น กดกรอกยอดแล้วไม่บันทึก"></textarea>'
      + '<div class="rbrep-f"><span class="rbrep-msg">' + esc(R.msg) + '</span><button class="rbrep-send" ' + (R.imgs.length && !R.busy ? '' : 'disabled') + ' onclick="rbAiReport.send()">' + (R.busy ? 'กำลังส่ง…' : 'ส่งเข้า LINE') + '</button></div>';
    var t2 = document.getElementById('rbrepTxt'); t2.value = keep;
    t2.addEventListener('paste', onPaste);
  }
  function onPaste(e) {
    var it = (e.clipboardData && e.clipboardData.items) || [];
    var fs = []; for (var i = 0; i < it.length; i++) { if (it[i].kind === 'file' && /^image\//.test(it[i].type)) { var f = it[i].getAsFile(); if (f) fs.push(f); } }
    if (fs.length) { e.preventDefault(); e.stopPropagation(); addFiles(fs); }
  }
  async function send() {
    if (R.busy || !R.imgs.length) return;
    var tok = ''; try { tok = localStorage.getItem('rb_auth_token') || ''; } catch (e) {}
    if (!tok) { R.msg = '⚠️ ต้องล็อกอินก่อน'; paint(); return; }
    var t = document.getElementById('rbrepTxt'); var text = t ? t.value : '';
    R.busy = true; R.msg = ''; paint();
    try {
      var r = await fetch(W + '/_ai/report', { method: 'POST', body: JSON.stringify({ token: tok, text: text, page: pageName(), imgs: R.imgs }) });
      var j = {}; try { j = await r.json(); } catch (e) {}
      R.busy = false;
      if (r.ok && j.ok) { R.imgs = []; if (t) t.value = ''; R.msg = '✅ ส่งแล้ว ผู้ดูแลได้รับใน LINE'; paint(); setTimeout(function () { if (!R.imgs.length) closeBox(); }, 2500); return; }
      R.msg = j.error === 'rate' ? '⚠️ ส่งเกิน 10 ครั้ง/ชม. ลองใหม่ภายหลัง' : j.error === 'auth' ? '⚠️ ล็อกอินหมดอายุ ออกแล้วเข้าใหม่' : j.error === 'badimg' ? '⚠️ รูปใหญ่เกินไป ลองแคปให้เล็กลง' : '⚠️ ส่งไม่สำเร็จ (' + r.status + ')';
    } catch (e) { R.busy = false; R.msg = '⚠️ เชื่อมต่อไม่ได้ ลองใหม่'; }
    paint();
  }
  function hook() {
    var p = document.getElementById('rbaiPanel'); if (!p) return;
    var ch = p.querySelector('.rbai-chips');
    if (ch && !ch.querySelector('.rbrep-chip')) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'rbrep-chip'; b.textContent = '🆘 แจ้งปัญหาแดชบอร์ด';
      b.onclick = function () { openBox(); }; ch.appendChild(b);
    }
    var inp = document.getElementById('rbaiInp');
    if (inp && !inp._rbrep) { inp._rbrep = 1; inp.addEventListener('paste', onPaste); }
    if (R.open && !document.getElementById('rbrepBox')) paint();
  }
  var css = document.createElement('style');
  css.textContent = '#rbrepBox{margin:8px 10px 0;border:1px solid #FECACA;background:#FFF7F7;border-radius:12px;padding:8px 10px;font-size:13px}'
    + '.rbrep-h{display:flex;justify-content:space-between;align-items:center;color:#B91C1C}.rbrep-x{border:0;background:none;cursor:pointer;font-size:14px;color:#991B1B}'
    + '.rbrep-tip{color:#6B7280;font-size:12px;margin:4px 0 6px;line-height:1.45}'
    + '.rbrep-imgs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}.rbrep-th{position:relative;width:64px;height:64px;border-radius:8px;overflow:hidden;border:1px solid #E5E7EB;background:#fff}.rbrep-th img{width:100%;height:100%;object-fit:cover}.rbrep-th button{position:absolute;top:2px;right:2px;border:0;border-radius:99px;background:rgba(0,0,0,.6);color:#fff;font-size:10px;width:18px;height:18px;cursor:pointer;line-height:18px;padding:0}'
    + '.rbrep-add{width:64px;height:64px;border:1px dashed #F87171;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;color:#B91C1C;cursor:pointer;text-align:center;line-height:1.3;background:#fff}.rbrep-add input{display:none}'
    + '#rbrepTxt{width:100%;box-sizing:border-box;border:1px solid #E5E7EB;border-radius:8px;padding:6px 8px;font:inherit;font-size:13px;resize:vertical}'
    + '.rbrep-f{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px}.rbrep-msg{font-size:12px;color:#374151}'
    + '.rbrep-send{border:0;background:#DC2626;color:#fff;border-radius:99px;padding:6px 14px;font:inherit;font-size:13px;cursor:pointer}.rbrep-send:disabled{background:#FCA5A5;cursor:default}'
    + '.rbai-chips .rbrep-chip{border-color:#FECACA!important;background:#FEF2F2!important;color:#B91C1C!important}';
  document.head.appendChild(css);
  new MutationObserver(hook).observe(document.documentElement, { childList: true, subtree: true });
  hook();
  window.rbAiReport = { open: openBox, close: closeBox, send: send, files: addFiles, rm: function (i) { R.imgs.splice(i, 1); R.msg = ''; paint(); }, _R: R };
})();
