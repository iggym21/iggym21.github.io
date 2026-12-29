// Shared scroll engine. Native scrolling is never hijacked: a tall section holds a
// sticky stage, and scroll position is eased into one 0..1 progress value.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;

export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;

export function webgl2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
export function goFlat(why) {
  document.documentElement.classList.add('flat');
  document.documentElement.classList.remove('loading');
  if (why) console.info('Showing the still version:', why);
}
export function loadImage(src) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src)); i.src = src; });
}
export function pixels(img, w = img.naturalWidth, h = img.naturalHeight) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

// frame({p, raw, t, dt, mx, my}) draws; resize(w, h, dpr) sizes; degrade() returns false when nothing is left to cut.
export function runStage({ track, stage, frame, resize, degrade }) {
  const beats = [...stage.querySelectorAll('[data-in]')].map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out }));
  let raw = 0, p = 0, last = 0, on = true, slow = 0, seen = 0, mx = 0, my = 0, tx = 0, ty = 0, raf = 0, moved = 0;
  const read = () => { const r = track.getBoundingClientRect(); raw = clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  const copy = () => {
    for (const { el, a, b } of beats) {
      const f = 0.018, o = (a <= 0 ? 1 : ss(a, a + f, p)) * (b >= 1 ? 1 : 1 - ss(b - f, b, p));
      el.style.opacity = o; el.style.visibility = o < 0.02 ? 'hidden' : 'visible';
      el.style.setProperty('--y', ((p < (a + b) / 2 ? 1 : -1) * (1 - o) * 28).toFixed(1) + 'px');
    }
  };
  const size = () => { const r = stage.getBoundingClientRect(); resize(r.width, r.height); read(); };
  const tick = now => {
    raf = 0; if (!on || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016; last = now;
    p += (raw - p) * (1 - Math.exp(-dt * 7)); if (Math.abs(raw - p) < 1e-5) p = raw;
    mx += (tx - mx) * (1 - Math.exp(-dt * 5)); my += (ty - my) * (1 - Math.exp(-dt * 5));
    copy(); frame({ p, raw, t: now / 1000, dt, mx, my, moved });
    if (++seen > 40 && !window.__noDegrade) { slow = slow * 0.95 + dt * 0.05; if (slow > 0.03) { seen = 0; slow = 0; degrade?.(); } }
    raf = requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf && on && !document.hidden) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', () => { read(); wake(); }, { passive: true });
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', wake);
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { moved = 1; tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; last = 0; wake(); }); io.observe(track);
  size(); p = raw; copy(); wake();
  document.documentElement.classList.remove('loading');
  window.__jump = v => { const r = track.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + v * (r.height - innerHeight), behavior: 'instant' }); read(); p = raw; };
}
