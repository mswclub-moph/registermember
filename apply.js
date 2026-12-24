(function () {
  var form = $('#form'), step = 0, config = null, P = personForm(form);
  var photo = photoPicker($('.photo', form), function (m) { setError('photo', m); });
  var getSlip = slipPicker($('#payReady'), function (m) { setError('slip', m); });
  var CHECKS = [
    { consent: function () { return !P.val('consent') ? 'เลือกว่ายินยอมหรือไม่ยินยอม' : P.val('consent') === 'ยินยอม' ? '' : 'ชมรมต้องใช้ข้อมูลส่วนบุคคลในการขึ้นทะเบียน จึงสมัครไม่ได้หากไม่ยินยอม'; } },
    Object.assign({ photo: function () { return ''; } }, P.checks.person), P.checks.address,
    Object.assign({}, P.checks.work, { qualified: function () { return form.elements.qualified.checked ? '' : 'ต้องรับรองคุณสมบัติก่อนสมัคร'; } }),
    { slip: function () { return config && config.paymentReady && !getSlip() ? 'แนบสลิปโอนเงินก่อนส่งใบสมัคร' : ''; } }
  ];
  var label = function () { return step === 0 ? 'เริ่มกรอกใบสมัคร' : step === 4 ? 'ส่งใบสมัคร' : 'ถัดไป'; };

  function go(n, quiet) {
    step = n;
    $$('.step').forEach(function (s) { s.hidden = Number(s.dataset.step) !== n; });
    $$('.people li').forEach(function (li, i) {
      li.classList.toggle('on', i < n);
      if (i === n - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('#back').hidden = n === 0; $('#next').hidden = false; $('#next').textContent = label();
    showAlert($('#alert'), '');
    payment();
    if (n === 4) summary();
    if (!quiet) { form.scrollIntoView({ block: 'start' }); $('.step[data-step="' + n + '"] h2').focus({ preventScroll: true }); }
  }
  function payment() {
    $('#payReady').hidden = !(config && config.paymentReady);
    $('#payLater').hidden = !(config && !config.paymentReady);
    $('#payFail').hidden = !!config;
    if (step === 4) $('#next').hidden = !config;
    if (config && config.paymentReady) paymentBox($('#pay'), config);
  }
  function summary() {
    var v = P.values(), pre = v.prefix === 'ไม่ระบุ' ? '' : v.prefix + (/^(นาย|นาง|นางสาว)$/.test(v.prefix) ? '' : ' ');
    rowsInto($('#summary'), [['ชื่อ-สกุล', pre + v.firstName + ' ' + v.lastName], ['เลขประจำตัวประชาชน', v.citizenId], ['วันเดือนปีเกิด', thaiLong(v.birthDate)], ['โทรศัพท์', v.phone], ['Email', v.email],
      ['ที่อยู่', addressText(v)], ['หน่วยงาน', v.workplace + (v.department ? ' ' + v.department : '')], ['ตำแหน่ง', v.position],
      ['พื้นที่ปฏิบัติงาน', v.workProvince + ' เขตสุขภาพที่ ' + zoneOf(v.workProvince)], ['เลขที่ใบอนุญาต', v.licenseNo]]);
  }
  async function loadConfig() {
    try {
      config = await api('config'); fillClub(config); P.setLists(config);
      form.hidden = !config.open; $('#closed').hidden = config.open;
    } catch (e) {
      config = null; $('#fee').textContent = 'โหลดข้อมูลไม่ได้';
      if (!window.API_URL) showAlert($('#alert'), e.message);
    }
    payment();
  }
  async function send() {
    try {
      var r = await api('submit', Object.assign(P.values(), { consent: true, qualified: true, slip: getSlip(), photo: photo.get(), website: P.val('website') }));
      form.hidden = true; $('#done').hidden = false;
      $('#doneNo').textContent = r.appNo;
      $('#doneNext').textContent = r.status === 'รอชำระเงิน'
        ? 'ชมรมจะแจ้งเลขที่บัญชีทางอีเมล เมื่อโอนแล้วส่งสลิปได้ที่หน้าสำหรับสมาชิก'
        : 'เมื่อตรวจสอบสลิปและคุณสมบัติเสร็จ ชมรมจะแจ้งเลขที่สมาชิกทางอีเมล';
      form.reset(); photo.set(''); $('#summary').replaceChildren(); $('#done h2').focus();
      scrollTo(0, 0);
    } catch (e) {
      if (e.code === 'NEED_SLIP') await loadConfig();
      var where = CHECKS.findIndex(function (c) { return e.field in c; });
      if (e.field && where >= 0) {
        if (where !== step) go(where);
        setError(e.field, e.message); $('[name="' + e.field + '"]', form).focus();
      } else showAlert($('#alert'), e.message);
    }
  }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if ($('#next').disabled) return;
    showAlert($('#alert'), '');
    if (!P.check(CHECKS[step])) return;
    if (step < 4) return go(step + 1);
    // ตรวจทุกขั้นอีกครั้ง เผื่อย้อนกลับไปแก้
    for (var n = 0; n < 4; n++) if (Object.values(CHECKS[n]).some(function (f) { return f(); })) { go(n); P.check(CHECKS[n]); return; }
    $('#back').disabled = true;
    busy($('#next'), 'กำลังส่งใบสมัคร', send).finally(function () { $('#back').disabled = false; $('#next').textContent = label(); });
  });
  $('#back').addEventListener('click', function () { go(step - 1); });
  $('#reload').addEventListener('click', function () { busy(this, 'กำลังโหลด', loadConfig); });
  go(0, true); loadConfig();
})();
