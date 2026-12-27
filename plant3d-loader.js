// Loads the 3D plant (three.js, plant3d-al.js for aluminium, plant3d-cu.js for copper, plant3d-ti.js for titanium, plant3d-li.js for battery metals, plant3d-re.js for rare earths, plant3d-au.js for gold, plant3d-si.js for silicon, plant3d.js for steel and the rest) the first time Jerry suits up.
// Everything comes from this folder. If the browser can't do 3D, the drawn plant stays instead.
(function () {
  'use strict';
  var scene = document.querySelector('.scene');
  var box = scene && scene.querySelector('.plant3d');
  if (!box) return;
  if (!window.WebGLRenderingContext) { box.remove(); return; }
  scene.classList.add('has-3d');
  var state = 'idle';
  function fail() {
    state = 'failed';
    scene.classList.remove('has-3d');
    box.remove();
  }
  window.addEventListener('m4-plant3d-failed', fail);
  var V = '?v=20261227s'; // bump with the ?v= in index.html after changing these files, so browsers fetch the new ones
  function load(src, next) {
    var s = document.createElement('script');
    s.src = src + V;
    s.onload = next;
    s.onerror = fail;
    document.body.appendChild(s);
  }
  function sync() {
    var on = scene.getAttribute('data-mode') === 'plant';
    if (on && state === 'idle') {
      state = 'loading';
      // building the plant keeps the browser busy for a moment: start once Jerry has changed
      // and the desk has faded, so the switch doesn't freeze half-way with the desk still showing
      setTimeout(function () { load('vendor/three.min.js', function () {
        load('vendor/three-room-environment.js', function () {
          load('plant3d-al.js', function () {
            load('plant3d-cu.js', function () {
              load('plant3d-ti.js', function () {
                load('plant3d-li.js', function () {
                  load('plant3d-re.js', function () {
                    load('plant3d-au.js', function () {
                      load('plant3d-si.js', function () {
                        load('plant3d.js', function () {
                          if (state === 'failed') return;
                          if (!window.M4Plant3D) { fail(); return; }
                          state = 'ready';
                          sync();
                        });
                      });
                    });
                  });
                });
              });
            });
          });
        });
      }); }, 360);
      return;
    }
    if (state === 'ready') {
      if (on) window.M4Plant3D.start(); else window.M4Plant3D.stop();
    }
  }
  new MutationObserver(sync).observe(scene, { attributes: true, attributeFilter: ['data-mode'] });
  sync();
})();
