// The basics page: the "how heavy is a cube?" box in the Density section.
// Everything is worked out here in the page. No network calls.
(function () {
  'use strict';
  var mat = document.getElementById('bx-mat');
  var edge = document.getElementById('bx-edge');
  var edgeOut = document.getElementById('bx-edge-out');
  var result = document.getElementById('bx-result');
  if (!mat || !edge || !result) return;

  function weight(grams) {
    if (grams < 1000) return (grams < 10 ? grams.toFixed(1) : Math.round(grams)) + ' g';
    var kg = grams / 1000;
    if (kg < 1000) return (kg < 10 ? kg.toFixed(2) : kg < 100 ? kg.toFixed(1) : Math.round(kg)) + ' kg';
    return (kg / 1000).toFixed(2) + ' t';
  }

  function update() {
    var a = Number(edge.value);                 // edge in cm
    var rho = Number(mat.value);                // g/cm³
    var name = mat.options[mat.selectedIndex].text.toLowerCase();
    var vol = a * a * a;                        // cm³
    if (edgeOut) edgeOut.textContent = a + ' cm';
    var txt = 'A ' + a + ' cm cube of ' + name + ' weighs ' + weight(rho * vol) + '.';
    if (name !== 'water') txt += ' The same cube of water weighs ' + weight(vol) + '.';
    result.textContent = txt;
  }

  mat.addEventListener('change', update);
  edge.addEventListener('input', update);
  update();
})();
