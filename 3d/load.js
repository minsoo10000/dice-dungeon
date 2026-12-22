/* Loads the shared 3D kernel after the page is already usable, then calls back. Each game bundles this file.
 * G3DLoad(fn): fn() runs once 3D can be used. It never runs where WebGL 2 is missing, too slow, or switched off
 * (?flat in the address, or localStorage gamebox:flat = 1): the game then simply keeps its drawn 2D picture. */
(function (root) {
  'use strict';
  var wait = [], asked = false, doc = root.document;
  function go() { if (!root.G3D || !root.G3D.supported()) { wait = []; return; } var w = wait; wait = []; w.forEach(function (f) { try { f(); } catch (e) { if (root.console) console.warn('3D off:', e && e.message, e && e.stack); } }); }
  function off() { try { return !root.WebGL2RenderingContext || /[?&#]flat\b/.test(root.location.search + root.location.hash) || root.localStorage.getItem('gamebox:flat') === '1'; } catch (e) { return !root.WebGL2RenderingContext; } }
  root.G3DLoad = function (fn, src) {
    if (!doc || !doc.createElement || off()) return; wait.push(fn);
    if (root.G3D) { go(); return; }
    if (asked) return; asked = true; root.addEventListener('g3dready', go);
    if (doc.getElementById('g3d-inline')) return;   // the CrazyGames build carries the kernel inside the page
    var s = doc.createElement('script'); s.src = src || '../3d/g3d.js'; s.async = true; (doc.head || doc.body).appendChild(s);
  };
})(typeof window !== 'undefined' ? window : globalThis);
