"""Builds prototypes/signals.html from the live index.html, changing only what the flight needs.
Run from the repository root:  python3 prototypes/tools/build-signals.py"""
import pathlib
s = pathlib.Path('index.html').read_text()
def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:80]); s = s.replace(a, b)

r('<title>Ignatius Martin — Software Engineer</title>', '<title>Prototype C: One day of signals</title>\n  <meta name="claude:search" content="Portfolio prototype with a scroll-driven 3D flight over one landscape from first light to night. It passes a hillside candlestick chart, a basketball court at sunset and a server farm after dark, then continues into the full dark and amber portfolio page.">')
r("document.documentElement.classList.add('js');", "document.documentElement.classList.add('js'); if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !!window.WebGL2RenderingContext) document.documentElement.classList.add('live');")
r('src="uploads/photo.JPG"', 'src="assets/photo.jpg"')
s = s.replace('src="vendor/', 'src="../vendor/')
r('  </style>\n</head>', '''
    /* ═══ FLIGHT (only when html.live; otherwise the original hero shows untouched) ═══ */
    #stage { width: 100%; }
    #gl, .beat, #stops { display: none; }
    .live #hero { display: block; height: 600vh; height: 600lvh; overflow: visible; }
    .live #stage { position: sticky; top: 0; height: 100vh; height: 100svh; overflow: hidden; display: flex; align-items: center; background: #0d1330; }
    .live #gl { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
    .live .hero-grid-bg, .live .hero-glow { display: none; }
    .live .hero-inner { max-width: none; margin: 0; padding: 0; height: 100%; display: grid; align-items: center; background: linear-gradient(90deg, rgba(8,6,4,.82), rgba(8,6,4,.42) 44%, rgba(8,6,4,0) 66%); }
    .live .hero-grid { width: 100%; max-width: 1100px; margin: 0 auto; padding: 0 48px; }
    .live .hero-bio, .live .btn-ghost, .live .scroll-cue { color: var(--text); }
    .live .beat { display: block; position: absolute; z-index: 2; left: max(48px, calc((100vw - 1240px) / 2)); top: 47%; translate: 0 -50%; width: min(400px, 34vw); opacity: 0; visibility: hidden; transform: translateY(var(--y, 0));
      background: rgba(9,7,4,.94); border: 1px solid var(--border); border-radius: 3px; padding: 28px; }
    .beat h2 { font-family: 'DM Serif Display', serif; font-weight: 400; font-size: clamp(1.7rem, 2.6vw, 2.3rem); line-height: 1.1; margin-bottom: 6px; }
    .beat li { list-style: none; border-top: 1px solid var(--border); padding: 14px 0 0; margin-top: 14px; }
    .beat h3 { font-size: 1.05rem; font-weight: 600; display: flex; justify-content: space-between; gap: 12px; }
    .beat h3 a { color: var(--accent); font: 400 .75rem/1.9 'DM Mono', monospace; text-underline-offset: 4px; white-space: nowrap; }
    .beat li p { color: var(--muted); font-size: .92rem; line-height: 1.5; margin-top: 2px; }
    .beat li p b { color: var(--text); font-weight: 500; }
    #kill { font: 600 .9rem 'Space Grotesk', sans-serif; background: var(--accent); color: #0a0800; border: 0; border-radius: 3px; padding: 0 18px; min-height: 44px; margin-top: 18px; cursor: pointer; }
    #kill:disabled { opacity: .55; cursor: default; }
    #kill-say { font-size: .85rem; color: var(--muted); margin-top: 10px; min-height: 2.8em; line-height: 1.4; }
    .live #stops { display: flex; position: absolute; z-index: 3; bottom: 22px; left: max(48px, calc((100vw - 1240px) / 2)); background: rgba(9,7,4,.9); border: 1px solid var(--border); border-radius: 3px; }
    #stops button, #stops a { font: 500 .85rem 'Space Grotesk', sans-serif; color: var(--text); background: none; border: 0; border-right: 1px solid var(--border); padding: 0 16px; min-height: 44px; display: inline-flex; align-items: center; cursor: pointer; text-decoration: none; }
    #stops a { border: 0; color: var(--accent); }
    #stops button[aria-current=true] { background: var(--accent); color: #0a0800; }
    #stops button:hover:not([aria-current=true]), #stops a:hover { background: var(--surface); }
    .live #stage :focus-visible { outline: 2px solid var(--accent2); outline-offset: 3px; }
    #section-nav { transition: opacity .3s, visibility .3s; }
    .live.cruise #section-nav { opacity: 0; visibility: hidden; }
    #stops { transition: opacity .3s, visibility .3s; }
    .live.landed #stops { opacity: 0; visibility: hidden; }
    .live .scroll-cue { bottom: 26px; }
    .live .scroll-cue span { color: var(--text); font-size: .75rem; }
    @media (max-width: 900px) {
      .live .hero-inner { background: linear-gradient(rgba(8,6,4,.15), rgba(8,6,4,.82) 45%); }
      .live .hero-grid { padding: 0 24px 84px; gap: 20px; align-content: end; height: 100%; }
      .live .hero-photo-wrap { order: -1; width: min(46vw, 200px, 26vh); margin: 0; }
      .live .hero-ctas { margin-top: 22px; } .live h1.hero-name { margin-bottom: 14px; } .live .hero-bio { font-size: 1rem; line-height: 1.55; } .live .hero-tag { margin-bottom: 10px; }
      .live .scroll-cue { display: none; }
      .live .beat { left: 16px; right: 16px; width: auto; top: auto; bottom: 78px; translate: none; padding: 18px; }
      .beat li { margin-top: 10px; padding-top: 10px; } .beat li p { font-size: .88rem; line-height: 1.42; }
      #kill { margin-top: 12px; } #kill-say { margin-top: 8px; min-height: 1.4em; }
      .live #stops { left: 16px; right: 16px; bottom: 16px; } #stops button, #stops a { flex: 1 1 auto; justify-content: center; padding: 0 6px; font-size: .8rem; }
    }
  </style>
</head>''')
r('''  <section id="hero">
''', '''  <section id="hero">
   <div id="stage">
    <canvas id="gl" aria-hidden="true"></canvas>
''')
r('<div class="hero-inner">', '<div class="hero-inner" data-in="0" data-out="0.13">')
r('''    <div class="scroll-cue">
      <span>SCROLL</span>
    </div>
''', '''    <div class="scroll-cue" data-in="0" data-out="0.06">
      <span>SCROLL</span>
    </div>
    <div class="beat" data-in="0.2" data-out="0.45">
      <h2>Reading the market</h2>
      <ul>
        <li><h3>Sentinel <a href="https://github.com/iggym21/sentinel" target="_blank" rel="noopener noreferrer" aria-label="Sentinel on GitHub">VIEW →</a></h3><p>Two agents, Watchdog and Analyst, research stocks with <b>6 live tools</b> and write cited investment theses.</p></li>
        <li><h3>BacktestIQ <a href="https://github.com/iggym21/BacktestIQ" target="_blank" rel="noopener noreferrer" aria-label="BacktestIQ on GitHub">VIEW →</a></h3><p>Turns a plain-English trading strategy into a backtest with <b>13 quant metrics</b>.</p></li>
        <li><h3>MyStok <a href="https://github.com/iggym21/MyStok-web" target="_blank" rel="noopener noreferrer" aria-label="MyStok on GitHub">VIEW →</a></h3><p>Scores <b>62+ stocks across 7 sectors</b> and returns up to 5 ranked picks.</p></li>
      </ul>
    </div>
    <div class="beat" data-in="0.5" data-out="0.69">
      <h2>Reading the game</h2>
      <ul>
        <li><h3>NBA Match Predictor</h3><p>A hybrid CNN–LSTM trained on historical games, at <b>68% validation accuracy</b>.</p></li>
        <li><h3>EdgeIQ <a href="https://github.com/iggym21/EdgeIQ" target="_blank" rel="noopener noreferrer" aria-label="EdgeIQ on GitHub">VIEW →</a></h3><p>Finds the edge in player props with <b>distribution modeling</b>, expected value and line movement tracking.</p></li>
      </ul>
    </div>
    <div class="beat" data-in="0.74" data-out="0.935">
      <h2>Keeping it running</h2>
      <ul>
        <li><h3>Ledgerline <a href="https://github.com/iggym21/Ledgerline" target="_blank" rel="noopener noreferrer" aria-label="Ledgerline on GitHub">VIEW →</a></h3><p>A replicated storage engine in C++20, sustaining <b>17.5–18k writes/sec</b>. If the leader dies, another node takes over in <b>11–12ms</b> with zero data loss.</p></li>
      </ul>
      <button id="kill" type="button">Kill the leader</button>
      <p id="kill-say" role="status">Slowed down here so you can see it.</p>
    </div>
    <nav id="stops" aria-label="Flight stops">
      <button type="button" data-go="0.32">Markets</button><button type="button" data-go="0.59">Basketball</button><button type="button" data-go="0.84">Infrastructure</button><a href="#about">Skip</a>
    </nav>
   </div>
''')
# Centre-line detection, because the hero is now several screens tall.
r("}, { threshold: 0.4 });", "}, { rootMargin: '-50% 0px -50% 0px' });")
# The thread picks up where the river leaves the screen, and starts drawing there.
r("const startY = pageY(cue) + 10;", "const heroEl = document.getElementById('hero'), live = document.documentElement.classList.contains('live');\n      const startY = live ? pageY(heroEl) + heroEl.offsetHeight - 90 : pageY(cue) + 10;")
r("          start: 0,\n", "          start: () => document.documentElement.classList.contains('live') ? document.getElementById('hero').offsetHeight - window.innerHeight : 0,\n")
r("      // Hero cinematic exit\n      gsap.timeline({", "      // Hero cinematic exit (the flight handles its own)\n      if (!document.documentElement.classList.contains('live')) gsap.timeline({")
r('</body>', '  <script type="module" src="assets/signals.js"></script>\n</body>')
pathlib.Path('prototypes/signals.html').write_text(s)
