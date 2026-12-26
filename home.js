(function () {
  api('config').then(function (c) {
    fillClub(c);
    $('#join').hidden = !c.open; $('#shutNote').hidden = c.open;
  }).catch(function () { $('#fee').textContent = 'ดูได้ที่หน้าสมัครสมาชิก'; $('#fee').classList.add('off'); });
})();
