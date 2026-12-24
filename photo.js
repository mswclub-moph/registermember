/* เลือก ลาก และย่อขยายรูปถ่ายให้พอดีกรอบ 3:4 บนบัตรสมาชิก */
function photoPicker(root, onError) {
  var cv = $('canvas', root), g = cv.getContext('2d'), input = $('input[type=file]', root), zoom = $('input[type=range]', root), box = $('.zoombox', root);
  var W = 600, H = 800, img = null, x = 0, y = 0, changed = false, drag = null;
  cv.width = W; cv.height = H;

  function draw() {
    if (!img) {
      g.fillStyle = '#e3f4f2'; g.fillRect(0, 0, W, H); g.fillStyle = '#9cc9c3';
      g.beginPath(); g.arc(W / 2, 320, 120, 0, 7); g.fill();
      g.beginPath(); g.ellipse(W / 2, 760, 240, 260, 0, Math.PI, 0); g.fill(); g.fillRect(60, 758, 480, 42);
      return;
    }
    var k = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom.value, w = img.naturalWidth * k, h = img.naturalHeight * k;
    x = Math.max(W - w, Math.min(0, x)); y = Math.max(H - h, Math.min(0, y));
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(img, x, y, w, h);
  }
  function size() { var k = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom.value; return [img.naturalWidth * k, img.naturalHeight * k]; }
  async function open(src) {
    var i = new Image(); i.src = src; await i.decode();
    img = i; zoom.value = 1; zoom.dataset.old = 1;
    var s = size(); x = (W - s[0]) / 2; y = (H - s[1]) / 4;
    box.hidden = false; draw();
  }
  input.addEventListener('change', async function () {
    var f = input.files[0]; if (!f) return;
    onError('');
    var url = URL.createObjectURL(f);
    try { await open(url); changed = true; } catch (e) { onError('เปิดรูปนี้ไม่ได้ ใช้ไฟล์ JPG หรือ PNG'); }
    URL.revokeObjectURL(url); input.value = '';
  });
  zoom.addEventListener('input', function () { // ย่อขยายจากกลางกรอบ
    var r = zoom.value / zoom.dataset.old; zoom.dataset.old = zoom.value;
    x = W / 2 - (W / 2 - x) * r; y = H / 2 - (H / 2 - y) * r; changed = true; draw();
  });
  cv.addEventListener('pointerdown', function (e) { if (img) { drag = [e.clientX, e.clientY, x, y]; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var k = W / cv.clientWidth; x = drag[2] + (e.clientX - drag[0]) * k; y = drag[3] + (e.clientY - drag[1]) * k; changed = true; draw();
  });
  ['pointerup', 'pointercancel'].forEach(function (t) { cv.addEventListener(t, function () { drag = null; }); });
  cv.addEventListener('keydown', function (e) {
    var m = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, -15], ArrowDown: [0, 15] }[e.key];
    if (!m || !img) return;
    e.preventDefault(); x += m[0]; y += m[1]; changed = true; draw();
  });
  draw();
  return {
    get: function () { return img && changed ? { data: cv.toDataURL('image/jpeg', 0.88).split(',')[1] } : null; },
    set: function (src) { changed = false; if (src) return open(src).catch(function () {}); img = null; box.hidden = true; draw(); }
  };
}
