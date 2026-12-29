// node --experimental-default-type=module prototypes/tools/grow-folds.mjs  ->  writes prototypes/assets/folds.js
import { icosphere } from '../assets/brain.js';
import { writeFileSync } from 'node:fs';
const { v, f } = icosphere(6), n = v.length, nb = Array.from({ length: n }, () => new Set());
for (const [a, b, c] of f) { nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
const N = nb.map(s => [...s]);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let u = Float64Array.from({ length: n }, () => rnd() - 0.5), h = new Float64Array(n), h2 = new Float64Array(n);
const lap = (a, o) => { for (let i = 0; i < n; i++) { let s = 0; for (const j of N[i]) s += a[j]; o[i] = s / N[i].length - a[i]; } };
const q = 0.085, eps = 0.006, dt = 0.7;                         // q sets fold width
for (let k = 0; k < 5000; k++) {
  lap(u, h); lap(h, h2);
  for (let i = 0; i < n; i++) u[i] += dt * (eps * u[i] - (q * q * u[i] + 2 * q * h[i] + h2[i]) - 0.02 * u[i] ** 3);
}
const s = [...u].sort((a, b) => a - b), lo = s[(n * 0.02) | 0], hi = s[(n * 0.98) | 0];
const out = Buffer.from(u.map(x => Math.max(0, Math.min(1, (x - lo) / (hi - lo))) * 255).map(Math.round));
writeFileSync(new URL('../assets/folds.js', import.meta.url), `export const FOLDS="${out.toString('base64')}";\n`);
console.log(n, lo, hi);
