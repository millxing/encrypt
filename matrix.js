/* Matrix-style falling glyphs, drawn on a canvas behind the page.
   Used with matrix.css. Add both files to a page with:
     <link rel="stylesheet" href="matrix.css">
     <script src="matrix.js" defer></script>                                  */
(function () {
  'use strict';

  var CELL = 18;          // size of one glyph cell, in CSS pixels
  var STEP_MS = 60;       // time between rain steps (larger = slower)
  var FADE = 0.08;        // how fast trails fade (larger = shorter trails)
  var TRAIL = '#00d95a';  // trail colour
  var HEAD = '#c8ffd8';   // colour of the leading glyph
  var GLYPHS = 'ｦｧｨｩｪｫｬｭｮｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789';
  var STORE_KEY = 'matrix-rain-paused';

  var canvas = document.createElement('canvas');
  canvas.id = 'matrix-rain';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var width = 0, height = 0, rows = 0;
  var drops = [];   // current row of each column's leading glyph
  var heads = [];   // the glyph last drawn at the head of each column

  function randomGlyph() {
    return GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
  }

  // One step: fade the full canvas a little, then move each column down one row.
  function step() {
    ctx.fillStyle = 'rgba(0,0,0,' + FADE + ')';
    ctx.fillRect(0, 0, width, height);
    for (var i = 0; i < drops.length; i++) {
      var row = drops[i];
      var x = i * CELL;
      if (row > 0 && heads[i]) {
        // Repaint the old head in the trail colour.
        ctx.fillStyle = '#000';
        ctx.fillRect(x, (row - 1) * CELL, CELL, CELL);
        ctx.fillStyle = TRAIL;
        ctx.fillText(heads[i], x + CELL / 2, (row - 1) * CELL);
      }
      if (row >= 0) {
        heads[i] = randomGlyph();
        ctx.fillStyle = HEAD;
        ctx.fillText(heads[i], x + CELL / 2, row * CELL);
      }
      drops[i] = row + 1;
      if (row > rows && Math.random() > 0.975) {
        drops[i] = 0;
        heads[i] = '';
      }
    }
  }

  // Size the canvas to its CSS box and start the rain again.
  function setup() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = (CELL - 2) + 'px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);

    rows = Math.ceil(height / CELL);
    var cols = Math.ceil(width / CELL);
    drops = [];
    heads = [];
    for (var i = 0; i < cols; i++) {
      drops.push(-Math.floor(Math.random() * rows));
      heads.push('');
    }
    // Run the rain ahead so the page does not start with an empty background.
    for (var n = 0; n < rows * 2; n++) step();
  }

  // Animation loop.
  var rafId = 0, lastStep = 0;
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    if (now - lastStep < STEP_MS) return;
    lastStep = now;
    step();
  }
  function start() { if (!rafId) rafId = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(rafId); rafId = 0; }

  // Paused state. The reader's choice wins. If there is no choice, obey the
  // system "reduce motion" setting.
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function storedChoice() {
    try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }
  function isPaused() {
    var choice = storedChoice();
    return choice === null ? reduceMotion.matches : choice === '1';
  }

  var button = document.createElement('button');
  button.id = 'matrix-toggle';
  button.type = 'button';
  document.body.appendChild(button);

  function apply() {
    var paused = isPaused();
    button.textContent = paused ? 'Resume rain' : 'Pause rain';
    if (paused) stop(); else start();
  }

  button.addEventListener('click', function () {
    var next = isPaused() ? '0' : '1';
    try { localStorage.setItem(STORE_KEY, next); } catch (e) {}
    if (storedChoice() !== next) {
      // Storage is not available. Change the state directly for this visit.
      if (next === '1') { stop(); button.textContent = 'Resume rain'; }
      else { start(); button.textContent = 'Pause rain'; }
      return;
    }
    apply();
  });
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', apply);

  // Rebuild only when the canvas box changes size.
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (canvas.clientWidth !== width || canvas.clientHeight !== height) setup();
    }, 150);
  });

  setup();
  apply();
})();
