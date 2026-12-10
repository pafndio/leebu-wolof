/* ========================================================================
   Wolof Njaay Neena — effets 3D
   - Scène de fond : un « soleil » de points qui tourne et des losanges kente
     qui flottent en profondeur (canvas 2D + projection en perspective).
   - Carte du jour : inclinaison 3D qui suit le doigt, la souris ou
     l'inclinaison du téléphone, avec un reflet lumineux.
   - Retournement 3D de la carte à chaque nouveau léebu.
   Sans bibliothèque externe. Tout s'arrête si l'utilisateur a demandé moins
   d'animations, et la boucle se met en pause quand l'app est en arrière-plan.
   ======================================================================== */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var COLORS = [
    [227, 162, 60],   // or (saffron)
    [168, 68, 46],    // terre rouge (brick)
    [47, 125, 98],    // vert
    [241, 228, 198]   // sable (parchment)
  ];

  // Entrée commune : doigt / souris / inclinaison du téléphone, entre -1 et 1
  var input = { x: 0, y: 0, tx: 0, ty: 0 };
  var speedBoost = 0;

  function onPointer(e) {
    input.tx = (e.clientX / window.innerWidth) * 2 - 1;
    input.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }

  function onOrientation(e) {
    if (e.gamma == null || e.beta == null) return;
    // téléphone tenu à ~45° : beta autour de 45
    input.tx = Math.max(-1, Math.min(1, e.gamma / 30));
    input.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  }

  /* ---------------- Scène de fond ---------------- */

  var canvas, ctx, W = 0, H = 0, dpr = 1;
  var spherePts = [];
  var gems = [];
  var angle = 0;

  function makeSphere(n) {
    // points répartis régulièrement (spirale de Fibonacci)
    var pts = [];
    var golden = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < n; i++) {
      var y = 1 - (i / (n - 1)) * 2;
      var r = Math.sqrt(1 - y * y);
      var t = golden * i;
      pts.push([Math.cos(t) * r, y, Math.sin(t) * r]);
    }
    return pts;
  }

  function makeGem(randomY) {
    return {
      x: Math.random() * 2 - 1,
      y: randomY ? Math.random() * 2.4 - 1.2 : 1.25,
      z: 0.25 + Math.random() * 0.75,          // profondeur : 1 = proche
      size: 7 + Math.random() * 13,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      vrx: (Math.random() - 0.5) * 0.02,
      vry: 0.006 + Math.random() * 0.018,
      vy: -(0.0006 + Math.random() * 0.0012),
      vx: 0,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawSphere() {
    var R = Math.min(W, 520) * 0.46;
    var cx = W / 2 + input.x * 18;
    var cy = Math.min(H * 0.3, 300) + input.y * 12;
    var ay = angle;
    var ax = 0.38 + input.y * 0.25;
    var cosY = Math.cos(ay), sinY = Math.sin(ay);
    var cosX = Math.cos(ax), sinX = Math.sin(ax);
    var f = 3.2;

    // halo doux derrière le soleil
    var halo = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.35);
    halo.addColorStop(0, "rgba(227,162,60,0.16)");
    halo.addColorStop(1, "rgba(227,162,60,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);

    for (var i = 0; i < spherePts.length; i++) {
      var p = spherePts[i];
      var x = p[0] * cosY - p[2] * sinY;
      var z = p[0] * sinY + p[2] * cosY;
      var y = p[1] * cosX - z * sinX;
      z = p[1] * sinX + z * cosX;
      var s = f / (f - z);                     // perspective
      var px = cx + x * R * s;
      var py = cy + y * R * s;
      var depth = (z + 1) / 2;                 // 0 = derrière, 1 = devant
      var a = 0.12 + depth * 0.6;
      var size = (1.2 + depth * 2.4) * s;
      ctx.fillStyle = depth > 0.55
        ? "rgba(227,162,60," + a + ")"
        : "rgba(241,228,198," + (a * 0.7) + ")";
      ctx.fillRect(px - size / 2, py - size / 2, size, size);
    }
  }

  function drawGem(g) {
    var cosX = Math.cos(g.rx), sinX = Math.sin(g.rx);
    var cosY = Math.cos(g.ry), sinY = Math.sin(g.ry);
    var s = g.size * (0.5 + g.z);
    // losange en 3D : 4 sommets dans le plan XY, tournés autour de X puis de Y
    var verts = [[0, -s, 0], [s * 0.62, 0, 0], [0, s, 0], [-s * 0.62, 0, 0]];
    var cx = (g.x * 0.55 + 0.5) * W + input.x * 30 * g.z;
    var cy = (g.y * 0.5 + 0.5) * H + input.y * 22 * g.z;
    ctx.beginPath();
    for (var i = 0; i < 4; i++) {
      var v = verts[i];
      var y1 = v[1] * cosX - v[2] * sinX;
      var z1 = v[1] * sinX + v[2] * cosX;
      var x2 = v[0] * cosY + z1 * sinY;
      var px = cx + x2, py = cy + y1;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    // éclairage : plus la face regarde l'écran, plus elle brille
    var facing = Math.abs(cosX * cosY);
    var a = (0.1 + facing * 0.34) * (0.35 + g.z * 0.65);
    var c = g.color;
    ctx.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
    ctx.fill();
    ctx.strokeStyle = "rgba(241,228,198," + (a * 0.6) + ")";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function stepGems(speed) {
    for (var i = 0; i < gems.length; i++) {
      var g = gems[i];
      g.rx += g.vrx * speed;
      g.ry += g.vry * speed;
      g.y += g.vy * speed;
      g.x += g.vx;
      g.vx *= 0.94;
      if (g.y < -1.3 || g.x < -1.6 || g.x > 1.6) gems[i] = makeGem(false);
    }
  }

  function drawScene() {
    ctx.clearRect(0, 0, W, H);
    // les losanges lointains passent derrière le soleil
    gems.sort(function (a, b) { return a.z - b.z; });
    var i = 0;
    for (; i < gems.length && gems[i].z < 0.55; i++) drawGem(gems[i]);
    drawSphere();
    for (; i < gems.length; i++) drawGem(gems[i]);
  }

  function initScene() {
    canvas = document.createElement("canvas");
    canvas.className = "scene-3d";
    canvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(canvas, document.body.firstChild);
    ctx = canvas.getContext("2d");
    if (!ctx) return false;
    spherePts = makeSphere(window.innerWidth < 400 ? 220 : 300);
    var n = window.innerWidth < 500 ? 16 : 24;
    for (var i = 0; i < n; i++) gems.push(makeGem(true));
    resize();
    window.addEventListener("resize", resize);
    return true;
  }

  /* ---------------- Carte du jour en 3D ---------------- */

  var tiltEl = null, cardEl = null;
  var hover = { active: false, x: 0, y: 0 };
  var startTime = performance.now();

  function initCard() {
    tiltEl = document.querySelector(".card-tilt");
    cardEl = document.querySelector(".citation-card");
    if (!tiltEl || !cardEl) return;
    var stage = document.querySelector(".card-stage");
    stage.addEventListener("pointermove", function (e) {
      var r = stage.getBoundingClientRect();
      hover.active = true;
      hover.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      hover.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    });
    stage.addEventListener("pointerleave", function () { hover.active = false; });
    stage.addEventListener("pointercancel", function () { hover.active = false; });
  }

  function updateCard(now) {
    if (!tiltEl) return;
    var t = (now - startTime) / 1000;
    var sx, sy;
    if (hover.active) {
      sx = hover.x; sy = hover.y;
    } else {
      // flottement léger au repos + inclinaison du téléphone
      sx = Math.sin(t * 0.7) * 0.28 + input.x * 0.8;
      sy = Math.cos(t * 0.55) * 0.22 + input.y * 0.8;
    }
    var rotY = sx * 9;
    var rotX = -sy * 7;
    tiltEl.style.transform = "rotateX(" + rotX.toFixed(2) + "deg) rotateY(" + rotY.toFixed(2) + "deg)";
    tiltEl.style.setProperty("--gx", (50 + sx * 40).toFixed(1) + "%");
    tiltEl.style.setProperty("--gy", (50 + sy * 40).toFixed(1) + "%");
  }

  /* ---------------- Boucle ---------------- */

  var running = false, last = 0;

  function frame(now) {
    if (!running) return;
    var dt = Math.min((now - last) / 16.67, 3);
    last = now;
    input.x += (input.tx - input.x) * 0.06 * dt;
    input.y += (input.ty - input.y) * 0.06 * dt;
    speedBoost *= Math.pow(0.95, dt);
    var speed = (1 + speedBoost) * dt;
    angle += 0.0032 * speed;
    stepGems(speed);
    drawScene();
    updateCard(now);
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduceMotion) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function stop() { running = false; }

  /* ---------------- API pour app.js ---------------- */

  // Retourne la carte en 3D ; swap() remplace le contenu à mi-chemin
  function flipCard(swap) {
    var card = document.querySelector(".citation-card");
    if (reduceMotion || !card || !card.animate) { swap(); return; }
    speedBoost = 6;
    gems.forEach(function (g) { g.vx = (g.x >= 0 ? 1 : -1) * 0.012 * g.z; });
    var out = card.animate(
      [{ transform: "rotateY(0deg)" }, { transform: "rotateY(90deg) scale(0.96)" }],
      { duration: 170, easing: "cubic-bezier(.5,0,.9,.6)" }
    );
    out.onfinish = function () {
      swap();
      card.animate(
        [{ transform: "rotateY(-90deg) scale(0.96)" }, { transform: "rotateY(0deg)" }],
        { duration: 300, easing: "cubic-bezier(.2,.9,.3,1.15)" }
      );
    };
  }

  function pulse() { speedBoost = 5; }

  window.Effets3D = { flipCard: flipCard, pulse: pulse };

  function init() {
    if (reduceMotion) return;
    if (!initScene()) return;
    initCard();
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("deviceorientation", onOrientation, { passive: true });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else start();
    });
    document.body.classList.add("has-3d");
    start();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
