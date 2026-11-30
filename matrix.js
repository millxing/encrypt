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

  // Hidden message. At random times, one column spells it from top to bottom.
  var MESSAGE = 'WE ARE SO FUCKED';
  var MESSAGE_GAP_S = [8, 20];   // shortest and longest wait between messages, in seconds
  var MESSAGE_HOLD = 50;         // steps the full message stays bright before it fades (50 = 3 seconds)
  var MESSAGE_COLOUR = '#eafff0';
  var FONT = (CELL - 2) + 'px ui-monospace, Menlo, Consolas, monospace';

  var canvas = document.createElement('canvas');
  canvas.id = 'matrix-rain';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var width = 0, height = 0, rows = 0;
  var drops = [];   // current row of each column's leading glyph
  var heads = [];   // the glyph last drawn at the head of each column
  var message = null;   // the active message: {col, start}, or null
  var messageWait = 0;  // steps until the next message starts

  function randomGlyph() {
    return GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
  }

  function scheduleMessage() {
    var seconds = MESSAGE_GAP_S[0] + Math.random() * (MESSAGE_GAP_S[1] - MESSAGE_GAP_S[0]);
    messageWait = Math.round(seconds * 1000 / STEP_MS);
  }

  // Start the message in a column that is between drops. Prefer a column that
  // the reading panel does not cover, so the message is easy to see.
  function startMessage() {
    if (rows < MESSAGE.length + 2) return;
    var panel = document.querySelector('main');
    var box = panel ? panel.getBoundingClientRect() : null;
    var clear = [], idle = [];
    for (var i = 0; i < drops.length; i++) {
      if (drops[i] <= rows) continue;
      idle.push(i);
      if (!box || (i + 1) * CELL <= box.left || i * CELL >= box.right) clear.push(i);
    }
    var pool = clear.length ? clear : idle;
    if (!pool.length) return;  // no free column now; try again on the next step
    var col = pool[Math.floor(Math.random() * pool.length)];
    message = {
      col: col,
      start: 1 + Math.floor(Math.random() * (rows - MESSAGE.length - 1))
    };
    drops[col] = 0;
    heads[col] = '';
  }

  // Keep the letters that the drop has passed bright, then let them fade.
  function stepMessage() {
    if (!message) {
      if (--messageWait <= 0) startMessage();
      return;
    }
    var passed = drops[message.col] - 1 - message.start;
    if (passed > MESSAGE.length + MESSAGE_HOLD) {
      message = null;
      scheduleMessage();
      return;
    }
    var x = message.col * CELL;
    ctx.font = 'bold ' + FONT;
    for (var k = 0; k < Math.min(passed, MESSAGE.length); k++) {
      var y = (message.start + k) * CELL;
      ctx.fillStyle = '#000';
      ctx.fillRect(x, y, CELL, CELL);
      ctx.fillStyle = MESSAGE_COLOUR;
      ctx.fillText(MESSAGE.charAt(k), x + CELL / 2, y);
    }
    ctx.font = FONT;
  }

  // The glyph for a cell: a message letter if the message owns that cell.
  function glyphAt(col, row) {
    if (message && message.col === col) {
      var k = row - message.start;
      if (k >= 0 && k < MESSAGE.length) return MESSAGE.charAt(k);
    }
    return randomGlyph();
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
        heads[i] = glyphAt(i, row);
        ctx.fillStyle = HEAD;
        ctx.fillText(heads[i], x + CELL / 2, row * CELL);
      }
      drops[i] = row + 1;
      var busy = message && message.col === i;
      if (row > rows && !busy && Math.random() > 0.975) {
        drops[i] = 0;
        heads[i] = '';
      }
    }
    stepMessage();
  }

  // Size the canvas to its CSS box and start the rain again.
  function setup() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);

    rows = Math.ceil(height / CELL);
    var cols = Math.ceil(width / CELL);
    drops = [];
    heads = [];
    message = null;
    messageWait = Infinity;  // no message while the rain runs ahead
    for (var i = 0; i < cols; i++) {
      drops.push(-Math.floor(Math.random() * rows));
      heads.push('');
    }
    // Run the rain ahead so the page does not start with an empty background.
    for (var n = 0; n < rows * 2; n++) step();
    scheduleMessage();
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
