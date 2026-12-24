(async function () {
  var box = $('#out'), token = location.hash.slice(1);
  try {
    var r = await api('verifyCard', { token: token });
    $('#vTitle').textContent = r.valid ? 'บัตรสมาชิกใช้งานได้' : r.found ? 'บัตรนี้สิ้นสุดแล้ว' : 'ไม่พบบัตรนี้ในทะเบียน';
    if (r.found) rowsInto(box, [['ชื่อ-สกุล', r.name], ['ประเภทสมาชิก', r.type], ['เลขที่สมาชิก', r.memberNo], ['สมาชิกตั้งแต่', thaiDate(r.since)]]);
    $('#vText').textContent = r.valid ? 'เทียบชื่อและเลขที่สมาชิกกับหน้าบัตร' : r.found ? 'ผู้ถือบัตรพ้นสมาชิกภาพแล้ว' : '';
    if (r.found) return;
    $('#vText').textContent = 'ตรวจสอบว่าสแกน QR จากบัตรที่ออกโดยชมรม';
  } catch (e) { $('#vTitle').textContent = 'ตรวจสอบไม่ได้'; $('#vText').textContent = e.message; }
})();
