/* ใช้ร่วมกันทุกหน้า */
var $ = function (s, root) { return (root || document).querySelector(s); };
var $$ = function (s, root) { return Array.from((root || document).querySelectorAll(s)); };

function el(tag, props) {
  var n = document.createElement(tag);
  Object.keys(props || {}).forEach(function (k) {
    if (k in n) n[k] = props[k]; else n.setAttribute(k, props[k]);
  });
  Array.from(arguments).slice(2).forEach(function (c) { if (c != null) n.append(c); });
  return n;
}

async function api(action, data) {
  if (!/^https?:\/\//.test(window.API_URL || '')) {
    throw new Error('ยังไม่ได้เชื่อมระบบ: วาง URL ของ Apps Script ในไฟล์ config.js');
  }
  var ctrl = new AbortController();
  var timer = setTimeout(function () { ctrl.abort(); }, 90000);
  var out;
  try {
    // text/plain เพื่อไม่ให้เบราว์เซอร์ส่ง preflight ซึ่ง Apps Script ไม่รองรับ
    var res = await fetch(window.API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({}, data, { action: action })), signal: ctrl.signal
    });
    out = await res.json();
  } catch (e) {
    throw new Error('เชื่อมต่อระบบไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง');
  } finally { clearTimeout(timer); }
  if (!out.ok) {
    var err = new Error(out.error);
    err.field = out.field; err.code = out.code;
    throw err;
  }
  return out.data;
}

async function busy(btn, label, fn) {
  var old = btn.textContent;
  btn.disabled = true; btn.textContent = label;
  try { return await fn(); } finally { btn.disabled = false; btn.textContent = old; }
}

function digits(v) { return String(v || '').replace(/\D/g, ''); }

function validCitizenId(id) {
  if (!/^[1-9]\d{12}$/.test(id)) return false;
  var sum = 0;
  for (var i = 0; i < 12; i++) sum += Number(id[i]) * (13 - i);
  return (11 - sum % 11) % 10 === Number(id[12]);
}

/* แสดง/ล้างข้อความผิดพลาดใต้ช่องกรอก */
function setError(name, msg, root) {
  var box = $('[data-err="' + name + '"]', root);
  if (!box) return false;
  box.textContent = msg || ''; box.hidden = !msg;
  $$('[name="' + name + '"]', root).forEach(function (i) {
    if (msg) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', box.id); }
    else i.removeAttribute('aria-invalid');
  });
  return true;
}
function showAlert(box, msg) { box.textContent = msg || ''; box.hidden = !msg; if (msg) box.scrollIntoView({ block: 'nearest' }); }

/* ---------- สลิป: ย่อรูปก่อนส่ง เพื่อให้ส่งจากมือถือได้เร็ว ---------- */
function readBase64(blob) {
  return new Promise(function (ok, no) {
    var r = new FileReader();
    r.onload = function () { ok(String(r.result).split(',')[1]); };
    r.onerror = no; r.readAsDataURL(blob);
  });
}
async function prepareSlip(file) {
  if (file.type === 'application/pdf') {
    if (file.size > 5 * 1024 * 1024) throw new Error('ไฟล์สลิปใหญ่เกิน 5 MB');
    return { data: await readBase64(file), name: file.name };
  }
  var url = URL.createObjectURL(file);
  try {
    var img = new Image();
    img.src = url;
    await img.decode();
    var k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    var c = el('canvas', { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
    var g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    var preview = c.toDataURL('image/jpeg', 0.88);
    return { data: preview.split(',')[1], name: file.name, preview: preview };
  } catch (e) {
    throw new Error('เปิดไฟล์นี้ไม่ได้ ใช้ไฟล์ JPG, PNG หรือ PDF');
  } finally { URL.revokeObjectURL(url); }
}

/* ช่องแนบสลิป: คืนฟังก์ชันที่ให้ค่าสลิปปัจจุบัน */
function slipPicker(root, onError) {
  var current = null, pick = 0, input = $('input[type=file]', root), label = $('label', root);
  var first = label.textContent;
  input.addEventListener('change', async function () {
    var f = input.files[0], mine = ++pick;
    if (!f) return;
    onError('');
    try {
      var s = await prepareSlip(f);
      if (mine !== pick) return;
      current = s;
      label.replaceChildren();
      if (s.preview) label.append(el('img', { src: s.preview, alt: 'ตัวอย่างสลิปที่เลือก' }));
      label.append(s.name, el('br'), 'กดเพื่อเปลี่ยนไฟล์');
    } catch (e) {
      if (mine !== pick) return;
      current = null; label.textContent = first; onError(e.message);
    }
    input.value = '';
  });
  return function () { return current && { data: current.data }; };
}

function paymentBox(box, c) {
  var copy = el('button', { type: 'button', className: 'plain small', textContent: 'คัดลอกเลขบัญชี' });
  copy.addEventListener('click', async function () {
    try { await navigator.clipboard.writeText(digits(c.accountNo)); copy.textContent = 'คัดลอกแล้ว'; }
    catch (e) { copy.textContent = 'คัดลอกไม่ได้ เลือกตัวเลขเอง'; }
    setTimeout(function () { copy.textContent = 'คัดลอกเลขบัญชี'; }, 2500);
  });
  box.replaceChildren(
    el('p', {}, 'โอนค่าสมัครสมาชิก ', el('strong', {}, baht(c.fee))),
    el('div', { className: 'no' }, el('span', {}, c.accountNo), copy),
    el('div', { className: 'bank' }, c.bankLogo ? el('img', { src: c.bankLogo, alt: '' }) : bankIcon(), el('div', {}, el('strong', {}, c.bankName), el('div', {}, 'ชื่อบัญชี ' + c.accountName))),
    c.accountNote ? el('p', { className: 'paynote' }, el('strong', {}, 'หมายเหตุ '), c.accountNote) : '');
}
function bankIcon() {
  var s = el('span', { className: 'bankicon' });
  s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10 12 4l9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/></svg>';
  return s;
}
function baht(n) { return Number(n).toLocaleString('th-TH') + ' บาท'; }

function fillClub(c) {
  if ($('#fee')) $('#fee').textContent = c.fee ? baht(c.fee) : 'รอประกาศ';
  $$('.contact').forEach(function (a) { a.textContent = c.contactEmail; a.href = 'mailto:' + c.contactEmail; });
}
