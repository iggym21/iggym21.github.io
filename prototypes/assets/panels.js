// Moving schematics for the glass panes. They show how each project works; no invented numbers.
export const PANELS = ['sentinel', 'ledgerline', 'backtest', 'nba'];
const G = '#ffc566', I = '#8fe3ff', E = '#ff7a4d', W = '#eef6f3', D = 'rgba(143,227,255,.28)';
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function drawPanel(name, x, t) {
  const s = x.canvas.width / 1280; x.setTransform(s, 0, 0, s, 0, 0); x.clearRect(0, 0, 1280, 800);
  const g = x.createLinearGradient(0, 0, 900, 800); g.addColorStop(0, '#0c2a2c'); g.addColorStop(1, '#071718'); x.fillStyle = g; x.fillRect(0, 0, 1280, 800);
  x.lineCap = x.lineJoin = 'round'; x.textBaseline = 'middle'; x.textAlign = 'center'; DRAW[name](x, t);
}
const txt = (x, s, a, b, z = 30, c = W, al = 'center') => { x.fillStyle = c; x.font = `500 ${z}px Figtree, sans-serif`; x.textAlign = al; x.fillText(s, a, b); };
const line = (x, p, c, w = 3) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); };
const dot = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
const box = (x, a, b, w, h, r, f, st, lw = 3) => { x.beginPath(); x.roundRect(a, b, w, h, r); if (f) { x.fillStyle = f; x.fill(); } if (st) { x.strokeStyle = st; x.lineWidth = lw; x.stroke(); } };
const DRAW = {
  sentinel(x, t) {
    const T = ['Price history', 'News', 'SEC filings', 'Ratios'], A = [330, 400], B = [950, 400], k = (t * 0.22) % 1, act = Math.floor(t * 0.88) % 4;
    line(x, [A, B], D, 4);
    const p = ease((k * 2) % 1), q = k < 0.5 ? p : 1 - p; dot(x, A[0] + (B[0] - A[0]) * q, 400, 13, k < 0.5 ? G : I);
    T.forEach((n, i) => {
      const Y = [140, 140, 660, 660][i], X = [430, 850, 430, 850][i]; const hot = i === act, u = (t * 0.88) % 1;
      for (const N of [A, B]) line(x, [N, [X, Y]], hot ? 'rgba(255,197,102,.65)' : 'rgba(143,227,255,.14)', hot ? 4 : 3);
      if (hot) { const N = k < 0.5 ? A : B, r = u < 0.5 ? u * 2 : 2 - u * 2; dot(x, N[0] + (X - N[0]) * r, N[1] + (Y - N[1]) * r, 10, G); }
      box(x, X - 130, Y - 42, 260, 84, 42, hot ? '#ffc566' : '#0e3335', hot ? null : D); txt(x, n, X, Y + 2, 30, hot ? '#1b1405' : W);
    });
    for (const [N, n, c, on] of [[A, 'Watchdog', G, k < 0.5], [B, 'Analyst', I, k >= 0.5]]) {
      const r = 122 + (on ? Math.sin(t * 5) * 5 : 0); dot(x, ...N, r, '#0b2425'); x.strokeStyle = c; x.lineWidth = on ? 9 : 4; x.beginPath(); x.arc(...N, r, 0, 7); x.stroke();
      if (on) { x.globalAlpha = 0.3; x.lineWidth = 3; x.beginPath(); x.arc(...N, r + 18 + ((t * 40) % 40), 0, 7); x.stroke(); x.globalAlpha = 1; } txt(x, n, N[0], N[1] + 2, 40);
    }
  },
  ledgerline(x, t) {
    const c = t % 9, dead = c > 3 && c < 7, lead = c > 3.5 ? 1 : 0, back = c > 7;
    [0, 1, 2].forEach(i => {
      const X = 120 + i * 370, kill = i === 0 && dead, L = i === lead, col = kill ? E : L ? G : I;
      x.globalAlpha = kill ? 0.45 + 0.2 * Math.sin(t * 20) * (c < 3.6) : 1;
      box(x, X, 120, 300, 560, 28, '#0b2627', col, L ? 7 : 3);
      txt(x, kill ? 'Killed' : L ? 'Leader' : back && i === 0 ? 'Rejoined' : 'Follower', X + 150, 170, 36, col);
      [['Memtable', 1], ['L0', 2], ['L1', 4], ['L2', 8]].forEach(([n, m], r) => {
        const y = 230 + r * 108; txt(x, n, X + 28, y + 6, 24, 'rgba(238,246,243,.7)', 'left');
        const w = (244 - (m - 1) * 8) / m; for (let j = 0; j < m; j++) { const f = r ? 0.35 + 0.65 * (Math.sin(t * 0.9 - r * 1.3 + j * 0.7 + i * 0.2) * 0.5 + 0.5) : (t * 0.8) % 1; box(x, X + 28 + j * (w + 8), y + 28, w, 40, 8, 'rgba(143,227,255,.10)'); if (!kill) { x.globalAlpha = r ? f : 1; box(x, X + 28 + j * (w + 8), y + 28, r ? w : Math.max(12, w * f), 40, 8, r ? I : G); x.globalAlpha = 1; } }
      }); x.globalAlpha = 1;
    });
    const X0 = 270 + lead * 370; [0, 1, 2].filter(i => i !== lead && !(i === 0 && dead)).forEach(i => { const X1 = 270 + i * 370; for (let j = 0; j < 3; j++) { const u = (t * 0.9 + j / 3) % 1; dot(x, X0 + (X1 - X0) * u, 120 - Math.sin(u * Math.PI) * 62, 9, G); } });
    txt(x, 'Replicated log', 640, 734, 28, 'rgba(238,246,243,.7)');
  },
  backtest(x, t) {
    const n = 46, o = (t * 1.6) | 0, fr = (t * 1.6) % 1, X = i => 90 + (i - fr) * 25, N = i => 0.5 + 0.2 * Math.sin(i * 0.21) + 0.13 * Math.sin(i * 0.53 + 2) + 0.06 * Math.sin(i * 1.9) + 0.05 * Math.sin(i * 3.7), Y = v => 590 - v * 430;
    for (let i = 0; i < 5; i++) line(x, [[60, 150 + i * 110], [1220, 150 + i * 110]], 'rgba(143,227,255,.10)', 2);
    const avg = (i, w) => { let s = 0; for (let j = 0; j < w; j++) s += N(i - j); return s / w; }, a = [], b = [];
    for (let i = 0; i < n; i++) {
      const v = N(i + o), w = N(i + o - 1), up = v >= w, c = up ? I : E, q = X(i), hi = Math.max(v, w) + 0.03 + 0.03 * Math.abs(Math.sin((i + o) * 7)), lo = Math.min(v, w) - 0.03 - 0.03 * Math.abs(Math.cos((i + o) * 5));
      line(x, [[q, Y(hi)], [q, Y(lo)]], c, 3); x.fillStyle = c; x.fillRect(q - 8, Math.min(Y(v), Y(w)), 16, Math.max(5, Math.abs(Y(v) - Y(w)))); a.push([q, Y(avg(i + o, 5))]); b.push([q, Y(avg(i + o, 14))]);
    }
    line(x, a, G, 6); line(x, b, 'rgba(238,246,243,.6)', 4);
    for (let i = 1; i < n; i++) { const d = avg(i + o, 5) - avg(i + o, 14), e = avg(i + o - 1, 5) - avg(i + o - 1, 14); if (d * e < 0) { const q = X(i), y = a[i][1]; dot(x, q, y, 15, d > 0 ? G : E); txt(x, d > 0 ? 'Buy' : 'Sell', q, y - 42, 26, d > 0 ? G : E); } }
    box(x, 60, 668, 1160, 84, 20, '#0e3335', D); const s = 'Buy when the fast average crosses above the slow one'; txt(x, s.slice(0, Math.min(s.length, ((t * 14) % (s.length + 40)) | 0)), 92, 712, 32, W, 'left');
  },
  nba(x, t) {
    const L = [[110, 5], [330, 5], [550, 4]], pulse = (t * 0.7) % 1.5;
    L.forEach(([X, n], k) => { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const f = Math.max(0, 1 - Math.abs(pulse * 5 - k - (r + c) / n)); box(x, X + c * 32 + k * 6, 300 + r * 40 - (n - 4) * 10 + k * 10, 27, 34, 6, f > 0.15 ? G : `rgba(143,227,255,${0.16 + 0.3 * Math.abs(Math.sin(r * 3 + c * 5 + k))})`); } });
    txt(x, 'CNN', 380, 560, 38); txt(x, 'LSTM', 890, 560, 38);
    [760, 890, 1020].forEach((X, i) => { const f = Math.max(0, 1 - Math.abs(pulse * 5 - 3.4 - i)); box(x, X - 48, 330, 96, 140, 20, '#0e3335', f > 0.1 ? G : I, 3 + f * 6); dot(x, X, 400, 16 + f * 12, f > 0.1 ? G : I); if (i < 2) line(x, [[X + 52, 400], [X + 78, 400]], I, 4); x.strokeStyle = 'rgba(143,227,255,.5)'; x.lineWidth = 3; x.beginPath(); x.arc(X, 330, 30, Math.PI, 0); x.stroke(); });
    line(x, [[700, 400], [708, 400]], I, 4); line(x, [[1072, 400], [1120, 400]], I, 4); const o = Math.max(0, 1 - Math.abs(pulse * 5 - 6.4)); dot(x, 1165, 400, 34 + o * 10, o > 0.1 ? G : I);
    txt(x, 'Win or loss', 1130, 480, 26, 'rgba(238,246,243,.8)'); txt(x, 'Historical game data', 200, 250, 28, 'rgba(238,246,243,.75)');
  }
};
