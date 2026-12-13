'use strict';

// Toolbar for all test pages: theme and container width
(function () {
  var main = document.querySelector('.test-main');
  var bar  = document.createElement('div');
  bar.className = 'test-bar';
  bar.innerHTML = '<a href="index.html">Alle Testseiten</a>'
    + '<label><input type="checkbox" id="test-dark"> Dunkles Design</label>'
    + '<label>Breite <select id="test-width">'
    + '<option value="">Standard (1070px)</option>'
    + '<option value="768px">Tablet (768px)</option>'
    + '<option value="360px">Smartphone (360px)</option>'
    + '</select></label>';
  document.body.prepend(bar);

  document.getElementById('test-dark').addEventListener('change', function (event) {
    document.documentElement.dataset.theme = event.target.checked ? 'dark' : 'light';
  });
  document.getElementById('test-width').addEventListener('change', function (event) {
    main.style.maxWidth = event.target.value;
  });
}());
