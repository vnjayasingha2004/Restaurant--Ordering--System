
// Ownership: Member 2 (authentication and roles).
//
// The noodle bowl beside the sign-in form, from the login page design. Drag
// the bowl to turn it, drag the chopsticks to lift the noodles; arrow keys
// work too. startBowl() returns a stop function that removes every listener
// and frees the WebGL context when the page closes. Without WebGL it falls
// back to drawing on a 2D canvas.
//
// Ported to the site's Three.js (0.187): colour spaces replace the old
// encodings, and light strengths are multiplied by PI because newer Three.js
// uses physical light units.
import * as THREE from "three";

export function startBowl(root) {
  var cleanups = [];
  var stopped = false;
  var rafId = 0;
  function listen(target, type, handler) {
    target.addEventListener(type, handler);
    cleanups.push(function () { target.removeEventListener(type, handler); });
  }
  var stage = root.querySelector('#stage');
  var canvas = root.querySelector('#scene');

  var hintEl = root.querySelector('#hint');
  var resetBtn = root.querySelector('#reset');

  var paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pauseBtn=root.querySelector('#pause');
  var wantFrame=true,settle=0;
  function syncPause(){
    pauseBtn.setAttribute('aria-label',paused?'Play animation':'Pause animation');
    pauseBtn.title=pauseBtn.getAttribute('aria-label');
    pauseBtn.querySelector('use').setAttribute('href',paused?'#play-icon':'#pause-icon');
  }
  pauseBtn.onclick=function(){paused=!paused;syncPause();};
  syncPause();
  var renderer;
  try {
    var options={antialias:true,alpha:true};
    var gl=canvas.getContext('webgl2',options);
    if(gl)renderer=new THREE.WebGLRenderer({canvas:canvas,context:gl,antialias:true,alpha:true});
  }
  catch { renderer=null; }

  var MU = THREE.MathUtils, V3 = THREE.Vector3;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ss(x, a, b) { return MU.smoothstep(x, a, b); }

  if(renderer){
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  var camTarget = new V3(0, 2.12, 0);
  var azim = -0.17, elev = 0.26, camDist = 11;

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0xb59c78, 0.76 * Math.PI));
  var sun = new THREE.DirectionalLight(0xfff4e6, 1.23 * Math.PI);
  sun.position.set(3.5, 9, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -5; sun.shadow.camera.right = 5;
  sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -3;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 25;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  var rim = new THREE.PointLight(0xffa85c, 0.9 * Math.PI, 20, 1);
  rim.position.set(-4, 3.5, -3);
  scene.add(rim);
  var fill = new THREE.PointLight(0xfff0d8, 0.5 * Math.PI, 18, 1);
  fill.position.set(3, 5.5, 4);
  scene.add(fill);

  var shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: 0.22 }));
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = -0.085;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  /* ---------- saucer and bowl (unchanged look) ---------- */
  var saucer = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.09, 72), new THREE.MeshStandardMaterial({ color: 0x2b312e, roughness: 0.6 }));
  saucer.position.y = -0.045;
  saucer.receiveShadow = true; saucer.castShadow = true;
  scene.add(saucer);

  var V2 = THREE.Vector2;
  var outer = [[0.0, 0.0], [0.72, 0.0], [0.8, 0.03], [0.82, 0.14], [1.1, 0.28], [1.5, 0.62], [1.78, 1.1], [1.88, 1.44]];
  var inner = [[1.7, 1.15], [1.45, 0.72], [1.05, 0.4], [0.5, 0.31], [0.0, 0.3]];
  var prof = new THREE.SplineCurve(outer.map(function (p) { return new V2(p[0], p[1]); })).getPoints(36);
  prof.push(new V2(1.87, 1.48), new V2(1.82, 1.5), new V2(1.77, 1.46));
  prof = prof.concat(new THREE.SplineCurve(inner.map(function (p) { return new V2(p[0], p[1]); })).getPoints(24));
  var bowl = new THREE.Mesh(
    new THREE.LatheGeometry(prof, 80),
    new THREE.MeshPhysicalMaterial({ color: 0xf7f4ee, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide })
  );
  bowl.castShadow = true; bowl.receiveShadow = true;
  scene.add(bowl);

  function rAt(y) {
    for (var i = 0; i < outer.length - 1; i++) {
      var a = outer[i], b = outer[i + 1];
      if (y >= a[1] && y <= b[1]) return a[0] + (b[0] - a[0]) * ((y - a[1]) / (b[1] - a[1]));
    }
    return 1.8;
  }
  function band(y, color, tube) {
    var m = new THREE.Mesh(new THREE.TorusGeometry(rAt(y) + 0.012, tube, 8, 96), new THREE.MeshStandardMaterial({ color: color, roughness: 0.4 }));
    m.rotation.x = Math.PI / 2; m.position.y = y;
    scene.add(m);
  }
  band(1.12, 0xc4271c, 0.03);
  band(0.98, 0xc4271c, 0.016);
  band(0.82, 0x2a7a60, 0.014);

  /* ---------- broth ---------- */
  var BROTH_Y = 1.12;
  var broth = new THREE.Mesh(
    new THREE.CircleGeometry(1.66, 64),
    new THREE.MeshPhysicalMaterial({ color: 0xb96a22, roughness: 0.12, clearcoat: 0.8, clearcoatRoughness: 0.1, emissive: 0x2a1204 })
  );
  broth.rotation.x = -Math.PI / 2; broth.position.y = BROTH_Y; broth.receiveShadow = true;
  scene.add(broth);
  var oilMat = new THREE.MeshBasicMaterial({ color: 0xf2c25e, transparent: true, opacity: 0.5, depthWrite: false });
  for (var i = 0; i < 18; i++) {
    var o = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.04, 0.15), 20), oilMat);
    var oa = rnd(0, 6.283), orad = Math.sqrt(Math.random()) * 1.55;
    o.rotation.x = -Math.PI / 2;
    o.position.set(Math.cos(oa) * orad, BROTH_Y + 0.003, Math.sin(oa) * orad);
    scene.add(o);
  }

  /* ---------- toppings ---------- */
  var eggWhite = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 32), new THREE.MeshStandardMaterial({ color: 0xfaf7ef, roughness: 0.35 }));
  eggWhite.scale.z = 0.75; eggWhite.position.set(-1.0, 1.3, 0.62); eggWhite.rotation.y = 0.5; eggWhite.castShadow = true;
  scene.add(eggWhite);
  var yolk = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), new THREE.MeshStandardMaterial({ color: 0xf2a31b, roughness: 0.3 }));
  yolk.scale.y = 0.75; yolk.position.set(-1.0, 1.35, 0.62);
  scene.add(yolk);
  var porkM = new THREE.MeshStandardMaterial({ color: 0xb5523b, roughness: 0.6 });
  var sl1 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 32), porkM);
  sl1.position.set(1.0, 1.34, -0.6); sl1.rotation.set(0.1, 0, 0.28);
  var sl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 32), porkM);
  sl2.position.set(0.84, 1.4, -0.36); sl2.rotation.set(-0.12, 0, 0.2);
  sl1.castShadow = sl2.castShadow = true;
  scene.add(sl1, sl2);
  var scallionMat = new THREE.MeshStandardMaterial({ color: 0x6fbf4a, roughness: 0.5 });
  for (var s = 0; s < 24; s++) {
    var scm = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 14), scallionMat);
    var sa = rnd(0, 6.283), sr = rnd(0.7, 1.5);
    scm.rotation.x = Math.PI / 2 + rnd(-0.2, 0.2);
    scm.position.set(Math.cos(sa) * sr, 1.27, Math.sin(sa) * sr);
    scene.add(scm);
  }

  /* ---------- noodle texture: wheat dough with streaks and flecks ---------- */
  function makeNoodleTex() {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#f2e5ba'; g.fillRect(0, 0, 128, 256);
    var i, x, y;
    for (i = 0; i < 280; i++) {
      x = Math.random() * 128;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,249,222,' + (0.08 + Math.random() * 0.2) + ')' : 'rgba(168,128,62,' + (0.05 + Math.random() * 0.13) + ')';
      g.fillRect(x, 0, 0.6 + Math.random() * 1.8, 256);
    }
    for (i = 0; i < 150; i++) {
      x = Math.random() * 128; y = Math.random() * 256;
      g.fillStyle = 'rgba(150,112,52,' + (0.15 + Math.random() * 0.3) + ')';
      g.beginPath(); g.ellipse(x, y, 0.5 + Math.random() * 1.2, 0.5 + Math.random() * 2.4, 0, 0, 6.2832); g.fill();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  var noodleTex = makeNoodleTex();
  var noodleMat = new THREE.MeshStandardMaterial({
    map: noodleTex, bumpMap: noodleTex, bumpScale: 0.6, vertexColors: true,
    roughness: 0.38, metalness: 0, side: THREE.DoubleSide
  });

  /* ---------- noodle ropes ---------- */
  var NS = 36, NP = 28, SUB = 2, RINGS = (NP - 1) * SUB + 1, RV = 9;
  var MINY = 1.45, MAXY = 5.0, DEFY = 3.76;
  var pos = new Float32Array(NS * NP * 3), prv = new Float32Array(NS * NP * 3);
  var S = [];
  var cosT = new Float32Array(RV), sinT = new Float32Array(RV);
  for (var q0 = 0; q0 < RV; q0++) { cosT[q0] = Math.cos(q0 / (RV - 1) * 6.28318); sinT[q0] = Math.sin(q0 / (RV - 1) * 6.28318); }

  var pinch = new V3(0, DEFY, 0);
  var target = new V3(0, DEFY, 0);

  var gPos = new Float32Array(NS * RINGS * RV * 3);
  var gNor = new Float32Array(NS * RINGS * RV * 3);
  var gCol = new Float32Array(NS * RINGS * RV * 3);
  var gUv = new Float32Array(NS * RINGS * RV * 2);
  var gIdx = new Uint16Array(NS * (RINGS - 1) * (RV - 1) * 6);
  (function build() {
    var ii = 0;
    for (var s = 0; s < NS; s++) {
      var L = rnd(3.8, 6.6);
      var br = rnd(0.94, 1.04);
      S.push({
        seg: L / (NP - 1), len: L,
        ox: rnd(-0.07, 0.07), oy: rnd(-0.02, 0.09), oz: rnd(-0.07, 0.07),
        floor: 1.095 + 0.0105 * (s % 12),
        r: rnd(0.027, 0.035),
        amp: rnd(0.016, 0.032), freq: rnd(7, 12), ph: rnd(0, 6.28), tw0: rnd(0, 6.28), twr: rnd(-1.4, 1.4),
        cr: Math.min(1, 1.0 * br), cg: Math.min(1, 0.9 * br + rnd(-0.02, 0.02)), cb: Math.min(1, 0.66 * br + rnd(-0.04, 0.04))
      });
      var st = S[s];
      for (var j = 0; j < RINGS; j++) {
        for (var q = 0; q < RV; q++) {
          var v = s * RINGS * RV + j * RV + q;
          gUv[v * 2] = q / (RV - 1);
          gUv[v * 2 + 1] = (j / (RINGS - 1)) * st.len * 2.6;
        }
      }
      for (var j2 = 0; j2 < RINGS - 1; j2++) {
        for (var q2 = 0; q2 < RV - 1; q2++) {
          var a = (s * RINGS + j2) * RV + q2, b = a + 1, c = a + RV, d = c + 1;
          gIdx[ii++] = a; gIdx[ii++] = c; gIdx[ii++] = b;
          gIdx[ii++] = b; gIdx[ii++] = c; gIdx[ii++] = d;
        }
      }
    }
  })();

  var nGeo = new THREE.BufferGeometry();
  var aPos = new THREE.BufferAttribute(gPos, 3); aPos.setUsage(THREE.DynamicDrawUsage);
  var aNor = new THREE.BufferAttribute(gNor, 3); aNor.setUsage(THREE.DynamicDrawUsage);
  var aCol = new THREE.BufferAttribute(gCol, 3); aCol.setUsage(THREE.DynamicDrawUsage);
  nGeo.setAttribute('position', aPos);
  nGeo.setAttribute('normal', aNor);
  nGeo.setAttribute('color', aCol);
  nGeo.setAttribute('uv', new THREE.BufferAttribute(gUv, 2));
  nGeo.setIndex(new THREE.BufferAttribute(gIdx, 1));
  nGeo.boundingSphere = new THREE.Sphere(new V3(0, 3, 0), 9);
  var noodleMesh = new THREE.Mesh(nGeo, noodleMat);
  noodleMesh.frustumCulled = false;
  noodleMesh.castShadow = true;
  scene.add(noodleMesh);

  /* initial layout: hanging bundle plus meandering tails lying in the broth */
  (function layout() {
    for (var s = 0; s < NS; s++) {
      var st = S[s], base = s * NP * 3;
      var y0 = DEFY + st.oy;
      var x = st.ox, z = st.oz;
      var hangN = Math.max(2, Math.min(NP - 6, Math.floor((y0 - st.floor) / st.seg)));
      var k;
      for (k = 0; k < hangN; k++) {
        pos[base + k * 3] = st.ox + rnd(-0.02, 0.02);
        pos[base + k * 3 + 1] = y0 - k * st.seg;
        pos[base + k * 3 + 2] = st.oz + rnd(-0.02, 0.02);
      }
      x = pos[base + (hangN - 1) * 3]; z = pos[base + (hangN - 1) * 3 + 2];
      var hd = rnd(0, 6.28), turn = rnd(-0.5, 0.5);
      for (k = hangN; k < NP; k++) {
        hd += turn + rnd(-0.25, 0.25);
        if (Math.hypot(x, z) > 1.25) hd = Math.atan2(-z, -x) + rnd(-0.9, 0.9);
        x += Math.cos(hd) * st.seg; z += Math.sin(hd) * st.seg;
        pos[base + k * 3] = x; pos[base + k * 3 + 1] = st.floor; pos[base + k * 3 + 2] = z;
      }
    }
    prv.set(pos);
  })();

  /* ---------- rope simulation ---------- */
  var GRAV = -24, ITER = 10;
  function pinAll() {
    for (var s = 0; s < NS; s++) {
      var st = S[s], b = s * NP * 3;
      var px = pinch.x + st.ox, py = pinch.y + st.oy, pz = pinch.z + st.oz;
      pos[b] = prv[b] = px; pos[b + 1] = prv[b + 1] = py; pos[b + 2] = prv[b + 2] = pz;
      pos[b + 3] = prv[b + 3] = px; pos[b + 4] = prv[b + 4] = py - st.seg; pos[b + 5] = prv[b + 5] = pz;
    }
  }
  function collide(i, floorY) {
    var x = pos[i], y = pos[i + 1], z = pos[i + 2];
    var r = Math.sqrt(x * x + z * z);
    if (y < 1.46 && r > 1.52 && r < 1.95) { var f = 1.52 / r; pos[i] = x * f; pos[i + 2] = z * f; }
    var fl = r >= 1.95 ? 0.03 : floorY;
    if (pos[i + 1] < fl) {
      pos[i + 1] = fl;
      prv[i] += (pos[i] - prv[i]) * 0.35;
      prv[i + 2] += (pos[i + 2] - prv[i + 2]) * 0.35;
      prv[i + 1] = fl;
    }
  }
  function simStep(dt) {
    var g = GRAV * dt * dt, s, k, i, it;
    for (s = 0; s < NS; s++) {
      var b = s * NP * 3;
      for (k = 2; k < NP; k++) {
        i = b + k * 3;
        var x = pos[i], y = pos[i + 1], z = pos[i + 2];
        var vx = (x - prv[i]) * 0.992, vy = (y - prv[i + 1]) * 0.992, vz = (z - prv[i + 2]) * 0.992;
        if (y < 1.26 && Math.sqrt(x * x + z * z) < 1.6) { vx *= 0.8; vy *= 0.8; vz *= 0.8; }
        prv[i] = x; prv[i + 1] = y; prv[i + 2] = z;
        pos[i] = x + vx; pos[i + 1] = y + vy + g; pos[i + 2] = z + vz;
      }
    }
    pinAll();
    for (it = 0; it < ITER; it++) {
      for (s = 0; s < NS; s++) {
        var st = S[s], b2 = s * NP * 3, rest = st.seg;
        for (k = 1; k < NP - 1; k++) {
          var ia = b2 + k * 3, ib = ia + 3;
          var dx = pos[ib] - pos[ia], dy = pos[ib + 1] - pos[ia + 1], dz = pos[ib + 2] - pos[ia + 2];
          var d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
          var diff = (d - rest) / d;
          var wa = k < 2 ? 0 : 0.5, wb = 0.5;
          if (k < 2) wb = 1;
          pos[ia] += dx * diff * wa; pos[ia + 1] += dy * diff * wa; pos[ia + 2] += dz * diff * wa;
          pos[ib] -= dx * diff * wb; pos[ib + 1] -= dy * diff * wb; pos[ib + 2] -= dz * diff * wb;
        }
        /* bending resistance: stop sharp folds */
        var rest2 = rest * 1.94;
        for (k = 2; k < NP - 2; k++) {
          var ja = b2 + k * 3, jb = ja + 6;
          var ex = pos[jb] - pos[ja], ey = pos[jb + 1] - pos[ja + 1], ez = pos[jb + 2] - pos[ja + 2];
          var e = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-6;
          if (e < rest2) {
            var df = (e - rest2) / e * 0.25;
            pos[ja] += ex * df; pos[ja + 1] += ey * df; pos[ja + 2] += ez * df;
            pos[jb] -= ex * df; pos[jb + 1] -= ey * df; pos[jb + 2] -= ez * df;
          }
        }
        for (k = 2; k < NP; k++) collide(b2 + k * 3, st.floor);
      }
    }
  }
  pinch.set(0, DEFY, 0);
  for (var warm = 0; warm < 200; warm++) simStep(1 / 60);

  /* ---------- render ropes as wavy, slightly flat tubes ---------- */
  var Q = new Float32Array(RINGS * 3);
  function renderStrand(si) {
    var st = S[si], base = si * NP * 3, i, k, c;
    var qi = 0;
    for (i = 0; i < NP - 1; i++) {
      var i0 = base + Math.max(i - 1, 0) * 3, i1 = base + i * 3, i2 = base + (i + 1) * 3, i3 = base + Math.min(i + 2, NP - 1) * 3;
      for (k = 0; k < SUB; k++) {
        var t = k / SUB, t2 = t * t, t3 = t2 * t;
        for (c = 0; c < 3; c++) {
          var p0 = pos[i0 + c], p1 = pos[i1 + c], p2 = pos[i2 + c], p3 = pos[i3 + c];
          Q[qi * 3 + c] = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
        }
        qi++;
      }
    }
    var le = base + (NP - 1) * 3;
    Q[qi * 3] = pos[le]; Q[qi * 3 + 1] = pos[le + 1]; Q[qi * 3 + 2] = pos[le + 2];

    var nx = 0, ny = 0, nz = 0, sLen = 0;
    var ra0 = st.r * 1.25, rb0 = st.r * 0.8;
    for (var j = 0; j < RINGS; j++) {
      var a = Math.max(j - 1, 0) * 3, b = Math.min(j + 1, RINGS - 1) * 3;
      var tx = Q[b] - Q[a], ty = Q[b + 1] - Q[a + 1], tz = Q[b + 2] - Q[a + 2];
      var tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      if (j === 0) {
        var rx = Math.abs(tx) < 0.9 ? 1 : 0, rz = rx ? 0 : 1;
        var dd = rx * tx + rz * tz;
        nx = rx - tx * dd; ny = -ty * dd; nz = rz - tz * dd;
      } else {
        var dp = nx * tx + ny * ty + nz * tz;
        nx -= tx * dp; ny -= ty * dp; nz -= tz * dp;
        sLen += Math.sqrt(Math.pow(Q[j * 3] - Q[j * 3 - 3], 2) + Math.pow(Q[j * 3 + 1] - Q[j * 3 - 2], 2) + Math.pow(Q[j * 3 + 2] - Q[j * 3 - 1], 2));
      }
      var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      var bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      var ang = st.tw0 + sLen * st.twr, ca = Math.cos(ang), sa = Math.sin(ang);
      var n2x = nx * ca + bx * sa, n2y = ny * ca + by * sa, n2z = nz * ca + bz * sa;
      var b2x = -nx * sa + bx * ca, b2y = -ny * sa + by * ca, b2z = -nz * sa + bz * ca;
      var w1 = st.amp * Math.sin(sLen * st.freq + st.ph), w2 = st.amp * Math.cos(sLen * st.freq * 0.83 + st.ph * 1.3);
      var cx = Q[j * 3] + n2x * w1 + b2x * w2, cy = Q[j * 3 + 1] + n2y * w1 + b2y * w2, cz = Q[j * 3 + 2] + n2z * w1 + b2z * w2;
      var taper = 1 - 0.55 * ss(j, RINGS - 5, RINGS - 1);
      var ra = ra0 * taper, rb = rb0 * taper;
      var wet = 0.3 * (1 - ss(cy, 1.1, 1.7));
      var cr = st.cr + (0.98 - st.cr) * wet, cg = st.cg + (0.76 - st.cg) * wet, cb = st.cb + (0.4 - st.cb) * wet;
      for (var q = 0; q < RV; q++) {
        var ct = cosT[q], sn = sinT[q];
        var v = (si * RINGS + j) * RV + q, o = v * 3;
        gPos[o] = cx + n2x * ra * ct + b2x * rb * sn;
        gPos[o + 1] = cy + n2y * ra * ct + b2y * rb * sn;
        gPos[o + 2] = cz + n2z * ra * ct + b2z * rb * sn;
        var kx = rb * ct, ky = ra * sn, kl = Math.sqrt(kx * kx + ky * ky) || 1;
        kx /= kl; ky /= kl;
        gNor[o] = n2x * kx + b2x * ky; gNor[o + 1] = n2y * kx + b2y * ky; gNor[o + 2] = n2z * kx + b2z * ky;
        gCol[o] = cr; gCol[o + 1] = cg; gCol[o + 2] = cb;
      }
    }
  }

  /* ---------- chopsticks ---------- */
  var chop = new THREE.Group();
  scene.add(chop);
  var chopMat = new THREE.MeshStandardMaterial({ color: 0x581912, roughness: 0.32 });
  var proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  function makeStick() {
    var g = new THREE.CylinderGeometry(0.075, 0.035, 7.5, 14);
    g.translate(0, 3.75, 0);
    var m = new THREE.Mesh(g, chopMat);
    m.castShadow = true;
    [1.27,1.36,1.46].forEach(function(y){
      var ring = new THREE.Mesh(new THREE.CylinderGeometry(.047,.047,.045,16), new THREE.MeshStandardMaterial({color:0xe8ac54,roughness:.4}));
      ring.position.y=y;m.add(ring);
    });
    var pg = new THREE.CylinderGeometry(0.13, 0.13, 5.5, 8);
    pg.translate(0, 3.2, 0);
    var px = new THREE.Mesh(pg, proxyMat);
    m.add(px);
    m.userData.proxy = px;
    return m;
  }
  var stickA = makeStick(), stickB = makeStick();
  stickA.position.x = -0.055; stickB.position.x = 0.055;
  stickA.rotation.set(0.22, 0, -0.3);
  stickB.rotation.set(0.22, 0, -0.42);
  chop.add(stickA, stickB);
  var proxies = [stickA.userData.proxy, stickB.userData.proxy];

  /* ---------- steam ---------- */
  var sc2 = document.createElement('canvas');
  sc2.width = sc2.height = 64;
  var g2 = sc2.getContext('2d');
  var grad = g2.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g2.fillStyle = grad; g2.fillRect(0, 0, 64, 64);
  var steamTex = new THREE.CanvasTexture(sc2);
  var puffs = [];
  for (var p = 0; p < 14; p++) {
    var pm = new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff });
    var sp = new THREE.Sprite(pm);
    scene.add(sp);
    puffs.push({ sp: sp, m: pm, off: Math.random(), speed: rnd(0.07, 0.12), x: rnd(-0.9, 0.9), z: rnd(-0.9, 0.9), ph: rnd(0, 6.28) });
  }
  var steamBase = 0.4;
  function tintSteam() {
    var bg = getComputedStyle(stage).backgroundColor.match(/\d+/g) || [30, 35, 33];
    var lum = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255;
    steamBase = lum > 0.5 ? 0.5 : 0.24;
    puffs.forEach(function (f) { f.m.color.setHex(lum > 0.5 ? 0xf4f7f4 : 0xdfe6e2); });
  }

  /* ---------- drips and ripples ---------- */
  var dropGeo = new THREE.SphereGeometry(0.032, 10, 8);
  var dropMat = new THREE.MeshStandardMaterial({ color: 0xe8c77a, roughness: 0.1, transparent: true, opacity: 0.85 });
  var drops = [];
  for (var dI = 0; dI < 8; dI++) {
    var dm = new THREE.Mesh(dropGeo, dropMat);
    dm.scale.y = 1.5; dm.visible = false;
    scene.add(dm);
    drops.push({ m: dm, on: false, vy: 0 });
  }
  var ringGeo = new THREE.RingGeometry(0.86, 1, 40);
  ringGeo.rotateX(-Math.PI / 2);
  var ripples = [];
  for (var rI = 0; rI < 6; rI++) {
    var rm = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xf5e2b0, transparent: true, opacity: 0, depthWrite: false }));
    rm.visible = false;
    scene.add(rm);
    ripples.push({ m: rm, on: false, t: 0 });
  }
  function spawnRipple(x, z) {
    for (var i = 0; i < ripples.length; i++) {
      if (!ripples[i].on) {
        ripples[i].on = true; ripples[i].t = 0;
        ripples[i].m.position.set(x, BROTH_Y + 0.004, z);
        ripples[i].m.visible = true;
        return;
      }
    }
  }
  function spawnDrop() {
    var s = (Math.random() * NS) | 0, k = NP - 1 - ((Math.random() * 9) | 0);
    var i = s * NP * 3 + k * 3;
    var x = pos[i], y = pos[i + 1], z = pos[i + 2];
    if (y < 1.6 || Math.sqrt(x * x + z * z) > 1.45) return;
    for (var d = 0; d < drops.length; d++) {
      if (!drops[d].on) {
        drops[d].on = true; drops[d].vy = 0;
        drops[d].m.position.set(x, y - 0.04, z);
        drops[d].m.visible = true;
        return;
      }
    }
  }

  /* ---------- camera ---------- */
  function placeCamera(sway) {
    var a = azim + sway;
    camera.position.set(
      camTarget.x + camDist * Math.sin(a) * Math.cos(elev),
      camTarget.y + camDist * Math.sin(elev),
      camTarget.z + camDist * Math.cos(a) * Math.cos(elev)
    );
    camera.lookAt(camTarget);
  }
  function resize() {
    var w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    wantFrame=true;
    if(renderer)renderer.setSize(w, h, false);else{canvas.width=w*1.5;canvas.height=h*1.5;}
    camera.aspect = w / h;
    var t = Math.tan(camera.fov * Math.PI / 360);
    camDist = Math.max(8.65 / (2 * t), 6.15 / (2 * t * camera.aspect));
    camera.updateProjectionMatrix();
    placeCamera(0);
  }
  if (window.ResizeObserver) {
    var sizeWatch = new ResizeObserver(resize);
    sizeWatch.observe(stage);
    cleanups.push(function () { sizeWatch.disconnect(); });
  }
  listen(window, 'resize', resize);
  resize();

  /* ---------- interaction ---------- */
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  var plane = new THREE.Plane(), hitP = new V3(), hit0 = new V3();
  var dirV = new V3(), rightV = new V3(), UPV = new V3(0, 1, 0);
  var mode = null, lastX = 0, lastY = 0, startT = new V3();


  function setNdc(e) {
    var r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    ray.setFromCamera(ndc, camera);
  }
  listen(canvas, 'pointerdown', function (e) {
    wantFrame=true;
    setNdc(e);
    lastX = e.clientX; lastY = e.clientY;
    canvas.focus({preventScroll:true});
    var hits = ray.intersectObjects(proxies, false);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* capture can fail on some pens; dragging still works */ }
    if(!hits.length) {
      var tip=pinch.clone().project(camera);
      if(Math.hypot((ndc.x-tip.x)*canvas.clientWidth,(ndc.y-tip.y)*canvas.clientHeight)<58) hits.push({point:pinch.clone()});
    }
    if (hits.length) {
      mode = 'lift';
      camera.getWorldDirection(dirV); dirV.y = 0; dirV.normalize();
      plane.setFromNormalAndCoplanarPoint(dirV, hits[0].point);
      hit0.copy(hits[0].point);
      startT.copy(target);
      canvas.style.cursor = 'grabbing';
      hintEl.textContent = 'Drag up to lift, down to lower';
    } else {
      hintEl.textContent='Drag to rotate';
      mode = 'orbit';
      canvas.style.cursor = 'move';
    }
    e.preventDefault();
  });
  listen(canvas, 'pointermove', function (e) {
    if (mode) settle=25;
    if (mode === 'lift') {
      setNdc(e);
      if (ray.ray.intersectPlane(plane, hitP)) {
        camera.getWorldDirection(dirV); dirV.y = 0; dirV.normalize();
        rightV.crossVectors(dirV, UPV).normalize();
        var dRight = (hitP.x - hit0.x) * rightV.x + (hitP.z - hit0.z) * rightV.z;
        target.y = MU.clamp(startT.y + (hitP.y - hit0.y), MINY, MAXY);
        target.x = MU.clamp(startT.x + rightV.x * dRight * 0.5, -0.8, 0.8);
        target.z = MU.clamp(startT.z + rightV.z * dRight * 0.5, -0.8, 0.8);
      }
    } else if (mode === 'orbit') {
      azim -= (e.clientX - lastX) * 0.008;
      elev = MU.clamp(elev + (e.clientY - lastY) * 0.004, 0.02, 0.75);
      lastX = e.clientX; lastY = e.clientY;
    } else {
      setNdc(e);
      canvas.style.cursor = ray.intersectObjects(proxies, false).length ? 'ns-resize' : 'grab';
    }
  });
  function endDrag() {
    mode = null;
    canvas.style.cursor = 'grab';
    hintEl.textContent = 'Drag to rotate · Lift the chopsticks';
  }
  listen(canvas, 'pointerup', endDrag);
  listen(canvas, 'pointercancel', endDrag);
  listen(canvas, 'keydown', function (e) {
    if(e.key.startsWith('Arrow'))settle=26;
    if(e.key==='ArrowLeft' || e.key==='ArrowRight'){azim+=e.key==='ArrowLeft'?0.18:-0.18;e.preventDefault();}
    if (e.key === 'ArrowUp') { target.y = Math.min(MAXY, target.y + 0.25); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { target.y = Math.max(MINY, target.y - 0.25); e.preventDefault(); }
  });
  listen(resetBtn, 'click', function () { target.set(0, DEFY, 0);azim=-0.17;elev=.26;settle=35;endDrag(); });

  var visible = true;
  if (window.IntersectionObserver) {
    var viewWatch = new IntersectionObserver(function (en) { visible = en[0].isIntersecting; });
    viewWatch.observe(stage);
    cleanups.push(function () { viewWatch.disconnect(); });
  }
  var motion = 1;

  // CPU canvas path. Reuse the same Three.js camera, physics points and chopstick transforms.
  var ctx = renderer ? null : canvas.getContext('2d');
  var tmpV = new V3();
  function drawSoftware(){
    if (!ctx) return;
    var g=ctx,W=canvas.width,H=canvas.height,f=H/(2*Math.tan(camera.fov*Math.PI/360));
    function project(x,y,z){
      var p=tmpV.set(x,y,z).project(camera);
      return [(p.x+1)*W*.5,(1-p.y)*H*.5];
    }
    function circle(y,r){
      var mid=project(0,y,0),scale=f/(camDist+(camTarget.y-y)*Math.sin(elev));
      var front=project(Math.sin(azim)*r,y,Math.cos(azim)*r)[1],back=project(-Math.sin(azim)*r,y,-Math.cos(azim)*r)[1];
      return [mid[0],(front+back)*.5,r*scale,(front-back)*.5];
    }
    function ellipse(x,y,rx,ry,fill,angle){
      g.beginPath();g.ellipse(x,y,Math.abs(rx),Math.abs(ry),angle||0,0,Math.PI*2);g.fillStyle=fill;g.fill();
    }
    function disk(a,fill){ellipse(a[0],a[1],a[2],a[3],fill)}
    function gradient(x,y,xx,yy,stops){
      var shade=g.createLinearGradient(x,y,xx,yy);
      for(var i=0;i<stops.length;i++)shade.addColorStop(i/(stops.length-1),stops[i]);return shade;
    }
    function horizontal(a,stops){return gradient(a[0]-a[2],0,a[0]+a[2],0,stops)}
    function edge(a,reverse){g.ellipse(a[0],a[1],a[2],a[3],0,reverse?Math.PI:0,reverse?0:Math.PI,reverse)}
    function strip(a,b,color){
      g.beginPath();edge(a,false);edge(b,true);g.closePath();g.fillStyle=color;g.fill();
    }
    function line(a,b,t,col){
      g.lineWidth=t;g.strokeStyle=col;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();
    }
    var U=f/camDist, rim=circle(1.49,1.875), base=circle(.03,.79), plate=circle(-.02,2.28);
    g.clearRect(0,0,W,H);g.lineCap='round';g.lineJoin='round';
    g.save();g.shadowColor='rgba(0,12,8,.85)';g.shadowBlur=.28*U;g.shadowOffsetY=.1*U;
    disk(circle(-.105,2.27),'#071c19');g.restore();
    strip(plate,circle(-.105,2.27),horizontal(plate,['#241d15','#533829','#916648','#362a1f','#0d1e19']));
    disk(plate,horizontal(plate,['#8b6044','#6a4432','#a47551','#76442b','#4a3122']));
    disk(circle(-.014,2.23),horizontal(plate,['#583d29','#875333','#67412a','#452c20']));
    for(var ring=0;ring<24;ring++){
      var ct=circle(-.012,2.21-ring*.041);
      g.beginPath();g.ellipse(ct[0],ct[1],ct[2],ct[3],0,0,Math.PI*2);
      g.strokeStyle=ring%3?'rgba(255,218,136,.08)':'rgba(25,11,6,.13)';g.lineWidth=U*(ring%3?.006:.013);g.stroke();
    }
    g.save();g.shadowColor='#110c09';g.shadowBlur=U*.17;disk(circle(.018,1.3),'#2e1e17');g.restore();
    var porcelain=horizontal(rim,['#c7b8a1','#fff9ec','#f7f0e1','#eae1cd','#c1b9aa','#a39c92']);
    disk(base,'#9a8c76');strip(circle(.19,.85),base,porcelain);
    var profSoft=[[1.49,1.875],[1.41,1.87],[1.25,1.84],[1.10,1.79],[.94,1.71],[.76,1.60],[.6,1.47],[.43,1.29],[.29,1.1],[.15,.82]];
    g.beginPath();edge(rim,false);
    for(var i=1;i<profSoft.length;i++){
      var a=profSoft[i-1],b=profSoft[i];
      var side=circle(b[0],b[1]);g.lineTo(side[0]-side[2],side[1]);
    }
    edge(side,true);
    for(var i=profSoft.length-2;i>=0;i--){var side=circle(...profSoft[i]);g.lineTo(side[0]+side[2],side[1]);}
    g.closePath();g.fillStyle=porcelain;g.fill();
    var shade=gradient(0,rim[1],0,base[1]+base[3],['#6c594000','#775d3710','#57432a5e','#26241b90']);
    g.beginPath();edge(rim,false);
    for(var j=1;j<profSoft.length;j++){var p=circle(...profSoft[j]);g.lineTo(p[0]-p[2],p[1]);}
    edge(p,true);
    for(var j=profSoft.length-2;j>=0;j--){var p=circle(...profSoft[j]);g.lineTo(p[0]+p[2],p[1]);}
    g.closePath();g.fillStyle=shade;g.fill();
    strip(circle(1.19,1.825),circle(1.125,1.802),horizontal(rim,['#973523','#d3442d','#b42d19','#7c201d']));
    strip(circle(1.06,1.784),circle(1.035,1.771),'#b63824');
    strip(circle(.91,1.696),circle(.892,1.684),'#2b6457');
    disk(rim,'#fff8e9');
    var cavity=circle(1.485,1.797);
    disk(cavity,gradient(0,cavity[1]-cavity[3],0,cavity[1]+cavity[3],['#a4937c','#e1d5bd','#fffaed']));
    g.save();g.clip();
    var soup=circle(1.19,1.715);
    var brothColor=g.createRadialGradient(soup[0]-.28*U,soup[1],.1*U,soup[0],soup[1],1.72*U);
    brothColor.addColorStop(0,'#ebb951');brothColor.addColorStop(.82,'#ca7524');brothColor.addColorStop(1,'#98481a');
    disk(soup,brothColor);g.save();g.clip();
    for(var i=0;i<80;i++){
      var r=1.64*Math.sqrt((i*137%83)/83),angle=3.88*i;
      var q=project(r*Math.cos(angle),1.20,r*Math.sin(angle));
      ellipse(q[0],q[1],U*(.023+.008*(i%7)),.016*U,i%2?'#ffd55e91':'#fc963485');
    }
    for(var i=0;i<12;i++){
      g.beginPath();
      for(var j=0;j<85;j++){
        var angle=j*.082+i,r=.66+i*.069+.055*Math.sin(angle*7+i);
        var q=project(r*Math.sin(angle),1.22+i*.003,r*Math.cos(angle));g.lineTo(...q);
      }
      g.lineWidth=.035*U;g.strokeStyle=i%2?'#f0bc5d':'#ffe197';g.stroke();
    }
    g.restore();
    function garnish(x,y,z,w,h,fill,angle){var q=project(x,y,z);ellipse(q[0],q[1],w*U,h*U,fill,angle)}
    for(var m=0;m<2;m++){
      var cx=1.09-m*.15,cz=-.58+m*.34;
      garnish(cx,1.32,cz,.43,.22,'#873e26',.19);
      garnish(cx,1.36,cz,.42,.21,'#e5a574',.19);
      garnish(cx,1.37,cz,.34,.16,'#b65435',.19);
      garnish(cx,1.39,cz,.19,.08,'#ebba8b',.19);
    }
    garnish(-1.03,1.32,.33,.46,.26,'#ddbc76',-.3);
    garnish(-1.03,1.365,.33,.46,.26,'#fff8dc',-.3);
    garnish(-1.03,1.40,.33,.238,.154,'#ed841a',-.3);
    garnish(-1.05,1.43,.34,.20,.125,'#ffb421',-.3);
    for(var i=0;i<36;i++){
      var t=i*2.399,r=.87+((i*13)%17)*.038,x=Math.cos(t)*r,z=Math.sin(t)*r;
      if(x<-.7 && z>-.3 && z<.7)continue;
      garnish(x,1.34,z,.081,.043,'#23572a',Math.sin(i)*.5);
      garnish(x,1.36,z,.067,.038,'#87b737',Math.sin(i)*.5);
      garnish(x,1.365,z,.035,.018,'#366731',Math.sin(i)*.5);
    }
    g.restore();
    // Clip the ends below the front lip while keeping lifted strands in view.
    g.save();g.beginPath();g.moveTo(0,0);g.lineTo(W,0);g.lineTo(W,rim[1]);edge(cavity,false);g.lineTo(0,rim[1]);g.closePath();g.clip();
    for(var i=0;i<NS;i++){
      var k=i*NP*3;
      g.beginPath();
      for(var j=0;j<NP;j++,k+=3){
        var p=project(pos[k]+.015*Math.sin(j*2+i),Math.max(1.24,pos[k+1]),pos[k+2]);
        g.lineTo(p[0],p[1]);
      }
      g.lineWidth=U*.068;g.strokeStyle='#9c5c24a0';g.stroke();
      g.lineWidth=U*.054;g.strokeStyle=['#f6d78f','#f3c56d','#ffeaac','#f6d38b','#ffe29b'][i%5];g.stroke();
      g.lineWidth=U*.014;g.strokeStyle='#fff9d586';g.stroke();
    }
    for(var d of drops)if(d.on)garnish(d.m.position.x,d.m.position.y,d.m.position.z,.025,.05,'#ffcd6e');
    g.restore();
    for(var stick of [stickA,stickB]){
      function at(y){var t=new V3(0,y,0).applyMatrix4(stick.matrixWorld);return project(t.x,t.y,t.z)}
      var a=at(0),b=at(7.5);
      var wood=gradient(a[0],a[1],b[0],b[1],['#72301b','#4a1912','#30140e']);
      line(a,b,.097*U,'#341b13');line(a,b,.079*U,wood);
      line([a[0]-.024*U,a[1]],[b[0]-.024*U,b[1]],.014*U,'#d38350');
      for(var y of [1.28,1.38,1.48])line(at(y),at(y+.027),.088*U,'#efbf69');
    }
    for(var pf of puffs){
      var q=project(pf.sp.position.x,pf.sp.position.y,pf.sp.position.z);
      var radius=pf.sp.scale.x*U*.40;
      var mist=g.createRadialGradient(q[0],q[1],0,q[0],q[1],radius);
      mist.addColorStop(0,'rgba(255,248,218,'+pf.m.opacity*.94+')');mist.addColorStop(1,'rgba(255,249,221,0)');
      ellipse(q[0],q[1],radius,radius,mist);
    }
  }

  /* ---------- loop ---------- */
  var last = performance.now(), time = 0, acc = 0, frameNo = 0;
  tintSteam();
  function frame(now) {
    if (stopped) return;
    rafId = requestAnimationFrame(frame);
    if (!visible || document.hidden || (paused && !wantFrame && !mode && settle<=0)) return;
    if(!wantFrame && now-last<1000/34)return;
    wantFrame=false;settle=Math.max(0,settle-1);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt * motion;
    frameNo++;
    if (frameNo % 90 === 0) tintSteam();

    var k = 1 - Math.exp(-dt * 14);
    pinch.x += (target.x + Math.sin(time * 0.9) * 0.012 - pinch.x) * k;
    pinch.y += (target.y + Math.sin(time * 1.1) * 0.02 - pinch.y) * k;
    pinch.z += (target.z - pinch.z) * k;
    chop.position.copy(pinch);

    acc += dt;
    var steps = 0;
    while (acc >= 1 / 60 && steps < 3) { simStep(1 / 60); acc -= 1 / 60; steps++; }
    if (acc > 0.1) acc = 0;
    for (var s = 0; s < NS; s++) renderStrand(s);
    aPos.needsUpdate = true; aNor.needsUpdate = true; aCol.needsUpdate = true;

    if (mode !== 'lift' && Math.random() < dt * 5) spawnDrop();
    for (var d = 0; d < drops.length; d++) {
      var dr = drops[d];
      if (!dr.on) continue;
      dr.vy -= 22 * dt;
      dr.m.position.y += dr.vy * dt;
      if (dr.m.position.y < BROTH_Y + 0.02) {
        dr.on = false; dr.m.visible = false;
        spawnRipple(dr.m.position.x, dr.m.position.z);
      }
    }
    for (var r = 0; r < ripples.length; r++) {
      var rp = ripples[r];
      if (!rp.on) continue;
      rp.t += dt / 0.9;
      if (rp.t >= 1) { rp.on = false; rp.m.visible = false; continue; }
      var sc = 0.05 + rp.t * 0.42;
      rp.m.scale.set(sc, 1, sc);
      rp.m.material.opacity = (1 - rp.t) * 0.5;
    }
    for (var f = 0; f < puffs.length; f++) {
      var pf = puffs[f];
      var age = (time * pf.speed * 3 + pf.off) % 1;
      pf.sp.position.set(pf.x + Math.sin(age * 6 + pf.ph) * 0.25, 1.4 + age * 2.4, pf.z);
      var sz = 0.7 + age * 1.5;
      pf.sp.scale.set(sz, sz, 1);
      pf.m.opacity = steamBase * 0.45 * Math.sin(Math.PI * age);
    }

    placeCamera(mode ? 0 : Math.sin(time * 0.35) * 0.04);
    if(renderer)renderer.render(scene, camera);
    else{
      camera.updateMatrixWorld();scene.updateMatrixWorld();
      drawSoftware();
    }
  }
  rafId = requestAnimationFrame(frame);

  return function stop() {
    stopped = true;
    cancelAnimationFrame(rafId);
    cleanups.forEach(function (undo) { undo(); });
    pauseBtn.onclick = null;
    if (renderer) {
      scene.traverse(function (node) {
        if (node.geometry) node.geometry.dispose();
        if (node.material) [].concat(node.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
      });
      renderer.dispose();
    }
  };
}
