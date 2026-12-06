import * as THREE from 'three';
import { makeCountAt } from './data.js';

const R_WIRE = 2.0;          // wireframe globe radius (Earth radius = 1)
const ACCENT = new THREE.Color('#E03A1E');
const GREY = new THREE.Color('#939393');

/* ---------- shared line material (draw-in + front-solid / back-dashed) ---------- */
// Shared uniforms so every line / point sprite can occlude behind Earth.
const earthOcc = {
  uEarthView: { value: new THREE.Vector3() },
  uEarthR: { value: 0 },
};

function lineMaterial(color, { check = 0, dash = 0.06, opacity = 1 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false, // analytic soft occlusion only — depth test hard-cuts and flickers at the limb
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uDraw: { value: 1 },
      uDash: { value: dash },
      uCheck: { value: check },
      uEarthView: earthOcc.uEarthView,
      uEarthR: earthOcc.uEarthR,
      uTopFade: { value: new THREE.Vector2(0, 0) }, // disabled unless y > x; orbitMat only
      uBotFade: { value: new THREE.Vector2(0, 0) }, // chart-edge fade: cut at x, fully visible at y; orbitMat only
      uTextRect: { value: new THREE.Vector4(0, 0, 0, 0) }, // reading-column rect in device px (off unless z > x)
      uTextFade: { value: new THREE.Vector2(28, 0) },      // x: feather px, y: strength (0 = off)
    },
    vertexShader: /* glsl */ `
      attribute float aT; attribute float aD;
      varying float vT; varying float vD; varying float vBehind;
      varying vec3 vViewPos;
      uniform float uCheck;
      void main(){
        vT = aT; vD = aD;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mv.xyz;
        vec3 n = normalize(normalMatrix * position);
        vBehind = uCheck > 0.5 ? step(dot(n, normalize(-mv.xyz)), 0.0) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor, uEarthView;
      uniform float uOpacity, uDraw, uDash, uEarthR;
      uniform vec2 uTopFade, uBotFade, uTextFade; uniform vec4 uTextRect;
      varying float vT; varying float vD; varying float vBehind;
      varying vec3 vViewPos;
      void main(){
        if (vT > uDraw) discard;
        float a = uOpacity;
        // Soft Earth occlusion: hide segments behind the disc, fade at the limb
        // so orbits read as continuous ellipses wrapping around the globe.
        if (uEarthR > 0.01) {
          vec3 dir = vViewPos;
          float len = length(dir);
          if (len > 1e-5) {
            vec3 rd = dir / len;
            float tca = dot(uEarthView, rd);
            float dist2 = dot(uEarthView, uEarthView) - tca * tca;
            float r2 = uEarthR * uEarthR;
            float b = sqrt(max(dist2, 0.0));
            float rOut = uEarthR * 1.12; // fade starts just outside the limb...
            if (tca > 0.0 && b < rOut) {
              bool behind;
              if (dist2 < r2) {
                float thc = sqrt(r2 - dist2);
                float tEnter = tca - thc;
                behind = tEnter > 0.002 && tEnter < len * 0.997;
              } else {
                behind = len > tca; // beside the limb, on the far side of the Earth's centre plane
              }
              if (behind) {
                // ...and is complete well inside the disc, so a stroke wraps behind softly (no hole).
                float fade = smoothstep(uEarthR * 0.80, rOut, b);
                a *= fade;
                if (a < 0.02) discard;
              }
            }
          }
        }
        if (vBehind > 0.5) { if (mod(vD, uDash * 2.0) > uDash) discard; a *= 0.75; }
        // Soft fade only as a stroke approaches the header scissor (no hard cap / detached stub).
        // Off for wire/reuse materials (uTopFade.y <= uTopFade.x). Does not affect the limb fade or the chart edge.
        if (uTopFade.y > uTopFade.x) {
          a *= 1.0 - smoothstep(uTopFade.x, uTopFade.y, gl_FragCoord.y);
          if (a < 0.02) discard;
        }
        // Same soft fade at the bottom scissor (chart top), so strokes don't end in a hard cut.
        if (uBotFade.y > uBotFade.x) {
          a *= smoothstep(uBotFade.x, uBotFade.y, gl_FragCoord.y);
          if (a < 0.02) discard;
        }
        // Fade red strokes under the reading column so they never run through the type.
        if (uTextRect.z > uTextRect.x && uTextFade.y > 0.0) {
          float tdx = max(max(uTextRect.x - gl_FragCoord.x, gl_FragCoord.x - uTextRect.z), 0.0);
          float tdy = max(max(uTextRect.y - gl_FragCoord.y, gl_FragCoord.y - uTextRect.w), 0.0);
          float ext = smoothstep(0.0, uTextFade.x, length(vec2(tdx, tdy)));
          a *= mix(1.0 - uTextFade.y, 1.0, ext);
          if (a < 0.02) discard;
        }
        gl_FragColor = vec4(uColor, a);
      }`,
  });
}

function makeLine(points, mat, loop = false) {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const n = points.length;
  const t = new Float32Array(n), d = new Float32Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    if (i) acc += points[i].distanceTo(points[i - 1]);
    d[i] = acc;
    t[i] = i / (n - 1);
  }
  geo.setAttribute('aT', new THREE.BufferAttribute(t, 1));
  geo.setAttribute('aD', new THREE.BufferAttribute(d, 1));
  const l = loop ? new THREE.LineLoop(geo, mat) : new THREE.Line(geo, mat);
  l.renderOrder = 6;
  l.frustumCulled = false;
  return l;
}

function greatCircle(normal, r, steps = 160) {
  const n = normal.clone().normalize();
  const u = new THREE.Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  const v = new THREE.Vector3().crossVectors(n, u).normalize();
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push(u.clone().multiplyScalar(Math.cos(a) * r).add(v.clone().multiplyScalar(Math.sin(a) * r)));
  }
  return pts;
}

/* a point on a great circle (for labels) */
function gcPoint(normal, r, a) {
  const pts = greatCircle(normal, r, 360);
  return pts[Math.floor(((a % 360) / 360) * 360)].clone();
}

/* orbital-plane rotation helper */
function orbitPoints({ a, e, inc, raan, argp = 0, from = 0, to = 1, steps = 220 }) {
  const b = a * Math.sqrt(1 - e * e);
  const pts = [];
  const m = new THREE.Matrix4()
    .makeRotationY(raan)
    .multiply(new THREE.Matrix4().makeRotationX(inc))
    .multiply(new THREE.Matrix4().makeRotationY(argp));
  for (let i = 0; i <= steps; i++) {
    const E = (from + (to - from) * (i / steps)) * Math.PI * 2;
    pts.push(new THREE.Vector3(a * (Math.cos(E) - e), 0, b * Math.sin(E)).applyMatrix4(m));
  }
  return pts;
}

/* ---------- small point sprite shader (orbit heads, reuse satellites) ---------- */
function dotMaterial(color, size) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uOpacity: { value: 1 },
      uEarthView: earthOcc.uEarthView, uEarthR: earthOcc.uEarthR,
      uTopFade: { value: new THREE.Vector2(0, 0) },
      uBotFade: { value: new THREE.Vector2(0, 0) },
      uTextRect: { value: new THREE.Vector4(0, 0, 0, 0) },
      uTextFade: { value: new THREE.Vector2(28, 0) },
    },
    vertexShader: `
      attribute float aSize; uniform float uSize, uEarthR; uniform vec3 uEarthView;
      varying float vHide;
      void main(){
        vec4 mv = modelViewMatrix*vec4(position,1.);
        vHide = 0.0;
        if (uEarthR > 0.01) {
          vec3 d = mv.xyz;
          float A = dot(d, d);
          float B = -2.0 * dot(d, uEarthView);
          float C = dot(uEarthView, uEarthView) - uEarthR * uEarthR;
          float disc = B * B - 4.0 * A * C;
          if (disc > 0.0 && A > 1e-8) {
            float t = (-B - sqrt(disc)) / (2.0 * A);
            if (t > 0.002 && t < 0.997) vHide = 1.0;
          }
        }
        gl_Position = projectionMatrix*mv;
        gl_PointSize = vHide > 0.5 ? 0.0 : uSize*aSize;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform vec2 uTopFade, uBotFade, uTextFade; uniform vec4 uTextRect; varying float vHide;
      void main(){
        if (vHide > 0.5) discard;
        float d = length(gl_PointCoord-.5); if(d>.5) discard;
        float a = uOpacity*smoothstep(.5,.35,d);
        if (uTopFade.y > uTopFade.x) {
          a *= 1.0 - smoothstep(uTopFade.x, uTopFade.y, gl_FragCoord.y);
          if (a < 0.02) discard;
        }
        // Same soft fade at the bottom scissor (chart top), so strokes don't end in a hard cut.
        if (uBotFade.y > uBotFade.x) {
          a *= smoothstep(uBotFade.x, uBotFade.y, gl_FragCoord.y);
          if (a < 0.02) discard;
        }
        // Fade red strokes under the reading column so they never run through the type.
        if (uTextRect.z > uTextRect.x && uTextFade.y > 0.0) {
          float tdx = max(max(uTextRect.x - gl_FragCoord.x, gl_FragCoord.x - uTextRect.z), 0.0);
          float tdy = max(max(uTextRect.y - gl_FragCoord.y, gl_FragCoord.y - uTextRect.w), 0.0);
          float ext = smoothstep(0.0, uTextFade.x, length(vec2(tdx, tdy)));
          a *= mix(1.0 - uTextFade.y, 1.0, ext);
          if (a < 0.02) discard;
        }
        gl_FragColor = vec4(uColor, a);
      }`,
  });
}

/* ================================================================== */
export function createScene(canvas, { mobile }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: 'high-performance' });
  const dprCap = mobile ? 1.5 : 2;
  const dpr = () => Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr());
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  const rig = new THREE.Group();
  scene.add(rig);

  /* Tweened state (driven by intro + scroll) */
  const S = {
    camK: 1, xFrac: 0, yFrac: 0, rotY: 0, tiltX: 0,
    wire: 0, wireDraw: 0, orbitDraw: 0, orbitOpacity: 1,
    earth: 0, earthScale: 0.9,
    debrisOp: 0, year: 1957, clean: 0,
    glowR: 0.25, glowG: 0.55, glowB: 1.0, glow: 1,
    shield: 0, halo: 0, reuse: 0,
    chartOffsetPx: 0,
    sceneOpacity: 1,
  };

  const loadMgr = new THREE.LoadingManager();
  const tex = new THREE.TextureLoader(loadMgr);
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loadTex = (name, srgb = true) => {
    const t = tex.load(`${import.meta.env.BASE_URL}textures/${name}`);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };
  const dayMap = loadTex('earth_atmos_2048.jpg');
  const nightMap = loadTex('earth_lights_2048.png');
  const specMap = loadTex('earth_specular_2048.jpg', false);
  const normalMap = loadTex('earth_normal_2048.jpg', false);
  const cloudMap = loadTex('earth_clouds_1024.png', false);

  /* ---------------- Earth ---------------- */
  const sunDir = new THREE.Vector3(1.0, 0.35, 0.8).normalize();
  const earthMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uDay: { value: dayMap }, uNight: { value: nightMap }, uSpec: { value: specMap }, uNormal: { value: normalMap },
      uSun: { value: sunDir }, uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform sampler2D uDay, uNight, uSpec, uNormal; uniform vec3 uSun; uniform float uOpacity;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 n0 = normalize(vN);
        // normal / relief map (derivative-based tangent frame, no tangent attribute needed)
        vec3 mapN = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
        mapN.xy *= 0.9;
        vec3 q0 = dFdx(vW), q1 = dFdy(vW);
        vec2 st0 = dFdx(vUv), st1 = dFdy(vUv);
        vec3 q1p = cross(q1, n0), q0p = cross(n0, q0);
        vec3 T = q1p * st0.x + q0p * st1.x;
        vec3 B = q1p * st0.y + q0p * st1.y;
        float det = max(dot(T, T), dot(B, B));
        float sc = det == 0.0 ? 0.0 : inversesqrt(det);
        vec3 n = normalize(T * (mapN.x * sc) + B * (mapN.y * sc) + n0 * mapN.z);
        vec3 v = normalize(cameraPosition - vW);
        float ndl = dot(n, uSun);
        float ndv = max(dot(n0, v), 0.0);
        vec3 day = texture2D(uDay, vUv).rgb;
        vec3 night = texture2D(uNight, vUv).rgb;
        float spec = texture2D(uSpec, vUv).r;
        float lit = smoothstep(-0.12, 0.35, ndl);
        vec3 col = day * (0.04 + 1.15 * max(ndl, 0.0));
        vec3 h = normalize(uSun + v);
        col += vec3(1.0, 0.95, 0.85) * spec * pow(max(dot(n, h), 0.0), 400.0) * 0.25;
        // twilight tint on terminator
        col += vec3(0.9, 0.35, 0.12) * smoothstep(0.0, 0.18, ndl) * smoothstep(0.35, 0.05, ndl) * 0.12 * day;
        vec3 nl = night * vec3(1.0, 0.78, 0.45) * 1.25;
        col = mix(day * 0.025 + nl, col, lit);
        float rim = pow(1.0 - ndv, 3.0);
        col += vec3(0.18, 0.42, 0.95) * rim * 0.9 * smoothstep(-0.4, 0.4, ndl);
        gl_FragColor = vec4(col, uOpacity);
        #include <colorspace_fragment>
      }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), earthMat);
  earth.renderOrder = 1;
  earth.rotation.y = -1.6;
  const earthGroup = new THREE.Group();
  earthGroup.add(earth);
  rig.add(earthGroup);

  const cloudMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uClouds: { value: cloudMap }, uSun: { value: sunDir }, uOpacity: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN;
      void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform sampler2D uClouds; uniform vec3 uSun; uniform float uOpacity;
      varying vec2 vUv; varying vec3 vN;
      void main(){
        float c = texture2D(uClouds, vUv).a;
        float ndl = dot(normalize(vN), uSun);
        float l = 0.03 + 1.05 * smoothstep(-0.2, 0.45, ndl);
        gl_FragColor = vec4(vec3(l), c * 0.9 * uOpacity);
        #include <colorspace_fragment>
      }`,
  });
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 48, 32), cloudMat);
  clouds.renderOrder = 2;
  earthGroup.add(clouds);

  /* atmosphere: outer halo (back faces, additive) */
  const atmoUniforms = { uColor: { value: new THREE.Color(0.25, 0.55, 1.0) }, uOpacity: { value: 0 }, uPow: { value: 3.2 } };
  const atmoMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: atmoUniforms,
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity, uPow; varying vec3 vN; varying vec3 vV;
      void main(){
        float i = pow(clamp(-dot(vN, vV) , 0.0, 1.0), uPow);
        gl_FragColor = vec4(uColor * i * 1.6, i * uOpacity);
      }`,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.2, 48, 32), atmoMat);
  atmo.renderOrder = 3;
  rig.add(atmo);
  /* thin front rim */
  const rimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: atmoUniforms,
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), 3.5); gl_FragColor = vec4(uColor * f * 1.4, f * uOpacity); }`,
  });
  const rim = new THREE.Mesh(new THREE.SphereGeometry(1.03, 48, 32), rimMat);
  rim.renderOrder = 3;
  rig.add(rim);

  /* ---------------- wireframe globe ---------------- */
  const wireGroup = new THREE.Group();
  rig.add(wireGroup);
  const wireMat = lineMaterial('#C8C8C8', { check: 1, dash: 0.07, opacity: 0.85 });
  const wireMatDim = lineMaterial('#939393', { check: 1, dash: 0.07, opacity: 0.8 });
  const wireMats = [wireMat, wireMatDim];
  const ringNormals = [
    [0, 1, 0], [1, 0, 0.15], [0.65, 0.55, 0.52], [-0.72, 0.52, 0.45], [0.2, 0.15, 1], [0.55, -0.7, 0.45],
  ];
  ringNormals.forEach((nv, i) => wireGroup.add(makeLine(greatCircle(new THREE.Vector3(...nv), R_WIRE), i < 3 ? wireMat : wireMatDim)));
  // axes
  const axisMat = lineMaterial('#C8C8C8', { opacity: 0.75 });
  const axisMat2 = lineMaterial('#939393', { opacity: 0.8 });
  wireGroup.add(makeLine([new THREE.Vector3(0, R_WIRE, 0), new THREE.Vector3(0, -R_WIRE, 0)], axisMat));
  const pA = new THREE.Vector3(1, 0.8, 0.25).normalize().multiplyScalar(R_WIRE);
  wireGroup.add(makeLine([pA, pA.clone().multiplyScalar(-1)], axisMat2));
  wireGroup.add(makeLine([new THREE.Vector3(R_WIRE, 0, 0), new THREE.Vector3(-R_WIRE, 0, 0)], axisMat2));
  wireMats.push(axisMat, axisMat2);

  // silhouette circle (always faces the camera)
  const silhouette = (() => {
    const pts = [];
    for (let i = 0; i < 160; i++) { const a = (i / 160) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); }
    const m = lineMaterial('#C8C8C8', { opacity: 0.85 });
    wireMats.push(m);
    const l = makeLine(pts, m, true);
    return l;
  })();
  scene.add(silhouette);

  // Only meaningful polar labels on the wire Y-axis (Earth's poles). Cryptic
  // single-letter decorations used to scatter over the globe and read as noise.
  const labels = [
    { text: 'N', kind: 'wire', local: new THREE.Vector3(0,  R_WIRE * 1.06, 0), off: [0, -10] },
    { text: 'S', kind: 'wire', local: new THREE.Vector3(0, -R_WIRE * 1.06, 0), off: [0,  12] },
  ];

  /* ---------------- red debris orbits ---------------- */
  const orbitGroup = new THREE.Group();
  rig.add(orbitGroup);
  const orbitDefs = [
    { name: 'LEO',  a: 1.9, e: 0.12, inc: 0.45, raan: 0.2,  argp: 0.3, from: 0.02, to: 0.85, speed: 0.045 },
    { name: 'SSO',  a: 2.5, e: 0.05, inc: 1.45, raan: 2.1,  argp: 0.0, from: 0.0,  to: 1.0,  speed: 0.03 },
    // MEO/GTO: slightly shorter apoapsis (periapsis unchanged) so the left loop/stroke
    // stays inside the scissor during the centered intro; other orbits untouched.
    { name: 'MEO',  a: 3.041, e: 0.511, inc: 0.18, raan: 0.0,  argp: 0.2, from: 0.0,  to: 1.0,  speed: 0.022 },
    { name: 'GTO',  a: 3.321, e: 0.512, inc: 0.62, raan: 3.6,  argp: 2.4, from: 0.1,  to: 0.72, speed: 0.025 },
    { name: 'GEO',  a: 2.7, e: 0.2,  inc: 2.4,  raan: 1.0,  argp: 1.2, from: 0.0,  to: 0.62, speed: 0.04 },
  ];
  const orbitMat = lineMaterial('#E03A1E', { opacity: 0.95 });
  const headMat = dotMaterial('#E03A1E', 7 * dpr());
  const orbits = orbitDefs.map((d, i) => {
    const pts = orbitPoints({ ...d, steps: 260 });
    const line = makeLine(pts, orbitMat);
    orbitGroup.add(line);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array([1.0, 0.45]), 1));
    const heads = new THREE.Points(geo, headMat);
    heads.frustumCulled = false; heads.renderOrder = 7;
    orbitGroup.add(heads);
    labels.push({ text: d.name, kind: 'orbit', orbitIndex: i, local: new THREE.Vector3(), off: [0, 0] });
    return { pts, heads, def: d, phase: i * 0.17, labelLocal: new THREE.Vector3(), labelIdx: -1, labelReady: false };
  });

  /* ---------------- debris particles ---------------- */
  const N = mobile ? 4500 : 14000;
  const dGeo = new THREE.BufferGeometry();
  const aOrbit = new Float32Array(N * 4), aMisc = new Float32Array(N * 4);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  // a handful of dense "event clouds"
  const clusters = Array.from({ length: 5 }, () => ({ r: rnd(1.18, 1.55), inc: rnd(0.3, 1.7), raan: rnd(0, 6.28) }));
  for (let i = 0; i < N; i++) {
    const roll = Math.random();
    let r, inc, raan;
    if (roll < 0.22) {                               // collision clouds
      const c = clusters[(Math.random() * clusters.length) | 0];
      r = c.r + gauss() * 0.04; inc = c.inc + gauss() * 0.04; raan = c.raan + gauss() * 0.05;
    } else if (roll < 0.34) {                        // GEO belt
      r = 2.65 + gauss() * 0.05; inc = gauss() * 0.12; raan = rnd(0, 6.28);
    } else if (roll < 0.5) {                         // sun-synchronous band
      r = rnd(1.15, 1.45); inc = 1.7 + gauss() * 0.05; raan = rnd(0, 6.28);
    } else {                                         // general LEO/MEO fog
      r = 1.1 + Math.pow(Math.random(), 1.8) * 1.5; inc = Math.acos(rnd(-1, 1)) ; raan = rnd(0, 6.28);
    }
    const dir = Math.random() < 0.15 ? -1 : 1;
    aOrbit.set([r, inc, raan, rnd(0, 6.28)], i * 4);
    const birth = Math.pow(Math.random(), 0.85);
    aMisc.set([dir * 0.55 / Math.pow(r, 1.5), rnd(0.6, 1.6), birth, Math.random()], i * 4);
  }
  dGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  dGeo.setAttribute('aOrbit', new THREE.BufferAttribute(aOrbit, 4));
  dGeo.setAttribute('aMisc', new THREE.BufferAttribute(aMisc, 4));
  const debrisMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uFrac: { value: 0 }, uOpacity: { value: 0 }, uClean: { value: 0 },
      uScale: { value: 30 * dpr() }, uTint: { value: new THREE.Color('#35D6FF') }, uTintAmt: { value: 0 },
      uRed: { value: ACCENT }, uGrey: { value: GREY },
      uEarthView: earthOcc.uEarthView, uEarthR: earthOcc.uEarthR,
    },
    vertexShader: `
      attribute vec4 aOrbit; attribute vec4 aMisc;
      uniform float uTime, uFrac, uClean, uScale, uTintAmt, uEarthR; uniform vec3 uRed, uGrey, uTint, uEarthView;
      varying vec3 vCol; varying float vA;
      void main(){
        float r = aOrbit.x, inc = aOrbit.y, raan = aOrbit.z;
        float th = aOrbit.w + aMisc.x * uTime;
        vec3 p = vec3(cos(th) * r, 0.0, sin(th) * r);
        float ci = cos(inc), si = sin(inc);
        p = vec3(p.x, p.y * ci - p.z * si, p.y * si + p.z * ci);
        float cr = cos(raan), sr = sin(raan);
        p = vec3(p.x * cr + p.z * sr, p.y, -p.x * sr + p.z * cr);
        float born = smoothstep(aMisc.z, aMisc.z + 0.03, uFrac);
        float cleaned = smoothstep(aMisc.w - 0.08, aMisc.w, uClean);
        float alive = born * (1.0 - cleaned);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        if (uEarthR > 0.01) {
          vec3 d = mv.xyz;
          float A = dot(d, d);
          float B = -2.0 * dot(d, uEarthView);
          float C = dot(uEarthView, uEarthView) - uEarthR * uEarthR;
          float disc = B * B - 4.0 * A * C;
          if (disc > 0.0 && A > 1e-8) {
            float tHit = (-B - sqrt(disc)) / (2.0 * A);
            if (tHit > 0.002 && tHit < 0.997) alive = 0.0;
          }
        }
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.0, uScale * aMisc.y * (0.55 + 0.45 * alive) / -mv.z) * step(0.001, alive);
        float recent = smoothstep(0.45, 0.9, aMisc.z);
        vCol = mix(uGrey, uRed, recent * 0.85);
        float tintMask = step(aMisc.w, 0.5 + uClean * 0.5);
        vCol = mix(vCol, uTint, uTintAmt * tintMask * (0.5 + 0.5 * cleaned + 0.3));
        vA = alive * (0.55 + 0.45 * aMisc.y / 1.6);
      }`,
    fragmentShader: `
      uniform float uOpacity; varying vec3 vCol; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vCol, vA * uOpacity * smoothstep(0.5, 0.15, d)); }`,
  });
  const debris = new THREE.Points(dGeo, debrisMat);
  debris.frustumCulled = false;
  debris.renderOrder = 4;
  rig.add(debris);

  /* ---------------- solution effects ---------------- */
  // Prevention: cyan shield
  const shieldMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, wireframe: true,
    uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color('#35D6FF') } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `
      uniform float uOpacity, uTime; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        float f = pow(1.0 - abs(dot(vN, vV)), 1.6);
        float pulse = 0.55 + 0.45 * sin(uTime * 2.2 - vP.y * 5.0);
        gl_FragColor = vec4(uColor, uOpacity * (0.12 + 0.7 * f) * pulse);
      }`,
  });
  const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 3), shieldMat);
  shield.renderOrder = 5;
  rig.add(shield);

  // Removal: teal halo rings
  const haloMat = new THREE.MeshBasicMaterial({ color: '#19C3B1', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const haloGroup = new THREE.Group();
  [1.42, 1.6, 1.82].forEach((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008 + i * 0.002, 8, 160), haloMat);
    m.rotation.x = Math.PI / 2 + 0.25 * (i - 1);
    m.rotation.y = 0.3 * i;
    m.renderOrder = 5;
    haloGroup.add(m);
  });
  rig.add(haloGroup);

  // Reuse: green orbit with moving satellites
  const reuseMat = lineMaterial('#6BE04A', { opacity: 0 });
  const reusePts = orbitPoints({ a: 1.95, e: 0.0, inc: 0.38, raan: 0.9, steps: 200 });
  const reuseLine = makeLine(reusePts, reuseMat);
  rig.add(reuseLine);
  const reuseDotMat = dotMaterial('#6BE04A', 9 * dpr());
  const reuseGeo = new THREE.BufferGeometry();
  reuseGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 3), 3));
  reuseGeo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(7).fill(1), 1));
  const reuseDots = new THREE.Points(reuseGeo, reuseDotMat);
  reuseDots.frustumCulled = false; reuseDots.renderOrder = 7;
  rig.add(reuseDots);

  /* ---------------- stars ---------------- */
  const starCount = mobile ? 400 : 1200;
  const sp = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(rnd(40, 90));
    sp.set([v.x, v.y, v.z], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x939393, size: 1.1 * dpr(), sizeAttenuation: false, transparent: true, opacity: 0 }));
  scene.add(stars);

  /* ---------------- layout & update ---------------- */
  let width = 1, height = 1, zFit = 9, visH = 5, visW = 5;
  let padTop = 60, padBot = 52, padSide = 24;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  function readPads() {
    const cs = getComputedStyle(document.documentElement);
    padTop = parseFloat(cs.getPropertyValue('--top')) || 60;
    padBot = parseFloat(cs.getPropertyValue('--bot')) || 52;
    padSide = parseFloat(cs.getPropertyValue('--side')) || 24;
  }
  function safeRect() {
    const chartH = S.chartOffsetPx || 0;
    const safeH = Math.max(80, height - padTop - padBot - chartH);
    const safeW = Math.max(80, width - padSide * 2);
    return { chartH, safeH, safeW };
  }
  function refit() {
    // v1/v2 framing: wire diameter 4 fills ~58% of the full viewport height,
    // or 86% of the width on narrow screens.
    const zForH = (4.0 / 0.58) / (2 * tanHalf);
    const zForW = (4.0 / 0.86) / camera.aspect / (2 * tanHalf);
    zFit = Math.max(zForH, zForW);
  }
  function resize() {
    width = window.innerWidth; height = window.innerHeight;
    renderer.setPixelRatio(dpr());
    renderer.setSize(width, height, false);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    readPads();
    refit();
    headMat.uniforms.uSize.value = 7 * dpr();
    reuseDotMat.uniforms.uSize.value = 9 * dpr();
    debrisMat.uniforms.uScale.value = (mobile ? 26 : 30) * dpr() * Math.min(1.3, height / 900 + 0.3);
  }
  resize();

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  // year -> tracked-object count (curve comes from content.js)
  let curve = [[1957, 1], [2026, 47520]];
  let countAt = makeCountAt(curve);
  const maxCount = () => curve[curve.length - 1][1];

  const tmp = new THREE.Vector3();
  const proj = new THREE.Vector3();
  const earthView = new THREE.Vector3();
  const rightDir = new THREE.Vector3();
  const edgeTmp = new THREE.Vector3();
  const viewTmp = new THREE.Vector3();
  const scoreTmp = new THREE.Vector3();
  const scorePx = { x: 0, y: 0 };
  const pos = {};
  function project(v) {
    proj.copy(v).project(camera);
    return { x: (proj.x * 0.5 + 0.5) * width, y: (-proj.y * 0.5 + 0.5) * height, z: proj.z };
  }

  let time = 0;
  let last = performance.now();
  function update() {
    const now = performance.now(); const dt = Math.min((now - last) / 1000, 0.1); last = now;
    time += dt;

    // camera & rig — original v1/v2 framing (look at the origin, globe offset in xFrac/yFrac).
    pointer.sx += (pointer.x - pointer.sx) * 0.05; pointer.sy += (pointer.y - pointer.sy) * 0.05;
    const dist = zFit * S.camK;
    camera.position.set(pointer.sx * 0.06 * dist * 0.15, -pointer.sy * 0.04 * dist * 0.15, dist);
    camera.lookAt(0, 0, 0);
    visH = 2 * dist * tanHalf; visW = visH * camera.aspect;
    rig.position.set(S.xFrac * visW, S.yFrac * visH + (S.chartOffsetPx / height) * visH * 0.5, 0);
    rig.rotation.set(S.tiltX, S.rotY + time * 0.02, 0);
    earth.rotation.y = -1.6 + time * 0.06;
    clouds.rotation.y = time * 0.075;

    // wire + orbits
    wireMats.forEach((m) => { m.uniforms.uOpacity.value = (m === axisMat2 || m === wireMatDim ? 0.8 : 0.85) * S.wire; m.uniforms.uDraw.value = S.wireDraw; });
    orbitMat.uniforms.uOpacity.value = 0.95 * S.orbitOpacity;
    orbitMat.uniforms.uDraw.value = S.orbitDraw;
    headMat.uniforms.uOpacity.value = S.orbitOpacity * (S.orbitDraw > 0.02 ? 1 : 0);
    orbitGroup.visible = S.orbitOpacity > 0.001;
    wireGroup.visible = S.wire > 0.001;
    silhouette.visible = S.wire > 0.001;

    // silhouette: tangent circle of wire sphere as seen from camera
    const rc = rig.position.distanceTo(camera.position);
    const k = R_WIRE / rc;
    const sRad = R_WIRE * Math.sqrt(Math.max(0, 1 - k * k));
    const toCam = tmp.copy(camera.position).sub(rig.position).normalize();
    silhouette.position.copy(rig.position).addScaledVector(toCam, R_WIRE * k);
    silhouette.scale.setScalar(sRad);
    silhouette.lookAt(camera.position);

    orbits.forEach((o, i) => {
      const n = o.pts.length - 1;
      const drawn = S.orbitDraw;
      const t = drawn < 0.999 ? drawn : (o.phase + time * o.def.speed * 1.4) % 1;
      const idx = Math.max(0, Math.min(n, Math.floor(t * n)));
      const p = o.pts[idx];
      const arr = o.heads.geometry.attributes.position.array;
      arr[0] = p.x; arr[1] = p.y; arr[2] = p.z;
      const q = o.pts[0];
      arr[3] = q.x; arr[4] = q.y; arr[5] = q.z;
      o.heads.geometry.attributes.position.needsUpdate = true;
      o.headLocal = p;
    });

    // earth / atmosphere
    earthMat.uniforms.uOpacity.value = S.earth;
    cloudMat.uniforms.uOpacity.value = S.earth;
    earthGroup.scale.setScalar(S.earthScale);
    earthGroup.visible = S.earth > 0.001;
    atmoUniforms.uColor.value.setRGB(S.glowR, S.glowG, S.glowB);
    atmoUniforms.uOpacity.value = S.earth * S.glow;
    atmo.visible = rim.visible = S.earth > 0.001;
    atmo.scale.setScalar(S.earthScale); rim.scale.setScalar(S.earthScale);

    // debris
    const count = countAt(S.year);
    const frac = Math.min(1, Math.pow(count / maxCount(), 0.5));
    debrisMat.uniforms.uTime.value = time;
    debrisMat.uniforms.uFrac.value = frac;
    debrisMat.uniforms.uOpacity.value = S.debrisOp;
    debrisMat.uniforms.uClean.value = S.clean;
    debrisMat.uniforms.uTint.value.setRGB(S.glowR, S.glowG, S.glowB);
    debrisMat.uniforms.uTintAmt.value = S.shield * 0.0 + S.halo * 0.9 + S.reuse * 0.9;
    debris.visible = S.debrisOp > 0.001;

    // effects
    shieldMat.uniforms.uOpacity.value = S.shield * 0.9;
    shieldMat.uniforms.uTime.value = time;
    shield.visible = S.shield > 0.001;
    shield.rotation.y = time * 0.08;
    haloMat.opacity = S.halo * 0.55;
    haloGroup.visible = S.halo > 0.001;
    haloGroup.children.forEach((m, i) => { m.rotation.z = time * (0.15 + i * 0.08) * (i % 2 ? -1 : 1); m.scale.setScalar(1 + 0.03 * Math.sin(time * 1.5 + i)); });
    reuseMat.uniforms.uOpacity.value = S.reuse * 0.9;
    reuseDotMat.uniforms.uOpacity.value = S.reuse;
    reuseLine.visible = reuseDots.visible = S.reuse > 0.001;
    {
      const arr = reuseGeo.attributes.position.array;
      for (let i = 0; i < 7; i++) {
        const idx = Math.floor((((i / 7) + time * 0.03) % 1) * (reusePts.length - 1));
        const p = reusePts[idx];
        arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z;
      }
      reuseGeo.attributes.position.needsUpdate = true;
    }
    stars.material.opacity = 0.5 * Math.min(1, S.wire * 0.6 + S.earth);

    // labels (returned for the DOM layer)
    const out = [];
    rig.updateMatrixWorld(true);
    earthGroup.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const earthWorld = tmp.set(0, 0, 0).applyMatrix4(earthGroup.matrixWorld).clone();
    // view-space Earth for shaders + JS occlusion tests
    earthView.copy(earthWorld).applyMatrix4(camera.matrixWorldInverse);
    const occR = S.earth > 0.05 ? S.earthScale * 1.02 : 0;
    earthOcc.uEarthView.value.copy(earthView);
    earthOcc.uEarthR.value = occR;

    const earthScr = project(earthWorld);
    // approximate projected Earth radius in pixels
    rightDir.set(1, 0, 0).transformDirection(camera.matrixWorld).multiplyScalar(Math.max(0.2, S.earthScale) * 1.12);
    const earthEdge = project(edgeTmp.copy(earthWorld).add(rightDir));
    const earthRpx = Math.hypot(earthEdge.x - earthScr.x, earthEdge.y - earthScr.y);
    const labelPad = Math.max(16, earthRpx * 0.12);

    const { chartH } = safeRect();
    const inSafe = (sx, sy) => (
      sx > padSide + 8 && sx < width - padSide - 8 &&
      sy > padTop + 8 && sy < height - padBot - chartH - 8
    );
    // Keep labels off the reading column and the plot-note.
    const avoid = [];
    document.querySelectorAll('.sec .col, .pin .col, .plot-note').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 16 || r.bottom < padTop || r.top > height - padBot - chartH) return;
      avoid.push({ l: r.left - 14, t: r.top - 10, r: r.right + 14, b: r.bottom + 10 });
    });
    if (chartH > 0) {
      avoid.push({ l: 0, t: height - padBot - chartH - 36, r: width, b: height });
    }
    {
      // Reading column most in view -> shader rect, faded in with its copy.
      let best = null, bestArea = 0, strength = 0;
      document.querySelectorAll('.sec .col, .pin .col').forEach((el) => {
        const r = el.getBoundingClientRect();
        const iw = Math.min(r.right, width) - Math.max(r.left, 0);
        const ih = Math.min(r.bottom, height - padBot - chartH) - Math.max(r.top, padTop);
        if (iw <= 0 || ih <= 0 || iw * ih <= bestArea) return;
        let op = 0;
        el.querySelectorAll('.rv').forEach((rv) => { op = Math.max(op, +getComputedStyle(rv).opacity || 0); });
        if (op < 0.02) return;
        best = r; bestArea = iw * ih; strength = op;
      });
      const pr = renderer.getPixelRatio();
      [orbitMat, headMat].forEach((m) => {
        if (best) {
          m.uniforms.uTextRect.value.set((best.left - 10) * pr, (height - best.bottom - 10) * pr, (best.right + 10) * pr, (height - best.top + 10) * pr);
          m.uniforms.uTextFade.value.set(28 * pr, 0.88 * Math.min(1, strength) * (document.body.classList.contains('closing') ? 0 : 1));
        } else m.uniforms.uTextFade.value.y = 0;
      });
    }
    const hitsCopy = (sx, sy) => {
      for (let i = 0; i < avoid.length; i++) {
        const b = avoid[i];
        if (sx >= b.l && sx <= b.r && sy + 8 >= b.t && sy - 8 <= b.b) return true;
      }
      return false;
    };
    const occludedWorld = (w) => {
      if (occR < 0.01) return false;
      viewTmp.copy(w).applyMatrix4(camera.matrixWorldInverse);
      const d = viewTmp;
      const A = d.dot(d);
      const B = -2 * d.dot(earthView);
      const C = earthView.dot(earthView) - occR * occR;
      const disc = B * B - 4 * A * C;
      if (disc <= 0 || A <= 1e-8) return false;
      const t = (-B - Math.sqrt(disc)) / (2 * A);
      return t > 0.002 && t < 0.997;
    };

    // Screen spots already taken by labels placed earlier this frame, so orbit labels
    // spread out along their orbits instead of bunching (MEO/LEO, GTO/GEO/SSO).
    const placed = [];
    const crowd = (x, y) => {
      let pen = 0;
      for (const q of placed) { const d = Math.hypot(x - q.x, y - q.y); if (d < 110) pen += (110 - d) * 4; }
      return pen;
    };
    for (const l of labels) {
      let local = l.local;
      let alpha;
      if (l.kind === 'wire') {
        alpha = S.wire * (S.wireDraw > 0.9 ? 1 : 0);
      } else {
        const o = orbits[l.orbitIndex];
        alpha = S.orbitOpacity * (S.orbitDraw > 0.02 ? 1 : 0);
        // While the strokes draw in, only points the stroke has already reached may
        // hold a label, and the label fades in as the stroke passes its anchor.
        const drawing = S.orbitDraw < 0.999;
        const nPts = o.pts.length - 1;
        const reach = drawing ? Math.floor((S.orbitDraw - 0.01) * nPts) : nPts;
        // Pick a stable point on the orbit that sits off the Earth's disc, in the
        // safe frame, and is not occluded — never follow the moving head.
        if (alpha > 0.02) {
          const step = 4;
          let bestI = o.labelIdx, bestS = -1e9;
          if (bestI > reach) bestI = -1;
          if (bestI >= 0) {
            const cand = scoreOrbitPoint(o.pts[bestI], earthWorld, earthScr, earthRpx, labelPad, occR, inSafe, occludedWorld, hitsCopy);
            if (cand > 0) bestS = 1000 + cand + 40 - crowd(scorePx.x, scorePx.y); // hysteresis: prefer staying put
          }
          for (let i = 0; i <= reach; i += step) {
            const base = scoreOrbitPoint(o.pts[i], earthWorld, earthScr, earthRpx, labelPad, occR, inSafe, occludedWorld, hitsCopy);
            if (base <= 0) continue;
            const sc = 1000 + base - crowd(scorePx.x, scorePx.y);
            if (sc > bestS) { bestS = sc; bestI = i; }
          }
          if (bestI >= 0 && bestS > 0) {
            const tgt = o.pts[bestI];
            if (!o.labelReady) { o.labelLocal.copy(tgt); o.labelReady = true; }
            else o.labelLocal.lerp(tgt, 1 - Math.pow(0.012, dt));
            o.labelIdx = bestI;
            local = o.labelLocal;
            if (drawing) alpha *= Math.min(1, Math.max(0, (S.orbitDraw - bestI / nPts) / 0.08));
          } else {
            alpha = 0;
            o.labelReady = false;
            o.labelIdx = -1;
          }
        } else {
          o.labelReady = false;
        }
      }
      if (alpha < 0.02) { out.push({ l, x: 0, y: 0, a: 0 }); continue; }
      const w = tmp.copy(local).applyMatrix4(rig.matrixWorld);
      if (occludedWorld(w)) { out.push({ l, x: 0, y: 0, a: 0 }); continue; }
      const p = project(w);
      if (l.kind === 'wire') {
        // N/S pole labels: tuck them inside the safe frame (above the chart band, below the
        // header) instead of dropping them when the pole sits just past the edge.
        const yMin = padTop + 14;
        const yMax = height - padBot - chartH - (chartH > 0 ? 36 + 9 : 14);
        const x0 = p.x + l.off[0], y0 = p.y + l.off[1];
        const x = Math.min(width - padSide - 14, Math.max(padSide + 14, x0));
        const y = Math.min(yMax, Math.max(yMin, y0));
        const moved = Math.hypot(x - x0, y - y0);
        const onDisc = S.earth > 0.15 && Math.hypot(x - earthScr.x, y - earthScr.y) < earthRpx + 6;
        if (moved > 140 || onDisc || hitsCopy(x, y)) { out.push({ l, x: 0, y: 0, a: 0 }); continue; }
        out.push({ l, x, y, a: alpha });
        placed.push({ x, y });
        continue;
      }
      // hide if the projected point sits on the Earth's disc or under the HUD
      const distPx = Math.hypot(p.x - earthScr.x, p.y - earthScr.y);
      if (S.earth > 0.15 && distPx < earthRpx + labelPad) { out.push({ l, x: 0, y: 0, a: 0 }); continue; }
      if (!inSafe(p.x, p.y) || hitsCopy(p.x, p.y)) { out.push({ l, x: 0, y: 0, a: 0 }); continue; }
      out.push({ l, x: p.x + l.off[0], y: p.y + l.off[1], a: alpha });
      placed.push({ x: p.x + l.off[0], y: p.y + l.off[1] });
    }
    // If two labels sit on top of each other, keep the one farther from the disc
    // and fade the other, so "MEO" never covers "LEO".
    for (let i = 0; i < out.length; i++) {
      if (out[i].a < 0.02) continue;
      for (let j = i + 1; j < out.length; j++) {
        if (out[j].a < 0.02) continue;
        const dx = out[i].x - out[j].x, dy = out[i].y - out[j].y;
        if (dx * dx + dy * dy < 22 * 22) {
          const di = Math.hypot(out[i].x - earthScr.x, out[i].y - earthScr.y);
          const dj = Math.hypot(out[j].x - earthScr.x, out[j].y - earthScr.y);
          if (di >= dj) out[j].a = 0; else out[i].a = 0;
        }
      }
    }
    return out;
  }

  function scoreOrbitPoint(pt, earthWorld, earthScr, earthRpx, labelPad, occR, inSafe, occludedWorld, hitsCopy) {
    const w = scoreTmp.copy(pt).applyMatrix4(rig.matrixWorld);
    if (occludedWorld(w)) return -1;
    const p = project(w);
    scorePx.x = p.x; scorePx.y = p.y;
    if (p.z > 1 || p.z < -1) return -1;
    if (!inSafe(p.x, p.y) || hitsCopy(p.x, p.y)) return -1;
    const distPx = Math.hypot(p.x - earthScr.x, p.y - earthScr.y);
    if (S.earth > 0.15 && distPx < earthRpx + labelPad) return -1;
    // prefer points just outside the disc, slightly toward the outer side of the globe
    const outward = distPx - earthRpx;
    return outward * 1.2 + (p.x > earthScr.x ? 12 : 0) - Math.abs(p.y - earthScr.y) * 0.05;
  }

  function render() {
    const closing = typeof document !== 'undefined' && document.body.classList.contains('closing');
    if (closing || S.sceneOpacity < 0.05) {
      renderer.setScissorTest(false);
    } else {
      const { chartH } = safeRect();
      const x = padSide, y = padBot + chartH;
      const w = Math.max(1, width - padSide * 2);
      const h = Math.max(1, height - padTop - padBot - chartH);
      renderer.setScissorTest(true);
      renderer.setScissor(x, y, w, h);
    }
    // Fade red orbits/heads in the last 20 CSS px below the header, so they never
    // hard-cut or leave a stub at the scissor. Wire and other materials stay off.
    const pr = renderer.getPixelRatio();
    const scissorTop = (height - padTop) * pr;
    const fadeStart = scissorTop - 20 * pr;
    orbitMat.uniforms.uTopFade.value.set(fadeStart, scissorTop);
    headMat.uniforms.uTopFade.value.set(fadeStart, scissorTop);
    // Mirror at the bottom scissor edge (top of the chart panel / bottom bar).
    const scissorBot = (padBot + safeRect().chartH) * pr;
    orbitMat.uniforms.uBotFade.value.set(scissorBot, scissorBot + 20 * pr);
    headMat.uniforms.uBotFade.value.set(scissorBot, scissorBot + 20 * pr);
    renderer.render(scene, camera);
  }

  return {
    S, renderer, camera, labels, update, render, resize,
    setCountCurve(c) { curve = c; countAt = makeCountAt(c); },
    countAt: (y) => countAt(y),
    textureManager: loadMgr,
    dispose() { renderer.dispose(); },
  };
}
