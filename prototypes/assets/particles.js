import * as T from '../../assets/three.bundle.js';
import { runStage, loadImage, pixels, webgl2, goFlat, reduced, small, clamp, ss, lerp } from '../../assets/stage.js';

let seed = 5; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), RR = (a, b) => a + (b - a) * R();
const SIDE = small ? 190 : 340, N = SIDE * SIDE;                       // 36,100 or 115,600 particles
// Low-discrepancy pairs: surfaces fill evenly instead of clumping.
let qn = 0; const Q = () => { qn++; return [(0.5 + qn * 0.7548776662) % 1, (0.5 + qn * 0.5698402910) % 1]; };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const L = (() => { const v = [-0.45, 0.75, 0.6], l = Math.hypot(...v); return v.map(c => c / l); })();

// A shape is N points: position + size, and colour + orbit speed. add() lights each point once from its normal.
function cloud() {
  const pos = new Float32Array(N * 4), col = new Uint8Array(N * 4); let i = 0;
  return {
    pos, col, get left() { return N - i; },
    add(x, y, z, c, n, size = 1, orbit = 0) {
      if (i >= N) return; const k = n ? 0.62 + 0.48 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) : 1, j = i++ * 4;
      pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; pos[j + 3] = size;
      for (let q = 0; q < 3; q++) col[j + q] = clamp(c[q] * k) * 255; col[j + 3] = orbit * 255;
    }
  };
}
const onSphere = () => { const [q, w] = Q(), z = q * 2 - 1, a = w * 6.28318, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
function onBox(w, h, d) {
  const A = [h * d, h * d, w * d, w * d, w * h, w * h], t = A.reduce((a, b) => a + b); let k = R() * t, f = 0; while (f < 5 && k > A[f]) k -= A[f++];
  const [q, m] = Q(), u = q - 0.5, v = m - 0.5, s = f % 2 ? 1 : -1;
  return f < 2 ? [[s * w / 2, u * h, v * d], [s, 0, 0]] : f < 4 ? [[u * w, s * h / 2, v * d], [0, s, 0]] : [[u * w, v * h, s * d / 2], [0, 0, s]];
}

function portrait(img, dep) {
  const w = img.naturalWidth, h = img.naturalHeight, P = pixels(img), D = pixels(dep, w, h), c = cloud(), ok = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (D[(y * w + x) * 4 + 1] > 215) ok.push(y * w + x);
  // Even coverage with a jittered walk through the mask, plus extra weight on the face.
  const face = ok.filter(i => (i / w | 0) < h * 0.47), nf = N * 0.42 | 0, take = (list, n, sz) => { const st = list.length / n; for (let k = 0; k < n; k++) put(list[Math.min(list.length - 1, (k + R()) * st | 0)], sz); };
  const S = 2.05 / w;
  function put(i, sz) {
    const x = i % w, y = i / w | 0, j = i * 4, edge = ss(0.8, 1, y / h), fall = edge * edge * Math.pow(R(), 2.5);
    c.add((x + R() - w * 0.505) * S + fall * RR(-0.5, 0.5), (h * 0.47 - y - R()) * S - fall * 0.7, (D[j] / 255 - 0.45) * 0.56 + fall * RR(-0.6, 0.6), [P[j] / 255, P[j + 1] / 255, P[j + 2] / 255], null, sz * (1 - fall * 0.4));
  }
  take(face, nf, 0.82); take(ok, N - nf, 1.02);
  return c;
}
function sentinel() {
  const c = cloud(), A = hex('#ffd34d'), B = hex('#ff6b4a'), W = hex('#f4f6ff'), M = hex('#8fa6ff');
  const ball = (x, y, z, r, col, n, orbit = 0, band) => { for (let i = 0; i < n; i++) { const q = onSphere(); let k = col; if (band && Math.abs(Math.sin(q[1] * band)) < 0.16) k = W; c.add(x + q[0] * r, y + q[1] * r, z + q[2] * r, k, q, 0.95, orbit); } };
  ball(-0.42, 0, 0.1, 0.34, A, N * 0.27 | 0, 0, 7); ball(0.46, 0, -0.1, 0.42, B, N * 0.33 | 0, 0, 0);
  for (let i = 0, n = N * 0.03 | 0; i < n; i++) { const t = i / n, a = t * 60; c.add(lerp(-0.1, 0.06, t), Math.cos(a) * 0.035, lerp(0.07, -0.04, t) + Math.sin(a) * 0.035, W, null, 0.8); }
  for (let k = 0; k < 6; k++) {                                                        // six tools circling both agents
    const a = k / 6 * 6.28318, x = Math.cos(a) * 1.16, z = Math.sin(a) * 1.16; const n = N * 0.036 | 0;
    for (let i = 0; i < n; i++) { const [p, m] = onBox(0.2, 0.2, 0.2); c.add(x + p[0], p[1], z + p[2], k % 2 ? W : M, m, 0.9, 0.5); }
  }
  while (c.left) { const a = R() * 6.28318, r = 1.16 + RR(-0.006, 0.006); c.add(Math.cos(a) * r, RR(-0.006, 0.006), Math.sin(a) * r, M, null, 0.6, 0.5); }
  return c;
}
function ledger() {
  const c = cloud(), blue = hex('#1f4fe0'), lite = hex('#7fa4ff'), lead = hex('#ff9a1f'), ink = hex('#14235c');
  const X = [-0.82, 0, 0.82], each = N * 0.3 | 0;
  X.forEach((x, s) => {
    const col = s === 1 ? lead : blue, r = 0.31, Z = s === 1 ? 0.25 : -0.12, n = 4, hh = 0.25, gap = 0.075;
    for (let i = 0; i < each; i++) {
      const d = i % n, y0 = 0.56 - d * (hh + gap), top = R() < 0.3, [q1, q2] = Q(), a = q1 * 6.28318, ca = Math.cos(a), sa = Math.sin(a);
      if (top) { const q = r * Math.sqrt(q2), up = R() < 0.75; c.add(x + ca * q, y0 + (up ? hh / 2 : -hh / 2), Z + sa * q, up && q > r * 0.86 ? ink : col, [0, up ? 1 : -1, 0], 0.95); }
      else { const h = q2 - 0.5, slot = Math.abs(h) < 0.05, lamp = Math.abs(a - 1.2) < 0.12 && Math.abs(h - 0.25) < 0.12; c.add(x + ca * r, y0 + h * hh, Z + sa * r, lamp ? hex('#ffffff') : slot ? ink : s === 1 ? col : d % 2 ? col : lite, [ca, 0, sa], 0.95); }
    }
  });
  for (const [a, b] of [[1, 0], [1, 2]]) for (let i = 0, n = N * 0.03 | 0; i < n; i++) { const t = R(), q = R() * 6.28318, dash = Math.sin(t * 40) > -0.2 ? 0.022 : 0.006; c.add(lerp(X[a], X[b], t), 0.8 + Math.sin(t * Math.PI) * 0.26 + Math.cos(q) * dash, lerp(0.25, -0.12, t) + Math.sin(q) * dash, lead, null, 0.75); }
  while (c.left) { const a = R() * 6.28318, q = Math.sqrt(R()) * 1.5; c.add(Math.cos(a) * q, -0.72, Math.sin(a) * q * 0.55, hex('#c9d0e4'), null, 0.55); }
  return c;
}
function candles() {
  const c = cloud(), up = hex('#0d5c3f'), dn = hex('#e0452c'), ink = hex('#12281f'), n = 17, f = i => 0.34 * Math.sin(i * 0.52 - 1.2) + 0.1 * Math.sin(i * 1.7) + i * 0.052 - 0.46;
  const each = N * 0.86 / n | 0;
  for (let k = 0; k < n; k++) {
    const a = f(k - 1), b = f(k), y = (a + b) / 2, h = Math.max(0.07, Math.abs(b - a)), col = b >= a ? up : dn, x = (k - (n - 1) / 2) * 0.135, wick = h / 2 + 0.07 + 0.05 * Math.abs(Math.sin(k * 5));
    for (let i = 0; i < each; i++) { if (i % 9 === 0) { const [p, m] = onBox(0.014, wick * 2, 0.014); c.add(x + p[0], y + p[1], p[2], ink, m, 0.75); } else { const [p, m] = onBox(0.092, h, 0.16); c.add(x + p[0], y + p[1], p[2], col, m, 0.92); } }
  }
  const m = N * 0.05 | 0, avg = t => (f(t) + f(t - 1) + f(t - 2) + f(t - 3)) / 4;
  for (let i = 0; i < m; i++) { const t = RR(0, n - 1), a = R() * 6.28318; c.add((t - (n - 1) / 2) * 0.135, avg(t) + Math.cos(a) * 0.016, 0.2 + Math.sin(a) * 0.016, ink, null, 0.8); }
  while (c.left) { const g = R() < 0.5, u = RR(-1.25, 1.25), v = RR(-0.5, 0.5); c.add(g ? u : Math.round(u * 5) / 5, -0.92, g ? Math.round(v * 6) / 6 : v, hex('#6fa98b'), null, 0.55); }
  return c;
}
function basketball() {
  const c = cloud(), O = hex('#ee7a24'), K = hex('#2a1710'), r = 0.88;
  while (c.left) {
    const q = onSphere(), [x, y, z] = q, t = 0.024;
    const seam = Math.abs(y) < t || Math.abs(x) < t || Math.abs(Math.hypot(Math.abs(x) - 1.18, y * 0.98) - 0.72) < t;
    if (seam) { c.add(x * r * 0.985, y * r * 0.985, z * r * 0.985, K, q, 1); continue; }
    const p = 1 + 0.008 * Math.sin(x * 70) * Math.sin(y * 70) * Math.sin(z * 70); c.add(x * r * p, y * r * p, z * r * p, O.map(v => v * RR(0.93, 1.05)), q, 1);
  }
  return c;
}
function sea() {
  const c = cloud(), a = hex('#17181c'), b = hex('#8a5a00'), n = Math.sqrt(N) | 0;
  for (let i = 0; i < N; i++) { const x = (i % n) / n, z = (i / n | 0) / n; c.add((x - 0.5) * 9, -0.75, 1.6 - z * 7.5, z > 0.6 ? b : a, null, 0.9); }
  return c;
}

const BEATS = [ // ground, text, where the shape sits, idle turn, spin
  { bg: '#f7bb2d', ink: '#17181c', x: 0.62, sway: 0.34 }, { bg: '#1b2a78', ink: '#ffffff', x: -0.62, sway: 0.2 }, { bg: '#eef1f8', ink: '#121a38', x: 0.62, sway: 0.4 },
  { bg: '#a9e2c0', ink: '#0c241a', x: -0.62, sway: 0.5 }, { bg: '#9ed3f5', ink: '#0d2233', x: 0.62, sway: 0, spin: 0.45 }, { bg: '#f7bb2d', ink: '#17181c', x: 0, sway: 0 }];
const HOLD = [[0, 0.115], [0.215, 0.305], [0.405, 0.495], [0.595, 0.685], [0.785, 0.875], [0.965, 1]];

async function boot() {
  if (reduced.matches) return goFlat('reduced motion is on');
  if (!webgl2()) return goFlat('WebGL 2 is unavailable');
  const [img, dep] = await Promise.all([loadImage('assets/portrait.jpg'), loadImage('assets/portrait-depth.png')]);
  const stage = document.getElementById('stage'), canvas = document.getElementById('gl'), wash = document.getElementById('wash');
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); gl.setClearColor(0, 0);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); goFlat('the graphics context was lost'); });
  const shapes = [portrait(img, dep), sentinel(), ledger(), candles(), basketball(), sea()].map((c, k) => {
    // Shuffle in small groups so morphs flow in ribbons rather than exploding at random.
    const o = Uint32Array.from({ length: N }, (_, i) => i), key = new Float32Array(N); for (let i = 0; i < N; i++) key[i] = c.pos[i * 4 + 1] + c.pos[i * 4] * 0.5 + (R() - 0.5) * 0.5; o.sort((a, b) => key[a] - key[b]);
    const P = new Float32Array(N * 4), C = new Uint8Array(N * 4); o.forEach((s, i) => { for (let q = 0; q < 4; q++) { P[i * 4 + q] = c.pos[s * 4 + q]; C[i * 4 + q] = c.col[s * 4 + q]; } });
    const p = new T.DataTexture(P, SIDE, SIDE, T.RGBAFormat, T.FloatType), q = new T.DataTexture(C, SIDE, SIDE, T.RGBAFormat); p.needsUpdate = q.needsUpdate = true; gl.initTexture(p); gl.initTexture(q); return { p, q };
  });
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 40); cam.position.z = 6;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3));
  const u = {
    pA: { value: null }, pB: { value: null }, cA: { value: null }, cB: { value: null }, mixv: { value: 0 }, intro: { value: 0 }, time: { value: 0 }, px: { value: 1 }, xA: { value: new T.Vector3() }, xB: { value: new T.Vector3() },
    rA: { value: 0 }, rB: { value: 0 }, tilt: { value: 0 }, mouse: { value: new T.Vector3(9, 9, 0) }, wA: { value: 0 }, wB: { value: 0 }, sA: { value: 1 }, sB: { value: 1 }, fade: { value: 0 }
  };
  const mat = new T.ShaderMaterial({
    uniforms: u, alphaToCoverage: true,
    vertexShader: `
    uniform highp sampler2D pA,pB;uniform sampler2D cA,cB;uniform float mixv,intro,time,px,rA,rB,tilt,wA,wB,sA,sB;uniform vec3 mouse,xA,xB;varying vec3 c;
    float h(float n){return fract(sin(n*12.9898)*43758.5453);}
    vec3 turn(vec3 p,float a){float s=sin(a),k=cos(a);return vec3(p.x*k+p.z*s,p.y,p.z*k-p.x*s);}
    vec3 wave(vec3 p,float w){if(w<.5)return p;p.y+=sin(p.x*1.5+time*.9)*.13+sin(p.z*2.1-time*1.2+p.x)*.10+sin((p.x+p.z)*4.2+time*1.7)*.028;float d=length(p.xz-vec2(mouse.x*1.6,.2));p.y+=.28*exp(-d*d*2.4);return p;}
    void main(){
      int i=gl_VertexID;ivec2 t=ivec2(i%${SIDE},i/${SIDE});float r=h(float(i)),r2=h(float(i)+.37),o=float(i)/${N}.;
      vec4 A=texelFetch(pA,t,0),B=texelFetch(pB,t,0),a=texelFetch(cA,t,0),b=texelFetch(cB,t,0);
      vec3 P=turn(wave(A.xyz,wA),rA+a.a*time)*sA+xA,Q=turn(wave(B.xyz,wB),rB+b.a*time)*sB+xB;
      float d=o*.42+r*.16,m=clamp((mixv-d)/.42,0.,1.);m=m*m*(3.-2.*m);
      vec3 p=mix(P,Q,m);float f=sin(m*3.14159);
      p+=f*vec3(sin(p.y*2.6+time*.7+r*1.6),cos(p.x*2.2+time*.6+r2*1.6),sin(p.x*2.+p.y*2.+r*6.283)*1.5)*(.24+.34*r2);
      float I=clamp(intro*1.7-(1.-o)*.45-r*.25,0.,1.);I=1.-pow(1.-I,3.);
      vec3 far=vec3((r-.5)*9.,(r2-.5)*6.,(h(float(i)+.71)-.5)*7.);p=mix(far+vec3(sin(time+r*9.),cos(time+r2*9.),0.)*.2,p,I);
      vec3 e=p-mouse;float q=exp(-dot(e.xy,e.xy)*9.)*(1.-max(wA*(1.-m),wB*m));p+=vec3(normalize(e.xy+1e-4)*.13*(.4+r),.5*r2)*q;
      vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
      gl_PointSize=max(1.,px*mix(A.w*sA,B.w*sB,m)*(1.+f*.5+q*.5)*(6./-v.z)*mix(.7,1.,I));
      c=mix(a.rgb,b.rgb,smoothstep(.15,.85,m));
    }`,
    fragmentShader: `uniform float fade;varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(.82,1.05,d);if(a<.05)discard;gl_FragColor=vec4(c,a*(1.-fade));}`
  });
  const pts = new T.Points(g, mat); pts.frustumCulled = false; scene.add(pts);

  let W = 1, H = 1, wide = true, dpr = Math.min(devicePixelRatio, 2), born = 0;
  const resize = (w, h) => { W = w; H = h; wide = w / h > 1.05; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const degrade = () => { if (dpr > 1) dpr = Math.max(1, dpr - 0.4); else dpr = 0.8; resize(W, H); };
  const frame = ({ p, t, mx, my, moved }) => {
    let i = 0; while (i < 4 && p > HOLD[i + 1][0]) i++; const k = p <= HOLD[i][1] ? 0 : clamp((p - HOLD[i][1]) / (HOLD[i + 1][0] - HOLD[i][1])), A = BEATS[i], B = BEATS[i + 1];
    born = born || t; u.intro.value = window.__noDegrade ? 1 : clamp((t - born) / 2.6);
    u.pA.value = shapes[i].p; u.pB.value = shapes[i + 1].p; u.cA.value = shapes[i].q; u.cB.value = shapes[i + 1].q; u.mixv.value = k; u.time.value = t;
    const vh = 2 * 6 * Math.tan(T.MathUtils.degToRad(15)), vw = vh * W / H, fit = wide ? Math.min(1.12, vw * 0.5 / 2.5) : Math.min(vw / 2.75, vh * 0.5 / 1.9);
    const place = (v, b, last, first) => v.set(last || !wide ? 0 : b.x * vw * 0.355, last ? 0 : wide ? (first ? -0.1 : 0.02) : vh * (first ? 0.235 : 0.2), 0);
    place(u.xA.value, A, i === 5, i === 0); place(u.xB.value, B, i + 1 === 5, false);
    const S = (n) => n === 5 ? 1 : n === 0 ? fit * (wide ? 1.18 : 1.02) : fit; u.sA.value = S(i); u.sB.value = S(i + 1); u.wA.value = 0; u.wB.value = i + 1 === 5 ? 1 : 0;
    const local = (n, q) => { const [a, b] = HOLD[n]; return clamp((p - a) / (b - a), -0.6, 1.6) - 0.5; };
    const rot = (b, n) => (n === 5 ? 0 : b.spin ? t * b.spin : n === 0 ? -0.12 + mx * 0.36 + Math.sin(t * 0.5) * 0.09 + ss(0.02, 0.13, p) * 0.35 : -local(n) * b.sway * 1.6 + mx * 0.22 + (b.x > 0 ? -0.25 : 0.25));
    u.rA.value = rot(A, i); u.rB.value = rot(B, i + 1);
    pts.rotation.x = (i + 1 === 5 ? 1 - k : 1) * (-my * 0.1 + (i === 0 ? 0.16 * k : 0.16));
    moved ? u.mouse.value.set(mx * vw / 2, my * vh / 2, 0) : u.mouse.value.set(99, 99, 0);
    u.px.value = dpr * H / 900 * (small ? 7.6 : 4.5);
    // The next colour opens as a circle from where the next shape is forming.
    const cc = ss(0.12, 0.88, k), ox = wide && i + 1 < 5 ? 50 + B.x * 36 : 50, oy = i + 1 === 5 ? 75 : wide ? 48 : 30;
    stage.style.backgroundColor = A.bg; stage.style.color = k > 0.5 ? B.ink : A.ink;
    wash.style.backgroundColor = B.bg; wash.style.clipPath = `circle(${(cc * 125).toFixed(2)}% at ${ox}% ${oy}%)`;
    gl.render(scene, cam); window.__frames = (window.__frames || 0) + 1;
  };
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  runStage({ track: document.getElementById('track'), stage, frame, resize, degrade });
}
boot().catch(e => { console.error(e); goFlat(e.message); });
