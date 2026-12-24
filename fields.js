/* ช่องข้อมูลส่วนตัว ที่อยู่ และที่ทำงาน ใช้ร่วมกันทั้งหน้าสมัครและหน้าแก้ไขข้อมูล */
var OTHER = 'อื่น ๆ';
var ZONES = [
  'เชียงใหม่ แม่ฮ่องสอน ลำปาง ลำพูน เชียงราย น่าน พะเยา แพร่', 'ตาก พิษณุโลก เพชรบูรณ์ สุโขทัย อุตรดิตถ์',
  'ชัยนาท กำแพงเพชร พิจิตร นครสวรรค์ อุทัยธานี', 'นนทบุรี ปทุมธานี พระนครศรีอยุธยา สระบุรี ลพบุรี สิงห์บุรี อ่างทอง นครนายก',
  'กาญจนบุรี นครปฐม ราชบุรี สุพรรณบุรี ประจวบคีรีขันธ์ เพชรบุรี สมุทรสงคราม สมุทรสาคร', 'จันทบุรี ฉะเชิงเทรา ชลบุรี ตราด ปราจีนบุรี ระยอง สมุทรปราการ สระแก้ว',
  'กาฬสินธุ์ ขอนแก่น มหาสารคาม ร้อยเอ็ด', 'นครพนม บึงกาฬ เลย สกลนคร หนองคาย หนองบัวลำภู อุดรธานี', 'ชัยภูมิ นครราชสีมา บุรีรัมย์ สุรินทร์',
  'มุกดาหาร ยโสธร ศรีสะเกษ อำนาจเจริญ อุบลราชธานี', 'กระบี่ ชุมพร นครศรีธรรมราช พังงา ภูเก็ต ระนอง สุราษฎร์ธานี', 'ตรัง นราธิวาส ปัตตานี พัทลุง ยะลา สงขลา สตูล', 'กรุงเทพมหานคร'
];
var zoneOf = function (p) { return p ? ZONES.findIndex(function (z) { return z.split(' ').includes(p); }) + 1 : 0; };

/* วันเกิด: เลือกวัน เดือน และปี พ.ศ. (ช่อง birthDate คือวันที่) ส่งค่าเป็น yyyy-mm-dd ปี ค.ศ. */
var TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
function birthField(form) {
  var E = form.elements, two = function (n) { return ('0' + n).slice(-2); }, now = new Date().getFullYear();
  var put = function (sel, first, list) { sel.append(el('option', { value: '' }, first)); list.forEach(function (x) { sel.append(el('option', { value: x[0] }, x[1])); }); };
  put(E.birthDate, 'วัน', Array.from({ length: 31 }, function (_, i) { return [two(i + 1), String(i + 1)]; }));
  put(E.birthMonth, 'เดือน', TH_MONTHS.map(function (m, i) { return [two(i + 1), m]; }));
  put(E.birthYear, 'ปี พ.ศ.', Array.from({ length: 83 }, function (_, i) { return [String(now - 18 - i), String(now - 18 - i + 543)]; }));
  var get = function () { var p = [E.birthYear.value, E.birthMonth.value, E.birthDate.value]; return p.some(Boolean) ? p.join('-') : ''; };
  return {
    get: get,
    set: function (v) { var p = (v || '--').split('-'); E.birthYear.value = p[0]; E.birthMonth.value = p[1]; E.birthDate.value = p[2]; },
    error: function (optional) {
      var v = get();
      if (!v) return optional ? '' : 'เลือกวัน เดือน ปีเกิด';
      if (v.length !== 10) return 'เลือกให้ครบทั้งวัน เดือน และปี';
      var d = new Date(v + 'T00:00:00Z');
      if (isNaN(d) || d.toISOString().slice(0, 10) !== v) return 'ไม่มีวันที่นี้ ตรวจสอบวันและเดือนอีกครั้ง';
      return age(v) < 18 ? 'ผู้สมัครต้องมีอายุ 18 ปีขึ้นไป' : '';
    }
  };
}
function age(v) { // v = yyyy-mm-dd
  var n = new Date(), p = v.split('-').map(Number);
  return n.getFullYear() - p[0] - (n.getMonth() + 1 < p[1] || (n.getMonth() + 1 === p[1] && n.getDate() < p[2]) ? 1 : 0);
}

function personForm(form) {
  var E = form.elements, data = null, hospitals = [], birth = birthField(form);
  var val = function (n) { return E[n] ? (E[n].value || '').replace(/\s+/g, ' ').trim() : ''; };
  var need = function (n, msg) { return function () { return val(n) ? '' : msg; }; };
  var th = function (a, b) { return a.localeCompare(b, 'th'); };

  function options(sel, list, first, value) {
    sel.replaceChildren.apply(sel, [el('option', { value: '' }, first)].concat(list.map(function (x) {
      return Array.isArray(x) ? el('option', { value: x[0] }, x[1]) : el('option', { value: x }, x);
    })));
    sel.value = value || '';
    if (sel.selectedIndex < 0) sel.value = '';
    sel.disabled = !list.length;
  }
  var provinces = function () { return Object.keys(data).sort(function (a, b) { return a === 'กรุงเทพมหานคร' ? -1 : b === 'กรุงเทพมหานคร' ? 1 : th(a, b); }); };
  function districts(v) {
    var d = data && data[val('province')];
    options(E.district, d ? Object.keys(d).sort(th) : [], d ? 'เลือกอำเภอ/เขต' : 'เลือกจังหวัดก่อน', v);
  }
  function subs(v) {
    var d = data && data[val('province')] && data[val('province')][val('district')];
    options(E.subdistrict, d ? d.map(function (x) { return x[0]; }).sort(th) : [], d ? 'เลือกตำบล/แขวง' : 'เลือกอำเภอก่อน', v);
  }
  // ส่วนใหญ่มีรหัสเดียวและเลือกให้เอง บางตำบลมีหลายรหัสตามหมู่หรือถนน จึงให้เลือก
  function codes(v) {
    var d = data && data[val('province')] && data[val('province')][val('district')];
    var hit = d && d.find(function (x) { return x[0] === val('subdistrict'); });
    var many = hit && Array.isArray(hit[1]);
    var list = !hit ? [] : many ? hit[1].map(function (c) { return [c[0], c[0] + (c[1] ? ' - ' + c[1] : '')]; }) : [hit[1]];
    options(E.postcode, list, many ? 'เลือกรหัสไปรษณีย์' : 'แสดงอัตโนมัติ', v || (list.length === 1 ? list[0] : ''));
    $('.codehint', form).hidden = !many;
    if (val('postcode')) setError('postcode', '', form);
  }
  // โรงพยาบาลในเขตของจังหวัดที่เลือก จากทะเบียนที่เจ้าหน้าที่ดูแล
  function hospitalList(v) {
    var z = zoneOf(val('workProvince'));
    var list = hospitals.filter(function (h) { return h[2] === String(z); }).sort(function (a, b) { return th(a[1], b[1]); }).map(function (h) { return [h[0], 'โรงพยาบาล' + h[1]]; });
    options(E.workCode, z ? list.concat([['other', 'ไม่พบในรายการ หรือทำงานที่หน่วยงานอื่น']]) : [], z ? 'เลือกโรงพยาบาล' : 'เลือกจังหวัดที่ปฏิบัติงานก่อน', v);
  }
  function others() {
    $$('[data-other]', form).forEach(function (box) {
      var on = val(box.dataset.other) === OTHER;
      box.hidden = !on;
    });
    $('.manual', form).hidden = val('workCode') !== 'other';
    var hit = hospitals.find(function (h) { return h[0] === val('workCode'); });
    $('.level', form).textContent = hit ? 'ระดับ ' + hit[3] : ''; $('.level', form).hidden = !hit;
    var z = zoneOf(val('workProvince'));
    $('.zone', form).textContent = z ? 'เขตสุขภาพที่ ' + z : 'แสดงเมื่อเลือกจังหวัด';
  }

  form.addEventListener('change', function (ev) {
    var n = ev.target.name;
    if (n === 'province') { districts(); subs(); codes(); }
    if (n === 'district') { subs(); codes(); }
    if (n === 'subdistrict') codes();
    if (n === 'workProvince') hospitalList();
    others();
  });
  form.addEventListener('input', function (ev) {
    var n = ev.target.name;
    if (n && ev.target.type !== 'file') setError(n.replace(/Other$/, '').replace(/^birth.*/, 'birthDate'), '', form);
  });

  var checks = {
    person: {
      prefix: function () { return !val('prefix') ? 'เลือกคำนำหน้า' : val('prefix') === OTHER && !val('prefixOther') ? 'ระบุคำนำหน้า' : ''; },
      firstName: need('firstName', 'กรอกชื่อ'), lastName: need('lastName', 'กรอกสกุล'),
      citizenId: function () { return !E.citizenId || validCitizenId(digits(val('citizenId'))) ? '' : 'เลขไม่ถูกต้อง ตรวจสอบตัวเลข 13 หลักบนบัตร'; },
      birthDate: function () { return birth.error(form.dataset.honorary === '1'); },
      phone: function () { return /^0\d{8,9}$/.test(digits(val('phone'))) ? '' : 'ขึ้นต้นด้วย 0 และมี 9-10 หลัก'; },
      email: function () { return /^[^\s@<>,;"']+@[^\s@<>,;"']+\.[a-z]{2,}$/i.test(val('email')) ? '' : 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@example.com'; }
    },
    address: {
      houseNo: need('houseNo', 'กรอกบ้านเลขที่'), province: need('province', 'เลือกจังหวัด'), district: need('district', 'เลือกอำเภอ/เขต'),
      subdistrict: need('subdistrict', 'เลือกตำบล/แขวง'), postcode: need('postcode', 'เลือกรหัสไปรษณีย์')
    },
    work: {
      workProvince: need('workProvince', 'เลือกจังหวัดที่ปฏิบัติงาน'), workCode: need('workCode', 'เลือกโรงพยาบาลหรือหน่วยงาน'),
      workType: function () { return val('workCode') !== 'other' ? '' : !val('workType') ? 'เลือกประเภทหน่วยงาน' : val('workType') === OTHER && !val('workTypeOther') ? 'ระบุประเภทหน่วยงาน' : ''; },
      workplace: function () { return val('workCode') === 'other' && !val('workplace') ? 'กรอกชื่อหน่วยงาน' : ''; }, position: function () { return !val('position') ? 'เลือกตำแหน่ง' : val('position') === OTHER && !val('positionOther') ? 'ระบุตำแหน่ง' : ''; }
    }
  };
  // ตรวจทันทีเมื่อออกจากช่องที่กรอกแล้ว
  form.addEventListener('focusout', function (ev) {
    var n = ev.target.name;
    if (!n || !ev.target.value || ev.target.type === 'radio' || n === 'birthDate') return;
    Object.values(checks).forEach(function (c) { if (c[n]) setError(n, c[n](), form); });
  });

  var NAMES = ['firstName', 'lastName', 'citizenId', 'phone', 'email', 'houseNo', 'soi', 'road', 'subdistrict', 'district', 'province', 'postcode', 'workplace', 'department', 'workProvince', 'licenseNo'];
  function values() {
    var o = {};
    NAMES.forEach(function (n) { if (E[n]) o[n] = val(n); });
    ['prefix', 'workType', 'position'].forEach(function (n) { o[n] = val(n) === OTHER ? val(n + 'Other') : val(n); });
    var hit = hospitals.find(function (h) { return h[0] === val('workCode'); });
    o.birthDate = birth.get();
    o.workCode = hit ? hit[0] : '';
    if (hit) { o.workplace = 'โรงพยาบาล' + hit[1]; o.workType = ''; }
    return o;
  }
  async function load() {
    var box = $('.addrfail', form);
    try {
      if (!data) {
        var res = await fetch('assets/thai-address.json');
        if (!res.ok) throw new Error();
        data = await res.json();
      }
      box.hidden = true;
      if (!E.province.options.length || E.province.disabled) options(E.province, provinces(), 'เลือกจังหวัด');
    } catch (e) { box.hidden = false; }
  }
  $('.addrfail button', form).addEventListener('click', load);
  options(E.workProvince, ZONES.join(' ').split(' ').sort(th), 'เลือกจังหวัด');
  options(E.position, [OTHER], 'เลือกตำแหน่ง'); options(E.province, [], 'กำลังโหลดรายชื่อจังหวัด'); districts(); subs(); codes(); hospitalList(); others();
  var ready = load();

  async function fill(p) {
    await ready;
    birth.set(p.birthDate);
    NAMES.forEach(function (n) { if (E[n] && !/^(province|district|subdistrict|postcode)$/.test(n)) E[n].value = p[n] || ''; });
    ['prefix', 'workType', 'position'].forEach(function (n) {
      var known = E[n].options ? Array.from(E[n].options, function (o) { return o.value; }) : Array.from(E[n], function (o) { return o.value; });
      var std = known.includes(p[n]) && p[n] !== OTHER;
      E[n].value = std ? p[n] : p[n] ? OTHER : '';
      E[n + 'Other'].value = std ? '' : p[n] || '';
    });
    if (data) { E.province.value = p.province || ''; districts(p.district); subs(p.subdistrict); codes(p.postcode); }
    var listed = hospitals.some(function (h) { return h[0] === p.workCode; });
    hospitalList(listed ? p.workCode : p.workplace ? 'other' : '');
    if (listed) { E.workplace.value = ''; E.workType.value = ''; }
    others();
  }
  /* รายชื่อโรงพยาบาลและตำแหน่งจากค่าที่เจ้าหน้าที่ตั้งไว้ */
  function setLists(c) {
    hospitals = c.hospitals || []; hospitalList(val('workCode'));
    options(E.position, (c.positions || []).concat(OTHER), 'เลือกตำแหน่ง', val('position'));
    others();
  }
  /* แสดงข้อผิดพลาดทั้งกลุ่ม แล้วพาไปช่องแรกที่ต้องแก้ */
  function check(group) {
    var first = null;
    Object.keys(group).forEach(function (k) { var m = group[k](); setError(k, m, form); if (m && !first) first = k; });
    if (first) { var i = $$('[name="' + first + '"]', form)[0]; i.focus(); i.scrollIntoView({ block: 'center' }); }
    return !first;
  }
  return { val: val, values: values, fill: fill, checks: checks, check: check, setLists: setLists };
}

function thaiLong(v) { var p = v.split('-'); return Number(p[2]) + ' ' + TH_MONTHS[p[1] - 1] + ' พ.ศ. ' + (Number(p[0]) + 543); }
function addressText(v) {
  var bkk = v.province === 'กรุงเทพมหานคร', strip = function (x, r) { return x.replace(r, ''); };
  return [v.houseNo, v.soi && 'ซอย' + strip(v.soi, /^(ซอย|ซ\.)\s*/), v.road && 'ถนน' + strip(v.road, /^(ถนน|ถ\.)\s*/),
    (bkk ? 'แขวง' : 'ตำบล') + v.subdistrict, (bkk ? 'เขต' : 'อำเภอ') + v.district, (bkk ? '' : 'จังหวัด') + v.province, v.postcode].filter(Boolean).join(' ');
}
function rowsInto(dl, pairs) {
  dl.replaceChildren.apply(dl, pairs.filter(function (x) { return x[1]; }).flatMap(function (x) { return [el('dt', {}, x[0]), el('dd', {}, x[1])]; }));
}
