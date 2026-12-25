(function () {
  var ORDER = ['รอตรวจสอบสลิป', 'ขอสลิปใหม่', 'รอชำระเงิน', 'อนุมัติแล้ว', 'ไม่อนุมัติ', 'พ้นสมาชิกภาพ', 'ยกเลิกใบสมัคร'], CLOSED = ['ไม่อนุมัติ', 'พ้นสมาชิกภาพ', 'ยกเลิกใบสมัคร'], MEMBER = 'อนุมัติแล้ว', ALL = 'ทั้งหมด', HON = 'กิตติมศักดิ์';
  var TITLES = { home: 'ภาพรวม', apps: 'ใบสมัคร', members: 'สมาชิก', finance: 'รายงานการเงิน', requests: 'คำขอข้อมูลส่วนบุคคล', hospitals: 'ทะเบียนโรงพยาบาล', mails: 'อีเมลที่ส่ง', users: 'ผู้ใช้งานและสิทธิ์', bank: 'บัญชีรับโอนค่าสมัคร' };
  var MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var token = null, rows = [], info = {}, mails = null, hos = null, view = 'home', filter = ORDER[0], open = null, slipUrl = null, shown = [];
  try { token = sessionStorage.getItem('adminToken'); } catch (e) {}
  var remember = function (t) { token = t; try { if (t) sessionStorage.setItem('adminToken', t); else sessionStorage.removeItem('adminToken'); } catch (e) {} };
  var can = function (v) { return v === 'home' || (v === 'users' || v === 'bank' ? info.system : (info.perms || []).includes(v)); };
  var count = function (s) { return rows.filter(function (r) { return r.status === s; }).length; };
  var baht = function (n) { return n.toLocaleString('th-TH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  var today = function () { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date()); };
  var iso = function (d) { return d ? d.slice(6, 10) + '-' + d.slice(3, 5) + '-' + d.slice(0, 2) : ''; };
  var into = function (node, kids) { node.replaceChildren.apply(node, kids); };
  var call = function (action, data) {
    return api(action, Object.assign({ token: token }, data)).catch(function (e) {
      if (e.code === 'LOGIN') { signedOut(); showAlert($('#lAlert'), e.message); }
      throw e;
    });
  };

  function signedOut() {
    remember(null); rows = []; mails = null; hos = null; $$('dialog').forEach(function (d) { if (d.open) d.close(); });
    $('#rows').replaceChildren(); $('#latest').replaceChildren(); $('#mailRows').replaceChildren(); $('#hosRows').replaceChildren();
    $('#app').hidden = true; $('#manual').hidden = true; $('#manual').removeAttribute('href'); $('#login').hidden = false; $('#askForm').hidden = false; $('#codeForm').hidden = true;
  }
  async function load() {
    showAlert($('#alert'), '');
    try {
      info = await call('adminList'); rows = info.rows; mails = null; hos = null;
      $('#login').hidden = true; $('#app').hidden = false; $('#me').textContent = info.name || info.email; $('#manual').hidden = !info.manual; if (info.manual) $('#manual').href = info.manual;
      $$('.side [data-v]').forEach(function (b) { b.hidden = !can(b.dataset.v); });
      if (!can(view)) view = 'home';
      go(view);
    } catch (e) { showAlert($(token ? '#alert' : '#lAlert'), e.message); if (token && !rows.length) { $('#login').hidden = true; $('#app').hidden = false; } }
  }
  function go(v) {
    view = v; $('#vTitle').textContent = TITLES[v];
    $$('.side [data-v]').forEach(function (b) { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    var n = count(ORDER[0]); $('#badge').textContent = n; $('#badge').hidden = !n; $('#reqBadge').textContent = info.requests; $('#reqBadge').hidden = !info.requests;
    $('#home').hidden = v !== 'home'; $('#listView').hidden = v !== 'apps' && v !== 'members'; $('#mailView').hidden = v !== 'mails'; $('#hosView').hidden = v !== 'hospitals'; $('#finView').hidden = v !== 'finance'; $('#reqView').hidden = v !== 'requests'; $('#addMember').hidden = $('#importOpen').hidden = v !== 'members'; $('#welcomeBox').hidden = v !== 'members' || !info.toWelcome; $('#welcomeN').textContent = info.toWelcome; $('#listDone').hidden = true; $('#typeBox').hidden = v !== 'members'; $('#userView').hidden = v !== 'users'; $('#bankView').hidden = v !== 'bank';
    if (v === 'home') home(); else if (v === 'mails') mailView(); else if (v === 'hospitals') hosView(); else if (v === 'finance') finance(); else if (v === 'users') users(); else if (v === 'bank') bankView(); else if (v === 'requests') requests(); else table();
  }

  /* ---------- ภาพรวม ---------- */
  function tag(s) { var t = el('span', { className: 'tag', textContent: s }); t.dataset.s = s; return t; }
  /* กดได้ทั้งแถว และมีปุ่มบอกชัดเจนที่ท้ายแถว */
  function openButton(r, text) {
    var b = el('button', { type: 'button', className: 'plain small see', ariaLabel: (text || 'ดูรายละเอียด') + ' ' + r.name }, text || (r.status === ORDER[0] ? 'ตรวจสลิป' : 'ดูรายละเอียด'));
    b.onclick = function () { b.disabled = true; detail(r.appNo).finally(function () { b.disabled = false; }); };
    return b;
  }
  function clickable(node, r) {
    node.classList.add('tap');
    node.addEventListener('click', function (ev) { if (!ev.target.closest('button,input,label,a') && !String(getSelection())) $('.see', node).click(); });
    return node;
  }
  function dataTable(box, head, data) {
    into(box, [el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, head), el('th', {}, 'จำนวน (คน)'))),
      el('tbody', {}, ...data.map(function (d) { return el('tr', {}, el('td', {}, d.name), el('td', {}, String(d.value))); })))]);
  }
  function columns(id, data, unit, show) {
    unit = unit || 'คน'; show = show || String;
    var max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat(1));
    into($('#' + id), data.map(function (d) {
      var i = el('i'); i.style.height = d.value / max * 150 + 'px';
      return el('li', { tabIndex: 0, ariaLabel: d.name + ' ' + show(d.value) + ' ' + unit }, el('span', { className: 'tip' }, d.name + ': ' + show(d.value) + ' ' + unit), d.value ? el('em', {}, show(d.value)) : null, i);
    }));
    into($('#' + id + 'Axis'), data.map(function (d) { return el('span', {}, d.short); }));
  }
  function home() {
    var now = new Date(), key = function (d) { return ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); };
    var members = rows.filter(function (r) { return r.status === MEMBER; });
    $('#nWait').textContent = count(ORDER[0]);
    $('#goWait').hidden = !count(ORDER[0]) || !can('apps'); $('#noWait').hidden = !!count(ORDER[0]);
    $('#nMember').textContent = members.length;
    $('#nHon').textContent = members.filter(function (r) { return r.memberType === HON; }).length;
    $('#nPay').textContent = count('รอชำระเงิน'); $('#nNew').textContent = count('ขอสลิปใหม่');
    $('#bankCall').hidden = !(info.system && !info.paymentReady);
    $('#payCall').hidden = !(info.paymentReady && info.unnotified && can('apps')); $('#payCount').textContent = info.unnotified;

    $$('.nums [data-go]').forEach(function (b) { b.disabled = !can(TITLES[b.dataset.go] ? b.dataset.go : b.id === 'toHon' ? 'members' : 'apps'); });
    var months = Array.from({ length: 12 }, function (_, i) { return new Date(now.getFullYear(), now.getMonth() - 11 + i, 1); }).map(function (d) {
      return { name: MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543), short: MONTHS[d.getMonth()], value: rows.filter(function (r) { return r.createdAt.slice(3, 10) === key(d); }).length };
    });
    columns('cMonth', months); dataTable($('#tMonth'), 'เดือน', months);
    var zones = Array.from({ length: 13 }, function (_, i) { return { name: 'เขตสุขภาพที่ ' + (i + 1), short: String(i + 1), value: members.filter(function (r) { return r.zone === String(i + 1); }).length }; });
    columns('cZone', zones); dataTable($('#tZone'), 'เขต', zones);
    var types = ['โรงพยาบาลศูนย์', 'โรงพยาบาลทั่วไป', 'โรงพยาบาลชุมชน', 'สำนักงานสาธารณสุขจังหวัด', 'หน่วยงานส่วนกลาง สป.สธ.', 'อื่น ๆ'].map(function (t) {
      return { name: t, value: members.filter(function (r) { return r.workType === t; }).length };
    });
    var max = Math.max.apply(null, types.map(function (t) { return t.value; }).concat(1));
    into($('#cType'), types.map(function (t) { var i = el('i'); i.style.width = t.value / max * 78 + '%'; return el('li', { tabIndex: 0, ariaLabel: t.name + ' ' + t.value + ' คน' }, el('span', {}, t.name), el('div', {}, i, el('em', {}, String(t.value)))); }));
    var seen = rows.filter(function (r) { return !r.hidden; }).slice(0, 6);
    into($('#latest'), seen.map(function (r) { return clickable(el('li', {}, el('div', { className: 'who' }, el('strong', {}, r.name), el('small', {}, r.workplace)), tag(r.status), openButton(r, 'ดูรายละเอียด')), r); }));
    shown = seen.map(function (r) { return r.appNo; });
    if (!seen.length) into($('#latest'), [el('li', {}, rows.length ? 'บัญชีของคุณไม่มีสิทธิ์ดูรายชื่อ' : 'ยังไม่มีใบสมัคร')]);
  }

  /* ---------- ตารางใบสมัครและสมาชิก ---------- */
  function table() {
    var mem = view === 'members', kind = mem ? $('#mtype').value : '', q = $('#q').value.trim().toLowerCase(), zone = $('#zone').value;
    $('#tabs').hidden = mem;
    into($('#tabs'), ORDER.concat(ALL).map(function (s) {
      var b = el('button', { type: 'button', textContent: s + ' ' + (s === ALL ? rows.length : count(s)) });
      b.setAttribute('aria-pressed', s === filter); b.onclick = function () { filter = s; $('#q').value = ''; table(); }; return b;
    }));
    // เมื่อพิมพ์ค้นหาในใบสมัคร ให้ค้นทุกสถานะ
    var list = rows.filter(function (r) {
      if (zone && r.zone !== zone) return false;
      if (r.hidden || (kind && r.memberType !== kind)) return false;
      if (mem ? r.status !== MEMBER : !q && filter !== ALL && r.status !== filter) return false;
      return !q || [r.name, r.appNo, r.memberNo, r.phone, r.workplace, r.province].join(' ').toLowerCase().includes(q);
    });
    if (mem) list.sort(function (a, b) { return a.memberNo.localeCompare(b.memberNo, 'th', { numeric: true }); });
    var cols = mem ? [['เลขที่สมาชิก', function (r) { return r.memberNo; }, 1], ['ชื่อ-สกุล', function (r) { return el('strong', {}, r.name); }], ['ประเภท', function (r) { return r.memberType; }], ['หน่วยงาน', function (r) { return r.workplace; }], ['เขต', function (r) { return r.zone; }], ['โทรศัพท์', function (r) { return r.phone; }, 1], ['สมาชิกตั้งแต่', function (r) { return thaiDate(r.since); }, 1]]
      : [['ใบสมัคร', function (r) { return r.appNo; }, 1], ['ชื่อ-สกุล', function (r) { return el('strong', {}, r.name); }], ['หน่วยงาน', function (r) { return r.workplace; }], ['เขต', function (r) { return r.zone; }], ['วันที่สมัคร', function (r) { return thaiDate(r.createdAt); }, 1], ['สถานะ', function (r) { return tag(r.status); }], ['เลขที่สมาชิก', function (r) { return r.memberNo || '-'; }, 1]];
    if (!mem) { // แสดงเฉพาะคอลัมน์ที่ช่วยแยกแถว เพื่อให้ปุ่มท้ายแถวอยู่ในจอเสมอ
      var mixed = q || filter === ALL;
      cols = cols.filter(function (c) { return c[0] === 'สถานะ' ? mixed : c[0] === 'เลขที่สมาชิก' ? mixed || filter === MEMBER || filter === 'พ้นสมาชิกภาพ' : true; });
    }
    cols.push(['', openButton]);
    shown = list.map(function (r) { return r.appNo; });
    $('#tapHint').hidden = !list.length; $('#tapHint').textContent = (mem ? 'แสดง ' + list.length + ' คน ' : '') + 'กดที่แถวหรือปุ่มท้ายแถวเพื่อเปิดดูรายละเอียด';
    into($('#heads'), cols.map(function (c) { return el('th', {}, c[0]); }));
    into($('#rows'), list.map(function (r) { return clickable(el('tr', {}, ...cols.map(function (c) { var td = el('td', { className: c[2] ? 'nw' : '' }, c[1](r)); td.dataset.l = c[0]; return td; })), r); }));
    $('#empty').hidden = !!list.length;
    $('#empty').textContent = q || zone || kind ? 'ไม่พบรายการที่ตรงกับเงื่อนไข' : mem ? 'ยังไม่มีสมาชิก เมื่ออนุมัติใบสมัครแล้วรายชื่อจะแสดงที่นี่' : 'ไม่มีใบสมัครในสถานะนี้';
  }
  /* ---------- รายงานการเงิน ---------- */
  function entries() { // รับเงินและคืนเงินนับตามวันที่เกิดรายการจริง
    var out = [];
    rows.forEach(function (r) {
      if (r.paid) out.push({ r: r, at: r.paidAt, kind: 'รับค่าสมัคร', inn: r.paid, out: 0 });
      if (r.refund) out.push({ r: r, at: r.refundAt, kind: 'คืนเงิน', inn: 0, out: r.refund });
    });
    return out.sort(function (a, b) { return iso(a.at).localeCompare(iso(b.at)) || a.r.appNo.localeCompare(b.r.appNo); });
  }
  var sum = function (list, k) { return Math.round(list.reduce(function (n, x) { return n + x[k]; }, 0) * 100) / 100; };
  function period() {
    var y = $('#fy').value, m = $('#fm').value;
    return { y: y, m: m, name: !y ? 'ทุกช่วงเวลา' : (m ? 'เดือน' + new Date(2000, m - 1, 1).toLocaleDateString('th-TH', { month: 'long' }) + ' ' : 'ปี ') + (m ? 'พ.ศ. ' : 'พ.ศ. ') + (Number(y) + 543),
      list: entries().filter(function (e) { return (!y || e.at.slice(6, 10) === y) && (!m || Number(e.at.slice(3, 5)) === Number(m)); }) };
  }
  function finance() {
    var all = entries(), now = today().slice(0, 4), years = Array.from(new Set(all.map(function (e) { return e.at.slice(6, 10); }).concat(now))).sort().reverse(), keep = $('#fy').options.length ? $('#fy').value : now;
    into($('#fy'), [el('option', { value: '' }, 'ทุกปี')].concat(years.map(function (y) { return el('option', { value: y }, 'พ.ศ. ' + (Number(y) + 543)); })));
    $('#fy').value = keep; $('#fm').disabled = !keep; if (!keep) $('#fm').value = '';
    var p = period(), inn = sum(p.list, 'inn'), out = sum(p.list, 'out');
    $('#fName').textContent = p.name; $('#fNet').textContent = baht(inn - out);
    $('#fIn').textContent = baht(inn); $('#fInN').textContent = p.list.filter(function (e) { return e.inn; }).length + ' รายการ';
    $('#fOut').textContent = baht(out); $('#fOutN').textContent = p.list.filter(function (e) { return e.out; }).length + ' รายการ';
    var wait = count(ORDER[0]); $('#fWait').textContent = wait; $('#fWaitN').textContent = wait && info.fee ? 'ประมาณ ' + baht(wait * info.fee) + ' บาท ยังไม่รวมในยอด' : 'ยังไม่รวมในยอด';
    var due = rows.filter(function (r) { return r.status === 'ไม่อนุมัติ' && r.paid && !r.refund; });
    $('#dueBox').hidden = !due.length; $('#dueN').textContent = due.length;
    into($('#dueList'), due.map(function (r) { return clickable(el('li', {}, el('div', { className: 'who' }, el('strong', {}, r.name), el('small', {}, r.appNo + ' ชำระ ' + baht(r.paid) + ' บาท')), openButton(r, 'บันทึกคืนเงิน')), r); }));
    var y = p.y || now, months = MONTHS.map(function (n, i) {
      var l = all.filter(function (e) { return e.at.slice(6, 10) === y && Number(e.at.slice(3, 5)) === i + 1; });
      return { name: n + ' ' + (Number(y) + 543), short: n, value: sum(l, 'inn') };
    });
    $('#fChart').textContent = 'ค่าสมัครที่รับรายเดือน พ.ศ. ' + (Number(y) + 543) + ' (บาท)'; columns('cFin', months, 'บาท', baht);
    shown = p.list.map(function (e) { return e.r.appNo; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    into($('#finRows'), p.list.map(function (e) {
      return clickable(el('tr', {}, ...[['วันที่', thaiDate(e.at), 'nw'], ['รายการ', e.kind], ['ใบสมัคร', e.r.appNo, 'nw'], ['ชื่อ-สกุล', el('strong', {}, e.r.name)], ['รับ (บาท)', e.inn ? baht(e.inn) : '-', 'num'], ['คืน (บาท)', e.out ? baht(e.out) : '-', 'num'], ['ผู้ตรวจ', e.r.checkedBy], ['', openButton(e.r, 'ดูรายละเอียด')]]
        .map(function (c) { var td = el('td', { className: c[2] || '' }, c[1]); td.dataset.l = c[0]; return td; })), e.r);
    }));
    $('#fTotIn').textContent = baht(inn); $('#fTotOut').textContent = baht(out); $('#fTotNet').textContent = 'สุทธิ ' + baht(inn - out) + ' บาท';
    $('#finTable').hidden = !p.list.length; $('#finEmpty').hidden = !!p.list.length;
    $('#fPrinted').textContent = 'พิมพ์เมื่อ ' + new Date().toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Bangkok' });
  }
  $('#fy').onchange = $('#fm').onchange = finance;
  $('#fPrint').onclick = function () { window.print(); };
  $('#fCsv').onclick = function () {
    var p = period(), safe = function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var lines = [['วันที่', 'รายการ', 'เลขที่ใบสมัคร', 'เลขที่สมาชิก', 'ชื่อ-สกุล', 'หน่วยงาน', 'รับ (บาท)', 'คืน (บาท)', 'ผู้ตรวจสลิป']].concat(p.list.map(function (e) { return [e.at, e.kind, e.r.appNo, e.r.memberNo, e.r.name, e.r.workplace, e.inn, e.out, e.r.checkedBy]; }), [['รวม', '', '', '', '', '', sum(p.list, 'inn'), sum(p.list, 'out'), '']]);
    var url = URL.createObjectURL(new Blob(['\ufeff' + lines.map(function (l) { return l.map(safe).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    var a = el('a', { href: url, download: 'MSWC-finance-' + (p.y ? Number(p.y) + 543 : 'all') + (p.m ? '-' + ('0' + p.m).slice(-2) : '') + '.csv' }); document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  };

  async function mailView() {
    if (!mails) { $('#mailEmpty').hidden = false; $('#mailEmpty').textContent = 'กำลังโหลด'; try { mails = (await call('adminMails')).rows; } catch (e) { $('#mailEmpty').textContent = e.message; return; } }
    into($('#mailRows'), mails.map(function (m) {
      return el('tr', {}, ...[['เวลา', m.at, 1], ['ส่งเมื่อ', m.event], ['ถึง', m.to], ['หัวข้อ', m.subject], ['ผล', m.result]].map(function (c) { var td = el('td', { className: c[2] ? 'nw' : '' }, c[1]); td.dataset.l = c[0]; return td; }));
    }));
    $('#mailEmpty').hidden = !!mails.length; $('#mailEmpty').textContent = 'ยังไม่มีอีเมลที่ส่ง';
  }

  /* ---------- รายละเอียดและการตรวจสอบ ---------- */
  async function detail(appNo) {
    try { fill(await call('adminDetail', { appNo: appNo })); } catch (e) { return showAlert($('#alert'), e.message); }
    if (!$('#dlg').open) $('#dlg').showModal();
    loadSlip(); loadPhoto();
  }
  async function loadCard(photo) {
    var c = open && open.card, mine = open && open.appNo;
    $('#cardBox').hidden = !c; into($('#dCard'), []);
    if (!c) return;
    try {
      var kids = [];
      for (var side of ['front', 'back']) {
        var src = (await drawCard(c, info.cardStyle, side, { photo: photo, url: cardUrl(c.token), email: info.contactEmail })).toDataURL('image/png');
        kids.push(el('div', {}, el('img', { src: src, alt: side === 'front' ? 'ด้านหน้าบัตร' : 'ด้านหลังบัตร' }), el('a', { href: src, download: c.memberNo.replace(/[^\w-]/g, '') + '-' + side + '.png' }, side === 'front' ? 'บันทึกด้านหน้า' : 'บันทึกด้านหลัง')));
      }
      if (open && open.appNo === mine) into($('#dCard'), kids);
    } catch (e) { $('#cardBox').hidden = true; }
  }
  function fill(d) {
    open = d;
    $('#dName').textContent = d.name; $('#dStatus').textContent = d.status; $('#dStatus').dataset.s = d.status;
    rowsInto($('#dWork'), [['หน่วยงาน', d.workplace], ['รหัสโรงพยาบาล', d.workCode || (d.workplace ? 'พิมพ์เอง ไม่ได้เลือกจากทะเบียน' : '')], ['ประเภท', d.workType], ['กลุ่มงาน/ฝ่าย', d.department], ['ตำแหน่ง', d.position], ['พื้นที่', d.workProvince + (d.healthZone ? ' เขตสุขภาพที่ ' + d.healthZone : '')], ['เลขที่ใบอนุญาต', d.licenseNo || 'ไม่ได้ระบุ'], ['รับรองคุณสมบัติ', d.qualified]]);
    rowsInto($('#dInfo'), [['ประเภทสมาชิก', d.memberType], ['เลขที่สมาชิก', d.memberNo], ['เลขที่ใบสมัคร', d.appNo], ['วันที่สมัคร', d.createdAt], ['เลขประจำตัวประชาชน', d.citizenId], ['วันเดือนปีเกิด', d.birthDate && thaiLong(iso(d.birthDate)) + ' (อายุ ' + age(iso(d.birthDate)) + ' ปี)'], ['โทรศัพท์', d.phone], ['Email', d.email], ['ที่อยู่', d.province ? addressText(d) : ''],
      ['เหตุผลที่แจ้ง', d.note]]);
    var paid = Number(d.paidAmount) || 0, refund = Number(d.refundAmount) || 0;
    rowsInto($('#dMoney'), [['วันที่ส่งสลิป', d.slipAt], ['ยอดที่รับชำระ', paid ? baht(paid) + ' บาท' : ''], ['วันที่โอน', d.paidAt && thaiDate(d.paidAt)], ['มติที่เชิญ', d.boardRef], ['วันที่มีมติ', d.boardAt && thaiDate(d.boardAt)], ['ผู้บันทึกผล', d.reviewedBy], ['วันที่บันทึกผล', d.reviewedAt], ['คืนเงินแล้ว', refund ? baht(refund) + ' บาท วันที่ ' + thaiDate(d.refundAt) + (d.refundNote ? ' ' + d.refundNote : '') : '']]);
    $('#moneyBox').hidden = !$('#dMoney').children.length;
    into($('#dMails'), d.mails.length ? d.mails.map(function (m) { return el('li', {}, m.event, el('small', {}, m.at + ' ถึง ' + m.to + ' (' + m.result + ')')); }) : [el('li', {}, 'ยังไม่มีอีเมลที่ส่ง')]);
    $('#editsBox').hidden = !d.edits.length;
    into($('#dEdits'), d.edits.map(function (x) { return el('li', {}, x.field + ': ' + (x.before || '(ว่าง)') + ' เป็น ' + (x.after || '(ว่าง)'), el('small', {}, x.at)); }));
    var wait = d.status === ORDER[0] && can('apps'), member = d.status === MEMBER;
    $('#slipAct').hidden = !wait; $('#receivedBox').hidden = !wait; $('#received').checked = false; $('#editHon').hidden = !(can('members') && member && d.memberType === 'สมาชิก' + HON); $('#refundAct').hidden = !(can('finance') && d.status === 'ไม่อนุมัติ' && paid && !refund);
    ['paidAt', 'refundAt'].forEach(function (n) { $('#' + n).max = today(); });
    $('#amount').value = info.fee || ''; $('#paidAt').value = iso(d.slipAt) || today(); amountHint();
    $('#refundAmount').value = paid || ''; $('#refundAt').value = today(); $('#refundNote').value = '';
    ['amount', 'paidAt', 'refundAmount', 'refundAt'].forEach(function (n) { setError(n, '', $('#dlg')); });
    $('#act').hidden = CLOSED.includes(d.status) || !can(member ? 'members' : 'apps');
    $('[data-do=newSlip]').hidden = !wait; $('[data-do=reject]').hidden = member; $('[data-do=end]').hidden = !member;
    $('#actTitle').textContent = member ? 'บันทึกพ้นสมาชิกภาพ' : wait ? 'หากสลิปไม่ถูกต้อง หรือคุณสมบัติไม่ผ่าน' : 'หากไม่อนุมัติ';
    var at = shown.indexOf(d.appNo); $('#prev').disabled = at <= 0; $('#nextOne').disabled = at < 0 || at >= shown.length - 1;
    $('#noteHint').textContent = member ? 'ระบุเหตุผลตามข้อบังคับข้อ 8 เช่น ลาออก หรือย้ายออกจากสังกัด สป.สธ.' : 'ต้องกรอกเมื่อขอสลิปใหม่หรือไม่อนุมัติ ผู้สมัครจะเห็นข้อความนี้';
    $('#note').value = ''; setError('note', ''); showAlert($('#dAlert'), '');
  }
  function amountHint() {
    var n = Number($('#amount').value.replace(/,/g, '')), off = info.fee && n && n !== Number(info.fee);
    $('#amountHint').textContent = off ? 'ไม่ตรงกับค่าสมัคร ' + baht(Number(info.fee)) + ' บาท ตรวจสอบก่อนบันทึก' : 'กรอกยอดที่เข้าบัญชีจริง'; $('#amountHint').classList.toggle('warn', !!off);
  }
  $('#amount').oninput = amountHint;
  $('#prev').onclick = function () { detail(shown[shown.indexOf(open.appNo) - 1]); };
  $('#nextOne').onclick = function () { detail(shown[shown.indexOf(open.appNo) + 1]); };
  $('#dlg').addEventListener('input', function (ev) { if (ev.target.name) setError(ev.target.name, '', this); });
  async function loadPhoto() {
    var box = $('#dPhoto'), mine = open.appNo;
    box.hidden = true; box.removeAttribute('src');
    if (!open.hasPhoto) return loadCard('');
    try {
      var f = await call('adminPhoto', { appNo: mine });
      if (open && open.appNo === mine) { box.src = 'data:' + f.type + ';base64,' + f.data; box.hidden = false; loadCard(box.src); }
    } catch (e) { loadCard(''); }
  }
  async function loadSlip() {
    var box = $('#slipBox'), mine = open.appNo;
    if (slipUrl) { URL.revokeObjectURL(slipUrl); slipUrl = null; }
    $('#slipTitle').hidden = box.hidden = !open.hasSlip && !!open.card;
    if (!open.hasSlip) return into(box, [el('p', { className: 'empty' }, open.memberType === 'สมาชิกกิตติมศักดิ์' ? 'สมาชิกกิตติมศักดิ์ไม่ต้องส่งสลิป' : 'ผู้สมัครยังไม่ได้ส่งสลิป')]);
    into(box, [el('p', { className: 'empty' }, 'กำลังโหลดสลิป')]);
    try {
      var s = await call('adminSlip', { appNo: mine });
      if (!open || open.appNo !== mine) return;
      slipUrl = URL.createObjectURL(new Blob([Uint8Array.from(atob(s.data), function (c) { return c.charCodeAt(0); })], { type: s.type }));
      into(box, [s.type === 'application/pdf' ? el('iframe', { src: slipUrl, title: 'สลิปโอนเงิน' }) : el('img', { src: slipUrl, alt: 'สลิปโอนเงิน' }), el('p', {}, el('a', { href: slipUrl, target: '_blank' }, 'เปิดสลิปในแท็บใหม่'))]);
    } catch (e) { if (open && open.appNo === mine) into(box, [el('p', { className: 'err' }, e.message)]); }
  }
  $$('[data-do]').forEach(function (b) {
    b.addEventListener('click', function () {
      var what = b.dataset.do, note = $('#note').value.trim(), all = $$('[data-do]');
      setError('note', ''); showAlert($('#dAlert'), '');
      if (['newSlip', 'reject', 'end'].includes(what) && !note) { setError('note', 'ระบุเหตุผลก่อนบันทึก'); return $('#note').focus(); }
      all.forEach(function (x) { x.disabled = true; });
      busy(b, 'กำลังบันทึก', async function () {
        try {
          var keep = shown, d = what === 'refund'
            ? await call('adminRefund', { appNo: open.appNo, amount: $('#refundAmount').value, refundAt: $('#refundAt').value, refundNote: $('#refundNote').value })
            : await call('adminReview', { appNo: open.appNo, decision: what, note: note, amount: $('#amount').value, paidAt: $('#paidAt').value, received: $('#received').checked });
          var fresh = await call('adminList'); info = fresh; rows = fresh.rows; mails = null; go(view);
          shown = keep; if (open && open.appNo === d.appNo) { fill(d); loadPhoto(); loadSlip(); }
        } catch (e) { if (!e.field || !setError(e.field, e.message, $('#dlg'))) showAlert($('#dAlert'), e.message); }
      }).finally(function () { all.forEach(function (x) { x.disabled = false; }); });
    });
  });

  /* ---------- คำขอข้อมูลส่วนบุคคล ---------- */
  var asking = null;
  function twice(btn, label, sure, run) { // กดสองครั้งเพื่อยืนยัน เพราะลบแล้วกู้คืนไม่ได้
    var on = false; btn.textContent = label;
    btn.onclick = function () { if (!on) { on = true; btn.textContent = sure; return; } on = false; busy(btn, 'กำลังดำเนินการ', run).finally(function () { btn.textContent = label; }); };
  }
  async function requests() {
    var d; $('#reqEmpty').hidden = false; $('#reqEmpty').textContent = 'กำลังโหลด';
    try { d = await call('adminRequests'); } catch (e) { $('#reqEmpty').textContent = e.message; return; }
    $('#expBox').hidden = !d.due.length; $('#expN').textContent = d.due.length; $('#expY').textContent = d.years;
    into($('#expList'), d.due.map(function (r) {
      var b = el('button', { type: 'button', className: 'danger small' });
      twice(b, 'ลบข้อมูล', 'กดอีกครั้งเพื่อลบถาวร', async function () { try { await call('adminErase', { appNo: r.appNo }); await load(); reqDone('ลบข้อมูล ' + r.appNo + ' แล้ว'); } catch (e) { showAlert($('#alert'), e.message); } });
      return el('li', {}, el('div', { className: 'who' }, el('strong', {}, r.name), el('small', {}, (r.memberNo || r.appNo) + ' ' + r.status + ' ตั้งแต่ ' + thaiDate(r.closedAt))), b);
    }));
    into($('#reqRows'), d.rows.map(function (q) {
      var openNow = q.status === 'รอดำเนินการ', left = Math.ceil((new Date(iso(q.due)) - new Date(today())) / 864e5);
      var b = el('button', { type: 'button', className: 'plain small see', textContent: openNow ? 'ดำเนินการ' : 'ดูรายละเอียด' }); b.onclick = function () { ask(q); };
      return clickable(el('tr', {}, ...[['คำขอ', q.reqNo, 1], ['วันที่ขอ', thaiDate(q.at), 1], ['ชื่อ-สกุล', el('strong', {}, q.name)], ['เรื่อง', q.kind], ['สถานะ', openNow ? el('span', {}, 'รอดำเนินการ', el('small', { className: left < 15 ? 'warn' : '' }, 'เหลือ ' + left + ' วัน')) : q.status], ['', b]]
        .map(function (c) { var td = el('td', { className: c[2] ? 'nw' : '' }, c[1]); td.dataset.l = c[0]; return td; })), q);
    }));
    $('#reqEmpty').hidden = !!d.rows.length; $('#reqEmpty').textContent = 'ยังไม่มีคำขอ';
  }
  function reqDone(m) { $('#reqDone').hidden = false; $('#reqDone').textContent = m; }
  function ask(q) {
    asking = q; var erase = q.kind === 'ลบข้อมูล', openNow = q.status === 'รอดำเนินการ';
    $('#qTitle').textContent = 'คำขอ' + q.kind;
    rowsInto($('#qInfo'), [['เลขที่คำขอ', q.reqNo], ['ผู้ขอ', q.name], ['เลขที่ใบสมัคร', q.ref], ['สถานะสมาชิก', q.appStatus], ['วันที่ขอ', thaiDate(q.at)], ['ต้องดำเนินการภายใน', thaiDate(q.due)], ['เหตุผลของผู้ขอ', q.reason], ['ผลการดำเนินการ', openNow ? '' : q.status], ['วันที่ดำเนินการ', q.doneAt && thaiDate(q.doneAt)], ['ผู้ดำเนินการ', q.doneBy], ['คำชี้แจง', q.reply]]);
    $('#qAct').hidden = !openNow; $('#reply').value = ''; setError('reply', '', $('#reqDlg')); showAlert($('#qAlert'), '');
    $('#qEffect').textContent = erase ? 'ระบบจะลบชื่อ เลขประจำตัวประชาชน วันเกิด ที่อยู่ ข้อมูลติดต่อ ที่ทำงาน สลิป และรูปถ่ายอย่างถาวร สมาชิกภาพจะสิ้นสุด เหลือเพียงเลขที่รายการและยอดเงินสำหรับบัญชี'
      : 'สมาชิกภาพหรือใบสมัครจะสิ้นสุดทันที และบัตรจะใช้ไม่ได้ ข้อมูลจะเก็บไว้จนครบกำหนดแล้วจึงแจ้งให้ลบ';
    twice($('#qOk'), erase ? 'ลบข้อมูลตามคำขอ' : 'ดำเนินการถอนความยินยอม', erase ? 'กดอีกครั้งเพื่อลบถาวร' : 'กดอีกครั้งเพื่อยืนยัน', function () { return finishRequest(true); });
    $('#reqDlg').showModal();
  }
  async function finishRequest(ok) {
    showAlert($('#qAlert'), '');
    try {
      await call('adminRequestDone', { reqNo: asking.reqNo, ok: ok, reply: $('#reply').value });
      $('#reqDlg').close(); await load(); reqDone('บันทึกผลคำขอ ' + asking.reqNo + ' และส่งอีเมลแจ้งผู้ขอแล้ว');
    } catch (e) { if (!e.field || !setError(e.field, e.message, $('#reqDlg'))) showAlert($('#qAlert'), e.message); }
  }
  $('#qNo').onclick = function () { busy(this, 'กำลังบันทึก', function () { return finishRequest(false); }); };
  $('#reply').oninput = function () { setError('reply', '', $('#reqDlg')); };

  /* ---------- ผู้ใช้งานและสิทธิ์ ---------- */
  var userSet = null, editUser = null;
  async function users() {
    $('#userEmpty').hidden = false; $('#userEmpty').textContent = 'กำลังโหลด';
    try { userSet = await call('adminUsers'); } catch (e) { $('#userEmpty').textContent = e.message; return; }
    $('#userEmpty').hidden = true;
    into($('#userRows'), userSet.rows.map(function (u) {
      var b = el('button', { type: 'button', className: 'plain small see', textContent: 'แก้ไข' }); b.onclick = function () { userForm(u); };
      return clickable(el('tr', { className: u.active ? '' : 'off' }, ...[['Username', el('strong', {}, u.username)], ['ชื่อ', el('div', {}, u.name, el('small', {}, u.email))], ['สิทธิ์', u.system ? 'ผู้ดูแลระบบ (ทุกอย่าง)' : u.perms.map(function (p) { return userSet.perms[p]; }).join(', ')], ['สถานะ', u.active ? 'ใช้งาน' : 'ปิดใช้งาน'], ['', b]]
        .map(function (c) { var td = el('td', {}, c[1]); td.dataset.l = c[0]; return td; })), u);
    }));
  }
  var UF = ['uUser', 'uName', 'uEmail', 'uPerm'];
  function userForm(u) {
    editUser = u; $('#uTitle').textContent = u ? 'แก้ไขผู้ใช้งาน' : 'เพิ่มผู้ใช้งาน';
    $('#uUser').value = u ? u.username : ''; $('#uName').value = u ? u.name : ''; $('#uEmail').value = u ? u.email : '';
    $$('[name=uRole]').forEach(function (r) { r.checked = r.value === (u && u.system ? 'system' : 'staff'); });
    into($('#uPerms'), Object.keys(userSet.perms).map(function (p) { return el('label', { className: 'check' }, el('input', { type: 'checkbox', name: 'uPerm', value: p, checked: !!u && !u.system && u.perms.includes(p) }), el('span', {}, userSet.perms[p])); }));
    $('#uActive').checked = !u || u.active; $('#uActiveBox').hidden = !u; roleBox();
    UF.forEach(function (n) { setError(n, '', $('#userDlg')); }); showAlert($('#uAlert'), ''); $('#userDlg').showModal(); $('#uUser').focus();
  }
  function roleBox() { $('#uPermBox').hidden = $('[name=uRole]:checked').value === 'system'; }
  $$('[name=uRole]').forEach(function (r) { r.onchange = roleBox; });
  $('#userAdd').onclick = function () { if (userSet) { $('#userDone').hidden = true; userForm(null); } };
  $('#userForm').addEventListener('input', function (ev) { if (ev.target.name) setError(ev.target.name, '', this); });
  $('#userForm').addEventListener('submit', function (ev) {
    ev.preventDefault(); showAlert($('#uAlert'), ''); UF.forEach(function (n) { setError(n, '', $('#userDlg')); });
    busy($('#uSave'), 'กำลังบันทึก', async function () {
      try {
        await call('adminSaveUser', { original: editUser ? editUser.username : '', username: $('#uUser').value, name: $('#uName').value, email: $('#uEmail').value, system: $('[name=uRole]:checked').value === 'system', perms: $$('[name=uPerm]:checked').map(function (i) { return i.value; }), active: $('#uActive').checked });
        $('#userDlg').close(); await users();
        $('#userDone').hidden = false; $('#userDone').textContent = editUser ? 'บันทึกแล้ว สิทธิ์ใหม่มีผลทันที' : 'เพิ่มผู้ใช้งานแล้ว ระบบส่งอีเมลแจ้ง username และวิธีเข้าระบบให้แล้ว';
      } catch (e) { if (!e.field || !setError(e.field, e.message, $('#userDlg'))) showAlert($('#uAlert'), e.message); }
    });
  });

  /* ---------- บัญชีรับโอน: แก้ไข > ดูสิ่งที่ผู้สมัครจะเห็น > ยืนยัน ---------- */
  var BF = ['bFee', 'bBank', 'bOther', 'bName', 'bNo', 'bNote', 'bLogo'], bankLogo = '', OTHER_BANK = 'อื่น ๆ', bankNew = null;
  async function bankView() {
    var note = $('#bankLoad'); note.hidden = false; note.textContent = 'กำลังโหลด'; $('#bankBox').hidden = true;
    var d; try { d = await call('adminBank'); } catch (e) { note.textContent = e.message; return; }
    note.hidden = true; $('#bankBox').hidden = false;
    if (Array.from($('#bBank').options).some(function (o) { return o.value === 'ธนาคาร' + d.bankName; })) d.bankName = 'ธนาคาร' + d.bankName; // เดิมพิมพ์แค่ กรุงไทย
    var listed = Array.from($('#bBank').options).some(function (o) { return o.value === d.bankName; });
    $('#bFee').value = d.fee; $('#bBank').value = listed ? d.bankName : OTHER_BANK; $('#bOther').value = listed ? '' : d.bankName; $('#bName').value = d.accountName; $('#bNo').value = d.accountNo; $('#bActive').checked = d.active; $('#bNote').value = d.accountNote || ''; setLogo(d.bankLogo || '');
    BF.forEach(function (n) { setError(n, '', $('#bankView')); }); showAlert($('#bAlert'), ''); otherBank();
    $('#bankState').textContent = d.ready ? 'กำลังเปิดรับโอน' : d.accountNo ? 'ปิดรับโอนอยู่' : 'ยังไม่มีบัญชีรับโอน';
    $('#bankText').textContent = d.ready ? 'ผู้สมัครเห็นบัญชีนี้และต้องแนบสลิปก่อนส่งใบสมัคร' : 'ผู้สมัครส่งใบสมัครได้ แต่ยังไม่ต้องโอนเงิน สถานะเป็น "รอชำระเงิน"';
    $('#bankNow').hidden = !d.ready; if (d.ready) paymentBox($('#bankNow'), d);
    $('#bankCallAll').hidden = !(d.ready && info.unnotified); $('#bankCount').textContent = info.unnotified;
    $('#bankLogEmpty').hidden = !!d.history.length;
    into($('#bankLog'), d.history.map(function (h) { return el('li', {}, el('strong', {}, h.at), ' โดย ' + h.by, ...h.detail.split('\n').map(function (t) { return el('div', {}, t); })); }));
  }
  function otherBank() { $('#bOtherBox').hidden = $('#bBank').value !== OTHER_BANK; }
  function setLogo(src) {
    bankLogo = src; $('#bLogoImg').hidden = $('#bLogoDel').hidden = !src; if (src) $('#bLogoImg').src = src; else $('#bLogoImg').removeAttribute('src');
    $('#bLogoPick').textContent = src ? 'เปลี่ยนโลโก้' : 'เลือกภาพโลโก้';
  }
  $('#bLogoDel').onclick = function () { setLogo(''); setError('bLogo', '', $('#bankView')); };
  // ย่อภาพในเครื่องก่อนส่ง เพราะเก็บไว้ในเซลล์ของชีต
  $('#bLogo').onchange = async function () {
    var f = this.files[0], root = $('#bankView'), url; if (!f) return; setError('bLogo', '', root);
    try {
      url = URL.createObjectURL(f); var img = new Image(); img.src = url; await img.decode();
      var out = '';
      [[160, 'image/png'], [112, 'image/png'], [160, 'image/jpeg'], [96, 'image/jpeg']].some(function (t) {
        var k = Math.min(1, t[0] / Math.max(img.naturalWidth, img.naturalHeight)), c = el('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }), g = c.getContext('2d');
        if (t[1] === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
        g.drawImage(img, 0, 0, c.width, c.height); out = c.toDataURL(t[1], .88); return out.length <= 40000;
      });
      setLogo(out);
    } catch (e) { setError('bLogo', 'เปิดภาพนี้ไม่ได้ ใช้ไฟล์ PNG หรือ JPG', root); }
    if (url) URL.revokeObjectURL(url); this.value = '';
  };
  $('#bBank').onchange = function () { otherBank(); setLogo(''); }; // กันโลโก้ไม่ตรงกับธนาคารใหม่
  $('#bankForm').addEventListener('input', function (ev) { if (ev.target.name) setError(ev.target.name, '', this); });
  $('#bankForm').addEventListener('submit', function (ev) {
    ev.preventDefault(); $('#bankDone').hidden = true; showAlert($('#bAlert'), '');
    var root = $('#bankView'), other = $('#bBank').value === OTHER_BANK, on = $('#bActive').checked, no = $('#bNo').value.trim(), n = digits(no).length, first = null;
    var d = { fee: $('#bFee').value.replace(/[,\s]/g, ''), bankName: (other ? $('#bOther').value : $('#bBank').value).trim(), accountName: $('#bName').value.trim(), accountNo: no, accountNote: $('#bNote').value.trim(), bankLogo: bankLogo, active: on };
    var need = on || d.bankName || d.accountName || no;
    [['bFee', Number(d.fee) > 0 ? '' : 'กรอกค่าสมัครเป็นตัวเลขมากกว่า 0'], ['bBank', need && !d.bankName && !other ? 'เลือกธนาคาร' : ''], ['bOther', need && other && !d.bankName ? 'กรอกชื่อธนาคาร' : ''], ['bName', need && !d.accountName ? 'กรอกชื่อบัญชี' : ''],
      ['bNo', need && (/[^\d\- ]/.test(no) || n < 10 || n > 15) ? 'เลขที่บัญชีต้องเป็นตัวเลข 10-15 หลัก' : '']].forEach(function (x) { setError(x[0], x[1], root); if (x[1] && !first) first = x[0]; });
    if (first) return $('#' + first).focus();
    bankNew = d; showAlert($('#cAlert'), '');
    $('#cText').textContent = on ? 'เทียบเลขที่บัญชีกับสมุดบัญชีอีกครั้ง เมื่อยืนยัน ผู้สมัครจะเห็นข้อมูลนี้ทันที' : 'เมื่อยืนยัน หน้าเว็บจะไม่แสดงบัญชี ผู้สมัครใหม่ยังส่งใบสมัครได้โดยไม่ต้องโอน และผู้ที่รอชำระเงินจะส่งสลิปไม่ได้จนกว่าจะเปิดอีกครั้ง';
    $('#cPay').hidden = !on; if (on) paymentBox($('#cPay'), d);
    $('#cGo').textContent = on ? 'ยืนยันใช้บัญชีนี้' : 'ยืนยันปิดรับโอน'; $('#bankDlg').showModal();
  });
  $('#cGo').onclick = function () {
    busy(this, 'กำลังบันทึก', async function () {
      try {
        var r = await call('adminSaveBank', bankNew); $('#bankDlg').close(); await load();
        $('#bankDone').hidden = false;
        $('#bankDone').textContent = !r.changed ? 'ข้อมูลเหมือนเดิม ไม่มีการเปลี่ยนแปลง' : 'บันทึกแล้ว มีผลทันที และส่งอีเมลแจ้งผู้ดูแลระบบทุกคนแล้ว' + (r.again ? ' มีผู้รอชำระเงิน ' + r.again + ' คนที่ได้รับข้อมูลเดิมไปแล้ว ต้องส่งอีเมลแจ้งใหม่' : '');
        $('#bankDone').scrollIntoView({ block: 'nearest' });
      } catch (e) {
        if (!token) return;
        if (e.field && $('[data-err="' + e.field + '"]', $('#bankView'))) { $('#bankDlg').close(); setError(e.field, e.message, $('#bankView')); } else showAlert($('#cAlert'), e.message);
      }
    });
  };

  /* ---------- ทะเบียนโรงพยาบาล ---------- */
  async function hosView() {
    if (!hos) {
      $('#hosEmpty').hidden = false; $('#hosEmpty').textContent = 'กำลังโหลด';
      try { hos = await call('adminHospitals'); } catch (e) { $('#hosEmpty').textContent = e.message; return; }
      into($('#hLevel'), [el('option', { value: '' }, 'เลือกระดับ')].concat(hos.levels.map(function (l) { return el('option', {}, l); })));
    }
    var q = $('#hq').value.trim().toLowerCase(), z = $('#hz').value;
    var list = hos.rows.filter(function (h) { return (!z || h.zone === z) && (!q || (h.code + ' โรงพยาบาล' + h.name + ' ' + h.level).toLowerCase().includes(q)); })
      .sort(function (a, b) { return a.zone - b.zone || a.name.localeCompare(b.name, 'th'); });
    $('#hosCount').textContent = 'แสดง ' + list.length + ' จาก ' + hos.rows.length + ' แห่ง ใช้งาน ' + hos.rows.filter(function (h) { return h.active; }).length + ' แห่ง';
    into($('#hosRows'), list.map(function (h) {
      var b = el('button', { type: 'button', className: 'plain small', textContent: 'แก้ไข', ariaLabel: 'แก้ไขโรงพยาบาล' + h.name }); b.onclick = function () { hosEdit(h); };
      var n = rows.filter(function (r) { return r.workCode === h.code && r.status === MEMBER; }).length;
      return el('tr', { className: h.active ? '' : 'off' }, ...[['รหัส', h.code, 1], ['โรงพยาบาล', h.name + (h.active ? '' : ' (ปิดใช้งาน)')], ['เขต', h.zone], ['ระดับ', h.level], ['สมาชิก', String(n)], ['', b]].map(function (c) { var td = el('td', { className: c[2] ? 'nw' : '' }, c[1]); td.dataset.l = c[0]; return td; }));
    }));
    $('#hosEmpty').hidden = !!list.length; $('#hosEmpty').textContent = 'ไม่พบโรงพยาบาลที่ตรงกับเงื่อนไข';
    // โรงพยาบาลที่ผู้สมัครพิมพ์เองและยังไม่มีในทะเบียน
    var typed = {};
    rows.forEach(function (r) { if (!r.workCode && /^โรงพยาบาล/.test(r.workType) && r.workplace) typed[r.workplace] = { n: ((typed[r.workplace] || {}).n || 0) + 1, zone: r.zone }; });
    var keys = Object.keys(typed);
    $('#typed').hidden = !keys.length;
    into($('#typedList'), keys.map(function (k) {
      var b = el('button', { type: 'button', className: 'plain small', textContent: 'เพิ่มเข้าทะเบียน' }); b.onclick = function () { hosEdit(null, { name: k, zone: typed[k].zone }); };
      return el('li', {}, el('div', { className: 'who' }, k, el('small', {}, 'เขต ' + typed[k].zone + ' มีผู้พิมพ์ ' + typed[k].n + ' คน')), b);
    }));
  }
  var editing = null;
  function hosEdit(h, draft) {
    editing = h; draft = h || draft || {};
    $('#hTitle').textContent = h ? 'แก้ไขโรงพยาบาล' : 'เพิ่มโรงพยาบาล';
    $('#hCode').value = draft.code || ''; $('#hCode').readOnly = !!h; $('#hName').value = draft.name || ''; $('#hZone').value = draft.zone || ''; $('#hLevel').value = draft.level || '';
    $('#hActive').checked = !h || h.active; $('#hActiveBox').hidden = !h;
    ['hCode', 'hName', 'hZone', 'hLevel'].forEach(function (n) { setError(n, ''); }); showAlert($('#hAlert'), '');
    $('#hosDlg').showModal(); $(h ? '#hName' : '#hCode').focus();
  }
  $('#hosForm').addEventListener('submit', function (ev) {
    ev.preventDefault(); showAlert($('#hAlert'), '');
    ['hCode', 'hName', 'hZone', 'hLevel'].forEach(function (n) { setError(n, ''); });
    busy($('#hSave'), 'กำลังบันทึก', async function () {
      try {
        var r = await call('adminSaveHospital', { isNew: !editing, code: $('#hCode').value, name: $('#hName').value, zone: $('#hZone').value, level: $('#hLevel').value, active: $('#hActive').checked });
        $('#hosDlg').close(); await load();
        $('#hosDone').hidden = false; $('#hosDone').textContent = 'บันทึกแล้ว' + (r.updated ? ' และปรับข้อมูลหน่วยงานของสมาชิก ' + r.updated + ' คนให้ตรงกัน' : '');
      } catch (e) { if (!e.field || !setError(e.field, e.message)) showAlert($('#hAlert'), e.message); else $('#' + e.field).focus(); }
    });
  });
  $('#hosAdd').onclick = function () { $('#hosDone').hidden = true; hosEdit(null); };
  $('#hq').oninput = hosView; $('#hz').onchange = hosView;

  /* ---------- สมาชิกกิตติมศักดิ์ ---------- */
  var MF = ['prefix', 'firstName', 'lastName', 'citizenId', 'phone', 'email', 'workplace', 'position', 'healthZone', 'boardRef', 'boardAt'], editHon = null;
  var honBirth = birthField($('#addForm'));
  var honPhoto = photoPicker($('.photo', $('#addForm')), function (m) { setError('photo', m, $('#addForm')); });
  function honForm(d) { // d = ข้อมูลเดิมเมื่อแก้ไข, ไม่มี = เพิ่มใหม่
    var root = $('#addForm'); editHon = d || null; root.reset(); honPhoto.set('');
    MF.concat('hConsent', 'photo', 'birthDate').forEach(function (n) { setError(n, '', root); }); honBirth.set(d && d.birthDate ? iso(d.birthDate) : ''); showAlert($('#aAlert'), '');
    $('#aTitle').textContent = d ? 'แก้ไขสมาชิกกิตติมศักดิ์' : 'เพิ่มสมาชิกกิตติมศักดิ์'; $('#aSave').textContent = d ? 'บันทึกการแก้ไข' : 'เพิ่มสมาชิกและออกเลข';
    $('#aLead').hidden = $('#aConsent').hidden = !!d;
    $('#a-boardAt').max = $('#a-boardAt').value = today();
    if (d) { MF.forEach(function (n) { root.elements[n].value = n === 'boardAt' ? iso(d.boardAt) : d[n] || ''; }); if (d.hasPhoto && $('#dPhoto').src) honPhoto.set($('#dPhoto').src); }
    $('#addDlg').showModal();
  }
  $('#addMember').onclick = function () { honForm(null); };
  $('#editHon').onclick = function () { honForm(open); };
  $('#addForm').addEventListener('submit', function (ev) {
    ev.preventDefault(); showAlert($('#aAlert'), '');
    var root = this, body = { appNo: editHon ? editHon.appNo : '', consent: root.elements.hConsent.checked, photo: honPhoto.get() };
    MF.concat('hConsent', 'photo', 'birthDate').forEach(function (n) { setError(n, '', root); });
    MF.forEach(function (n) { body[n] = root.elements[n].value; });
    body.birthDate = honBirth.get();
    var wrong = honBirth.error(true);
    if (wrong) { setError('birthDate', wrong, root); return root.elements.birthDate.focus(); }
    busy($('#aSave'), 'กำลังบันทึก', async function () {
      try { var d = await call('adminSaveHonorary', body); $('#addDlg').close(); await load(); detail(d.appNo); }
      catch (e) { if (e.field && setError(e.field, e.message, root)) root.elements[e.field].focus(); else showAlert($('#aAlert'), e.message); }
    });
  });
  $('#addForm').addEventListener('input', function (ev) { setError(ev.target.name.replace(/^birth.*/, 'birthDate'), '', this); });
  /* ---------- นำเข้าสมาชิกชุดก่อตั้ง: เลือกไฟล์ > ตรวจทุกแถว > ยืนยัน > บันทึกเป็นชุด ---------- */
  var batch = [], good = [];
  function importReset() {
    batch = []; good = []; $('#iFile').value = ''; $('#iCheck').hidden = true; $('#iName').textContent = 'เลือกไฟล์ Excel ที่กรอกแล้ว (.xlsx)';
    ['iFile', 'iDate', 'iConsent'].forEach(function (n) { setError(n, '', $('#impDlg')); }); showAlert($('#iAlert'), '');
  }
  $('#importOpen').onclick = function () { importReset(); $('#iDate').max = today(); $('#iDate').value = ''; $('#iConsent').checked = false; $('#impDlg').showModal(); };
  $('#iFile').onchange = async function () {
    var f = this.files[0]; if (!f) return;
    importReset(); $('#iName').textContent = 'กำลังตรวจ ' + f.name;
    try {
      batch = await readFounders(f);
      var r = await call('adminImport', { rows: batch, dryRun: true });
      $('#iName').textContent = f.name + ' (กดเพื่อเปลี่ยนไฟล์)';
      good = r.rows.filter(function (x) { return !x.bad.length; }).map(function (x) { return x.row; });
      var bad = r.rows.length - good.length;
      $('#iSum').textContent = 'พบ ' + r.rows.length + ' คน พร้อมนำเข้า ' + good.length + ' คน' + (bad ? ' ต้องแก้ ' + bad + ' คน' : '');
      $('#iNote').textContent = bad ? 'แก้ในไฟล์ Excel แล้วเลือกไฟล์ใหม่ หรือนำเข้าเฉพาะแถวที่พร้อมก่อน แล้วนำเข้าที่เหลือภายหลังได้ ระบบไม่บันทึกคนซ้ำ' : 'ตรวจรายชื่อแล้วกรอกวันประชุมจัดตั้งด้านล่าง';
      $('#iHas').hidden = !r.members; $('#iHas').textContent = 'ในระบบมีเลขที่สมาชิกแล้ว ' + r.members + ' คน สมาชิกชุดก่อตั้งจะได้เลขต่อจากเลขล่าสุด';
      // แถวที่ต้องแก้ขึ้นก่อน
      into($('#iRows'), r.rows.slice().sort(function (a, b) { return !!b.bad.length - !!a.bad.length || a.row - b.row; }).map(function (x) {
        var note = x.bad.length ? el('span', { className: 'warn' }, x.bad.join(', ')) : el('span', {}, 'พร้อมนำเข้า', x.miss.length ? el('small', {}, 'ยังไม่มี' + x.miss.join('และ') + ' สมาชิกเติมเองได้') : null);
        return el('tr', {}, ...[['แถว', String(x.row), 1], ['ชื่อ-สกุล', el('strong', {}, x.name || '(ไม่มีชื่อ)')], ['หน่วยงาน', x.workplace], ['ผลตรวจ', note]].map(function (c) { var td = el('td', { className: c[2] ? 'nw' : '' }, c[1]); td.dataset.l = c[0]; return td; }));
      }));
      $('#iGo').textContent = 'นำเข้า ' + good.length + ' คน'; $('#iGoBox').hidden = !good.length; $('#iCheck').hidden = false;
    } catch (e) { $('#iName').textContent = 'เลือกไฟล์ Excel ที่กรอกแล้ว (.xlsx)'; setError('iFile', e.message, $('#impDlg')); }
    $('#iFile').value = '';
  };
  $('#impForm').addEventListener('submit', function (ev) {
    ev.preventDefault(); if (!good.length) return;
    var root = $('#impDlg'), date = $('#iDate').value, ok = $('#iConsent').checked;
    setError('iDate', date ? '' : 'เลือกวันประชุมจัดตั้งชมรม', root); setError('iConsent', ok ? '' : 'ต้องยืนยันก่อนนำเข้า', root); showAlert($('#iAlert'), '');
    if (!date) return $('#iDate').focus(); if (!ok) return $('#iConsent').focus();
    var rowsNow = batch.filter(function (x) { return good.includes(x.row); }), saved = [], bad = [];
    busy($('#iGo'), 'กำลังนำเข้า', async function () {
      try {
        for (var i = 0; i < rowsNow.length; i += 15) {
          $('#iGo').textContent = 'กำลังนำเข้า ' + Math.min(i + 15, rowsNow.length) + ' จาก ' + rowsNow.length;
          var r = await call('adminImport', { rows: rowsNow.slice(i, i + 15), dryRun: false, startDate: date, consent: true });
          r.rows.forEach(function (x) { (x.memberNo ? saved : bad).push(x); });
        }
      } catch (e) {
        if (!token) return;
        if (e.field && setError(e.field, e.message, root)) return;
        bad.push({ row: '', bad: [e.message + ' เลือกไฟล์เดิมอีกครั้งเพื่อนำเข้าส่วนที่เหลือ คนที่บันทึกแล้วจะไม่ซ้ำ'] });
      }
      batch = []; good = []; root.close(); view = 'members'; await load();
      if (saved.length) { $('#listDone').hidden = false; $('#listDone').textContent = 'นำเข้าแล้ว ' + saved.length + ' คน เลขที่ ' + saved[0].memberNo + (saved.length > 1 ? ' ถึง ' + saved[saved.length - 1].memberNo : ''); }
      if (bad.length) showAlert($('#alert'), 'ไม่สำเร็จ: ' + bad.map(function (x) { return (x.row ? 'แถว ' + x.row + ' ' : '') + x.bad.join(', '); }).join(' | '));
    });
  });
  $('#welcomeGo').onclick = function () {
    busy(this, 'กำลังส่งอีเมล', async function () {
      try { var r = await call('adminWelcome'); await load(); $('#listDone').hidden = false; $('#listDone').textContent = 'ส่งอีเมลแล้ว ' + r.sent + ' คน' + (r.left ? ' เหลือ ' + r.left + ' คน กดส่งต่อได้ หากไม่คืบหน้าให้รอวันถัดไปเพราะอีเมลเต็มโควตา' : ''); }
      catch (e) { showAlert($('#alert'), e.message); }
    });
  };
  $$('.shut').forEach(function (b) { b.onclick = function () { b.closest('dialog').close(); }; });

  /* ---------- เข้าระบบ ---------- */
  $('#askForm').addEventListener('submit', function (ev) {
    ev.preventDefault(); showAlert($('#lAlert'), '');
    var email = $('#email').value.trim();
    if (!email) { setError('email', 'กรอก username หรืออีเมล'); return $('#email').focus(); }
    setError('email', '');
    busy($('#ask'), 'กำลังส่งรหัส', async function () {
      try {
        await api('adminOtp', { email: email });
        $('#codeHint').textContent = 'หาก ' + email + ' เป็นบัญชีที่ลงทะเบียนไว้ ระบบจะส่งรหัสไปที่อีเมลของบัญชีนั้นภายใน 1-2 นาที หากไม่ได้รับ ตรวจในโฟลเดอร์จดหมายขยะ หรือกดเปลี่ยนอีเมลเพื่อขอใหม่หลังผ่านไป 1 นาที';
        $('#askForm').hidden = true; $('#codeForm').hidden = false; $('#code').value = ''; $('#code').focus();
      } catch (e) { showAlert($('#lAlert'), e.message); }
    });
  });
  $('#codeForm').addEventListener('submit', function (ev) {
    ev.preventDefault(); setError('code', '');
    busy($('#enter'), 'กำลังเข้าระบบ', async function () {
      try { remember((await api('adminLogin', { email: $('#email').value, code: $('#code').value })).token); view = 'home'; await load(); } catch (e) { setError('code', e.message); }
    });
  });
  $('#other').onclick = function () { $('#codeForm').hidden = true; $('#askForm').hidden = false; $('#email').focus(); };
  $('#logout').onclick = function () { api('adminLogout', { token: token }).catch(function () {}); signedOut(); };
  $('#refresh').onclick = function () { busy(this, 'กำลังโหลด', load); };
  $$('.side [data-v]').forEach(function (b) { b.onclick = function () { $('#q').value = ''; $('#zone').value = ''; $('#mtype').value = ''; go(b.dataset.v); }; });
  $$('[data-go]').forEach(function (b) { b.onclick = function () { $('#q').value = ''; $('#zone').value = ''; $('#mtype').value = b.id === 'toHon' ? HON : ''; if (TITLES[b.dataset.go]) return go(b.dataset.go); filter = b.dataset.go; go('apps'); }; });
  $('#payNotify').onclick = $('#bankNotify').onclick = function () {
    var done = this.id === 'bankNotify' ? $('#bankDone') : $('#payDone');
    busy(this, 'กำลังส่งอีเมล', async function () {
      try { var r = await call('adminNotifyPay'); await load(); done.hidden = false; done.textContent = 'ส่งแล้ว ' + r.sent + ' คน' + (r.left ? ' เหลือ ' + r.left + ' คน ส่งต่อได้ในวันถัดไป' : ''); }
      catch (e) { showAlert($('#alert'), e.message); }
    });
  };
  $('#q').oninput = table; $('#zone').onchange = table; $('#mtype').onchange = table;
  $('#close').onclick = function () { $('#dlg').close(); };
  $('#dlg').addEventListener('close', function () { open = null; $('#slipBox').replaceChildren(); if (slipUrl) { URL.revokeObjectURL(slipUrl); slipUrl = null; } });
  if (token) load();
})();
