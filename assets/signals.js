// "One day of signals": a single landscape flown from first light to night.
// Markets by day, basketball at sunset, infrastructure after dark.
import * as T from './three.bundle.js';
import { runStage, webgl2, reduced, small, clamp, ss, lerp } from './stage.js';

const root = document.documentElement, V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h);
const AMBER = C('#ffae2b'), UP = C('#3fd0a4'), DOWN = C('#ff6a4d');
let seed = 23; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), RR = (a, b) => a + (b - a) * R();

/* ---------- land ---------- */
const PERM = Uint8Array.from({ length: 65536 }, () => R() * 256);
const vn = (x, z) => {
  const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  const h = (a, b) => PERM[((a & 255) << 8) | (b & 255)] / 255; return lerp(lerp(h(i, j), h(i + 1, j), f), lerp(h(i, j + 1), h(i + 1, j + 1), f), g);
};
const fbm = (x, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vn(x, z); x = x * 2.03 + 17; z = z * 2.03 + 9; a *= 0.5; } return s; };
const ridge = (x, z) => { let s = 0, a = 0.55, w = 1; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(vn(x, z) * 2 - 1); s += a * n * n * w; w = clamp(n * 1.4); x = x * 2.07 + 31; z = z * 2.07 + 13; a *= 0.5; } return s; };
const river = z => 13 * Math.sin(z * 0.021 + 0.4) + 5 * Math.sin(z * 0.05 + 1.7);
const site = (z, side, rx, rz) => ({ x: river(z) + side, z, rx, rz });
const MARKET = site(-122, 24, 27, 11), COURT = site(-238, 27, 25, 16), RACKS = site(-356, 27, 27, 21), SITES = [MARKET, COURT, RACKS], PAD = 0.9;
const pad = (s, x, z) => { const dx = Math.max(0, (x > s.x ? x - s.x - 9 : s.x - x) - s.rx), dz = Math.max(0, Math.abs(z - s.z) - s.rz); return 1 - ss(0, 13, Math.hypot(dx, dz)); };
function ground(x, z) {
  const d = Math.abs(x - river(z)), v = ss(9, 74, d), far = ss(-400, -520, z);
  let open = 0; for (const s of SITES) open = Math.max(open, (1 - ss(s.rx + 12, s.rx + 48, Math.abs(x - s.x - 10))) * ss(-30, -6, z - s.z) * (1 - ss(56, 96, z - s.z)));   // clear sightlines to each stop
  let h = fbm(x * 0.05, z * 0.05) * 3 * ss(3, 18, d) + Math.pow(v, 1.25) * (1 - open * 0.94) * (ridge(x * 0.0125 + 3, z * 0.0125) * 62 + 5) + far * ss(16, 80, d) * 20;
  for (const s of SITES) h = lerp(h, PAD, pad(s, x, z));
  return h - (1 - ss(1.6, 5, d)) * 0.8;
}

/* ---------- shared light ---------- */
const S = { time: { value: 0 }, sun: { value: V(0, 1, 0) }, sunC: { value: C('#fff') }, zen: { value: C('#000') }, hor: { value: C('#000') }, amb: { value: C('#000') }, low: { value: C('#000') }, high: { value: C('#000') }, night: { value: 0 }, haze: { value: 0.006 }, mist: { value: 0 }, snow: { value: 1 }, shT: { value: null }, shM: { value: new T.Matrix4() } };
const COMMON = `uniform float time,night,haze,mist,snow;uniform vec3 sun,sunC,zen,hor,amb,low,high;uniform sampler2D shT;uniform mat4 shM;float SH=1.;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n2(p)*.5+n2(p*2.03+7.)*.25+n2(p*4.1+3.)*.125+n2(p*8.3+1.)*.0625;}
vec3 sky(vec3 d){float s=max(dot(d,sun),0.);vec3 c=mix(hor,zen,pow(smoothstep(0.,.62,max(d.y,0.)),.62));float low_=1.-smoothstep(0.,.35,abs(d.y));return c+sunC*(pow(s,5.)*.16*low_+pow(s,48.)*.3);}
float shade(vec3 w,vec3 n){vec3 q=(shM*vec4(w+n*.12,1.)).xyz*.5+.5;vec2 e=abs(q.xy-.5);float edge=smoothstep(.5,.4,max(e.x,e.y));if(edge<=0.||q.z>1.)return 1.;
  vec2 px=1.3/vec2(textureSize(shT,0));float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=step(q.z-.0009,texture2D(shT,q.xy+vec2(i,j)*px).r);return mix(1.,s/9.,edge);}
vec3 lit(vec3 c,vec3 n){return c*(amb*(.62+.38*n.y)*(.78+.22*SH)+sunC*max(dot(n,sun),0.)*SH);}
vec3 air(vec3 c,vec3 w){vec3 v=w-cameraPosition;float D=length(v);vec3 d=v/D;float f=1.-exp(-pow(D*haze,1.6));f=max(f,mist*exp(-max(w.y,0.)*.13)*smoothstep(12.,130.,D));return mix(c,sky(normalize(vec3(d.x,max(d.y,0.)+.015,d.z))),clamp(f,0.,1.));}`;
const VS = `attribute vec4 tag;uniform float time;varying vec3 W,N,L;varying vec4 I;varying vec2 U;void main(){U=uv;L=position;vec4 p=vec4(position,1.);vec3 n=normal;I=vec4(0.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*(n/vec3(dot(instanceMatrix[0],instanceMatrix[0]),dot(instanceMatrix[1],instanceMatrix[1]),dot(instanceMatrix[2],instanceMatrix[2])));I=tag;
#endif
p=modelMatrix*p;
#ifdef SWAY
p.x+=(sin(time*1.6+p.x*.35+p.z*.22)+.4*sin(time*3.7+p.z))*.13*L.y;
#endif
W=p.xyz;N=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*p;}`;
const mat = (body, uniforms = {}, opts = {}) => new T.ShaderMaterial({ uniforms: { ...S, ...uniforms }, vertexShader: VS, fragmentShader: `${COMMON}\nvarying vec3 W,N,L;varying vec4 I;varying vec2 U;\n${Object.entries(uniforms).map(([k, u]) => `uniform ${u.value?.isColor || u.value?.isVector3 ? 'vec3' : 'float'} ${k};`).join('')}\nvoid main(){vec3 n=normalize(N);SH=shade(W,n);${body}}`, ...opts });
const SHADOW = new T.ShaderMaterial({ uniforms: { grow: { value: 0 } }, side: T.DoubleSide, colorWrite: false, vertexShader: `attribute vec4 tag;uniform float grow;void main(){vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;if(tag.y<1.&&tag.y>grow)p=vec4(0.,-90.,0.,1.);
#endif
gl_Position=projectionMatrix*viewMatrix*modelMatrix*p;}`, fragmentShader: `void main(){gl_FragColor=vec4(1.);}` });
const casts = (...m) => m.forEach(o => o.traverse(q => { if (q.isMesh && !q.material.transparent) q.layers.enable(1); }));
function many(geo, list, material) {           // list: {p, s, r, tag}
  const m = new T.InstancedMesh(geo, material, list.length), o = new T.Object3D(), t = new Float32Array(list.length * 4);
  list.forEach((q, i) => { o.position.set(...q.p); o.scale.set(...q.s); o.rotation.set(0, q.r || 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); t.set(q.tag || [0, 0, 0, 0], i * 4); });
  geo.setAttribute('tag', new T.InstancedBufferAttribute(t, 4)); m.frustumCulled = false; return m;
}

/* ---------- the day ---------- */
// at, zenith, horizon, sun colour, ambient, valley, peaks, sun azimuth, sun height, night, haze, mist, snow
const DAY = [
  [0.00, '#1a2a5e', '#f0946a', '#ffb27a', '#535a86', '#24332f', '#6a5b6e', 0.20, 0.10, 0.30, 0.0046, 0.62, 0.8],
  [0.12, '#26376f', '#f2a07a', '#ffb37a', '#6f6a8a', '#3a4a3c', '#8d6f74', 0.16, 0.12, 0.12, 0.0054, 0.7, 0.7],
  [0.25, '#2f76bd', '#cfe3ea', '#ffedc9', '#7d93ab', '#4f7440', '#a3947c', -0.75, 0.62, 0, 0.0040, 0.12, 1],
  [0.42, '#2d6cb0', '#d8e4e2', '#ffe9bd', '#7c8ea6', '#587540', '#ab9678', -0.45, 0.52, 0, 0.0040, 0.1, 1],
  [0.54, '#46539e', '#ffbe86', '#ffb969', '#6f78a8', '#56693c', '#b98f74', 0.42, 0.25, 0.04, 0.0026, 0.05, 1],
  [0.66, '#2f2f74', '#ff9058', '#ff9446', '#676ca6', '#52663f', '#96706a', 0.44, 0.17, 0.24, 0.0028, 0.07, 0.9],
  [0.72, '#0e1233', '#6d3a5c', '#1a0d10', '#33345a', '#141a24', '#34304c', 0.36, 0.02, 0.8, 0.0052, 0.4, 0.4],
  [0.78, '#04060f', '#15233f', '#8fa8d8', '#1d2944', '#0a1016', '#1c2638', -0.5, 0.42, 1, 0.0052, 0.3, 0.4],
  [0.92, '#03050c', '#101b32', '#8fa8d8', '#182238', '#080d12', '#172031', -0.45, 0.46, 1, 0.0052, 0.3, 0.4],
  [1.00, '#040302', '#0b0906', '#5a5a66', '#12100d', '#060504', '#12100e', -0.42, 0.5, 1, 0.0060, 0.5, 0.2]
].map(k => k.map((v, i) => i > 0 && i < 7 ? C(v) : v));
function setDay(p) {
  let i = 0; while (i < DAY.length - 2 && p > DAY[i + 1][0]) i++; const A = DAY[i], B = DAY[i + 1], k = clamp((p - A[0]) / (B[0] - A[0])), n = j => lerp(A[j], B[j], k);
  ['zen', 'hor', 'sunC', 'amb', 'low', 'high'].forEach((q, j) => S[q].value.copy(A[j + 1]).lerp(B[j + 1], k)); S.sunC.value.multiplyScalar(lerp(1.35, 0.7, n(9)));
  const y = n(8), a = n(7); S.sun.value.set(Math.sin(a), y, -Math.cos(a)).normalize(); if (y > 0.3) S.sun.value.set(Math.sin(a) * 0.8, y, 0.35 - 0.7 * (1 - ss(0.3, 0.45, y))).normalize();
  S.night.value = n(9); S.haze.value = n(10); S.mist.value = n(11); S.snow.value = n(12);
}

function tubeFrom(pts, r, seg = 80, sides = 6) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, sides, false); }
const arc = (a, b, h) => new T.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + h), b);

export function boot() {
  const track = document.getElementById('hero'), stage = document.getElementById('stage'), canvas = document.getElementById('gl');
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let broken = false; gl.debug.onShaderError = (g, prog, v, f) => { broken = true; console.error(g.getShaderInfoLog(v), g.getShaderInfoLog(f)); };
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 0.3, 900);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.remove('live'); window.ScrollTrigger?.refresh(); });

  /* sky */
  const inv = { value: new T.Matrix4() };
  const dome = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { ...S, inv }, depthWrite: false, depthTest: false,
    vertexShader: `uniform mat4 inv;varying vec3 D;void main(){vec4 a=inv*vec4(position.xy,1.,1.);D=a.xyz/a.w-cameraPosition;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `${COMMON}varying vec3 D;void main(){vec3 d=normalize(D),c=sky(d);float s=dot(d,sun);
      float disc=smoothstep(.9991,.9995,s);vec3 body=mix(sunC*2.6+.3,vec3(1.1,1.15,1.25)*(.75+.35*fb(d.xy*46.)),night>.75?1.:0.);
      vec2 q=d.xz/max(d.y+.09,.02);float cl=smoothstep(.44,.78,fb(q*.55+vec2(time*.006,0.))+.16*fb(q*2.2))*smoothstep(.015,.16,d.y)*(1.-smoothstep(.5,.95,d.y));
      vec3 cc=mix(hor*1.04+sunC*.14,zen*.75+hor*.3,smoothstep(.5,.85,fb(q*.55+vec2(time*.006,.12)+sun.xz*.1)));c=mix(c,cc,cl*.72*(1.-night*.72));
      vec2 g=vec2(atan(d.x,-d.z)*88.,asin(clamp(d.y,-1.,1.))*88.),i=floor(g),f=fract(g)-.5;float r=h1(i);vec2 o=vec2(h1(i+3.),h1(i+9.))-.5;
      float st=step(.80,r)*smoothstep(.09,.0,length(f-o*.7))*(.35+.65*sin(time*(1.+r*3.)+r*90.)*.5+.3)*smoothstep(.02,.25,d.y);
      float milky=pow(fb(g*.035+vec2(g.y*.05,0.)),2.)*smoothstep(.5,.0,abs(d.x*.8+d.y*.5-.25));
      c+=(st*vec3(1.1,1.15,1.3)*(.4+r*r)+milky*vec3(.16,.17,.26))*smoothstep(.35,1.,night)*(1.-cl*.6);
      c=mix(c,body,disc*(1.-cl*.5));gl_FragColor=vec4(c,1.);}`
  })); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);

  /* terrain, with contour lines that carry signals once it is dark */
  {
    const W = 330, Z0 = 60, Z1 = -640, nx = small ? 150 : 250, nz = small ? 330 : 560, P = new Float32Array((nx + 1) * (nz + 1) * 3), I = new Uint32Array(nx * nz * 6);
    for (let j = 0, k = 0; j <= nz; j++) { const z = lerp(Z0, Z1, j / nz); for (let i = 0; i <= nx; i++, k += 3) { const u = i / nx * 2 - 1, x = river(z) * 0.8 + 8 + (u * 0.55 + u * u * u * 0.45) * W / 2; P[k] = x; P[k + 1] = ground(x, z); P[k + 2] = z; } }
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.set([a, a + 1, b, a + 1, b + 1, b], k); k += 6; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeVertexNormals();
    const m = new T.Mesh(g, mat(`
      float d=length(W-cameraPosition),rock=smoothstep(.86,.62,n.y),t=fb(W.xz*.35),up=smoothstep(3.,24.,W.y);
      n=normalize(n+vec3(fb(W.xz*1.1)-.47,0.,fb(W.zx*1.1+5.)-.47)*.5*smoothstep(150.,20.,d));
      vec3 c=mix(low*(.72+t*.75),high*(.7+t*.6),clamp(up*.55+rock*.8,0.,1.));
      float sn=smoothstep(25.,33.,W.y+t*16.-8.)*smoothstep(.45,.75,n.y)*snow;c=mix(c,vec3(.93,.95,1.),sn);
      c=lit(c,n);
      float H=W.y/1.6,a=fwidth(H),l=1.-smoothstep(0.,1.5,abs(fract(H-.5)-.5)/max(a,1e-4));l*=smoothstep(.9,.25,a)*smoothstep(1.2,2.6,W.y);
      float run=pow(.5+.5*sin(W.z*.16+W.x*.09-time*1.7+floor(H)*1.9),14.);
      c=mix(c,c*.72,l*.28*(1.-night));c+=l*night*(vec3(.10,.17,.27)+vec3(1.,.55,.13)*run*1.7)*exp(-d*.008);
      gl_FragColor=vec4(air(c,W),1.);`)); m.frustumCulled = false; scene.add(m);
  }
  /* the river, which becomes the thread down the rest of the page */
  {
    const n = 420, P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const z = lerp(58, -600, i / n), x = river(z), w = 3.4 + Math.sin(z * 0.13) * 0.5; P.push(x - w, 0.12, z, x + w, 0.12, z); U.push(0, z, 1, z); if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new T.Mesh(g, mat(`vec3 v=normalize(W-cameraPosition);vec2 q=W.xz*vec2(1.3,.6)+vec2(0.,time*.9);vec3 w=normalize(vec3((fb(q)-.47)*.13,1.,(fb(q+9.)-.47)*.13));
      vec3 r=reflect(v,w);r.y=abs(r.y);float f=.25+.75*pow(1.-max(0.,dot(-v,w)),3.);vec3 c=mix(low*.35*(amb+sunC*.3),sky(r),f);c+=sunC*pow(max(dot(r,sun),0.),220.)*2.;
      float x=abs(U.x-.5+sin(W.z*.35+time*.6)*.02),pulse=pow(.5+.5*sin(W.z*.22+time*2.4),10.);
      c+=amber*(exp(-x*x*2600.)*(1.1+pulse*3.2)+exp(-x*x*60.)*(.10+pulse*.32))*mix(.55,1.,night);
      gl_FragColor=vec4(air(c,W),1.);`, { amber: { value: AMBER } })); m.frustumCulled = false; scene.add(m);
  }
  /* pines */
  {
    const g = new T.ConeGeometry(1, 1, 6, 3); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, k = Math.round(y * 3) % 2 ? 1.18 : 0.95; p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k); } } g.computeVertexNormals();
    const L = [], N = small ? 1300 : 5200;
    for (let k = 0; L.length < N && k < N * 14; k++) {
      const z = RR(40, -540), side = R() < 0.5 ? -1 : 1, x = river(z) + side * (7 + Math.pow(R(), 1.5) * 80), y = ground(x, z);
      if (y < 0.7 || y > 19 || fbm(x * 0.06 + 40, z * 0.06) < 0.43 || SITES.some(s => pad(s, x, z) > 0.02 || (Math.abs(x - s.x) < s.rx + 6 && z > s.z && z < s.z + 58))) continue;
      const h = RR(1.7, 4.4); L.push({ p: [x, y - 0.2, z], s: [h * 0.26, h, h * 0.26], r: R() * 6, tag: [R(), 0, 0, 0] });
    }
    const pines = many(g, L, mat(`vec3 c=low*mix(.42,.85,I.x)*(.55+L.y*.75);c=mix(c,vec3(.9,.93,1.)*.8,snow*smoothstep(13.,19.,W.y)*smoothstep(.2,.8,n.y));gl_FragColor=vec4(air(lit(c,n),W),1.);`)); casts(pines); scene.add(pines);
  }
  /* meadow: tufts and wildflowers where the camera passes close to the ground */
  {
    const B = []; for (let b = 0; b < 4; b++) { const a = b * 1.7, x = Math.cos(a) * 0.35, z = Math.sin(a) * 0.35, dx = Math.sin(a) * 0.13, dz = -Math.cos(a) * 0.13, h = 0.7 + (b % 3) * 0.15; B.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 2.1, h, z * 2.1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array(B.length / 3 * 2).fill(0), 2));
    const L = [], N = small ? 7000 : 30000;
    for (let k = 0; L.length < N && k < N * 6; k++) {
      const s = SITES[k % 3], x = s.x + RR(-46, 46), z = s.z + s.rz + Math.pow(R(), 0.8) * 52 - 1; if (Math.abs(x - river(z)) < 4.6 || pad(s, x, z) > 0.999 || fbm(x * 0.09, z * 0.09) < 0.26 + R() * 0.2) continue;
      const h = RR(0.5, 1.25); L.push({ p: [x, ground(x, z) - 0.05, z], s: [h, h, h], r: R() * 6, tag: [R(), 0, R(), 0] });
    }
    scene.add(many(g, L, mat(`vec3 c=low*mix(.75,1.5,L.y)*(.8+I.z*.5);vec3 fl=I.z>.6?vec3(1.,.72,.2):I.z>.3?vec3(.96,.94,.9):vec3(.95,.82,.55);c=mix(c,fl,step(.965,I.x)*smoothstep(.5,.7,L.y)*(1.-night*.8)*.8);n=vec3(0.,1.,0.);gl_FragColor=vec4(air(lit(c,n),W),1.);`, {}, { side: T.DoubleSide, defines: { SWAY: '' } })));
  }
  const birds = new T.InstancedMesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.3, -1.3, 0, 0.25, 0, 0, 0.3, 0, 0, -0.35, 1.3, 0, 0.25], 3)), new T.ShaderMaterial({ uniforms: S, side: T.DoubleSide,
    vertexShader: `uniform float time;varying vec3 W;void main(){vec3 q=position;float id=instanceMatrix[3].x*3.;q.y=abs(q.x)*(.15+.55*sin(time*6.+id));vec4 p=modelMatrix*instanceMatrix*vec4(q,1.);W=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`, fragmentShader: `${COMMON}varying vec3 W;void main(){gl_FragColor=vec4(air(mix(vec3(.10,.10,.13),amb,.25),W),1.);}` }), 17);
  { const o = new T.Object3D(); for (let i = 0; i < 17; i++) { const k = Math.ceil(i / 2), sd = i % 2 ? 1 : -1; o.position.set(sd * k * 1.9 + R() * 0.7, R() * 0.8, k * 1.7 + R() * 0.6); o.scale.setScalar(RR(0.55, 0.75)); o.updateMatrix(); birds.setMatrixAt(i, o.matrix); } birds.frustumCulled = false; scene.add(birds); }
  let flies; {
    const n = small ? 220 : 700, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const z = RR(-225, -400), x = river(z) + RR(-14, 48); P.set([x, Math.max(ground(x, z), 0) + RR(0.6, 5), z], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3));
    flies = new T.Points(g, new T.ShaderMaterial({ uniforms: { ...S, px: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `uniform float time,px,night;varying float a;void main(){vec3 q=position;float i=q.x*7.+q.z*3.;q+=vec3(sin(time*.5+i),sin(time*.8+i*2.)*.5,cos(time*.4+i))*1.2;a=pow(.5+.5*sin(time*1.3+i*5.),3.)*smoothstep(.3,.8,night);vec4 v=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(px*.34/-v.z,1.5,14.);}`,
      fragmentShader: `varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.74,.28)*1.6*a*smoothstep(.5,.0,d),1.);}` })); flies.frustumCulled = false; scene.add(flies);
  }
  const box = () => new T.BoxGeometry(1, 1, 1), grow = { value: 0 };
  const slab = (s, col, w = s.rx * 2, d = s.rz * 2) => { const m = new T.Mesh(box(), mat(`vec3 c=tone;vec2 g=abs(fract(W.xz/2.5)-.5);c*=1.-.14*smoothstep(.47,.495,max(g.x,g.y));gl_FragColor=vec4(air(lit(c,n),W),1.);`, { tone: { value: C(col) } })); m.position.set(s.x, PAD - 0.05, s.z); m.scale.set(w, 0.5, d); return m; };

  /* markets: a candlestick chart the size of a hillside */
  const market = new T.Group(); scene.add(market);
  const K = 24, price = k => 8.2 + 3.7 * Math.sin(k * 0.42 - 0.9) + 1.3 * Math.sin(k * 1.35) + k * 0.2, avg = k => (price(k) + price(k - 1) + price(k - 2) + price(k - 3)) / 4, X = k => MARKET.x - 23 + k * 2;
  const scan = { value: 0 }; let ribbon, dogs;
  {
    market.add(slab(MARKET, '#8d8a80')); const bodies = [], wicks = [], vol = [];
    for (let k = 0; k < K; k++) { const a = price(k - 1), b = price(k), h = Math.max(0.5, Math.abs(b - a)), y = Math.min(a, b), u = b >= a ? 1 : 0, w = 1 + 0.8 * Math.abs(Math.sin(k * 5)); bodies.push({ p: [X(k), y + h / 2, MARKET.z], s: [1.35, h, 1.35], tag: [u, k / K, 0, 0] }); wicks.push({ p: [X(k), y + h / 2, MARKET.z], s: [0.16, h + w * 2, 0.16], tag: [u, k / K, 0, 0] }); const v = 0.5 + 2.2 * Math.abs(Math.sin(k * 2.3) * Math.cos(k * 0.7)); vol.push({ p: [X(k), PAD + v / 2 + 0.2, MARKET.z + 6], s: [1.35, v, 1.35], tag: [u, k / K, 1, 0] }); }
    const cm = mat(`if(I.y>grow)discard;vec3 q=abs(L)*2.;float e=max(max(min(q.x,q.y),min(q.y,q.z)),min(q.x,q.z)),edge=smoothstep(.9,.97,e);vec3 c=mix(dn,up,I.x);c=mix(c,vec3(.62,.66,.66),I.z*.62);
      float hit=exp(-pow((W.x-scan)*.55,2.));vec3 o=lit(c,n)*.95+c*(.10+night*.4);o+=pow(1.-abs(dot(n,normalize(cameraPosition-W))),3.)*hor*.4;o=mix(o,o*1.35+.06,edge);o+=c*hit*(.5+edge)*(1.-I.z);gl_FragColor=vec4(air(o,W),1.);`, { up: { value: UP }, dn: { value: DOWN }, scan, grow });
    market.add(many(box(), bodies, cm), many(box(), wicks, cm), many(box(), vol, cm));
    ribbon = new T.CatmullRomCurve3(Array.from({ length: K }, (_, k) => V(X(k), avg(k), MARKET.z + 1.6)));
    market.add(new T.Mesh(new T.TubeGeometry(ribbon, 200, 0.13, 8), mat(`if(U.x>grow)discard;float p=pow(.5+.5*sin(U.x*42.-time*3.),12.);gl_FragColor=vec4(air(amber*(1.05+p*1.8),W),1.);`, { amber: { value: AMBER }, grow })));
    const orb = (r, col) => new T.Mesh(new T.SphereGeometry(r, 32, 20), mat(`float f=pow(1.-max(0.,min(1.,dot(n,normalize(cameraPosition-W)))),2.);float b=smoothstep(.08,.03,abs(L.y/${r.toFixed(2)}-.0));gl_FragColor=vec4(air(tone*(.75+f*1.3+b*.8),W),1.);`, { tone: { value: C(col) } }));
    dogs = [orb(0.75, '#ffb63d'), orb(1.25, '#eef3ff')]; const link = new T.Line(new T.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), new T.LineBasicMaterial({ color: '#ffe2ab', transparent: true, opacity: 0.8 })); link.frustumCulled = false; dogs.push(link); market.add(...dogs);
    // price levels
    for (let i = 0; i < 5; i++) { const l = new T.Mesh(box(), mat(`gl_FragColor=vec4(air(mix(vec3(.95),hor,.3),W),.34*step(fract(W.x*.5),.55));`, {}, { transparent: true, depthWrite: false })); l.position.set(MARKET.x, 4 + i * 3, MARKET.z - 1.4); l.scale.set(50, 0.05, 0.05); market.add(l); }
  }

  casts(market);

  /* basketball: a full court with a shot chart under the floodlights */
  const court = new T.Group(); scene.add(court); const Q = 1.42, shots = []; let ball;
  {
    court.add(slab(COURT, '#4a3a3a', 47, 30));
    const floor = new T.Mesh(new T.PlaneGeometry(28.65 * Q, 15.24 * Q).rotateX(-Math.PI / 2), mat(`
      vec2 p=L.xz/${Q};vec2 a=vec2(14.325-abs(p.x),p.y);float w=.045;float e=0.;
      #define LN(d) e=max(e,1.-smoothstep(w,w+max(fwidth(d),.012),abs(d)));
      vec2 b=abs(p)-vec2(14.27,7.57);LN(max(b.x,b.y)) if(abs(p.y)<7.6){LN(p.x)} float cc=length(p);LN(cc-1.83) LN(cc-.6)
      vec2 hoop=a-vec2(1.575,0.);float r=length(hoop);if(a.x>4.27){LN(r-7.24)}if(a.x<=4.27){LN(abs(a.y)-6.7)}
      vec2 k=abs(vec2(a.x-2.9,a.y))-vec2(2.9,2.44);LN(max(k.x,k.y)) float ft=length(a-vec2(5.8,0.));LN(ft-1.83) if(a.x>1.575){LN(r-1.22)}
      float plank=h1(vec2(floor(p.y*5.),floor(p.x*.42+h1(vec2(floor(p.y*5.),2.))*4.)));vec3 c=mix(vec3(.66,.40,.20),vec3(.80,.53,.29),plank);c*=.93+.07*step(.04,fract(p.y*5.));
      float key=step(max(k.x,k.y),0.);c=mix(c,vec3(.50,.17,.10),key*.82);c=mix(c,vec3(.50,.17,.10),step(cc,1.83)*.82);
      vec2 g=vec2(1.,1.732)*.62,h=g*.5,A=mod(p,g)-h,B=mod(p-h,g)-h,G=dot(A,A)<dot(B,B)?A:B,id=p-G;vec2 ia=vec2(14.325-abs(id.x),id.y);float ir=length(ia-vec2(1.575,0.));
      float heat=(exp(-pow((ir-7.7)*.95,2.))*.75+exp(-ir*ir*.32)*1.1)*smoothstep(.15,.7,n2(id*1.7))*step(ia.x,11.);float hd=max(abs(G.x),dot(abs(G),vec2(.5,.866)));
      float cell=(1.-smoothstep(.27*heat+.05,.27*heat+.08,hd))*step(.10,heat);c=mix(c,mix(vec3(1.,.76,.25),vec3(1.,.28,.12),smoothstep(.3,.9,heat)),cell*.88);
      c=mix(c,vec3(.97),e*.95);vec3 o=lit(c,n);float lamp=smoothstep(.0,.6,night)+.22;o+=c*lamp*.75;vec3 v=normalize(cameraPosition-W);o+=sky(reflect(-v,n))*pow(1.-max(0.,v.y),4.)*.32;
      gl_FragColor=vec4(air(o,W),1.);`)); floor.position.set(COURT.x, PAD + 0.23, COURT.z); court.add(floor);
    const metal = (hex, em = 0) => mat(`gl_FragColor=vec4(air(lit(tone,n)+tone*em,W),1.);`, { tone: { value: C(hex) }, em: { value: em } });
    for (const s of [-1, 1]) {
      const bx = COURT.x + s * (14.325 - 1.22) * Q, rx = COURT.x + s * (14.325 - 1.575) * Q, y = PAD + 0.2, add = (g, m, x, yy, z, rot) => { const q = new T.Mesh(g, m); q.position.set(x, yy, z); if (rot) q.rotation.x = rot; court.add(q); };
      add(new T.CylinderGeometry(0.16, 0.2, 5.3, 10), metal('#2d313b'), COURT.x + s * 15.6 * Q, y + 2.6, COURT.z); add(new T.BoxGeometry(2.6, 0.22, 0.22), metal('#2d313b'), COURT.x + s * 14.5 * Q, y + 5.1, COURT.z);
      add(new T.BoxGeometry(0.12, 1.07 * Q, 1.83 * Q), mat(`vec2 q=abs(vec2(L.z/${(1.83 * Q).toFixed(3)},L.y/${(1.07 * Q).toFixed(3)}));vec2 i=abs(vec2(L.z/${(1.83 * Q).toFixed(3)},L.y/${(1.07 * Q).toFixed(3)}+.18));float f=step(.46,max(q.x,q.y));float r=step(max(i.x-.17,i.y-.21),0.)*(1.-step(max(i.x-.14,i.y-.17),0.));gl_FragColor=vec4(air(mix(vec3(.86,.92,.96)*(amb+sunC*.45+.22),vec3(.95,.26,.14),max(f*.0,r))+f*.18,W),mix(.62,1.,max(f,r)));`, {}, { transparent: true }), bx, y + 3.35 * Q, COURT.z);
      add(new T.TorusGeometry(0.24 * Q, 0.035, 8, 32), metal('#ff5a26', 0.55), rx, y + 3.05 * Q, COURT.z, Math.PI / 2);
      add(new T.CylinderGeometry(0.24 * Q, 0.14 * Q, 0.6, 12, 4, true), mat(`float a=atan(L.z,L.x)*1.91;vec2 g=abs(fract(vec2(a+L.y*3.3,a-L.y*3.3))-.5);if(max(g.x,g.y)<.41)discard;gl_FragColor=vec4(air(vec3(.95)*(amb+sunC*.6+.2),W),1.);`, {}, { side: T.DoubleSide }), rx, y + 3.05 * Q - 0.3, COURT.z);
    }
    for (const sx of [-11, 23]) { const x = COURT.x + sx, z = COURT.z - 13.5, p = new T.Mesh(new T.CylinderGeometry(0.14, 0.2, 13, 8), metal('#30343f')); p.position.set(x, 7, z); court.add(p); const L = []; for (let i = 0; i < 8; i++) L.push({ p: [x + (i % 4 - 1.5) * 0.85, 13.2 + (i / 4 | 0) * 0.8, z], s: [0.68, 0.62, 0.3] }); court.add(many(box(), L, mat(`gl_FragColor=vec4(air(vec3(1.,.9,.7)*(.7+smoothstep(0.,.35,night)*1.2),W),1.);`))); }
    [[-3, 5.5], [2.2, -5.2], [5.2, 4.6], [7, -1.4], [-6.5, -5.9], [10.6, 6.6], [4.7, 0.6]].forEach(([x, z], i) => {
      const s = i === 4 ? -1 : 1, a = V(COURT.x + x * Q, PAD + 2.8, COURT.z + z * Q), b = V(COURT.x + s * (14.325 - 1.575) * Q, PAD + 0.2 + 3.05 * Q, COURT.z), c = arc(a, b, 7 + a.distanceTo(b) * 0.24); shots.push(c);
      court.add(new T.Mesh(new T.TubeGeometry(c, 60, 0.045, 5), mat(`float k=fract(time*.42/7.-${(i / 7).toFixed(4)})*7.;float on=step(k,1.)*step(U.x,k)+step(1.,k)*exp(-(k-1.)*.55);gl_FragColor=vec4(air(vec3(1.,.72,.26)*1.6,W),.10+.85*on);`, {}, { transparent: true, depthWrite: false })));
    });
    ball = new T.Mesh(new T.SphereGeometry(0.46, 32, 24), mat(`vec3 q=L/.46;float s=min(min(abs(q.x),abs(q.y)),abs(length(vec2(abs(q.x)-1.18,q.y))-.72));vec3 c=mix(vec3(.12,.05,.03),vec3(.93,.42,.10),smoothstep(.03,.06,s));gl_FragColor=vec4(air(lit(c,n)+c*.35,W),1.);`)); court.add(ball);
  }

  casts(court); court.children.forEach(m => { if (m.geometry.type === 'PlaneGeometry') m.layers.disable(1); });

  /* infrastructure: racks after dark, with three replicas out front */
  const racks = new T.Group(); scene.add(racks); const NODES = [], state = { leader: 1, dead: -1, t: 0, flash: 0 }, packets = [], links = [];
  {
    racks.add(slab(RACKS, '#20262f')); const L = [];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 12; i++) { if (R() < 0.05) continue; const h = 3.2 + j * 0.9 + R() * 3.4; L.push({ p: [RACKS.x - 24.2 + i * 4.4, PAD + h / 2, RACKS.z + 2 - j * 4.6], s: [2.9, h, 2.3], tag: [R(), h, 0, 0] }); }
    const led = `vec3 q=abs(L)*2.;vec3 c=vec3(.045,.055,.07);vec3 o=lit(c*2.2,n);float side=step(.5,abs(n.x)+abs(n.z));vec2 f=vec2(abs(n.z)>.5?L.x:L.z,L.y)+.5;`;
    racks.add(many(box(), L, mat(`${led}vec2 g=f*vec2(9.,I.y*2.6),i=floor(g),u=fract(g);float r=h1(i+I.x*71.),bl=step(.42,h1(i+floor(time*(1.+r*5.)+r*20.)+I.x*9.));
      float dotL=smoothstep(.30,.16,length((u-.5)*vec2(1.,.8)))*step(.35,r)*step(.08,f.x)*step(f.x,.92);vec3 lc=mix(vec3(.22,.62,1.),vec3(.25,1.,.68),step(.72,r));lc=mix(lc,vec3(1.,.62,.16),step(.93,r));
      o+=side*lc*dotL*bl*(.25+night*1.15);o*=1.-side*.4*smoothstep(.86,.97,u.y);o+=vec3(.10,.2,.36)*night*step(.93,max(q.x*q.y,q.z*q.y))*.9;gl_FragColor=vec4(air(o,W),1.);`)));
    [-14, 0, 14].forEach((dx, i) => {
      const u = { lead: { value: 0 }, dead: { value: 0 }, head: { value: 400 }, id: { value: i } }, m = new T.Mesh(box(), mat(`${led}vec3 on=mix(vec3(.24,.62,1.),vec3(1.,.62,.14),lead);on=mix(on,vec3(1.,.12,.06),dead);float C=3.,R_=20.,front=step(.5,abs(n.z));vec2 g=vec2((f.x-.08)/.84*C,(f.y-.05)/.9*R_),ci=floor(g),cu=fract(g);float base=floor(head/C),ix=(base-ci.y)*C+ci.x,age=head-ix;
        float cell=step(.03,cu.x)*step(cu.x,mix(.45,.97,h1(vec2(ix*.31,3.))))*step(.26,cu.y)*step(cu.y,.74)*step(.08,f.x)*step(f.x,.92)*step(.05,f.y)*step(f.y,.95),rec=h1(vec2(ix*.137,ix*.071)),has=step(0.,age);
        float glow=has*(.16+.62*rec*rec+2.6*exp(-age*.55));o*=1.-side*.55*step(.86,fract((f.y-.05)/.9*R_));o+=side*(1.-front)*on*.10*step(.5,fract(f.y*60.))*step(.12,f.x)*step(f.x,.88);float led=smoothstep(.022,.012,length(vec2(f.x-.955,(fract((f.y-.05)/.9*R_)-.5)*.09)))*step(.3,h1(vec2(floor(time*5.+ci.y*3.),ci.y+id)));o+=front*mix(vec3(.3,1.,.6),on,.4)*led*1.3*(1.-dead);
        o+=front*on*cell*(glow+.03)*mix(1.,.3+.25*step(.6,h1(vec2(floor(time*14.),ci.y))),dead);float rim=step(.955,max(max(min(q.x,q.y),min(q.y,q.z)),min(q.x,q.z)));o+=on*rim*(1.1+lead*1.6)*(1.-dead*.6);gl_FragColor=vec4(air(o,W),1.);`, u));
      m.scale.set(6, 12, 4.4); m.position.set(RACKS.x + dx, PAD + 6.2, RACKS.z + 12); racks.add(m); NODES.push({ u, top: V(RACKS.x + dx, PAD + 12.4, RACKS.z + 12) });
    });
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) { const c = arc(NODES[a].top, NODES[b].top, a + b === 2 ? 7.5 : 4.2), u = { on: { value: 0 }, dir: { value: 1 } }; racks.add(new T.Mesh(new T.TubeGeometry(c, 60, 0.07, 6), mat(`float x=dir>0.?U.x:1.-U.x;float p=pow(.5+.5*sin(x*26.-time*7.),10.);gl_FragColor=vec4(air(vec3(1.,.64,.18)*(.6+p*3.2),W),on);`, u, { transparent: true, depthWrite: false }))); links.push({ a, b, u }); }
  }
  casts(racks);
  const btn = document.getElementById('kill'), say = document.getElementById('kill-say');
  btn?.addEventListener('click', () => { if (state.dead >= 0) return; state.dead = state.leader; state.t = 0; btn.disabled = true; say.textContent = `Node ${state.dead + 1} is down. Electing a new leader.`; });
  let log = 420;
  const cluster = dt => {
    if (state.dead >= 0) { const was = state.t; state.t += dt; if (was < 1.3 && state.t >= 1.3) { state.leader = (state.dead + 1) % 3; say.textContent = `Node ${state.leader + 1} took over. No data lost.`; } if (state.t > 5.5) { say.textContent = `Node ${state.dead + 1} is back and catching up on what it missed.`; state.dead = -1; btn.disabled = false; } }
    const live = !(state.dead >= 0 && state.t < 1.3);
    NODES.forEach((n, i) => { const a = 1 - Math.exp(-dt * 9); n.u.lead.value += ((live && i === state.leader ? 1 : 0) - n.u.lead.value) * a; n.u.dead.value += ((i === state.dead ? 1 : 0) - n.u.dead.value) * a; });
    log += live ? dt * 5 : 0; NODES.forEach((n, i) => { const want = i === state.leader ? log : log - 1 - i; if (i !== state.dead) n.u.head.value = Math.max(n.u.head.value, Math.min(want, n.u.head.value + dt * 14)); });   // a returning node catches up
    links.forEach(l => { const on = live && (l.a === state.leader || l.b === state.leader) && l.a !== state.dead && l.b !== state.dead; l.u.on.value += ((on ? 1 : 0) - l.u.on.value) * (1 - Math.exp(-dt * 8)); l.u.dir.value = l.a === state.leader ? 1 : -1; });
  };

  /* post */
  const fx = new T.EffectComposer(gl, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: small ? 2 : 4 })), bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.35, 0.6, 0.95);
  const grade = new T.ShaderPass({ uniforms: { tDiffuse: { value: null }, out_: { value: 0 }, page: { value: C('#050302') } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float out_;uniform vec3 page;varying vec2 u;void main(){vec3 c=texture2D(tDiffuse,u).rgb;c=c/(1.+max(max(c.r,max(c.g,c.b))-.8,0.)*.55);vec2 d=u-.5;c*=1.-dot(d,d)*.5;c=mix(c,page,out_*smoothstep(1.25-out_*.5,.0,u.y));gl_FragColor=vec4(c,1.);}` });
  [new T.RenderPass(scene, cam), bloom, grade, new T.OutputPass()].forEach(p => fx.addPass(p));

  let W = 1, H = 1, wide = true, dpr = Math.min(devicePixelRatio, small ? 1.4 : 1.6);
  const resize = (w, h) => { W = w; H = h; wide = w > 900; gl.setPixelRatio(dpr); gl.setSize(w, h, false); fx.setPixelRatio(dpr); fx.setSize(w, h); cam.aspect = w / h; cam.fov = w / h > 1.05 ? 50 : 62; };
  const degrade = () => { if (dpr > 1) dpr = Math.max(1, dpr - 0.3); else if (bloom.enabled) bloom.enabled = false; else dpr = Math.max(0.6, dpr - 0.2); resize(W, H); };

  /* one shadow map that travels with the camera */
  const SR = small ? 1024 : 2048, sRT = new T.WebGLRenderTarget(SR, SR, { depthTexture: new T.DepthTexture(SR, SR, T.UnsignedIntType) }), sCam = new T.OrthographicCamera(-66, 66, 66, -66, 1, 420), aim = V(0, 0, 0), dir = V(0, 0, 0);
  sCam.layers.set(1); S.shT.value = sRT.depthTexture;
  const shadows = () => {
    cam.getWorldDirection(dir); dir.y = 0; dir.normalize(); aim.copy(cam.position).addScaledVector(dir, 56); aim.y = 3; const q = 132 / SR * 8; aim.x = Math.round(aim.x / q) * q; aim.z = Math.round(aim.z / q) * q;
    sCam.position.copy(aim).addScaledVector(S.sun.value, 210); sCam.lookAt(aim); sCam.updateMatrixWorld(); S.shM.value.multiplyMatrices(sCam.projectionMatrix, sCam.matrixWorldInverse); SHADOW.uniforms.grow.value = grow.value;
    scene.overrideMaterial = SHADOW; gl.setRenderTarget(sRT); gl.clear(); gl.render(scene, sCam); scene.overrideMaterial = null; gl.setRenderTarget(null);
  };
  gl.compile(scene, cam);   // everything is still visible here, so no stop stutters on arrival

  /* flight plan: hold, travel, hold */
  const back = () => (W / H > 1.35 ? 1 : W / H > 1.05 ? 1.2 : 1.48);
  const plan = () => { const b = back(), at = (s, y, dz, dx, ty) => [V(s.x + dx, y * (0.75 + b * 0.25), s.z + dz * b), V(s.x, ty, s.z)]; return [
    [0.00, V(river(30) + 1, 10.5, 34), V(river(-70) + 2, 11, -70)], [0.12, V(river(10), 8.5, 12), V(river(-90) + 5, 9.5, -90)],
    [0.25, ...at(MARKET, 11.5, 60, -8, 9)], [0.41, ...at(MARKET, 7, 60, 3, 9.4)],
    [0.53, ...at(COURT, 17, 53, -10, 5.5)], [0.66, ...at(COURT, 12, 55, 4, 5.8)],
    [0.77, ...at(RACKS, 14.5, 63, -8, 8.4)], [0.91, ...at(RACKS, 7.5, 58, 4, 9.4)],
    [1.00, V(river(-390), 44, -322), V(river(-390), 8, -520)]]; };
  const pos = V(0, 0, 0), look = V(0, 0, 0), stops = [...document.querySelectorAll('[data-go]')];
  const go = v => { const r = track.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + v * (r.height - innerHeight), behavior: 'smooth' }); };
  stops.forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));

  let lastStop = -1, born = 0;
  const frame = ({ p, t, dt, mx, my }) => {
    const F = plan(); let i = 0; while (i < F.length - 2 && p > F[i + 1][0]) i++; const [a, pa, la] = F[i], [b, pb, lb] = F[i + 1], k = clamp((p - a) / (b - a)), travel = i % 2 === 1, e = travel ? k * k * (3 - 2 * k) : k;
    pos.lerpVectors(pa, pb, e); look.lerpVectors(la, lb, e);
    if (travel && i < 7) { const s = Math.sin(e * Math.PI); pos.y += s * 7; pos.x = lerp(pos.x, river(pos.z), s * 0.8); look.y += s * 1.5; }
    pos.y = Math.max(pos.y, ground(pos.x, pos.z) + 5); pos.x += mx * 1.6; pos.y += my * 0.7 + Math.sin(t * 0.4) * 0.12;
    cam.position.copy(pos); cam.up.set(travel ? Math.sin(e * Math.PI) * (i === 3 ? -0.09 : 0.07) : 0, 1, 0).normalize(); cam.lookAt(look);
    const at = ss(0.13, 0.24, p) * (1 - ss(0.91, 0.97, p)); cam.setViewOffset(W, H, wide ? -W * 0.19 * at : 0, wide ? 0 : H * 0.2 * at, W, H); cam.updateMatrixWorld();
    inv.value.copy(cam.projectionMatrix).invert().premultiply(cam.matrixWorld);
    setDay(p); S.time.value = t;
    market.visible = p < 0.52; court.visible = p > 0.36 && p < 0.77; racks.visible = p > 0.6;
    grow.value = ss(0.13, 0.27, p) * 1.05; const u = (t * 0.045) % 1, q = ribbon.getPointAt(u); scan.value = q.x;
    const show = grow.value > u; dogs[0].position.copy(q).add(V(0, 0, 0.9)); dogs[1].position.set(lerp(q.x, MARKET.x, 0.45), 20 + Math.sin(t * 0.8) * 0.5, MARKET.z + 2.5); dogs.forEach(d => { d.visible = show; });
    { const v = dogs[2].geometry.attributes.position; v.setXYZ(0, ...dogs[0].position); v.setXYZ(1, ...dogs[1].position); v.needsUpdate = true; }
    if (court.visible) { const f = (t * 0.42) % 7, n = f | 0, w = f - n; shots[n].getPoint(Math.min(1, w), ball.position); ball.rotation.set(t * -5, 0.4, 0); }
    if (racks.visible) cluster(dt);
    bloom.strength = lerp(0.2, 0.55, S.night.value); bloom.threshold = lerp(1.05, 0.8, S.night.value); grade.uniforms.out_.value = ss(0.93, 1, p);
    root.classList.toggle('cruise', p > 0.12 && p < 0.97); root.classList.toggle('landed', p > 0.985);
    const now = p < 0.17 ? 0 : p < 0.47 ? 1 : p < 0.7 ? 2 : p < 0.94 ? 3 : 4; if (now !== lastStop) { lastStop = now; stops.forEach((s, j) => s.setAttribute('aria-current', j + 1 === now ? 'true' : 'false')); }
    birds.visible = p < 0.7; birds.position.set(river(pos.z - 70) + 20 + Math.sin(t * 0.11) * 26, pos.y + 13 + Math.sin(t * 0.3) * 1.5, pos.z - 74 + Math.cos(t * 0.11) * 16); birds.rotation.y = -Math.cos(t * 0.11) * 0.7; flies.visible = S.night.value > 0.3 && p < 0.985; flies.material.uniforms.px.value = H * dpr;
    shadows(); fx.render(dt); window.__frames = (window.__frames || 0) + 1;
  };
  resize(stage.clientWidth, stage.clientHeight); frame({ p: 0.84, t: 1, dt: 0.016, mx: 0, my: 0 }); frame({ p: 0, t: 1, dt: 0.016, mx: 0, my: 0 }); if (broken) throw new Error('A shader failed to compile');
  runStage({ track, stage, frame, resize, degrade });
}
if (root.classList.contains('live')) { try { if (!webgl2() || reduced.matches) throw new Error('3D is unavailable'); boot(); } catch (e) { console.error(e); root.classList.remove('live'); window.ScrollTrigger?.refresh(); } }
