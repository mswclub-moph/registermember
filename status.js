(function () {
  var who = null, config = null, token = null, P = personForm($('#edit')), honorary = false, now = null;
  var photo = photoPicker($('.photo', $('#edit')), function (m) { setError('photo', m, $('#edit')); });
  var getSlip = slipPicker($('#slipForm'), function (m) { setError('slip', m, $('#slipForm')); });
  var TEXT = {
    'รอชำระเงิน': 'ชมรมอยู่ระหว่างเปิดบัญชีรับโอน เมื่อพร้อมจะแจ้งทางอีเมล ยังไม่ต้องโอนเงิน',
    'รอตรวจสอบสลิป': 'ชมรมได้รับสลิปแล้ว เมื่อตรวจสอบสลิปและคุณสมบัติเสร็จจะแจ้งเลขที่สมาชิกทางอีเมล',
    'ขอสลิปใหม่': 'ชมรมยังยืนยันการโอนเงินจากสลิปเดิมไม่ได้ ส่งสลิปใหม่ด้านล่าง',
    'อนุมัติแล้ว': '', 'ไม่อนุมัติ': 'ใบสมัครนี้ไม่ได้รับอนุมัติ หากมีข้อสงสัยติดต่อชมรมทางอีเมล', 'ยกเลิกใบสมัคร': 'ใบสมัครนี้ถูกยกเลิกแล้ว', 'พ้นสมาชิกภาพ': 'สมาชิกภาพสิ้นสุดแล้ว หากข้อมูลไม่ถูกต้องติดต่อชมรมทางอีเมล'
  };
  var loading = api('config').then(function (c) { config = c; fillClub(c); P.setLists(c); }, function () { $('#fee').textContent = 'โหลดข้อมูลไม่ได้'; });
  var only = function (id) { ['find', 'result', 'codeForm', 'edit'].forEach(function (x) { $('#' + x).hidden = x !== id; }); scrollTo(0, 0); };

  function show(r, message) {
    now = r;
    var canPay = config && config.paymentReady && (r.status === 'รอชำระเงิน' || r.status === 'ขอสลิปใหม่');
    only('result');
    $('#saved').textContent = message || ''; $('#saved').hidden = !message;
    $('#rName').textContent = r.name; $('#rStatus').textContent = r.status; $('#rStatus').dataset.s = r.status;
    var t = r.status === 'รอชำระเงิน' && canPay ? 'โอนค่าสมัครแล้วส่งสลิปด้านล่าง' : TEXT[r.status] || '';
    $('#rText').textContent = t; $('#rText').hidden = !t;
    rowsInto($('#rInfo'), [['ประเภทสมาชิก', r.memberNo ? r.memberType : ''], ['เลขที่สมาชิก', r.memberNo], ['เลขที่ใบสมัคร', r.appNo], ['เหตุผลจากชมรม', r.note]]);
    var at = { 'รอชำระเงิน': 1, 'ขอสลิปใหม่': 1, 'รอตรวจสอบสลิป': 2, 'อนุมัติแล้ว': 4 }[r.status];
    $('#track').hidden = !at || r.memberType === 'สมาชิกกิตติมศักดิ์';
    $('#track').replaceChildren.apply($('#track'), [['ส่งใบสมัคร', r.createdAt], ['ชำระค่าสมัคร', at > 1 ? r.slipAt : ''], ['ตรวจสลิป', at > 2 ? r.since : ''], ['เป็นสมาชิก', at > 2 ? r.since : '']]
      .map(function (x, i) { return el('li', { className: i < at ? 'ok' : i === at ? 'now' : '' }, x[0], x[1] ? el('small', {}, thaiDate(x[1])) : null); }));
    $('#slipForm').hidden = !canPay; if (canPay) paymentBox($('#pay'), config);
    $('#toEdit').hidden = !r.canEdit;
    $('#rules').open = r.status === 'อนุมัติแล้ว' || r.status === 'พ้นสมาชิกภาพ';
    privacy(r);
    $('#cardBox').hidden = !r.card;
    if (r.card) card(r.card);
    $('#rName').focus();
  }

  /* บัตรสองด้าน: แตะบัตรหรือปุ่มเพื่อพลิก */
  var faces = null, back = false;
  async function card(c) {
    back = false; faces = null; $('#cardFlip').classList.remove('back');
    $('#addPhoto').hidden = c.hasPhoto;
    try {
      var pic = c.hasPhoto ? await api('memberPhoto', who).then(function (f) { return 'data:' + f.type + ';base64,' + f.data; }, function () { return ''; }) : '';
      var style = config && config.cardStyle, url = cardUrl(c.token), made = [];
      for (var side of ['front', 'back']) made.push((await drawCard(c, style, side, { photo: pic, url: url, email: config && config.contactEmail })).toDataURL('image/png'));
      if (now.card !== c) return;
      faces = { c: c, src: made };
      $('#cardFront').src = made[0]; $('#cardBack').src = made[1];
      $('#cardFront').alt = 'ด้านหน้าบัตร ' + c.type + ' ' + c.name + ' เลขที่ ' + c.memberNo;
      side_();
    } catch (e) { $('#cardBox').hidden = true; }
  }
  function side_() {
    $('#cardFlip').classList.toggle('back', back);
    $('#cardFlip').setAttribute('aria-label', back ? 'กำลังแสดงด้านหลัง กดเพื่อดูด้านหน้า' : 'กำลังแสดงด้านหน้า กดเพื่อดูด้านหลัง');
    $('#sideFront').setAttribute('aria-pressed', !back); $('#sideBack').setAttribute('aria-pressed', back);
    if (!faces) return;
    $('#cardSave').href = faces.src[back ? 1 : 0];
    $('#cardSave').download = faces.c.memberNo.replace(/[^\w-]/g, '') + (back ? '-back' : '-front') + '.png';
    $('#cardSave').textContent = back ? 'บันทึกรูปด้านหลัง' : 'บันทึกรูปด้านหน้า';
  }
  $('#cardFlip').addEventListener('click', function () { back = !back; side_(); });
  $('#sideFront').addEventListener('click', function () { back = false; side_(); });
  $('#sideBack').addEventListener('click', function () { back = true; side_(); });
  $('#addPhoto').addEventListener('click', function () { $('#toEdit').click(); $('#toEdit').scrollIntoView({ block: 'center' }); });

  $('#find').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var id = digits($('#lkId').value), phone = digits($('#lkPhone').value), root = this;
    showAlert($('#alert'), '');
    setError('citizenId', validCitizenId(id) ? '' : 'เลขไม่ถูกต้อง ตรวจสอบตัวเลข 13 หลักบนบัตร', root);
    setError('phone', /^0\d{8,9}$/.test(phone) ? '' : 'ขึ้นต้นด้วย 0 และมี 9-10 หลัก', root);
    var bad = $('[aria-invalid=true]', root);
    if (bad) return bad.focus();
    who = { citizenId: id, phone: phone };
    busy($('#go'), 'กำลังค้นหา', async function () {
      try { var r = await api('lookup', who); await loading; show(r); } catch (e) { showAlert($('#alert'), e.message); }
    });
  });
  $('#slipForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var slip = getSlip(), root = this;
    if (!slip) return setError('slip', 'เลือกไฟล์สลิปก่อนส่ง', root);
    busy($('#send'), 'กำลังส่งสลิป', async function () {
      try { show(await api('uploadSlip', Object.assign({ slip: slip }, who)), 'ส่งสลิปแล้ว'); } catch (e) { setError('slip', e.message, root); }
    });
  });

  /* ขอถอนความยินยอมหรือขอลบข้อมูล: เลือกเรื่อง > ขอรหัสทางอีเมล > ยืนยัน */
  function privacy(r) {
    var q = r.request, wait = q && q.status === 'รอดำเนินการ', form = $('#pvForm');
    form.hidden = wait; form.reset(); $('#pvCodeBox').hidden = true; $('#pvSend').textContent = 'ขอรหัสยืนยัน';
    ['kind', 'code'].forEach(function (n) { setError(n, '', form); }); showAlert($('#pvAlert'), '');
    $('#pvWithdraw').hidden = !r.canEdit;
    $('#pvState').hidden = !q;
    if (q) $('#pvState').textContent = 'คำขอ' + q.kind + ' เลขที่ ' + q.reqNo + ' ส่งเมื่อ ' + thaiDate(q.at) + ': ' + (wait ? 'รอดำเนินการ ชมรมจะแจ้งผลภายใน ' + thaiDate(q.due) : q.status + (q.reply ? ' เหตุผล: ' + q.reply : ''));
    if (wait) $('#privacy').open = true;
  }
  $('#pvForm').addEventListener('input', function (ev) { if (ev.target.name) setError(ev.target.name, '', this); });
  $('#pvForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var form = this, kind = form.elements.kind.value, second = !$('#pvCodeBox').hidden;
    showAlert($('#pvAlert'), '');
    if (!kind) return setError('kind', 'เลือกเรื่องที่ต้องการขอ', form);
    busy($('#pvSend'), second ? 'กำลังส่งคำขอ' : 'กำลังส่งรหัส', async function () {
      try {
        if (!second) {
          var o = await api('privacyOtp', who);
          $('#pvCodeBox').hidden = false; $('#pvHint').textContent = 'ส่งรหัส 6 หลักไปที่ ' + o.email + ' แล้ว'; $('#pvCode').value = ''; $('#pvCode').focus();
        } else show(await api('privacyRequest', Object.assign({ kind: kind, reason: form.elements.reason.value, code: $('#pvCode').value }, who)), 'ส่งคำขอ' + kind + 'แล้ว ชมรมส่งอีเมลยืนยันให้คุณแล้ว');
      } catch (e) { if (!e.field || !setError(e.field, e.message, form)) showAlert($('#pvAlert'), e.message); }
    }).finally(function () { $('#pvSend').textContent = $('#pvCodeBox').hidden ? 'ขอรหัสยืนยัน' : 'ยืนยันส่งคำขอ'; });
  });

  /* แก้ไขข้อมูล: ขอรหัสทางอีเมล > ใส่รหัส > แก้ไข > บันทึก */
  $('#toEdit').addEventListener('click', function () {
    showAlert($('#rAlert'), '');
    busy(this, 'กำลังส่งรหัส', async function () {
      try {
        var r = await api('editOtp', who);
        $('#sentTo').textContent = 'ส่งรหัส 6 หลักไปที่ ' + r.email + ' แล้ว';
        $('#code').value = ''; setError('code', '', $('#codeForm')); only('codeForm'); $('#code').focus();
      } catch (e) { showAlert($('#rAlert'), e.message); }
    });
  });
  $('#codeForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var root = this;
    busy($('#enter'), 'กำลังตรวจสอบ', async function () {
      try {
        var r = await api('editLogin', Object.assign({ code: $('#code').value }, who));
        token = r.token; honorary = r.honorary; $('#edit').dataset.honorary = honorary ? '1' : ''; only('edit'); photo.set('');
        $('#optional').hidden = !honorary;
        await P.fill(r.profile);
        if (r.hasPhoto) api('memberPhoto', who).then(function (f) { photo.set('data:' + f.type + ';base64,' + f.data); }, function () {}); $('#edit h2').focus();
      } catch (e) { setError('code', e.message, root); }
    });
  });
  $('#edit').addEventListener('submit', function (ev) {
    ev.preventDefault(); showAlert($('#eAlert'), '');
    if (!P.check(Object.assign({}, P.checks.person, honorary ? {} : P.checks.address, honorary ? {} : P.checks.work))) return;
    busy($('#save'), 'กำลังบันทึก', async function () {
      try {
        var r = await api('updateProfile', Object.assign(P.values(), { token: token, photo: photo.get() }));
        who.phone = r.phone;
        show(r.record, r.changed.length ? 'บันทึกการแก้ไขแล้ว: ' + r.changed.join(', ') : 'ไม่มีข้อมูลที่เปลี่ยนแปลง');
      } catch (e) {
        if (e.field && setError(e.field, e.message, $('#edit'))) $('[name="' + e.field + '"]', $('#edit')).focus();
        else showAlert($('#eAlert'), e.message);
      }
    });
  });
  $$('.cancel').forEach(function (b) { b.addEventListener('click', function () { only('result'); }); });
  $('#again').addEventListener('click', function () { location.reload(); });
})();
