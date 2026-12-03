/* ═══════════════════════════════════════════════════════════
   scene3d.js — one live 3D scene per page

   Each page carries <canvas id="scene-canvas" data-scene="…">.
   The scene runs fixed behind the content; the content itself
   stays real HTML on top, so it remains selectable, searchable
   and readable by assistive tech.

   Everything is drawn in lines and points: an engineering
   drawing that happens to be in three dimensions. Cheap to
   render, and it matches the hairlines used across the site.
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var canvas = document.getElementById('scene-canvas');
  if (!canvas || typeof THREE === 'undefined') return;

  try {
    var probe = document.createElement('canvas');
    if (!(probe.getContext('webgl') || probe.getContext('experimental-webgl'))) return;
  } catch (e) { return; }

  var INK = 0x06161A, FLUX = 0x35C6D8, EMBER = 0xF0A73C,
      RULE = 0x1C4650, DUST = 0x7FA0A4;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small  = window.innerWidth < 780;

  /* ── helpers ─────────────────────────────────────────────── */
  function push(a, p, q) { a.push(p[0], p[1], p[2], q[0], q[1], q[2]); }

  function lineObj(pts, color, opacity) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({
      color: color, transparent: true, opacity: opacity
    }));
  }
  function ring(a, cx, cy, cz, r, seg) {
    for (var i = 0; i < seg; i++) {
      var t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
      push(a, [cx + Math.cos(t0) * r, cy, cz + Math.sin(t0) * r],
              [cx + Math.cos(t1) * r, cy, cz + Math.sin(t1) * r]);
    }
  }
  function cyl(a, cx, cz, r, y0, y1, seg, verts) {
    ring(a, cx, y0, cz, r, seg); ring(a, cx, y1, cz, r, seg);
    for (var i = 0; i < verts; i++) {
      var t = i / verts * Math.PI * 2;
      push(a, [cx + Math.cos(t) * r, y0, cz + Math.sin(t) * r],
              [cx + Math.cos(t) * r, y1, cz + Math.sin(t) * r]);
    }
  }
  function boxLines(a, x, z, w, d, h) {
    var X = [x - w, x + w], Z = [z - d, z + d];
    push(a, [X[0], 0, Z[0]], [X[1], 0, Z[0]]); push(a, [X[1], 0, Z[0]], [X[1], 0, Z[1]]);
    push(a, [X[1], 0, Z[1]], [X[0], 0, Z[1]]); push(a, [X[0], 0, Z[1]], [X[0], 0, Z[0]]);
    push(a, [X[0], h, Z[0]], [X[1], h, Z[0]]); push(a, [X[1], h, Z[0]], [X[1], h, Z[1]]);
    push(a, [X[1], h, Z[1]], [X[0], h, Z[1]]); push(a, [X[0], h, Z[1]], [X[0], h, Z[0]]);
    push(a, [X[0], 0, Z[0]], [X[0], h, Z[0]]); push(a, [X[1], 0, Z[0]], [X[1], h, Z[0]]);
    push(a, [X[1], 0, Z[1]], [X[1], h, Z[1]]); push(a, [X[0], 0, Z[1]], [X[0], h, Z[1]]);
  }
  function points(count, size) {
    var pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var o = new THREE.Points(g, new THREE.PointsMaterial({
      size: size, vertexColors: true, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    }));
    o.userData = { pos: pos, col: col, geo: g };
    return o;
  }
  function n(v) { return small ? Math.round(v * 0.45) : v; }

  /* ═══ SCENE 1 — HOME: extraction handing over to treatment ═══ */
  function sceneHero(world) {
    var rigMats = [], plantMats = [];

    var grid = new THREE.GridHelper(72, 36, RULE, RULE);
    grid.material.transparent = true; grid.material.opacity = 0.22;
    world.add(grid);

    var rig = new THREE.Group(); rig.position.set(-9.5, 0, 0); world.add(rig);

    (function derrick() {
      var H = 10.5, B = 2.3, T = 0.75, LV = 6, pts = [];
      var C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      function cor(i, y) { var s = B + (T - B) * (y / H); return [C[i][0] * s, y, C[i][1] * s]; }
      for (var i = 0; i < 4; i++) push(pts, cor(i, 0), cor(i, H));
      for (var l = 0; l <= LV; l++) {
        var y = l / LV * H;
        for (var j = 0; j < 4; j++) push(pts, cor(j, y), cor((j + 1) % 4, y));
      }
      for (var m = 0; m < LV; m++) {
        var a0 = m / LV * H, a1 = (m + 1) / LV * H;
        for (var k = 0; k < 4; k++) {
          push(pts, cor(k, a0), cor((k + 1) % 4, a1));
          push(pts, cor((k + 1) % 4, a0), cor(k, a1));
        }
      }
      for (var c = 0; c < 4; c++) push(pts, cor(c, H), [C[c][0] * T, H + 0.5, C[c][1] * T]);
      var o = lineObj(pts, EMBER, 0.9); rigMats.push(o.material); rig.add(o);
    })();

    var beam = new THREE.Group(), crank = new THREE.Group();
    (function pumpjack() {
      var b = [];
      push(b, [-1.1, 0, 0], [0, 2.9, 0]); push(b, [1.1, 0, 0], [0, 2.9, 0]);
      push(b, [-1.1, 0, -0.6], [0, 2.9, 0]); push(b, [1.1, 0, -0.6], [0, 2.9, 0]);
      push(b, [-1.4, 0, -0.9], [1.9, 0, -0.9]); push(b, [-1.4, 0, 0.3], [1.9, 0, 0.3]);
      var bo = lineObj(b, EMBER, 0.75); rigMats.push(bo.material);

      var bm = [];
      push(bm, [-2.6, 0, 0], [2.5, 0, 0]); push(bm, [-2.6, 0, 0], [-1.6, 0.32, 0]);
      push(bm, [-1.6, 0.32, 0], [1.6, 0.32, 0]); push(bm, [1.6, 0.32, 0], [2.5, 0, 0]);
      push(bm, [2.5, 0, 0], [2.95, -0.35, 0]); push(bm, [2.95, -0.35, 0], [2.9, -1.0, 0]);
      push(bm, [2.9, -1.0, 0], [2.4, -0.7, 0]); push(bm, [2.4, -0.7, 0], [2.5, 0, 0]);
      var bmo = lineObj(bm, EMBER, 0.9); rigMats.push(bmo.material);
      beam.add(bmo); beam.position.set(0, 2.9, 0);

      var ck = []; ring(ck, 0, 0, 0, 1.0, 20);
      var co = lineObj(ck, EMBER, 0.8); co.rotation.x = Math.PI / 2; rigMats.push(co.material);
      var cw = [];
      push(cw, [0, 0, 0], [0.95, 0, 0]);
      push(cw, [0.7, -0.28, 0], [0.7, 0.28, 0]); push(cw, [0.7, 0.28, 0], [1.05, 0.28, 0]);
      push(cw, [1.05, 0.28, 0], [1.05, -0.28, 0]); push(cw, [1.05, -0.28, 0], [0.7, -0.28, 0]);
      var cwo = lineObj(cw, EMBER, 0.85); rigMats.push(cwo.material);
      crank.add(co); crank.add(cwo); crank.position.set(-2.2, 1.5, 0.35);

      var pj = new THREE.Group(); pj.add(bo); pj.add(beam); pj.add(crank);
      pj.position.set(6.4, 0, -3.4); pj.rotation.y = -0.35; rig.add(pj);
    })();

    (function tanks() {
      var p = [];
      cyl(p, -2.4, 5.2, 1.5, 0, 1.7, 22, 8);
      cyl(p, 1.2, 6.4, 1.2, 0, 1.4, 20, 8);
      push(p, [-2.4, 0.9, 6.7], [1.2, 0.9, 5.2]);
      var o = lineObj(p, EMBER, 0.55); rigMats.push(o.material); rig.add(o);
    })();

    var plant = new THREE.Group(); plant.position.set(9.0, 0, 0); world.add(plant);
    var bridge = new THREE.Group();

    (function clarifier() {
      var p = [], R = 3.5;
      ring(p, 0, 0, 0, R, 44); ring(p, 0, 1.05, 0, R, 44); ring(p, 0, 1.05, 0, R * 0.34, 24);
      for (var i = 0; i < 16; i++) {
        var t = i / 16 * Math.PI * 2;
        push(p, [Math.cos(t) * R, 0, Math.sin(t) * R], [Math.cos(t) * R, 1.05, Math.sin(t) * R]);
      }
      var o = lineObj(p, FLUX, 0.85); plantMats.push(o.material); plant.add(o);

      var disc = new THREE.Mesh(new THREE.CircleGeometry(R * 0.97, 44),
        new THREE.MeshBasicMaterial({ color: FLUX, transparent: true, opacity: 0.07,
          side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.92;
      plantMats.push(disc.material); plant.add(disc);

      var br = [];
      push(br, [-R, 1.25, 0], [R, 1.25, 0]); push(br, [-R, 1.25, 0], [0, 2.1, 0]);
      push(br, [R, 1.25, 0], [0, 2.1, 0]); push(br, [0, 1.25, 0], [0, 2.1, 0]);
      var bo = lineObj(br, FLUX, 0.9); plantMats.push(bo.material);
      bridge.add(bo); plant.add(bridge);
    })();

    (function rest() {
      var p = [];
      boxLines(p, -1.8, 5.6, 3.0, 1.1, 1.2);
      for (var i = 1; i < 4; i++) {
        var xx = -4.8 + 6.0 * (i / 4);
        push(p, [xx, 0, 4.5], [xx, 1.2, 4.5]);
      }
      var o = lineObj(p, FLUX, 0.6); plantMats.push(o.material); plant.add(o);

      var d = [];
      cyl(d, 5.4, 4.2, 1.7, 0, 2.4, 24, 10);
      for (var r = 1; r <= 4; r++) {
        var f = r / 5;
        ring(d, 5.4, 2.4 + 1.7 * Math.sin(f * Math.PI / 2), 4.2, 1.7 * Math.cos(f * Math.PI / 2), 24);
      }
      for (var s = 0; s < 8; s++) {
        var t = s / 8 * Math.PI * 2;
        push(d, [5.4 + Math.cos(t) * 1.7, 2.4, 4.2 + Math.sin(t) * 1.7], [5.4, 4.1, 4.2]);
      }
      var dobj = lineObj(d, FLUX, 0.7); plantMats.push(dobj.material); plant.add(dobj);
    })();

    var curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-9.5, 9.5, 0), new THREE.Vector3(-7.0, 5.2, 1.8),
      new THREE.Vector3(-3.4, 3.0, 0.9), new THREE.Vector3(0.6, 2.4, -1.4),
      new THREE.Vector3(4.6, 1.9, 0.4), new THREE.Vector3(9.0, 1.3, 0)]);

    var N = n(460), stream = points(N, small ? 0.11 : 0.09), offs = [], jit = [];
    for (var i = 0; i < N; i++) {
      offs.push(Math.random());
      jit.push([(Math.random() - 0.5) * 0.85, (Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 0.85]);
    }
    world.add(stream);

    var cE = new THREE.Color(EMBER), cF = new THREE.Color(FLUX),
        tc = new THREE.Color(), v = new THREE.Vector3();

    return function (t, prog, mx) {
      if (!reduce) {
        crank.rotation.z = -t * 1.5;
        beam.rotation.z = Math.sin(t * 1.5) * 0.17;
        bridge.rotation.y = t * 0.22;
        world.rotation.y = Math.sin(t * 0.055) * 0.10 + mx * 0.09;
      } else { world.rotation.y = mx * 0.05; }

      var rigO = Math.max(0, 1 - prog * 0.8), plO = 0.3 + prog * 0.7;
      for (var a = 0; a < rigMats.length; a++) rigMats[a].opacity = rigO;
      for (var b = 0; b < plantMats.length; b++) plantMats[b].opacity = plO;
      grid.material.opacity = 0.22 - prog * 0.08;

      var P = stream.userData, sp = reduce ? 0 : 0.035;
      for (var k = 0; k < N; k++) {
        var u = (offs[k] + t * sp) % 1;
        curve.getPointAt(u, v);
        var j = jit[k], fd = Math.sin(u * Math.PI) * 0.65 + 0.35;
        P.pos[k * 3] = v.x + j[0]; P.pos[k * 3 + 1] = v.y + j[1]; P.pos[k * 3 + 2] = v.z + j[2];
        tc.copy(cE).lerp(cF, Math.min(1, u * 0.85 + prog * 0.45));
        P.col[k * 3] = tc.r * fd; P.col[k * 3 + 1] = tc.g * fd; P.col[k * 3 + 2] = tc.b * fd;
      }
      P.geo.attributes.position.needsUpdate = true;
      P.geo.attributes.color.needsUpdate = true;
    };
  }

  /* ═══ SCENE 2 — WWTP: clarifier, aeration lane, digester ═══ */
  function sceneWwtp(world) {
    var grid = new THREE.GridHelper(60, 30, RULE, RULE);
    grid.material.transparent = true; grid.material.opacity = 0.18; world.add(grid);

    var p = [], R = 4.2;
    ring(p, 0, 0, 0, R, 52); ring(p, 0, 1.3, 0, R, 52); ring(p, 0, 1.3, 0, R * 0.3, 26);
    for (var i = 0; i < 20; i++) {
      var t = i / 20 * Math.PI * 2;
      push(p, [Math.cos(t) * R, 0, Math.sin(t) * R], [Math.cos(t) * R, 1.3, Math.sin(t) * R]);
    }
    world.add(lineObj(p, FLUX, 0.8));

    var disc = new THREE.Mesh(new THREE.CircleGeometry(R * 0.96, 52),
      new THREE.MeshBasicMaterial({ color: FLUX, transparent: true, opacity: 0.08,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 1.15; world.add(disc);

    var bridge = new THREE.Group(), br = [];
    push(br, [-R, 1.5, 0], [R, 1.5, 0]); push(br, [-R, 1.5, 0], [0, 2.6, 0]);
    push(br, [R, 1.5, 0], [0, 2.6, 0]); push(br, [0, 1.5, 0], [0, 2.6, 0]);
    push(br, [R * 0.6, 1.5, 0], [R * 0.6, 0.15, 0]);
    push(br, [-R * 0.6, 1.5, 0], [-R * 0.6, 0.15, 0]);
    bridge.add(lineObj(br, FLUX, 0.9)); world.add(bridge);

    var lane = [];
    boxLines(lane, -8.5, 3.0, 3.2, 1.4, 1.5);
    for (var b = 1; b < 5; b++) {
      var xx = -11.7 + 6.4 * (b / 5);
      push(lane, [xx, 0, 1.6], [xx, 1.5, 1.6]);
      push(lane, [xx, 0, 4.4], [xx, 1.5, 4.4]);
    }
    world.add(lineObj(lane, FLUX, 0.55));

    var d = [];
    cyl(d, 8.6, 2.4, 2.1, 0, 3.0, 26, 12);
    for (var r = 1; r <= 5; r++) {
      var f = r / 6;
      ring(d, 8.6, 3.0 + 2.1 * Math.sin(f * Math.PI / 2), 2.4, 2.1 * Math.cos(f * Math.PI / 2), 26);
    }
    for (var s = 0; s < 10; s++) {
      var q = s / 10 * Math.PI * 2;
      push(d, [8.6 + Math.cos(q) * 2.1, 3.0, 2.4 + Math.sin(q) * 2.1], [8.6, 5.1, 2.4]);
    }
    world.add(lineObj(d, FLUX, 0.7));

    var pipe = [];
    push(pipe, [-5.3, 0.7, 3.0], [-4.2, 0.7, 0]);
    push(pipe, [4.2, 0.7, 0], [8.6, 0.7, 2.4]);
    world.add(lineObj(pipe, DUST, 0.4));

    var NB = n(320), bub = points(NB, 0.075), by = [], bx = [], bz = [], bs = [];
    for (var k = 0; k < NB; k++) {
      bx.push(-11.7 + Math.random() * 6.4); bz.push(1.6 + Math.random() * 2.8);
      by.push(Math.random() * 1.5); bs.push(0.25 + Math.random() * 0.5);
    }
    world.add(bub);
    var cF = new THREE.Color(FLUX);

    return function (t, prog, mx) {
      if (!reduce) {
        bridge.rotation.y = t * 0.3;
        world.rotation.y = Math.sin(t * 0.05) * 0.14 + mx * 0.1;
      } else world.rotation.y = mx * 0.05;

      var B = bub.userData;
      for (var i = 0; i < NB; i++) {
        if (!reduce) { by[i] += bs[i] * 0.016; if (by[i] > 1.55) by[i] = 0; }
        var fd = 1 - by[i] / 1.6;
        B.pos[i * 3] = bx[i]; B.pos[i * 3 + 1] = by[i]; B.pos[i * 3 + 2] = bz[i];
        B.col[i * 3] = cF.r * fd; B.col[i * 3 + 1] = cF.g * fd; B.col[i * 3 + 2] = cF.b * fd;
      }
      B.geo.attributes.position.needsUpdate = true;
      B.geo.attributes.color.needsUpdate = true;
      disc.material.opacity = 0.06 + Math.sin(t * 0.8) * 0.015;
    };
  }

  /* ═══ SCENE 3 — PFAS: a sorbent column capturing contaminant ═══
     Amber points fall through the packed bed. Some are captured
     and turn cyan; once the bed saturates the earliest capture is
     released — breakthrough, then regeneration. ════════════════ */
  function scenePfas(world) {
    var R = 2.4, TOP = 8.0, col = [];
    cyl(col, 0, 0, R, 0, TOP, 32, 14);
    ring(col, 0, TOP + 0.45, 0, R * 0.55, 20);
    ring(col, 0, -0.45, 0, R * 0.55, 20);
    for (var v = 0; v < 6; v++) {
      var q = v / 6 * Math.PI * 2;
      push(col, [Math.cos(q) * R * 0.55, TOP, Math.sin(q) * R * 0.55],
                [Math.cos(q) * R * 0.55, TOP + 0.45, Math.sin(q) * R * 0.55]);
      push(col, [Math.cos(q) * R * 0.55, 0, Math.sin(q) * R * 0.55],
                [Math.cos(q) * R * 0.55, -0.45, Math.sin(q) * R * 0.55]);
    }
    world.add(lineObj(col, FLUX, 0.7));

    var NM = n(420), media = points(NM, 0.13), cD = new THREE.Color(DUST), M = media.userData;
    for (var i = 0; i < NM; i++) {
      var a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * R * 0.92;
      M.pos[i * 3] = Math.cos(a) * rr;
      M.pos[i * 3 + 1] = 0.4 + Math.random() * (TOP - 0.8);
      M.pos[i * 3 + 2] = Math.sin(a) * rr;
      var f = 0.3 + Math.random() * 0.3;
      M.col[i * 3] = cD.r * f; M.col[i * 3 + 1] = cD.g * f; M.col[i * 3 + 2] = cD.b * f;
    }
    M.geo.attributes.position.needsUpdate = true;
    M.geo.attributes.color.needsUpdate = true;
    world.add(media);

    var NP = n(360), flow = points(NP, 0.1);
    var px = [], pz = [], py = [], cap = [], order = [];
    for (var k = 0; k < NP; k++) {
      var an = Math.random() * Math.PI * 2, rd = Math.sqrt(Math.random()) * R * 0.8;
      px.push(Math.cos(an) * rd); pz.push(Math.sin(an) * rd);
      py.push(TOP + Math.random() * 4); cap.push(false);
    }
    world.add(flow);
    var cE = new THREE.Color(EMBER), cF = new THREE.Color(FLUX);

    return function (t, prog, mx) {
      world.rotation.y = reduce ? mx * 0.06 : t * 0.12 + mx * 0.12;

      var F = flow.userData;
      if (order.length > NP * 0.42) {
        var rel = order.shift(); cap[rel] = false; py[rel] = TOP + Math.random() * 3;
      }
      for (var i = 0; i < NP; i++) {
        if (!cap[i]) {
          if (!reduce) py[i] -= 0.045;
          if (py[i] < TOP && py[i] > 0.3 && Math.random() < 0.006) { cap[i] = true; order.push(i); }
          if (py[i] < -0.6) py[i] = TOP + Math.random() * 3;
        }
        var c = cap[i] ? cF : cE, fade = cap[i] ? 0.95 : 0.8;
        F.pos[i * 3] = px[i]; F.pos[i * 3 + 1] = py[i]; F.pos[i * 3 + 2] = pz[i];
        F.col[i * 3] = c.r * fade; F.col[i * 3 + 1] = c.g * fade; F.col[i * 3 + 2] = c.b * fade;
      }
      F.geo.attributes.position.needsUpdate = true;
      F.geo.attributes.color.needsUpdate = true;
    };
  }

  /* ═══ SCENE 4 — CLIM-SIM: a city grid under rain and flood ═══ */
  function sceneClim(world) {
    var blocks = [], G = 9, S = 1.85;
    for (var a = 0; a < G; a++) for (var b = 0; b < G; b++) {
      var x = (a - (G - 1) / 2) * S, z = (b - (G - 1) / 2) * S;
      var d2 = Math.sqrt(x * x + z * z);
      var h = 0.5 + Math.max(0, 3.4 - d2 * 0.32) * (0.35 + Math.random() * 0.9);
      boxLines(blocks, x, z, 0.52, 0.52, h);
    }
    world.add(lineObj(blocks, FLUX, 0.5));

    var grid = new THREE.GridHelper(G * S + 4, G + 2, RULE, RULE);
    grid.material.transparent = true; grid.material.opacity = 0.2; world.add(grid);

    var flood = new THREE.Mesh(new THREE.PlaneGeometry(G * S + 4, G * S + 4),
      new THREE.MeshBasicMaterial({ color: FLUX, transparent: true, opacity: 0.09,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    flood.rotation.x = -Math.PI / 2; world.add(flood);

    var NR = n(600), rain = points(NR, 0.07), rx = [], ry = [], rz = [], rs = [];
    for (var k = 0; k < NR; k++) {
      rx.push((Math.random() - 0.5) * (G * S + 3));
      rz.push((Math.random() - 0.5) * (G * S + 3));
      ry.push(Math.random() * 13); rs.push(0.1 + Math.random() * 0.13);
    }
    world.add(rain);
    var cF = new THREE.Color(FLUX);

    return function (t, prog, mx) {
      world.rotation.y = reduce ? mx * 0.06 : t * 0.075 + mx * 0.12;
      var lvl = reduce ? 0.5 : 0.55 + Math.sin(t * 0.35) * 0.5 + prog * 0.5;
      flood.position.y = lvl;
      flood.material.opacity = 0.06 + Math.max(0, lvl) * 0.03;

      var P = rain.userData;
      for (var i = 0; i < NR; i++) {
        if (!reduce) { ry[i] -= rs[i]; if (ry[i] < lvl) ry[i] = 13 + Math.random() * 3; }
        var fd = Math.min(1, (ry[i] - lvl) / 5) * 0.6 + 0.35;
        P.pos[i * 3] = rx[i]; P.pos[i * 3 + 1] = ry[i]; P.pos[i * 3 + 2] = rz[i];
        P.col[i * 3] = cF.r * fd; P.col[i * 3 + 1] = cF.g * fd; P.col[i * 3 + 2] = cF.b * fd;
      }
      P.geo.attributes.position.needsUpdate = true;
      P.geo.attributes.color.needsUpdate = true;
    };
  }

  /* ═══ SCENE 5 — PYR-12T: batch reactor, vapour, condenser ═══ */
  function scenePyro(world) {
    var grid = new THREE.GridHelper(52, 26, RULE, RULE);
    grid.material.transparent = true; grid.material.opacity = 0.16; world.add(grid);

    var reactor = new THREE.Group(), rp = [], RR = 2.1, L = 5.4;
    for (var e = 0; e < 2; e++) {
      var xx = e ? L / 2 : -L / 2;
      for (var i = 0; i < 30; i++) {
        var t0 = i / 30 * Math.PI * 2, t1 = (i + 1) / 30 * Math.PI * 2;
        push(rp, [xx, Math.cos(t0) * RR, Math.sin(t0) * RR],
                 [xx, Math.cos(t1) * RR, Math.sin(t1) * RR]);
      }
    }
    for (var v = 0; v < 12; v++) {
      var q = v / 12 * Math.PI * 2;
      push(rp, [-L / 2, Math.cos(q) * RR, Math.sin(q) * RR],
               [L / 2, Math.cos(q) * RR, Math.sin(q) * RR]);
    }
    push(rp, [-L / 2 - 0.9, 0, 0], [-L / 2, 0, 0]);
    reactor.add(lineObj(rp, EMBER, 0.85));
    reactor.position.set(-3.2, 2.6, 0);
    world.add(reactor);

    var glow = new THREE.Mesh(
      new THREE.CylinderGeometry(RR * 0.82, RR * 0.82, L * 0.94, 28, 1, true),
      new THREE.MeshBasicMaterial({ color: EMBER, transparent: true, opacity: 0.08,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.rotation.z = Math.PI / 2; glow.position.copy(reactor.position); world.add(glow);

    var sup = [];
    push(sup, [-4.6, 0, -1.2], [-4.6, 1.6, -1.2]); push(sup, [-1.8, 0, -1.2], [-1.8, 1.6, -1.2]);
    push(sup, [-4.6, 0, 1.2], [-4.6, 1.6, 1.2]); push(sup, [-1.8, 0, 1.2], [-1.8, 1.6, 1.2]);
    world.add(lineObj(sup, DUST, 0.4));

    var cd = [];
    cyl(cd, 5.0, 0, 1.5, 0, 6.4, 26, 12);
    for (var r = 1; r < 7; r++) ring(cd, 5.0, r * 0.9, 0, 1.5, 26);
    world.add(lineObj(cd, FLUX, 0.65));

    var vl = [];
    push(vl, [-3.2, 4.9, 0], [-3.2, 6.6, 0]);
    push(vl, [-3.2, 6.6, 0], [5.0, 6.6, 0]);
    push(vl, [5.0, 6.6, 0], [5.0, 6.4, 0]);
    world.add(lineObj(vl, DUST, 0.45));

    var curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.2, 4.7, 0), new THREE.Vector3(-3.2, 6.5, 0),
      new THREE.Vector3(0.5, 6.7, 0), new THREE.Vector3(5.0, 6.3, 0)]);

    var NV = n(280), vap = points(NV, 0.085), vo = [], vj = [];
    for (var k = 0; k < NV; k++) {
      vo.push(Math.random());
      vj.push([(Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.5]);
    }
    world.add(vap);

    var ND = n(160), drop = points(ND, 0.08), dy = [], dx = [], dz = [], ds = [];
    for (var m = 0; m < ND; m++) {
      var an = Math.random() * Math.PI * 2, rd = Math.sqrt(Math.random()) * 1.3;
      dx.push(5.0 + Math.cos(an) * rd); dz.push(Math.sin(an) * rd);
      dy.push(Math.random() * 6.4); ds.push(0.03 + Math.random() * 0.05);
    }
    world.add(drop);

    var cE = new THREE.Color(EMBER), cF = new THREE.Color(FLUX),
        tc = new THREE.Color(), vv = new THREE.Vector3();

    return function (t, prog, mx) {
      world.rotation.y = reduce ? mx * 0.05 : Math.sin(t * 0.06) * 0.16 + mx * 0.11;
      glow.material.opacity = 0.07 + (reduce ? 0 : Math.sin(t * 1.4) * 0.028);

      var V = vap.userData, sp = reduce ? 0 : 0.05;
      for (var i = 0; i < NV; i++) {
        var u = (vo[i] + t * sp) % 1;
        curve.getPointAt(u, vv);
        var j = vj[i], fd = Math.sin(u * Math.PI) * 0.6 + 0.4;
        V.pos[i * 3] = vv.x + j[0]; V.pos[i * 3 + 1] = vv.y + j[1]; V.pos[i * 3 + 2] = vv.z + j[2];
        tc.copy(cE).lerp(cF, u);
        V.col[i * 3] = tc.r * fd; V.col[i * 3 + 1] = tc.g * fd; V.col[i * 3 + 2] = tc.b * fd;
      }
      V.geo.attributes.position.needsUpdate = true;
      V.geo.attributes.color.needsUpdate = true;

      var D = drop.userData;
      for (var k = 0; k < ND; k++) {
        if (!reduce) { dy[k] -= ds[k]; if (dy[k] < 0.1) dy[k] = 6.3; }
        var f2 = 0.4 + (1 - dy[k] / 6.4) * 0.6;
        D.pos[k * 3] = dx[k]; D.pos[k * 3 + 1] = dy[k]; D.pos[k * 3 + 2] = dz[k];
        D.col[k * 3] = cE.r * f2; D.col[k * 3 + 1] = cE.g * f2 * 0.85; D.col[k * 3 + 2] = cE.b * f2 * 0.6;
      }
      D.geo.attributes.position.needsUpdate = true;
      D.geo.attributes.color.needsUpdate = true;
    };
  }

  /* ── per-scene configuration ─────────────────────────────── */
  var CFG = {
    hero: { build: sceneHero, cam: [-1.5, 7.2, 25], look: [-2, 3.2, 0], fog: [26, 68],
            drift: [5.4, -1.5, -3.2], lookDrift: [6, -0.7, 0], fade: [1, 0.38] },
    wwtp: { build: sceneWwtp, cam: [0, 8.5, 20], look: [0, 1.6, 0], fog: [22, 58],
            drift: [2.5, -3.0, -4.0], lookDrift: [3, 0.4, 0], fade: [0.9, 0.42] },
    pfas: { build: scenePfas, cam: [0, 5.5, 15], look: [0, 4.0, 0], fog: [14, 42],
            drift: [1.5, 2.5, -2.5], lookDrift: [0, -1.6, 0], fade: [0.9, 0.42] },
    clim: { build: sceneClim, cam: [0, 10, 21], look: [0, 1.0, 0], fog: [20, 58],
            drift: [3.0, -4.2, -5.0], lookDrift: [0, 0.6, 0], fade: [0.9, 0.42] },
    pyro: { build: scenePyro, cam: [0, 5.0, 18], look: [0, 3.0, 0], fog: [18, 54],
            drift: [2.0, 1.6, -3.4], lookDrift: [2, 0.2, 0], fade: [0.9, 0.42] }
  };

  var cfg = CFG[canvas.dataset.scene || 'hero'];
  if (!cfg) return;

  /* ── bootstrap ───────────────────────────────────────────── */
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !small, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(INK, 0);

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(INK, cfg.fog[0], cfg.fog[1]);
  var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
  var world = new THREE.Group(); scene.add(world);

  var update = cfg.build(world);

  var mx = 0, my = 0, tmx = 0, tmy = 0, prog = 0, tprog = 0,
      live = true, t0 = performance.now();

  window.addEventListener('pointermove', function (e) {
    tmx = (e.clientX / window.innerWidth - 0.5) * 2;
    tmy = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  function onScroll() {
    tprog = Math.max(0, Math.min(1, window.scrollY / (window.innerHeight * 1.5)));
    var bar = document.getElementById('hero-progress');
    if (bar) bar.style.width = (tprog * 100).toFixed(1) + '%';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { live = en[0].isIntersecting; }).observe(canvas);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) t0 = performance.now() - 1000;
  });

  function frame(now) {
    requestAnimationFrame(frame);
    if (!live || document.hidden) return;
    var t = (now - t0) * 0.001;

    prog += (tprog - prog) * 0.07;
    mx += (tmx - mx) * 0.05;
    my += (tmy - my) * 0.05;

    camera.position.set(
      cfg.cam[0] + prog * cfg.drift[0] + mx * 1.3,
      cfg.cam[1] + prog * cfg.drift[1] - my * 0.85,
      cfg.cam[2] + prog * cfg.drift[2]);
    camera.lookAt(
      cfg.look[0] + prog * cfg.lookDrift[0],
      cfg.look[1] + prog * cfg.lookDrift[1],
      cfg.look[2] + prog * cfg.lookDrift[2]);

    canvas.style.opacity =
      (cfg.fade[0] + (cfg.fade[1] - cfg.fade[0]) * Math.min(1, prog * 1.25)).toFixed(3);

    update(t, prog, mx, my);
    renderer.render(scene, camera);
  }

  canvas.classList.add('is-live');
  requestAnimationFrame(frame);
})();
