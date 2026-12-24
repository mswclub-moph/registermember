/* บัตรสมาชิกดิจิทัล 3 แบบ มีด้านหน้าและด้านหลัง วาดเป็นภาพ 1012 x 638 (สัดส่วนบัตรมาตรฐาน) */
var CARD_STYLES = { 1: 'ซุ้มโค้ง', 2: 'สี่สี', 3: 'แถบเหลือง' };

/* c = {name, memberNo, type, workplace, zone}, o = {photo: dataURL, url: ที่อยู่ตรวจสอบบัตร, email} */
async function drawCard(c, style, side, o) {
  var HEAD = 'Anuphan, "Plex Thai", Tahoma', BODY = '"Plex Thai", Tahoma', W = 1012, H = 638;
  var LEAF = '#00502f', DEEP = '#07524e', TEAL = '#0b6e69', SUN = '#fff100', INK = '#16302a', MUTED = '#4b645e', PALE = '#d8efec';
  await Promise.all(['700 40px Anuphan', '600 40px Anuphan', '500 30px "Plex Thai"', '400 30px "Plex Thai"'].map(function (f) { return document.fonts.load(f, 'กA'); })).catch(function () {});
  var load = async function (src) { var i = new Image(); i.src = src; await i.decode(); return i; };
  var logo = await load(window.CARD_LOGO || 'assets/logo.png');
  var photo = side === 'front' && o.photo ? await load(o.photo).catch(function () { return null; }) : null;
  var cv = el('canvas', { width: W, height: H }), g = cv.getContext('2d');

  // ข้อความที่ยาวจะย่อขนาดลงก่อน แล้วจึงตัดท้าย
  function text(t, x, y, max, size, weight, font, color, align) {
    g.fillStyle = color; g.textAlign = align || 'left';
    var least = Math.round(size * .62);
    do { g.font = weight + ' ' + size + 'px ' + font; } while (g.measureText(t).width > max && --size > least);
    while (g.measureText(t).width > max && t.length > 2) t = t.slice(0, -2).trim() + '…';
    g.fillText(t, x, y);
  }
  function rect(x, y, w, h, color, r) { g.fillStyle = color; g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); }
  function pill(t, x, y, bg, color) { g.font = '600 25px ' + HEAD; var w = g.measureText(t).width + 40; rect(x, y, w, 46, bg, 23); text(t, x + 20, y + 32, 400, 25, 600, HEAD, color); }
  // วางรูปให้เต็มกรอบ โดยยึดส่วนบนไว้เพื่อไม่ตัดศีรษะ
  function picture(x, y, w, h) {
    if (photo) {
      var k = Math.max(w / photo.naturalWidth, h / photo.naturalHeight), pw = photo.naturalWidth * k, ph = photo.naturalHeight * k;
      g.drawImage(photo, x + (w - pw) / 2, y + (h - ph) * .15, pw, ph);
      return;
    }
    rect(x, y, w, h, '#e3f4f2'); g.fillStyle = '#9cc9c3';
    g.beginPath(); g.arc(x + w / 2, y + h * .42, w * .19, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + w / 2, y + h, w * .38, h * .33, 0, Math.PI, 0); g.fill();
  }
  function framed(x, y, w, h, r) {
    rect(x - 8, y - 8, w + 16, h + 16, '#fff', r + 6);
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); picture(x, y, w, h); g.restore();
  }
  function qr(x, y, size) {
    var q = qrcode(0, 'M'); q.addData(o.url); q.make();
    var n = q.getModuleCount(), m = Math.floor(size / (n + 4)), off = (size - m * n) / 2;
    rect(x, y, size, size, '#fff', 16); g.fillStyle = '#00321d';
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x + off + k * m, y + off + r * m, m, m);
  }
  var CLUB1 = 'ชมรมนักสังคมสงเคราะห์ทางการแพทย์', CLUB2 = 'สำนักงานปลัดกระทรวงสาธารณสุข', EN = 'Thai Medical Social Worker Club (TMSWC)';
  var zone = c.zone ? 'เขตสุขภาพที่ ' + c.zone : '';
  var COLORS = ['#00aeef', '#ee008c', '#1414e6', '#c800ff'];
  style = String(style);
  if (!CARD_STYLES[style]) style = '1';

  if (side === 'back') {
    var dark = style === '1', ink = dark ? '#fff' : LEAF, soft = dark ? PALE : MUTED;
    rect(0, 0, W, H, dark ? DEEP : '#fff');
    if (style === '1') { // QR อยู่ในซุ้มเดียวกับรูปด้านหน้า
      g.fillStyle = '#fff'; g.strokeStyle = SUN; g.lineWidth = 20;
      [242, 190].forEach(function (r) { g.beginPath(); g.moveTo(802 - r, H + 20); g.lineTo(802 - r, 330); g.arc(802, 330, r, Math.PI, 0); g.lineTo(802 + r, H + 20); if (r === 190) g.fill(); g.stroke(); });
    }
    if (style === '2') COLORS.forEach(function (k, i) { rect(i * W / 4, 0, W / 4 + 1, 26, k); });
    if (style === '3') { rect(0, 0, W, 150, SUN); rect(0, 150, W, 12, '#45bfba'); }
    // ด้านหลังมีเฉพาะข้อมูลชมรมและ QR ข้อมูลสมาชิกอยู่ด้านหน้าเท่านั้น
    var y = style === '3' ? 180 : 84;
    g.drawImage(logo, 48, y, 176, 176);
    text(CLUB1, 48, y + 238, 470, 31, 600, HEAD, ink); text(CLUB2, 48, y + 278, 470, 25, 400, BODY, soft); text(EN, 48, y + 314, 470, 23, 500, BODY, soft);
    text('88/33 หมู่ที่ 8 ถนนติวานนท์ ตำบลตลาดขวัญ', 48, y + (style === '3' ? 352 : 402), 470, 22, 400, BODY, soft);
    text('อำเภอเมืองนนทบุรี จังหวัดนนทบุรี 11000', 48, y + (style === '3' ? 382 : 434), 470, 22, 400, BODY, soft);
    text(o.email || '', 48, y + (style === '3' ? 420 : 478), 470, 24, 500, BODY, ink);
    if (!dark) { g.strokeStyle = '#cfe0dc'; g.lineWidth = 3; g.beginPath(); g.roundRect(652, 222, 300, 300, 18); g.stroke(); }
    if (dark) qr(662, 278, 280); else qr(656, 226, 292);
    text('สแกนเพื่อตรวจสอบสมาชิก', 802, dark ? 594 : 572, 330, 25, 500, BODY, LEAF, 'center');
    return cv;
  }

  if (style === '2') {
    rect(0, 0, W, H, '#fff');
    COLORS.forEach(function (k, i) { rect(632 + i * 95, 0, 96, H, k); });
    framed(684, 116, 276, 406, 18);
    g.drawImage(logo, 44, 34, 124, 124);
    text(CLUB1, 188, 86, 420, 26, 600, HEAD, LEAF); text(CLUB2, 188, 122, 420, 21, 400, BODY, MUTED);
    text(c.name, 48, 264, 550, 52, 700, HEAD, LEAF);
    text(c.workplace, 48, 316, 550, 28, 400, BODY, INK); text(zone, 48, 356, 550, 25, 400, BODY, MUTED);
    pill(c.type, 48, 408, LEAF, '#fff');
    text('เลขที่สมาชิก', 48, 516, 550, 24, 400, BODY, MUTED); text(c.memberNo, 48, 584, 550, 62, 700, HEAD, TEAL);
  } else if (style === '3') {
    rect(0, 0, W, H, '#fff'); rect(0, 0, W, 226, SUN); rect(0, 226, W, 12, '#45bfba');
    g.drawImage(logo, 40, 36, 154, 154);
    text(CLUB1, 218, 92, 450, 28, 600, HEAD, LEAF); text(CLUB2, 218, 132, 450, 23, 400, BODY, LEAF); text(EN, 218, 168, 450, 22, 500, BODY, LEAF);
    framed(706, 74, 262, 350, 16);
    text(c.name, 44, 330, 620, 54, 700, HEAD, LEAF); text(c.workplace, 44, 382, 620, 29, 400, BODY, INK); text(zone, 44, 422, 620, 26, 400, BODY, MUTED);
    rect(44, 468, W - 88, 3, '#cfe0dc');
    text('เลขที่สมาชิก', 44, 516, 500, 24, 400, BODY, MUTED); text(c.memberNo, 44, 584, 600, 62, 700, HEAD, TEAL);
    g.font = '600 25px ' + HEAD; pill(c.type, W - 44 - g.measureText(c.type).width - 40, 536, LEAF, '#fff');
  } else {
    rect(0, 0, W, H, DEEP);
    // รูปอยู่ในซุ้มโค้งสองชั้นตามตราชมรม
    var cx = 744, cy = 322, r = 196;
    g.save(); g.beginPath(); g.moveTo(cx - r, H); g.lineTo(cx - r, cy); g.arc(cx, cy, r, Math.PI, 0); g.lineTo(cx + r, H); g.closePath(); g.clip();
    rect(cx - r, cy - r, r * 2, H, '#fff'); picture(cx - r, cy - r, r * 2, H - cy + r); g.restore();
    g.strokeStyle = SUN; g.lineWidth = 20;
    [r, r + 56].forEach(function (k) { g.beginPath(); g.moveTo(cx - k, H + 20); g.lineTo(cx - k, cy); g.arc(cx, cy, k, Math.PI, 0); g.lineTo(cx + k, H + 20); g.stroke(); });
    g.drawImage(logo, 40, 34, 128, 128);
    text(CLUB1, 186, 86, 330, 24, 600, HEAD, '#fff'); text(CLUB2, 186, 120, 300, 20, 400, BODY, PALE);
    text(c.name, 44, 280, 415, 46, 700, HEAD, '#fff'); text(c.workplace, 44, 328, 415, 27, 400, BODY, '#fff'); text(zone, 44, 366, 415, 24, 400, BODY, PALE);
    pill(c.type, 44, 404, '#fff', LEAF);
    text('เลขที่สมาชิก', 44, 516, 415, 24, 400, BODY, PALE); text(c.memberNo, 44, 580, 415, 56, 700, HEAD, SUN);
  }
  return cv;
}
function thaiDate(d) { // dd/MM/yyyy -> 24 ธ.ค. 2569
  var m = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], p = d.split(/[\/ ]/);
  return Number(p[0]) + ' ' + m[p[1] - 1] + ' ' + (Number(p[2]) + 543);
}
function cardUrl(token) { return new URL('verify.html', location.href).href.split('#')[0] + '#' + token; }
