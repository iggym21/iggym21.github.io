// Procedural brain hemisphere. An icosphere is squashed into a cerebral shape and
// displaced by FOLDS, a labyrinth pattern grown offline with a Swift-Hohenberg
// simulation running directly on this mesh (see tools/grow-folds.mjs).
export function icosphere(level) {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]]
    .map(p => { const l = Math.hypot(...p); return p.map(c => c / l); });
  let f = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for (let i = 0; i < level; i++) {
    const seen = new Map(), next = [];
    const mid = (a, b) => {
      const k = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (seen.has(k)) return seen.get(k);
      const p = v[a].map((c, j) => c + v[b][j]), l = Math.hypot(...p);
      v.push(p.map(c => c / l)); seen.set(k, v.length - 1); return v.length - 1;
    };
    for (const [a, b, c] of f) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); next.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
    f = next;
  }
  return { v, f };
}
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// Unit-sphere point -> right hemisphere. +z is the front of the head, +y up, +x lateral.
export function cerebrum([x, y, z], fold = 0) {
  let r = 1 + (fold - 0.55) * 0.085;
  let X = x * 0.68 * r, Y = y * 0.74 * r, Z = z * 1.06 * r;
  if (Y < 0) Y *= 0.72 + 0.1 * z;                              // flat underside
  Y += 0.10 * (1 - z * z) - 0.05;                              // crown is highest mid-back
  X *= 1 - 0.20 * ss(0.1, 1, z) - 0.06 * ss(0.3, 1, -z);       // narrower at the front
  const temporal = Math.exp(-(((z - 0.22) / 0.42) ** 2)) * ss(0.1, 0.75, x) * ss(0.05, -0.6, y);
  Y -= temporal * 0.17; Z += temporal * 0.10; X += temporal * 0.05;
  const sylvian = Math.exp(-(((y + 0.12 - (0.25 - z) * 0.28) / 0.07) ** 2)) * ss(0.55, 0.85, x) * ss(-0.55, -0.1, z);
  X -= sylvian * 0.11;                                         // the big lateral groove
  X = X < 0 ? X * 0.12 : X;                                    // flat inner wall
  return [X + 0.035, Y, Z];
}
export function cerebellum([x, y, z]) {
  const g = Math.pow(Math.abs(Math.sin(y * 21 + z * 3)), 0.6);
  const r = 0.94 + 0.06 * g;
  return { p: [x * 0.50 * r * (1 - 0.12 * Math.exp(-((x / 0.16) ** 2))), y * 0.27 * r - 0.43, z * 0.34 * r - 0.62], fold: g };
}
