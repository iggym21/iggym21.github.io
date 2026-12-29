import * as T from '../../assets/three.bundle.js';
import { icosphere, cerebrum, cerebellum } from './brain.js';
import { FOLDS } from './folds.js';
import { runStage, loadImage, pixels, webgl2, goFlat, reduced, small, clamp, ss, lerp } from '../../assets/stage.js';
import { drawPanel, PANELS } from './panels.js';

const GOLD = new T.Color('#ffc566'), ICE = new T.Color('#8fe3ff'), EMBER = new T.Color('#ff7a4d'), DEEP = new T.Color('#04100f');
// Pixel landmarks measured on the photo (1500 x 1000): centre of the cranium and its half width.
const PH = { w: 1500, h: 1000, x: 759, y: 316, half: 128 };
let seed = 11; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), RR = (a, b) => a + (b - a) * R();

const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.55+n3(p*2.1)*.28+n3(p*4.3)*.17;}`;

/* ---------- geometry ---------- */
function brainGeometry() {
  const F = Uint8Array.from(atob(FOLDS), c => c.charCodeAt(0)), pos = [], fold = [], idx = [];
  const { v, f } = icosphere(6);
  for (const m of [1, -1]) {
    const o = pos.length / 3;
    v.forEach((q, i) => { const h = F[i] / 255, c = cerebrum(q, h); pos.push(c[0] * m, c[1], c[2]); fold.push(h); });
    for (const [a, b, c] of f) m > 0 ? idx.push(a + o, b + o, c + o) : idx.push(a + o, c + o, b + o);
  }
  const s = icosphere(5), o = pos.length / 3;
  for (const q of s.v) { const c = cerebellum(q); pos.push(...c.p); fold.push(c.fold); }
  for (const [a, b, c] of s.f) idx.push(a + o, b + o, c + o);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('fold', new T.Float32BufferAttribute(fold, 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Every neuron, branch and axon is merged into one buffer, so the whole forest is one draw call.
function neuronForest(path, count, sides) {
  const P = [], N = [], A = [], H = [], I = [], somas = [];
  const up = new T.Vector3(), n = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
  const tube = (pts, r0, r1, a0, a1, phase) => {
    const base = P.length / 3;
    pts.forEach((p, i) => {
      const k = i / (pts.length - 1);
      d.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
      up.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0); n.crossVectors(d, up).normalize(); b.crossVectors(d, n);
      const r = lerp(r0, r1, Math.pow(k, 0.6)) * (1 + 0.25 * Math.sin(i * 2.4 + phase * 20));
      for (let j = 0; j < sides; j++) {
        const t = j / sides * Math.PI * 2, x = Math.cos(t), y = Math.sin(t);
        const nx = n.x * x + b.x * y, ny = n.y * x + b.y * y, nz = n.z * x + b.z * y;
        P.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); N.push(nx, ny, nz); A.push(lerp(a0, a1, k)); H.push(phase);
      }
      if (i) for (let j = 0; j < sides; j++) {
        const q = base + i * sides, w = q - sides, j1 = (j + 1) % sides; I.push(w + j, w + j1, q + j, w + j1, q + j1, q + j);
      }
    });
  };
  const walk = (from, dir, len, steps, curl) => {
    const pts = [from.clone()], v = dir.clone().normalize(), p = from.clone();
    for (let i = 0; i < steps; i++) { v.x += RR(-curl, curl); v.y += RR(-curl, curl); v.z += RR(-curl, curl); v.normalize(); p.addScaledVector(v, len / steps); pts.push(p.clone()); }
    return { pts, dir: v.clone() };
  };
  const ball = icosphere(2);
  for (let i = 0; i < count; i++) {
    const t = (i + R()) / count, c = path.getPoint(t), tan = path.getTangent(t), a = R() * Math.PI * 2, rad = 3.4 + Math.pow(R(), 0.8) * 11;
    const side = new T.Vector3(Math.cos(a), Math.sin(a), 0).addScaledVector(tan, -tan.x * Math.cos(a) - tan.y * Math.sin(a)).normalize();
    const s = c.clone().addScaledVector(side, rad), size = RR(0.22, 0.52), phase = R(); somas.push(s);
    const base = P.length / 3;
    for (const q of ball.v) {
      const w = size * (1 + 0.22 * Math.sin(q[0] * 5 + i) * Math.cos(q[1] * 4 + i));
      P.push(s.x + q[0] * w, s.y + q[1] * w, s.z + q[2] * w); N.push(...q); A.push(0); H.push(phase);
    }
    for (const f of ball.f) I.push(f[0] + base, f[1] + base, f[2] + base);
    const arms = 5 + (R() * 3 | 0);
    for (let k = 0; k < arms; k++) {
      const dir = new T.Vector3(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(), len = RR(1.8, 4.6);
      const main = walk(s.clone().addScaledVector(dir, size * 0.7), dir, len, 9, 0.24); tube(main.pts, size * 0.34, 0.028, 0, 0.6, phase);
      for (let q = 0; q < 2; q++) {
        const at = 4 + q * 3, o = main.pts[at], dd = main.pts[at + 1].clone().sub(o).normalize().add(new T.Vector3(RR(-0.9, 0.9), RR(-0.9, 0.9), RR(-0.9, 0.9)));
        tube(walk(o, dd, len * 0.55, 6, 0.3).pts, 0.05, 0.012, 0.25 + q * 0.18, 1, phase);
      }
    }
  }
  somas.forEach((s, i) => {                                        // long axons to near neighbours
    somas.map((q, j) => [q.distanceTo(s), j]).filter(([d, j]) => j > i && d < 13).sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([dist, j]) => {
      const m = s.clone().lerp(somas[j], 0.5).add(new T.Vector3(RR(-1, 1), RR(-1, 1), RR(-1, 1)).multiplyScalar(dist * 0.22));
      const z = (s.z + somas[j].z) / 2; let near = 1e9, at = null;
      for (let k = 0; k <= 60; k++) { const q = path.getPoint(k / 60), e = Math.abs(q.z - z); if (e < near) { near = e; at = q; } }
      const off = m.clone().sub(at); off.z = 0; if (off.length() < 3) m.add(off.setLength(3.4 - off.length()));   // keep the flight path clear
      tube(new T.QuadraticBezierCurve3(s, m, somas[j]).getPoints(20), 0.055, 0.055, 0, 1, R());
    });
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  g.setAttribute('along', new T.Float32BufferAttribute(A, 1)); g.setAttribute('phase', new T.Float32BufferAttribute(H, 1)); g.setIndex(I);
  return { geometry: g, somas };
}

/* ---------- boot ---------- */
async function boot() {
  if (reduced.matches) return goFlat('reduced motion is on');
  if (!webgl2()) return goFlat('WebGL 2 is unavailable');
  const [photo, depth] = await Promise.all([loadImage('../assets/photo.jpg'), loadImage('assets/photo-depth.png')]);
  const stage = document.getElementById('stage'), track = document.getElementById('track'), canvas = document.getElementById('gl');
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  gl.setClearColor(DEEP.clone().convertSRGBToLinear(), 1); // the composer clears in linear space
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); goFlat('the graphics context was lost'); });

  const outer = new T.Scene(), inner = new T.Scene(); inner.background = null;
  const cam = new T.PerspectiveCamera(35, 1, 0.02, 60), fly = new T.PerspectiveCamera(62, 1, 0.1, 90); cam.position.z = 10;

  /* photo, cut into depth layers and dissolving from the forehead outwards */
  const tex = i => { const t = new T.Texture(i); t.needsUpdate = true; t.anisotropy = 4; return t; };
  const pm = tex(photo); pm.colorSpace = T.SRGBColorSpace;
  const pU = { map: { value: pm }, dep: { value: tex(depth) }, m: { value: new T.Vector2() }, gone: { value: 0 }, dusk: { value: 1 }, side: { value: 1 }, time: { value: 0 }, gold: { value: GOLD }, deep: { value: DEEP } };
  const plane = new T.Mesh(new T.PlaneGeometry(1.5, 1), new T.ShaderMaterial({
    uniforms: pU, transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
    vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D map,dep;uniform vec2 m;uniform float gone,dusk,side,time;uniform vec3 gold,deep;varying vec2 u;${NOISE}
    void main(){
      vec2 v=(u-.5)*.985+.5;float d=texture2D(dep,v).r;v+=m*(d-.35)*.012;d=texture2D(dep,v).r;v=(u-.5)*.985+.5+m*(d-.35)*.012;
      float person=smoothstep(.62,.97,texture2D(dep,v).g);
      vec3 c=texture2D(map,v).rgb;float l=dot(c,vec3(.3,.59,.11));
      vec3 night=mix(deep*1.2,vec3(.02,.17,.15),l)+gold*pow(l,3.2)*.75;           // the garden at dusk, bokeh still lit
      vec3 bg=mix(c,night,.9*dusk);
      vec3 me=c*mix(1.,.86,dusk);
      c=mix(bg,me,person);
      c*=1.-dusk*.55*side*smoothstep(.52,.2,u.x)*(1.-person);
      c*=mix(1.,smoothstep(-.08,.32,u.y),dusk*.8);
      vec2 q=(u-vec2(${(PH.x / PH.w).toFixed(4)},${(1 - PH.y / PH.h).toFixed(4)}))*vec2(1.5,1.);
      float e=length(q)*1.35+(fbm(vec3(u*vec2(66.,44.),time*.12))-.5)*.16;
      float k=gone*.62-.09;float a=smoothstep(k-.006,k+.012,e);float burn=smoothstep(k+.045,k+.008,e)*a*smoothstep(0.,.06,gone);
      c=mix(c,gold*1.5,burn*.8);
      gl_FragColor=vec4(c,a*(1.-smoothstep(.85,1.,gone)));
    }`
  }));
  plane.renderOrder = 3; outer.add(plane);

  /* brain */
  const geo = brainGeometry();
  const bU = { time: { value: 0 }, show: { value: 0 }, away: { value: 0 }, gold: { value: GOLD }, ice: { value: ICE }, ember: { value: EMBER }, inside: { value: 0 } };
  const brainVS = `attribute float fold;varying vec3 n,o,w;varying float h;void main(){h=fold;o=position;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);w=-m.xyz;gl_Position=projectionMatrix*m;}`;
  const brainFS = `uniform float time,show,inside,away;uniform vec3 gold,ice,ember;varying vec3 n,o,w;varying float h;${NOISE}
    void main(){
      vec3 N=normalize(n)*(inside>.5?-1.:1.),V=normalize(w);float f=pow(max(0.,1.-abs(dot(N,V))),2.4);
      float key=max(0.,dot(N,normalize(vec3(-.5,.8,.7)))),back=max(0.,dot(N,normalize(vec3(.9,.1,-.4))));
      float groove=smoothstep(.5,.08,h)*(inside>.5?1.:smoothstep(.05,.16,abs(o.x))),top=smoothstep(.5,.95,h);
      float wave=fbm(o*2.6+vec3(0.,0.,time*.25));                                   // thought moving over the cortex
      float fire=smoothstep(.52,.72,wave);
      float spark=pow(n3(o*26.+time*1.4),9.)*7.;
      vec3 c=vec3(.012,.05,.055)+ice*(key*key*.24*top+f*.5)*(inside>.5?.3:1.)+ember*back*.22;
      c+=mix(ember,gold,fire)*groove*(.12+fire*1.0)*(inside>.5?.16:1.)*smoothstep(.5,5.,length(w));
      c+=gold*spark*groove*1.4+ice*top*fire*.14;
      float edge=smoothstep(show*1.5-.05,show*1.5-.3,length(o)+(fbm(o*7.)-.5)*.35);
      c+=gold*edge*(1.-edge)*2.;
      c*=inside>.5?1.:smoothstep(.0,.13,abs(o.x))*.94+.06;
      gl_FragColor=vec4(c,edge*(1.-away*(1.-inside))*(inside>.5?.34*smoothstep(48.,14.,length(w)):1.));
      #include <tonemapping_fragment>
    }`;
  const brain = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: bU, vertexShader: brainVS, fragmentShader: brainFS, transparent: true }));
  brain.renderOrder = 2; outer.add(brain);

  /* the photo's highlights lift off and settle on the cortex as synapses */
  {
    const w = 300, h = 200, px = pixels(photo, w, h), dp = pixels(depth, w, h), n = small ? 2200 : 6000, a = [], c = [], e = [], s = [], bp = geo.attributes.position, bf = geo.attributes.fold;
    for (let g = 0; a.length < n * 3 && g < 4e5; g++) {
      const x = R() * w | 0, y = R() * h | 0, i = (y * w + x) * 4, l = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255;
      if (dp[i + 1] > 60 || R() > l * l * l * 1.4) continue;
      a.push((x + R()) / w * 1.5 - 0.75, 0.5 - (y + R()) / h, 0); c.push(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
      let j; do j = R() * bp.count | 0; while (bf.getX(j) > 0.4 && R() < 0.9);
      e.push(bp.getX(j) * 1.015, bp.getY(j) * 1.015, bp.getZ(j) * 1.015); s.push(R());
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('end', new T.Float32BufferAttribute(e, 3)); g.setAttribute('r', new T.Float32BufferAttribute(s, 1));
    var mU = { pm: { value: new T.Matrix4() }, bm: { value: new T.Matrix4() }, k: { value: 0 }, fade: { value: 1 }, time: { value: 0 }, px: { value: 1 }, gold: { value: GOLD } };
    var motes = new T.Points(g, new T.ShaderMaterial({
      uniforms: mU, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 color,end;attribute float r;uniform mat4 pm,bm;uniform float k,time,px;varying vec3 c;varying float a;uniform vec3 gold;
      void main(){float t=clamp(k*1.7-r*.7,0.,1.);float e=t*t*(3.-2.*t);vec4 A=pm*vec4(position,1.),B=bm*vec4(end,1.);vec3 p=mix(A.xyz,B.xyz,e);
       float s=sin(e*3.1416);p+=vec3(sin(r*40.+time*.6+e*5.),cos(r*57.+time*.5+e*4.),sin(r*23.)*2.+1.2)*s*.75;
       vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*mix(mix(20.,52.,r),mix(9.,3.,e),smoothstep(0.,.55,e))*(10./-m.z)*.32;
       c=mix(color,gold*1.5,e);a=smoothstep(0.,.12,k)*mix(.3,.95,e)*(.65+.35*sin(time*3.+r*60.));}`,
      fragmentShader: `uniform float fade;varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float s=smoothstep(1.,.8,d)*(.55+.45*smoothstep(.4,.95,d));gl_FragColor=vec4(c,s*a*fade);}`
    })); motes.frustumCulled = false; motes.renderOrder = 4; outer.add(motes);
  }

  /* inside */
  const path = new T.CatmullRomCurve3([[0, 0, 0], [1.5, 0.6, -13], [-2.4, -0.8, -27], [2.2, 1.4, -41], [-1.8, -1.2, -55], [1.6, 0.8, -69], [0, 0, -84], [0, 0, -100]].map(p => new T.Vector3(...p)));
  const forest = neuronForest(path, small ? 46 : 104, small ? 4 : 6);
  const nU = { time: { value: 0 }, show: { value: 0 }, surge: { value: 0 }, gold: { value: GOLD }, ice: { value: ICE }, ember: { value: EMBER } };
  inner.add(new T.Mesh(forest.geometry, new T.ShaderMaterial({
    uniforms: nU, transparent: true,
    vertexShader: `attribute float along,phase;uniform float time;varying vec3 n,w;varying float a,h;void main(){a=along;h=phase;vec3 p=position+vec3(sin(time*.5+position.z*.4+phase*9.),cos(time*.43+position.x*.5+phase*7.),0.)*.09*along;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(p,1.);w=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float time,show,surge;uniform vec3 gold,ice,ember;varying vec3 n,w;varying float a,h;
    void main(){vec3 N=normalize(n),V=normalize(w);float D=length(w),f=pow(1.-clamp(dot(N,V),0.,1.),2.);
      float t=fract(time*(.16+h*.16)+h*13.)*1.5-.2,p=exp(-pow((a-t)*13.,2.)),core=exp(-a*9.);
      float beat=.55+.45*sin(time*(1.1+h)+h*40.);
      vec3 cool=mix(ice,vec3(.35,.75,.72),h),hot=mix(gold,ember,step(.72,h));
      vec3 c=cool*(.035+f*.5)+max(0.,dot(N,normalize(vec3(-.4,.9,.3))))*cool*.10;
      c+=hot*p*(2.4+surge*3.)+hot*core*(.35+beat*.9)*(.45+.9*max(0.,dot(N,V)));
      float fog=exp(-D*.043)*smoothstep(.6,2.6,D);
      gl_FragColor=vec4(c*fog*1.6,show*smoothstep(.6,2.6,D)*smoothstep(75.,40.,D));
      #include <tonemapping_fragment>
    }`
  })));
  const cg = new T.BufferGeometry(); {
    const { v, f } = icosphere(6), F = Uint8Array.from(atob(FOLDS), c => c.charCodeAt(0));
    cg.setAttribute('position', new T.Float32BufferAttribute(v.flatMap((q, i) => q.map(c => c * (1 + F[i] / 255 * 0.1))), 3));
    cg.setAttribute('fold', new T.Float32BufferAttribute(Array.from(F, x => x / 255), 1)); cg.setIndex(f.flat()); cg.computeVertexNormals();
  }
  const cave = new T.Mesh(cg, new T.ShaderMaterial({ uniforms: { ...bU, show: { value: 2 }, inside: { value: 1 } }, vertexShader: brainVS, fragmentShader: brainFS, transparent: true, side: T.BackSide, depthWrite: false }));
  cave.scale.set(26, 23, 66); cave.position.set(0, 2, -46); cave.renderOrder = -1; inner.add(cave);

  {
    const n = small ? 900 : 2600, a = [], r = [];
    for (let i = 0; i < n; i++) { const c = path.getPoint(R()), t = R() * 6.283, d = 0.7 + Math.pow(R(), 0.6) * 11; a.push(c.x + Math.cos(t) * d, c.y + Math.sin(t) * d, c.z + RR(-3, 3)); r.push(R()); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.setAttribute('r', new T.Float32BufferAttribute(r, 1));
    var dU = { time: { value: 0 }, show: { value: 0 }, px: { value: 1 }, speed: { value: 0 }, gold: { value: GOLD }, ice: { value: ICE } };
    const d = new T.Points(g, new T.ShaderMaterial({
      uniforms: dU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float r;uniform float time,px;uniform vec3 gold,ice;varying float a;varying vec3 c;void main(){vec3 p=position+vec3(sin(time*.3+r*50.),cos(time*.27+r*70.),0.)*.35;vec4 m=modelViewMatrix*vec4(p,1.);float D=-m.z;gl_Position=projectionMatrix*m;
       float blur=abs(D-8.)/8.;float s=(.035+.05*r)*(1.+blur*2.6);gl_PointSize=min(120.,px*s*620./D);a=(.75/(1.+blur*blur*5.))*exp(-D*.03)*smoothstep(.3,1.5,D);c=mix(ice,gold,step(.45,r));}`,
      fragmentShader: `uniform float show;varying float a;varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c,smoothstep(1.,.75,d)*a*show);}`
    })); d.frustumCulled = false; inner.add(d);
  }

  /* project panes */
  const STOPS = [0.16, 0.39, 0.62, 0.84], panes = PANELS.map((name, i) => {
    const c = document.createElement('canvas'); c.width = small ? 768 : 1280; c.height = c.width * 0.625;
    const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = T.LinearFilter;
    const u = { map: { value: t }, a: { value: 0 }, time: { value: i * 3 }, ice: { value: ICE }, m: { value: new T.Vector2() } };
    const mesh = new T.Mesh(new T.PlaneGeometry(1.6, 1, 24, 16), new T.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, toneMapped: false,
      vertexShader: `varying vec2 v;varying vec3 n,w;void main(){v=uv;vec3 p=position;p.z-=dot(p.xy,p.xy)*.12;n=normalize(normalMatrix*vec3(p.x*.24,p.y*.24,1.));vec4 m=modelViewMatrix*vec4(p,1.);w=-m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform sampler2D map;uniform float a,time;uniform vec3 ice;uniform vec2 m;varying vec2 v;varying vec3 n,w;
      float box(vec2 p){vec2 q=abs(p)-vec2(.8,.5)+.06;return length(max(q,0.))+min(max(q.x,q.y),0.)-.06;}
      void main(){vec2 p=(v-.5)*vec2(1.6,1.);float d=box(p);if(d>0.)discard;float rim=smoothstep(-.045,0.,d);
       vec2 b=-normalize(p+1e-4)*rim*rim*.05;vec3 c=vec3(texture2D(map,v+b*1.25).r,texture2D(map,v+b).g,texture2D(map,v+b*.75).b);
       float f=pow(max(0.,1.-abs(dot(normalize(n),normalize(w)))),2.);float g=smoothstep(.16,0.,abs(p.x+p.y*.6-m.x*.7-.1))*.05;
       c+=ice*(rim*rim*.65+f*.35+g);gl_FragColor=vec4(c,a*(.955+rim*.045)*smoothstep(0.,-.006,d));}`
    })); mesh.renderOrder = 10; inner.add(mesh);
    return { name, x, t, u, mesh, s: STOPS[i] };
  });

  /* post */
  const target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: small ? 0 : 4 });
  const fx = new T.EffectComposer(gl, target), a = new T.RenderPass(outer, cam), b = new T.RenderPass(inner, fly); b.clear = false; b.clearDepth = true;
  const bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.62, 0.75, 0.62);
  const lens = new T.ShaderPass({
    uniforms: { tDiffuse: { value: null }, warp: { value: 0 }, flash: { value: 0 }, time: { value: 0 }, out_: { value: 0 }, deep: { value: DEEP }, gold: { value: GOLD } },
    vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float warp,flash,time,out_;uniform vec3 deep,gold;varying vec2 u;
    void main(){vec2 d=u-.5;float r=dot(d,d);vec3 c=vec3(0.);for(int i=0;i<6;i++){float k=1.-warp*float(i)*.035;vec2 q=.5+d*k;float s=(.0012+warp*.006)*r*4.;c+=vec3(texture2D(tDiffuse,q+d*s).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-d*s).b);if(warp<.004){c*=6.;break;}}
     c/=6.;c+=gold*flash*exp(-r*5.);c*=1.-r*.55;c*=1.+(fract(sin(dot(u*vec2(917.,613.)+fract(time),vec2(12.9898,78.233)))*43758.5)-.5)*.14;
     c=mix(c,deep,out_);gl_FragColor=vec4(c,1.);}` });
  [a, b, bloom, lens, new T.OutputPass()].forEach(q => fx.addPass(q));
  // Shaders tone-map themselves so the photo keeps its true colour.
  gl.toneMapping = T.NoToneMapping;

  let W = 1, H = 1, dpr = Math.min(devicePixelRatio, small ? 1.5 : 1.75), wide = true;
  const resize = (w, h) => {
    W = w; H = h; wide = w / h > 1.05; gl.setPixelRatio(dpr); gl.setSize(w, h, false); fx.setPixelRatio(dpr); fx.setSize(w, h);
    cam.aspect = fly.aspect = w / h; fly.fov = wide ? 58 : 76; cam.updateProjectionMatrix(); fly.updateProjectionMatrix();
    mU.px.value = dpr * h / 900; dU.px.value = dpr * h / 900;
  };
  const degrade = () => { if (dpr > 1) dpr = Math.max(1, dpr - 0.35); else if (bloom.enabled) bloom.enabled = false; else dpr = Math.max(0.6, dpr - 0.2); resize(W, H); };

  const look = new T.Vector3(), pt = new T.Vector3(), tan = new T.Vector3(), right = new T.Vector3(), Y = new T.Vector3(0, 1, 0), m4 = new T.Matrix4();
  // Ease between stops and linger on each one while its copy is readable.
  const KEY = [[0.34, 0], [0.47, STOPS[0] - 0.012], [0.555, STOPS[0] + 0.012], [0.60, STOPS[1] - 0.012], [0.685, STOPS[1] + 0.012], [0.73, STOPS[2] - 0.012], [0.815, STOPS[2] + 0.012], [0.86, STOPS[3] - 0.012], [0.94, STOPS[3] + 0.012], [1, 1]];
  const along = p => { if (p <= KEY[0][0]) return 0; for (let i = 1; i < KEY.length; i++) if (p <= KEY[i][0]) { const [x, v] = KEY[i - 1], [X, V] = KEY[i], k = (p - x) / (X - x); return lerp(v, V, V - v < 0.05 ? k : k * k * (3 - 2 * k)); } return 1; };
  let was = 0, speed = 0;

  const frame = ({ p, t, dt, mx, my }) => {
    const vh = 2 * 10 * Math.tan(T.MathUtils.degToRad(17.5)), vw = vh * W / H;
    const zoom = ss(0, 0.27, p), dive = ss(0.27, 0.40, p), gone = ss(0.12, 0.285, p), into = ss(0.345, 0.41, p);
    /* place the photo so the head sits right of the copy on wide screens, then centre the forehead */
    const cover = Math.max(vh, vw / 1.5), k0 = cover * (wide ? 1.34 : 1.12), k = k0 * (1 + zoom * 2.1);
    const hx = (PH.x / PH.w - 0.5) * 1.5, hy = 0.5 - PH.y / PH.h;
    const fx0 = wide ? vw * 0.17 : 0, fy0 = wide ? vh * 0.2 : vh * 0.17;
    const minX = Math.max(-1e3, -(0.75 + 0) * k0 + vw / 2), X0 = clamp(fx0 - hx * k0, -(0.75 * k0 - vw / 2), 0.75 * k0 - vw / 2), Y0 = clamp(fy0 - hy * k0, -(0.5 * k0 - vh / 2), 0.5 * k0 - vh / 2);
    const cx = lerp(X0 + hx * k0, 0, ss(0.02, 0.25, p)), cy = lerp(Y0 + hy * k0, 0, ss(0.02, 0.25, p));
    plane.scale.set(k, k, 1); plane.position.set(cx - hx * k, cy - hy * k, 0); plane.visible = gone < 1; plane.updateMatrixWorld();
    pU.gone.value = gone; pU.time.value = t; pU.m.value.set(mx, my); pU.side.value = wide ? 1 : 0;
    /* brain: starts exactly inside the skull, grows past it, turns, and lets us in */
    const s = PH.half / PH.w * 1.5 * k / 0.7, S = lerp(s, vh * 0.52 * (wide ? 1 : 0.62), ss(0.2, 0.3, p)) * (1 + dive * dive * 3.4);
    brain.scale.setScalar(S); brain.position.set(cx + (wide ? vw * 0.09 * ss(0.2, 0.28, p) * (1 - dive) : 0), cy - (wide ? 0 : vh * 0.06 * ss(0.2, 0.28, p) * (1 - dive)) + dive * S * 0.02, 0);
    brain.rotation.set(0.12 + my * -0.08, lerp(0, wide ? -0.85 : -0.6, ss(0.2, 0.33, p)) * (1 - dive) + mx * 0.12 + Math.sin(t * 0.2) * 0.04, 0);
    bU.show.value = 1.3; bU.away.value = ss(0.335, 0.362, p); bU.time.value = t; brain.visible = p > 0.09 && into < 1; brain.updateMatrixWorld();
    mU.pm.value.copy(plane.matrixWorld); mU.bm.value.copy(brain.matrixWorld); mU.k.value = ss(0.09, 0.29, p); mU.time.value = t; mU.fade.value = 1 - into; motes.visible = p > 0.09 && into < 1;
    a.enabled = true; outer.visible = into < 1; b.enabled = into > 0;

    /* flight */
    const u = along(p), v = Math.abs(u - was) / Math.max(dt, 0.004); was = u; speed = lerp(speed, clamp(v * 3.2), 1 - Math.exp(-dt * 6));
    path.getPoint(clamp(u, 0, 0.985), pt); path.getTangent(clamp(u, 0, 0.985), tan); path.getPoint(clamp(u + 0.05, 0, 1), look);
    fly.position.copy(pt); fly.position.x += mx * 0.45; fly.position.y += my * 0.3 + Math.sin(t * 0.5) * 0.06;
    fly.up.set(Math.sin(u * 14) * 0.05, 1, 0); fly.lookAt(look);
    nU.time.value = t; nU.show.value = into; nU.surge.value = speed; dU.time.value = t; dU.show.value = into; dU.speed.value = speed;
    cave.material.uniforms.show.value = into * 2;
    panes.forEach((q, i) => {
      const d = (q.s - u) * 100, on = Math.abs(d) < 26 && into > 0; q.mesh.visible = on; if (!on) return;
      const near = 1 - ss(1.5, 13, Math.abs(d)); q.u.a.value = into * (d > 0 ? 1 - ss(12, 24, d) : 1 - ss(1.4, 4.5, -d));
      path.getPoint(clamp(q.s, 0, 1), pt); path.getPoint(clamp(q.s + 0.05, 0, 1), tan).sub(pt).normalize(); right.crossVectors(tan, Y).normalize();
      const dir = i % 2 ? -1 : 1, D = 5.6, half = Math.tan(T.MathUtils.degToRad(fly.fov / 2)) * D, w = wide ? Math.min(half * fly.aspect * 0.86, half * 1.7) : half * fly.aspect * 1.72;
      q.mesh.position.copy(pt).addScaledVector(tan, D).addScaledVector(right, wide ? dir * half * fly.aspect * 0.4 : 0).addScaledVector(Y, wide ? 0.05 : half * 0.42);
      q.mesh.scale.setScalar(w / 1.6); m4.lookAt(fly.position, q.mesh.position, Y); q.mesh.quaternion.setFromRotationMatrix(m4);
      q.mesh.rotateY((wide ? -dir * 0.3 : 0) + (1 - near) * dir * 0.7 + mx * 0.08); q.mesh.rotateX(-my * 0.06);
      q.u.m.value.set(mx + Math.sin(t * 0.3) * 0.6, my);
      if (near > 0.02) { drawPanel(q.name, q.x, t, near); q.t.needsUpdate = true; }
    });
    const L = lens.uniforms; L.warp.value = clamp(speed * 0.9 + Math.sin(ss(0.31, 0.43, p) * Math.PI) * 0.55); L.flash.value = Math.pow(Math.sin(ss(0.33, 0.42, p) * Math.PI), 3) * 0.1; L.time.value = t; L.out_.value = ss(0.955, 1, p);
    bloom.strength = lerp(0.08, 0.42, ss(0.12, 0.25, p)); bloom.threshold = lerp(0.95, 0.7, ss(0.12, 0.25, p));
    fx.render(dt); window.__frames = (window.__frames || 0) + 1;
  };
  runStage({ track, stage, frame, resize, degrade });
}
boot().catch(e => { console.error(e); goFlat(e.message); });
