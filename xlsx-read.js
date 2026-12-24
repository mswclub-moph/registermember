/* อ่านไฟล์ .xlsx ในเบราว์เซอร์โดยไม่ส่งไฟล์ออกไปที่ใด: คืน { ชื่อแท็บ: [[ค่าในเซลล์]] } วันที่คืนเป็นตัวเลขของ Excel */
async function readXlsx(file) {
  var bad = function () { return new Error('เปิดไฟล์นี้ไม่ได้ ใช้ไฟล์ Excel นามสกุล .xlsx ที่บันทึกจากแบบฟอร์ม'); };
  if (file.size > 5 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 5 MB');
  var buf = await file.arrayBuffer(), v = new DataView(buf), end = buf.byteLength - 22, files = {};
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw bad();
  var at = v.getUint32(end + 16, true), n = v.getUint16(end + 10, true), utf = new TextDecoder();
  for (var i = 0; i < n; i++) {
    if (v.getUint32(at, true) !== 0x02014b50) throw bad();
    var len = v.getUint16(at + 28, true);
    files[utf.decode(new Uint8Array(buf, at + 46, len))] = { how: v.getUint16(at + 10, true), size: v.getUint32(at + 20, true), full: v.getUint32(at + 24, true), at: v.getUint32(at + 42, true) };
    at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  async function xml(name) {
    var f = files[name]; if (!f) return null;
    if (f.full > 40 * 1024 * 1024) throw new Error('ไฟล์มีข้อมูลมากเกินไป');
    var start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = new Blob([new Uint8Array(buf, start, f.size)]);
    var text = f.how === 0 ? await raw.text() : await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    return new DOMParser().parseFromString(text, 'application/xml');
  }
  var tags = function (node, t) { return Array.from(node.getElementsByTagNameNS('*', t)); };
  // ข้ามคำอ่านกำกับ (rPh) เพื่อไม่ให้ข้อความซ้ำ
  var words = function (node) { return tags(node, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); };
  try {
    var book = await xml('xl/workbook.xml'), rels = await xml('xl/_rels/workbook.xml.rels'), str = await xml('xl/sharedStrings.xml');
    var shared = str ? tags(str, 'si').map(words) : [], path = {}, out = {};
    tags(rels, 'Relationship').forEach(function (r) { var t = r.getAttribute('Target'); path[r.getAttribute('Id')] = t[0] === '/' ? t.slice(1) : 'xl/' + t; });
    for (var s of tags(book, 'sheet')) {
      var id = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id'), doc = await xml(path[id]), rows = [];
      if (!doc) continue;
      tags(doc, 'c').forEach(function (c) {
        var m = /^([A-Z]+)(\d+)$/.exec(c.getAttribute('r')); if (!m) return;
        var col = m[1].split('').reduce(function (a, x) { return a * 26 + x.charCodeAt(0) - 64; }, 0) - 1, kind = c.getAttribute('t'), val = tags(c, 'v')[0], x;
        if (kind === 'inlineStr') x = words(c); else if (!val) return; else if (kind === 's') x = shared[Number(val.textContent)]; else x = kind === 'str' || kind === 'b' || kind === 'e' ? val.textContent : Number(val.textContent);
        (rows[m[2] - 1] = rows[m[2] - 1] || [])[col] = x;
      });
      out[s.getAttribute('name')] = rows;
    }
    return out;
  } catch (e) { throw e.message && /ไฟล์/.test(e.message) ? e : bad(); }
}

/* จับคู่หัวตารางของแบบฟอร์มสมาชิกชุดก่อตั้งกับข้อมูลในระบบ */
var FOUNDER_COLS = { 'ลำดับ': 'no', 'คำนำหน้า': 'prefix', 'ชื่อ': 'firstName', 'สกุล': 'lastName', 'เลขประจำตัวประชาชน': 'citizenId', 'วันเดือนปีเกิด': 'birthDate', 'หมายเลขโทรศัพท์': 'phone', 'Email': 'email',
  'จังหวัดที่ปฏิบัติงาน': 'workProvince', 'โรงพยาบาล/หน่วยงาน': 'workplace', 'ประเภทหน่วยงาน': 'workType', 'ตำแหน่ง': 'position', 'กลุ่มงาน/ฝ่าย': 'department', 'เลขที่ใบอนุญาต': 'licenseNo',
  'บ้านเลขที่': 'houseNo', 'ตรอก/ซอย': 'soi', 'ถนน': 'road', 'ตำบล/แขวง': 'subdistrict', 'อำเภอ/เขต': 'district', 'จังหวัด': 'province', 'รหัสไปรษณีย์': 'postcode' };

async function readFounders(file) {
  var book = await readXlsx(file), rows = book['กรอกข้อมูล'] || Object.values(book)[0] || [], keys = null, list = [];
  rows.forEach(function (r, i) {
    var cell = Array.from(r || [], function (x) { return x === undefined || x === null ? '' : typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : x; });
    if (!keys) {
      var names = cell.map(function (x) { return FOUNDER_COLS[String(x).replace(/\*|\(.*\)/g, '').trim()]; });
      if (names.includes('firstName') && names.includes('citizenId')) keys = names;
      return;
    }
    var o = {}; keys.forEach(function (k, c) { if (k) o[k] = cell[c] === undefined ? '' : cell[c]; });
    if (/ตัวอย่าง/.test(o.no) || !Object.keys(o).some(function (k) { return k !== 'no' && o[k] !== ''; })) return;
    o.row = i + 1; o.birthDate = birthIso(o.birthDate);
    // Excel ตัดเลข 0 นำหน้าเบอร์โทรออกถ้าเซลล์เป็นตัวเลข
    if (typeof o.phone === 'number' && String(o.phone).length < 10) o.phone = '0' + o.phone;
    delete o.no; Object.keys(o).forEach(function (k) { if (k !== 'row') o[k] = String(o[k]); });
    var code = /^(\d{5}|\d{9})\s/.exec(o.workplace); o.workCode = code ? code[1] : '';
    list.push(o);
  });
  if (!keys) throw new Error('ไม่พบหัวตารางของแบบฟอร์มในไฟล์นี้ ดาวน์โหลดแบบฟอร์มแล้วกรอกใหม่');
  if (!list.length) throw new Error('ยังไม่มีข้อมูลในไฟล์ กรอกตั้งแต่แถวที่ 5 เป็นต้นไป');
  if (list.length > 300) throw new Error('นำเข้าได้ครั้งละไม่เกิน 300 คน แบ่งไฟล์แล้วนำเข้าหลายครั้ง');
  return list;
}
/* รับ 15/06/2533, 15-6-1990 หรือวันที่ของ Excel คืน yyyy-mm-dd ปี ค.ศ. ถ้าอ่านไม่ออกคืนข้อความเดิมเพื่อให้ระบบแจ้งแถวที่ผิด */
function birthIso(v) {
  if (v === '') return '';
  var y, m, d, p;
  if (typeof v === 'number') { var t = new Date(Math.round((v - 25569) * 864e5)); y = t.getUTCFullYear(); m = t.getUTCMonth() + 1; d = t.getUTCDate(); }
  else if ((p = /^(\d{1,2})[\/.\- ](\d{1,2})[\/.\- ](\d{4})$/.exec(v))) { d = +p[1]; m = +p[2]; y = +p[3]; }
  else return v;
  if (y > 2400) y -= 543;
  return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2);
}
