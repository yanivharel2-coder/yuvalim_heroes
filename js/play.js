/* משחקי אינטראקציה: מעקב אחרי אות ומספר, סיימון ומבוך הגיבורים.
   במצב סיפור ראשי: Simon.storyRound / Maze.storyRound(box, p, ...) - p בין 0 (קל) ל-1 (קשה) */
(function () {

  /* ===================== מעקב אחרי אות ומספר ===================== */
  var lastGlyph = null;
  window.Trace = {
    ask: function (box, step, cb) {
      var letters = DATA.letters.map(function (x) { return x.l; });
      var digits = "123456789".split("");
      var isNum = Math.random() < 0.5, g;
      do { g = G.pick(isNum ? digits : letters); } while (g === lastGlyph);
      lastGlyph = g;

      box.innerHTML =
        '<div class="q"><div class="prompt">עברו עם האצבע על ' + (isNum ? "המספר" : "האות") + '</div>' +
        '<div class="trace-wrap"><canvas class="trace-cv"></canvas></div>' +
        '<button class="btn small alt" id="trClear">🔄 מחדש</button></div>';
      var wrap = box.querySelector(".trace-wrap"), cv = box.querySelector("canvas");
      var rc = wrap.getBoundingClientRect();
      var size = Math.floor(Math.max(160, Math.min(rc.width - 16, rc.height - 16, 440)));
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = size * dpr; cv.height = size * dpr;
      cv.style.width = size + "px"; cv.style.height = size + "px";
      var ctx = cv.getContext("2d");
      var font = "bold " + Math.round(size * 0.86) + 'px "Secular One","Rubik",Arial,sans-serif';
      var cy = size / 2 + size * 0.04;

      /* מסכה של הצורה, לחישוב כמה מהאות כבר כוסה */
      var mk = document.createElement("canvas"); mk.width = size; mk.height = size;
      var mx = mk.getContext("2d");
      mx.font = font; mx.textAlign = "center"; mx.textBaseline = "middle";
      mx.fillText(g, size / 2, cy);
      var data = mx.getImageData(0, 0, size, size).data;
      var sp = Math.max(5, Math.round(size / 55)), pts = [];
      for (var y = sp; y < size; y += sp)
        for (var x = sp; x < size; x += sp)
          if (data[(y * size + x) * 4 + 3] > 128) pts.push([x, y]);
      cv._pts = pts;
      if (pts.length < 10) { G.later(function () { cb(true); }, 300); return; }

      var covered, nCov, done = false;
      var Rr = size * 0.06;

      function base(fill) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, size, size);
        ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = fill || "#e3e9ff";
        ctx.fillText(g, size / 2, cy);
        ctx.setLineDash([10, 9]); ctx.lineWidth = 3; ctx.strokeStyle = "#14183a";
        ctx.strokeText(g, size / 2, cy);
        ctx.setLineDash([]);
      }
      function reset() { covered = new Array(pts.length).fill(false); nCov = 0; done = false; base(); }
      reset();

      function mark(px, py) {
        var lim = Rr * Rr * 1.3;
        for (var i = 0; i < pts.length; i++) {
          if (covered[i]) continue;
          var dx = pts[i][0] - px, dy = pts[i][1] - py;
          if (dx * dx + dy * dy <= lim) { covered[i] = true; nCov++; }
        }
      }
      function seg(a, b) {
        var d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        var n = Math.max(1, Math.ceil(d / (Rr * 0.5)));
        for (var k = 0; k <= n; k++) mark(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.strokeStyle = "#ef4136"; ctx.lineWidth = Rr * 1.5;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      function pos(e) {
        var r = cv.getBoundingClientRect();
        return [(e.clientX - r.left) * size / r.width, (e.clientY - r.top) * size / r.height];
      }
      function check() {
        if (!done && nCov / pts.length >= 0.82) {
          done = true; drawing = false;
          base("#9be8b7");
          G.sfx.ok(); G.confetti(30);
          G.later(function () { cb(true); }, 1100);
        }
      }

      var drawing = false, prev = null;
      cv.addEventListener("pointerdown", function (e) {
        if (done) return;
        e.preventDefault();
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        drawing = true; prev = pos(e); seg(prev, prev); check();
      });
      cv.addEventListener("pointermove", function (e) {
        if (!drawing || done) return;
        var p = pos(e); seg(prev, p); prev = p; check();
      });
      function up() { drawing = false; }
      cv.addEventListener("pointerup", up);
      cv.addEventListener("pointercancel", up);
      box.querySelector("#trClear").onclick = reset;
    }
  };

  /* ===================== סיימון ===================== */
  var PADS = [["#ef4136", "#ff9a8f", 262], ["#2f6fed", "#8fb4ff", 330], ["#2fbf71", "#9bf0c0", 392], ["#ffd23f", "#fff0a0", 523]];

  /* mini = גרסה קצרה (רצף אחד). fixedLen = אורך רצף קבוע (סיפור ראשי: 3 עד 7) */
  function simon(container, mini, onDone, fixedLen) {
    container.innerHTML =
      '<section class="simon"><div class="sim-round"></div><div class="sim-status"></div><div class="sim-pads">' +
      PADS.map(function (c, i) {
        return '<button class="pad" data-i="' + i + '" style="--c:' + c[0] + ';--l:' + c[1] + '" aria-label="צבע ' + (i + 1) + '"></button>';
      }).join("") + '</div></section>';
    var st = container.querySelector(".sim-status"), rd = container.querySelector(".sim-round");
    var pads = container.querySelectorAll(".pad");
    var seq = [], idx = 0, busy = true;
    var fixed = typeof fixedLen === "number";
    var startLen = fixed ? fixedLen : (mini ? 3 : 2);
    var maxLen = fixed ? fixedLen : (mini ? 3 : 6);
    var len = startLen;
    container._simon = { seq: function () { return seq; }, busy: function () { return busy; } };

    function light(i, ms) {
      pads[i].classList.add("lit");
      G.tone(PADS[i][2], 0, ms / 1000, "triangle", 0.18);
      G.later(function () { pads[i].classList.remove("lit"); }, ms);
    }
    function show() {
      busy = true; idx = 0;
      st.textContent = "מסתכלים…";
      seq.forEach(function (p, k) { G.later(function () { light(p, 450); }, 800 + k * 700); });
      G.later(function () { busy = false; st.textContent = "תורך!"; }, 800 + seq.length * 700);
    }
    function round() {
      while (seq.length < len) seq.push(G.rand(4));
      rd.textContent = mini ? "" : "סיבוב " + (len - startLen + 1) + " מתוך " + (maxLen - startLen + 1);
      show();
    }
    pads.forEach(function (p, i) {
      p.onclick = function () {
        if (busy) return;
        light(i, 260);
        if (i === seq[idx]) {
          idx++;
          if (idx === seq.length) {
            busy = true;
            if (len >= maxLen) {
              st.textContent = "מעולה!";
              G.sfx.win(); G.confetti(mini ? 30 : 90);
              if (mini) { G.later(function () { onDone(true); }, 1000); return; }
              G.later(function () {
                G.dialog({
                  art: '<span style="font-size:90px">🎉</span>', title: "כל הכבוד! זכרת הכול",
                  buttons: [
                    { label: "עוד פעם", onClick: function () { simon(container, false); } },
                    { label: "תפריט", cls: "alt", onClick: function () { G.go("home"); } }
                  ]
                });
              }, 1200);
            } else {
              st.textContent = "כל הכבוד!"; G.sfx.ok(); len++;
              G.later(round, 1200);
            }
          }
        } else {
          busy = true; G.sfx.bad();
          if (mini) { st.textContent = "אופס!"; G.later(function () { onDone(false); }, 1000); }
          else { st.textContent = "אופס! מסתכלים שוב"; G.later(show, 1500); }
        }
      };
    });
    round();
  }
  window.Simon = {
    start: function (container) { simon(container, false); },
    mini: function (box, cb) { simon(box, true, cb); },

    /* סיפור ראשי: אורך הרצף עולה עם p. 0 = 3 צבעים, 1 = 7 צבעים */
    storyRound: function (box, p, cb) {
      var q = Math.max(0, Math.min(1, +p || 0));
      simon(box, true, cb, 3 + Math.round(q * 4));
    }
  };

  /* One maze implementation for the home tile, mix, and main story. */
  var activeMaze = null;
  var mazeRoundDone = null;
  var mazeOrigin = location.origin === 'null' ? '*' : location.origin;

  window.addEventListener('message', function (event) {
    if (!activeMaze || !activeMaze.isConnected || event.source !== activeMaze.contentWindow ||
        event.origin !== location.origin || event.data !== 'yuvalim:maze-complete') return;
    var done = mazeRoundDone;
    mazeRoundDone = null;
    if (done) done();
  });

  function launchMaze(container, level, done) {
    var frame = document.createElement('iframe');
    var params = new URLSearchParams({ mode: done ? 'round' : 'full', level: level, muted: G.muted ? '1' : '0' });
    frame.title = 'מבוך הגיבורים';
    frame.style.cssText = 'display:block;flex:1;min-height:0;width:100%;border:0';
    frame.src = 'js/storybook-maze.html?' + params.toString();
    mazeRoundDone = done || null;
    activeMaze = frame;
    container.replaceChildren(frame);
  }

  window.Maze = {
    start: function (container) { launchMaze(container, 1); },
    mini: function (box, cb) { launchMaze(box, 1, cb); },
    storyRound: function (box, p, cb) {
      var q = Math.max(0, Math.min(1, +p || 0));
      launchMaze(box, 1 + Math.round(q * 29), cb);
    },
    setMuted: function (muted) {
      if (activeMaze && activeMaze.isConnected) activeMaze.contentWindow.postMessage({ yuvalimMute: muted }, mazeOrigin);
    }
  };
})();
