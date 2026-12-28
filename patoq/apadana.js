// The picture of the first page: Apadana, the hall in which people were heard. Ours is a patoq.
//   Friends sit around an open book. One asks, another answers, the answer goes into the book, and one flower on the steps turns to gold.
//   A carpet leads through the columns to them. Somebody new comes along it and sits down. One seat is free: it is yours.
//   Three small agents wait on the lowest step. They run and fetch, but a person checks their pages before anything goes into the book.
//   Each column is a part of the book. Mirza is the host (mirza.js).
// One canvas, no package. What stands still is drawn once and kept; the rest at most 30 times a second, and only while something happens.
addEventListener('DOMContentLoaded', () => {
  'use strict';
  const home = document.querySelector('#home'), canvas = home?.querySelector('.apadana'); if (!canvas) return;
  const front = canvas.getContext('2d'), back = document.createElement('canvas').getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let g = front;
  const { PI, sin, cos, min, max, abs, hypot, round } = Math, TAU = PI * 2;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, fa = () => home.lang === 'fa';

  /* What they say to each other. Short, true, and from the lessons */
  const TALKS = [ // [who asks, who answers, English, Persian, true if the agents do the work between the question and the answer]
    [3, 2, 'My code gives an error!', 'Read its last line first.', 'کدم خطا می‌ده!', 'اول خط آخرش رو بخون.'],
    [4, 0, 'Where do I start?', 'Right here. Sit down, have some tea.', 'از کجا شروع کنم؟', 'از همین‌جا. بشین، یه چای بخور.'],
    [2, 3, 'Agents, count these samples, please.', 'Thanks! First I check it myself.', 'ایجنت‌ها، این نمونه‌ها رو می‌شمارید؟', 'دستتون درد نکنه! اول خودم چکش می‌کنم.', true],
    [2, 1, 'I have 1,000 cells. Is that a lot?', 'From how many people?', 'هزار تا سلول دارم. زیاده؟', 'از چند نفر؟'],
    [1, 3, 'AI says it is right. Do I believe it?', 'Check it with your own data.', 'هوش مصنوعی می‌گه درسته. قبول کنم؟', 'با داده خودت امتحانش کن.'],
    [0, 4, 'I am late. Can I still learn this?', 'I started last week!', 'برای من دیر نشده؟', 'من خودم هفته پیش شروع کردم!'],
    [4, 1, 'I forgot what we said.', 'It is in the book. Come back any time.', 'یادم رفت چی گفتیم.', 'توی کتاب هست. هر وقت خواستی برگرد.'],
    [3, 0, 'Is a small p-value enough?', 'How big is the difference?', 'پی‌ولیو کوچیکه، کافیه؟', 'خود تفاوت چقدر بزرگه؟'],
  ];

  /* Colours come from book.css, so day and night follow the page */
  let C = {}, night = true;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const blend = (a, b, t) => a.map((v, i) => round(mix(v, b[i], t))), ink = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const CLOTH = { lapis: '#2f5183', garnet: '#7f3240', water: '#3d7873', gold: '#b48c46', cream: '#ddd3bd', plum: '#5a4766', ink: '#2b3140', wood: '#5f4532', veil: '#9db4b8' }; for (const k in CLOTH) CLOTH[k] = rgb(CLOTH[k]);
  function colours() {
    const css = getComputedStyle(document.documentElement), v = (name) => rgb(css.getPropertyValue('--' + name).trim());
    night = document.documentElement.dataset.theme !== 'day';
    const bg = v('bg'), text = v('text'), gold = v('gold'), stone = v('stone-1'), dark = v('stone-3');
    C = { bg, text, gold, stone, dark, font: css.getPropertyValue('--font'), lapis: v('lapis'), lit: night ? blend(bg, stone, .62) : blend(v('panel'), stone, .25), shade: night ? blend(bg, stone, .13) : blend(bg, dark, .62), line: night ? blend(stone, text, .35) : dark, disc: night ? blend(text, bg, .06) : blend(gold, [255, 196, 92], .82) };
  }

  /* The hall: x to the side, y up, z away from us */
  const EYE = { y: 2.5, z: -13 }, ROWS = [0, 6.2, 13.4], TOP = 8.9, ROOF = 12.35, EDGE = -2.7, STEP = .52, FAR = 27;
  let W = 0, H = 0, ratio = 1, S = 1, sky = 0, side = 6, stale = true;
  const at = (x, y, z) => { const s = S * -EYE.z / (z - EYE.z); return [W / 2 + x * s, sky - (y - EYE.y) * s, s]; };
  const columns = ROWS.flatMap((z, row) => [-1, 1].map((hand) => ({ hand, row, z, glow: 0 })));
  function measure() {
    const box = canvas.getBoundingClientRect(); if (!box.width) return;
    W = box.width; H = box.height; ratio = min(devicePixelRatio || 1, W * H > 5e5 ? 1.5 : 2); size();
    S = H * .93 / (ROOF + 4.6); sky = H - 1.5 - (EYE.y + 3 * STEP) * S * -EYE.z / (EDGE - 3 - EYE.z); side = clamp(W * .385 / S, 4.6, 8.6);
  }
  function size() { for (const c of [canvas, back.canvas]) { c.width = round(W * ratio); c.height = round(H * ratio); } stale = true; }

  /* ---------- What stands still ---------- */
  let rise = 1; // sun or moon. When the theme changes, one goes down and the other comes up
  function heaven() {
    const r = 2.9 * S, x = W / 2, line = at(0, 0, FAR)[1], y = line - r * .84 + (1 - ease(rise)) * r * 2.2, far = max(r * 1.2, min(r * 3, y - 4));
    g.save(); g.beginPath(); g.rect(0, 0, W, line + 1); g.clip();
    if (night) for (let i = 0; i < 34; i++) { const a = abs(sin(i * 12.9898) * 43758.5) % 1, b = abs(sin(i * 78.233 + 1) * 12543.1) % 1; g.fillStyle = ink(C.text, .18 + .4 * ((i * 7) % 5) / 5); g.beginPath(); g.arc(W * (.06 + .88 * a), line * (.04 + .74 * b), .6 + (i % 3) * .3, 0, TAU); g.fill(); }
    const halo = g.createRadialGradient(x, y, r * .9, x, y, far); halo.addColorStop(0, ink(C.disc, night ? .17 : .34)); halo.addColorStop(1, ink(C.disc, 0)); g.fillStyle = halo; g.fillRect(0, 0, W, line + 1);
    const face = g.createLinearGradient(0, y - r, 0, y + r); face.addColorStop(0, ink(C.disc)); face.addColorStop(1, ink(blend(blend(C.disc, C.gold, .45), C.bg, night ? .42 : .1))); g.fillStyle = face; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.restore();
  }
  function wall() { // far behind: the wall with its stepped crown, and cypresses as on the reliefs
    for (const hand of [-1, 1]) for (const [x, h] of [[6.2, 5.6], [9.4, 6.8], [15.5, 6.2], [18.8, 5.2]]) { const [a, b, s] = at(hand * x, 0, FAR + 2), w = h * .13 * s; g.fillStyle = ink(blend(C.bg, blend(CLOTH.water, C.dark, .35), night ? .3 : .62)); g.beginPath(); g.moveTo(a, b - h * s); g.bezierCurveTo(a + w * 1.5, b - h * .55 * s, a + w * 1.3, b, a, b); g.bezierCurveTo(a - w * 1.3, b, a - w * 1.5, b - h * .55 * s, a, b - h * s); g.fill(); }
    g.beginPath();
    for (const hand of [-1, 1]) {
      let first = true; const to = (x, h) => { const p = at(hand * x, h, FAR); g[first ? 'moveTo' : 'lineTo'](p[0], p[1]); first = false; }, far = side + 22; to(3.6, 0); to(3.6, 1.5);
      for (let x = 3.9; x < far; x += 2.6) for (const [dx, h] of [[0, 0], [0, .5], [.35, .5], [.35, 1], [.7, 1], [.7, 1.5], [1.4, 1.5], [1.4, 1], [1.75, 1], [1.75, .5], [2.1, .5], [2.1, 0]]) to(x + dx, 1.5 + h); to(far, 0);
    }
    g.fillStyle = ink(blend(C.bg, C.stone, night ? .16 : .5)); g.fill();
  }
  const quad = (fill, ...p) => { g.fillStyle = fill; g.beginPath(); for (const [x, y, z] of p) { const q = at(x, y, z); g.lineTo(q[0], q[1]); } g.fill(); };
  function rosette(x, y, r, col) { g.fillStyle = col; for (let i = 0; i < 12 && r > 3.4; i++) { const a = i / 12 * TAU; g.beginPath(); g.ellipse(x + cos(a) * r * .66, y + sin(a) * r * .66, r * .33, r * .13, a, 0, TAU); g.fill(); } g.beginPath(); g.arc(x, y, r > 3.4 ? r * .24 : r * .7, 0, TAU); g.fill(); }
  function ground() {
    const line = at(0, 0, FAR)[1], floor = g.createLinearGradient(0, line, 0, H); floor.addColorStop(0, ink(blend(C.bg, C.stone, night ? .2 : .42))); floor.addColorStop(1, ink(blend(C.bg, C.stone, night ? .07 : .2))); g.fillStyle = floor; g.fillRect(0, line, W, H - line);
    g.strokeStyle = ink(C.line, night ? .13 : .2); g.lineWidth = 1; g.beginPath();
    for (let i = -6; i <= 6; i++) if (i) { const p = at(i * side / 3, 0, FAR), q = at(i * side / 3, 0, EDGE); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } for (const z of [2.8, 9.6, 17]) { const y = at(0, 0, z)[1]; g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
    for (let i = 0; i < 3; i++) { // three steps, with the twelve-leaved flower of Persepolis
      const [, up, s] = at(0, -i * STEP, EDGE - i), down = at(0, -(i + 1) * STEP, EDGE - i)[1]; g.fillStyle = ink(blend(C.bg, C.stone, night ? .15 : .55)); g.fillRect(0, up, W, down - up); g.fillStyle = ink(C.line, night ? .5 : .55); g.fillRect(0, round(up), W, 1);
      for (let x = 2.3; x * s < W / 2; x += .78) for (const h of [-1, 1]) rosette(W / 2 + h * x * s, (up + down) / 2 + .5, STEP * .33 * s, ink(C.line, night ? .3 : .42));
    }
  }
  function carpet() { // the way in: from the light, between the columns, down the steps to the reader
    const lap = blend(CLOTH.lapis, C.bg, night ? .45 : .08), rim = blend(CLOTH.garnet, C.bg, night ? .4 : .06), gold = ink(blend(CLOTH.gold, C.bg, night ? .25 : 0), .9), w = 1.3, v = 1.06;
    const flat = (y, a, b) => { quad(ink(rim), [-w, y, a], [w, y, a], [w, y, b], [-w, y, b]); quad(ink(lap), [-v, y, a], [v, y, a], [v, y, b], [-v, y, b]); }, fall = (z, a, b) => { quad(ink(blend(rim, [0, 0, 0], .25)), [-w, a, z], [w, a, z], [w, b, z], [-w, b, z]); quad(ink(blend(lap, [0, 0, 0], .25)), [-v, a, z], [v, a, z], [v, b, z], [-v, b, z]); };
    flat(0, FAR, EDGE); for (let i = 0; i < 3; i++) { fall(EDGE - i, -i * STEP, -(i + 1) * STEP); flat(-(i + 1) * STEP, EDGE - i, EDGE - i - 1); }
    const flower = (y, z, r) => { quad(gold, [-r * 1.15, y, z], [0, y, z - r], [r * 1.15, y, z], [0, y, z + r]); quad(ink(rim), [-r * .66, y, z], [0, y, z - r * .6], [r * .66, y, z], [0, y, z + r * .6]); };
    for (let z = 22; z > EDGE + .7; z -= 1.9) flower(0, z, .66); for (let i = 0; i < 3; i++) flower(-(i + 1) * STEP, EDGE - i - .5, .36);
    g.strokeStyle = gold; g.lineWidth = 1; for (const x of [-w, -v, v, w]) { g.beginPath(); let p = at(x, 0, FAR); g.moveTo(p[0], p[1]); for (let i = 0; i <= 3; i++) for (const q of [at(x, -i * STEP, EDGE - max(0, i - 0)), i < 3 ? at(x, -(i + 1) * STEP, EDGE - i) : null]) if (q) g.lineTo(q[0], q[1]); g.stroke(); }
  }
  const BULL = [[0, -.35], [1.15, -.35], [1.5, -.42], [2.02, -.36], [2.2, -.12], [2.0, .1], [1.72, .16], [1.86, .42], [1.72, .82], [1.82, 1.02], [2.2, .92], [2.42, 1.06], [2.4, 1.3], [2.08, 1.56], [1.92, 1.86], [1.72, 2.0], [1.3, 1.86], [1.04, 1.5], [.82, 1.02], [.5, .84], [0, .82]];
  const smooth = (list, to) => { for (let i = 1; i < list.length - 1; i++) { const p = to(list[i]), n = to(list[i + 1]); g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); } const e = to(list.at(-1)); g.lineTo(e[0], e[1]); };
  function bulls(x, y, u, line, body) {
    for (const hand of [-1, 1]) {
      const to = ([a, b]) => [x + hand * a * u, y - b * u]; g.beginPath(); const p = to(BULL[0]); g.moveTo(p[0], p[1]); smooth(BULL, to); g.closePath(); g.fillStyle = body; g.fill(); g.strokeStyle = line; g.stroke();
      const curve = (list) => { const q = to(list[0]); g.moveTo(q[0], q[1]); smooth(list, to); };
      g.beginPath(); curve([[1.74, 1.96], [1.98, 2.2], [2.2, 2.22], [2.3, 2.5]]); // horn
      if (u > 9) { curve([[1.42, 1.82], [1.2, 1.98], [1.02, 1.8], [1.3, 1.62]]); curve([[1.72, .16], [1.4, .1], [1.1, -.02], [1.02, -.3]]); curve([[1.62, .92], [1.36, .72], [1.3, .4], [1.44, .2]]); curve([[1.38, 1.06], [1.12, .8], [1.06, .46], [1.2, .2]]); } // ear, leg, curls
      g.stroke(); if (u > 9) { const e = to([1.86, 1.5]); g.fillStyle = line; g.beginPath(); g.arc(e[0], e[1], max(.8, u * .07), 0, TAU); g.fill(); }
    }
  }
  function column(c) {
    const [x, foot, s] = at(c.hand * side, 0, c.z), top = at(0, TOP, c.z)[1], h = foot - top, r = .56 * s, fog = c.row * .24, lit = blend(C.lit, C.bg, fog), shade = blend(C.shade, C.bg, fog * .6), line = blend(C.line, C.bg, fog);
    const stone = (w) => { const f = g.createLinearGradient(x + w * c.hand, 0, x - w * c.hand, 0); f.addColorStop(0, ink(shade)); f.addColorStop(.62, ink(blend(shade, lit, .55))); f.addColorStop(1, ink(lit)); return f; }, n = clamp(round(r * 1.05), 10, 22);
    g.lineJoin = g.lineCap = 'round'; g.fillStyle = stone(r); g.beginPath(); for (const [a, b] of [[-1.04, foot], [1.04, foot], [.88, top], [-.88, top]]) g.lineTo(x + a * r, b); g.fill(); g.lineWidth = max(.7, s * .03);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + .13; if (cos(a) < .06) continue; g.strokeStyle = ink(line, .5 * (.35 + .65 * cos(a))); g.beginPath(); g.moveTo(x + sin(a) * r * 1.04, foot); g.lineTo(x + sin(a) * r * .88, top); g.stroke(); }
    g.strokeStyle = ink(line, .75);
    g.fillStyle = stone(r * 1.7); g.beginPath(); g.moveTo(x - r * 1.12, foot - .95 * s); g.bezierCurveTo(x - r * 1.2, foot - .5 * s, x - r * 1.75, foot - .4 * s, x - r * 1.75, foot - .16 * s); g.lineTo(x - r * 1.75, foot); g.lineTo(x + r * 1.75, foot); g.lineTo(x + r * 1.75, foot - .16 * s); g.bezierCurveTo(x + r * 1.75, foot - .4 * s, x + r * 1.2, foot - .5 * s, x + r * 1.12, foot - .95 * s); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - r * 1.75, foot - .16 * s); g.lineTo(x + r * 1.75, foot - .16 * s); g.stroke();
    g.fillStyle = stone(r * 1.4); g.beginPath(); g.moveTo(x - r * .9, top); g.quadraticCurveTo(x - r * .95, top - .36 * s, x - r * 1.45, top - .52 * s); g.lineTo(x - r * 1.45, top - .74 * s); g.lineTo(x + r * 1.45, top - .74 * s); g.lineTo(x + r * 1.45, top - .52 * s); g.quadraticCurveTo(x + r * .95, top - .36 * s, x + r * .9, top); g.closePath(); g.fill(); g.stroke();
    bulls(x, top - 1.0 * s, .72 * s, ink(line, .85), stone(1.5 * s));
  }
  function beams(row) { // cedar beams on the backs of the bulls: along the hall, then across it
    const z = ROWS[row], to = ROWS[row + 1] ?? FAR, fog = (r) => blend(blend(C.shade, C.lit, night ? .3 : .4), C.bg, r * .24), a = 10.55, b = 12.02, c = 12.8;
    for (const h of [-1, 1]) { const x = h * side, i = x - h * .44, o = x + h * .44; quad(ink(blend(fog(row + .5), C.shade, .5)), [i, a, z], [o, a, z], [o, a, to], [i, a, to]); quad(ink(fog(row + .5)), [i, a, z], [i, b, z], [i, b, to], [i, a, to]); }
    return () => { const far = W / S + 12; for (const h of [-1, 1]) quad(ink(fog(row)), [h * side - .44, a, z - .4], [h * side + .44, a, z - .4], [h * side + .44, b, z - .4], [h * side - .44, b, z - .4]);
      quad(ink(blend(fog(row), C.shade, .65)), [-far, b, z - .5], [far, b, z - .5], [far, b, z + .5], [-far, b, z + .5]); quad(ink(blend(fog(row), C.lit, .25)), [-far, b, z - .5], [far, b, z - .5], [far, c, z - .5], [-far, c, z - .5]);
      g.fillStyle = ink(blend(C.line, C.bg, row * .24), .55); for (const y of [b + .14, c]) g.fillRect(0, round(at(0, y, z - .5)[1]), W, 1); };
  }
  function hearth() { if (!night) return; const [x, y, s] = at(0, 0, -1.5), r = 8.5 * s; g.save(); g.translate(x, y); g.scale(1, .34); const h = g.createRadialGradient(0, 0, 0, 0, 0, r); h.addColorStop(0, ink([255, 176, 80], .13)); h.addColorStop(1, ink([255, 176, 80], 0)); g.fillStyle = h; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); } // the light of the book on the floor
  function stand() { g = back; g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, W, H); heaven(); wall(); ground(); carpet(); hearth(); for (let row = ROWS.length; row--;) { const across = beams(row); for (const c of columns) if (c.row === row) column(c); across(); } for (const f of flowers) if (f.on && f.lit === 1) flowerOf(f); seat(); g = front; stale = rise < 1; }

  /* ---------- The flowers of the lowest step: one turns to gold for each answer ---------- */
  const flowers = Array.from({ length: 10 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (2.3 + (i >> 1) * .78), on: false, lit: 0 })), warm = .55;
  const spot = (f) => { const [x, up, s] = at(f.x, -2 * STEP, EDGE - 2), low = at(0, -3 * STEP, EDGE - 2)[1]; return [x, (up + low) / 2 + .5, s]; };
  function flowerOf(f) { const [x, y, s] = spot(f); rosette(x, y, STEP * .33 * s * (1 + .25 * sin(PI * f.lit)), ink(night ? [226, 178, 92] : [176, 122, 32], f.lit)); }

  /* ---------- The people. One unit is about the length of a leg; the origin is the seat ---------- */
  const BODY = .88, SKIN = ['#e3b08a', '#d39a72', '#c58a62', '#e8bd98', '#b97d58'].map(rgb), oval = (x, y, a, b, turn, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); g.fill(); };
  const people = [
    { x: -4.35, y: 0, z: -1.3, way: 'cross', cloth: 'plum', legs: 'ink', trim: 'gold', hair: '#d8d4cc', head: 'shawl', has: 'tea' },
    { x: 2.75, y: 0, z: -1.5, way: 'cross', cloth: 'garnet', legs: 'cream', trim: 'gold', hair: '#2a1c17', head: 'long', has: 'book' },
    { x: -5.0, y: -STEP, z: EDGE - .8, way: 'step', cloth: 'water', legs: 'ink', trim: 'cream', hair: '#1f1715', head: 'beard', has: 'laptop' },
    { x: 4.35, y: -STEP, z: EDGE - .8, way: 'step', cloth: 'gold', legs: 'lapis', trim: 'garnet', hair: '#3a231a', head: 'curls', has: 'pen' },
    { x: -2.3, y: -STEP, z: EDGE - .8, way: 'step', cloth: 'lapis', legs: 'wood', trim: 'gold', hair: '#17120f', head: 'short', has: 'bag', comes: true },
  ].map((p, i) => ({ ...p, i, hair: rgb(p.hair), skin: SKIN[i], turn: 0, nod: 0, up: 0, sit: 1, step: 0, beat: i * 1.7, px: p.x, py: p.y, pz: p.z }));
  const limb = (col, w, ...p) => { g.strokeStyle = ink(col); g.lineWidth = w; g.beginPath(); g.moveTo(p[0][0], p[0][1]); p.length > 2 ? g.quadraticCurveTo(p[1][0], p[1][1], p[2][0], p[2][1]) : g.lineTo(p[1][0], p[1][1]); g.stroke(); };
  function arm(p, col, hand, to) { // the elbow finds its own place
    const a = [hand * .43, p.hip - .8], d = hypot(to[0] - a[0], to[1] - a[1]), k = min(d, .98) / (d || 1), h = [a[0] + (to[0] - a[0]) * k, a[1] + (to[1] - a[1]) * k], out = Math.sqrt(max(0, .5 * .5 - (min(d, .98) / 2) ** 2)), nx = -(h[1] - a[1]) / (min(d, .98) || 1), ny = (h[0] - a[0]) / (min(d, .98) || 1), f = nx * hand > 0 ? 1 : -1, e = [(a[0] + h[0]) / 2 + nx * out * f, (a[1] + h[1]) / 2 + ny * out * f];
    g.lineJoin = 'round'; g.strokeStyle = ink(col); g.lineWidth = .235; g.beginPath(); g.moveTo(...a); g.lineTo(...e); g.lineTo(mix(e[0], h[0], .86), mix(e[1], h[1], .86)); g.stroke(); oval(h[0], h[1], .115, .115, 0, ink(p.tan)); return h;
  }
  function glassOfTea(x, y, k = 1) { g.fillStyle = ink([255, 255, 255], .35); g.beginPath(); g.moveTo(x - .11 * k, y - .3 * k); g.quadraticCurveTo(x - .04 * k, y - .15 * k, x - .1 * k, y); g.lineTo(x + .1 * k, y); g.quadraticCurveTo(x + .04 * k, y - .15 * k, x + .11 * k, y - .3 * k); g.fill(); g.fillStyle = ink([176, 74, 28], .95); g.beginPath(); g.moveTo(x - .095 * k, y - .23 * k); g.quadraticCurveTo(x - .035 * k, y - .13 * k, x - .085 * k, y - .02 * k); g.lineTo(x + .085 * k, y - .02 * k); g.quadraticCurveTo(x + .035 * k, y - .13 * k, x + .095 * k, y - .23 * k); g.fill(); }
  function person(p) {
    const [x, y, s] = at(p.px, p.py, p.pz), u = s * BODY, dim = night ? .3 - .2 * warm : 0, tone = (c) => blend(c, [16, 14, 24], dim), cloth = tone(CLOTH[p.cloth]), legs = tone(CLOTH[p.legs]), trim = tone(CLOTH[p.trim]), hair = tone(p.hair), dark = blend(cloth, [0, 0, 0], .22), breath = sin(p.beat) * .012 * calm;
    p.tan = tone(p.skin); g.save(); g.translate(x, y); g.scale(u, u); g.lineCap = 'round';
    const k = ease(p.sit); p.hip = p.way === 'cross' ? -.16 : mix(-1.16, -.16, k); const hip = p.hip, low = p.way === 'cross' ? 0 : STEP * k;
    oval(0, low + .02, mix(.5, .85, k), .11, 0, night ? 'rgba(0,0,0,.35)' : ink(C.dark, .3));
    const shoe = tone(CLOTH.wood);
    if (p.way === 'cross') { g.fillStyle = ink(legs); g.beginPath(); g.moveTo(-.98, -.1); g.quadraticCurveTo(-.9, -.44, -.3, -.42); g.lineTo(.3, -.42); g.quadraticCurveTo(.9, -.44, .98, -.1); g.quadraticCurveTo(.5, .12, 0, 0); g.quadraticCurveTo(-.5, .12, -.98, -.1); g.fill(); limb(blend(legs, [0, 0, 0], .28), .03, [-.62, -.06], [-.1, -.2], [.42, -.03]); oval(.52, -.03, .17, .075, -.1, ink(shoe)); }
    else for (const h of [-1, 1]) { const swing = p.step ? sin(p.step + (h > 0 ? PI : 0)) : 0, foot = [h * mix(.17, .33, k), low - max(0, swing) * .16], knee = [h * mix(.2, .4, k), mix(-.6, -.36, k) - max(0, swing) * .1]; g.lineJoin = 'round'; g.strokeStyle = ink(h > 0 ? legs : blend(legs, [0, 0, 0], .14)); g.lineWidth = .29; g.beginPath(); g.moveTo(h * .17, hip); g.lineTo(...knee); g.lineTo(foot[0], foot[1] - .12); g.stroke(); oval(foot[0] + h * .03, foot[1] - .03, .17, .085, 0, ink(shoe)); }
    // where the hands are
    const up = ease(p.up), a = hip, rest = { tea: [[-.34, a - .3], [.3, a - .5 - .22 * p.sip]], book: [[-.3, a - .36], [.3, a - .36]], laptop: [[-.24, a - .26], [.24, a - .26]], pen: [[-.36, a - .24], [.2, a - .3]], bag: [[mix(-.56, -.34, k), a + mix(0, -.24, k)], [mix(.56, .32, k), a + mix(0, -.26, k)]] }[p.has], hands = [rest[0], [mix(rest[1][0], .66, up), mix(rest[1][1], a - 1.5 - sin(now * 7) * .05 * up, up)]];
    if (p.head === 'long') { g.fillStyle = ink(hair); g.beginPath(); g.roundRect(-.36, a - 1.62, .72, .98, .3); g.fill(); } if (p.head === 'shawl') { g.fillStyle = ink(tone(CLOTH.veil)); g.beginPath(); g.moveTo(0, a - 1.86); g.bezierCurveTo(-.6, a - 1.8, -.4, a - 1.05, -.6, a - .62); g.lineTo(.6, a - .62); g.bezierCurveTo(.4, a - 1.05, .6, a - 1.8, 0, a - 1.86); g.fill(); }
    g.fillStyle = ink(cloth); g.beginPath(); g.moveTo(-.42, a + .1); g.bezierCurveTo(-.36, a - .4, -.54, a - .66, -.47, a - .84 - breath); g.quadraticCurveTo(-.4, a - .97 - breath, -.13, a - 1 - breath); g.lineTo(.13, a - 1 - breath); g.quadraticCurveTo(.4, a - .97 - breath, .47, a - .84 - breath); g.bezierCurveTo(.54, a - .66, .36, a - .4, .42, a + .1); g.quadraticCurveTo(0, a + .2, -.42, a + .1); g.fill();
    limb(p.tan, .2, [0, a - .98], [0, a - 1.12]); g.strokeStyle = ink(trim); g.lineWidth = .06; g.beginPath(); g.moveTo(-.17, a - .99); g.quadraticCurveTo(0, a - .8, .17, a - .99); g.moveTo(0, a - .86); g.lineTo(0, a - .45); g.stroke();
    head(p, a - 1.36 - breath, hair, tone);
    if (p.has === 'book') { g.fillStyle = ink(tone(CLOTH.wood)); g.beginPath(); g.moveTo(-.4, a - .62); g.lineTo(0, a - .54); g.lineTo(.4, a - .62); g.lineTo(.4, a - .2); g.lineTo(0, a - .12); g.lineTo(-.4, a - .2); g.fill(); limb(trim, .025, [0, a - .54], [0, a - .12]); }
    if (p.has === 'laptop') { g.fillStyle = ink(tone([150, 154, 160])); g.beginPath(); g.roundRect(-.42, a - .68, .84, .5, .05); g.fill(); g.fillStyle = ink(tone([112, 116, 122])); g.fillRect(-.46, a - .2, .92, .06); oval(0, a - .43, .055, .055, 0, ink(trim)); }
    if (p.has === 'pen') { g.save(); g.translate(-.06, a - .22); g.rotate(-.1); g.fillStyle = ink(tone(CLOTH.cream)); g.fillRect(-.34, -.1, .62, .2); g.restore(); } if (p.has === 'bag') limb(tone(CLOTH.wood), .06, [-.36, a - .93], [.1, a - .5], [.4, a - .1]);
    for (const h of [-1, 1]) { const at_ = arm(p, h < 0 ? dark : cloth, h, hands[h < 0 ? 0 : 1]); if (p.has === 'tea' && h > 0 && up < .5) glassOfTea(at_[0] - .05, at_[1] - .02, 1.05); if (p.has === 'pen' && h > 0) limb(tone(CLOTH.garnet), .045, [at_[0] - .1, at_[1] + .12], [at_[0] + .06, at_[1] - .14]); }
    g.restore();
  }
  function head(p, y, hair, tone) {
    const t = p.turn, r = .325, skin = ink(p.tan), low = p.nod * .05; g.save(); g.translate(t * .03, y); g.rotate(t * .05);
    if (p.head === 'curls') for (let i = 0; i < 11; i++) { const a = PI * (.92 + i * .116); oval(cos(a) * .33, sin(a) * .33 - .04, .15, .15, 0, ink(hair)); } if (p.head === 'long' || p.head === 'short' || p.head === 'beard') oval(-t * .03, -.06, .365, .385, 0, ink(hair));
    for (const h of [-1, 1]) if (p.head !== 'long' && p.head !== 'shawl') oval(h * r - t * .05, .03, .06, .085, 0, skin);
    oval(0, 0, r, .365, 0, skin);
    if (p.head === 'beard') { g.fillStyle = ink(hair); g.beginPath(); g.moveTo(-.325, -.02); g.quadraticCurveTo(-.34, .42, 0, .45); g.quadraticCurveTo(.34, .42, .325, -.02); g.quadraticCurveTo(.24, .15, .12 + t * .05, .13); g.quadraticCurveTo(t * .1, .08, -.12 + t * .05, .13); g.quadraticCurveTo(-.24, .15, -.325, -.02); g.fill(); }
    // the face looks where the talk is
    const f = t * .13, ink_ = ink(tone([38, 26, 24])), shut = p.beat % 5.3 < .16 * calm; for (const h of [-1, 1]) { if (shut) limb(tone([38, 26, 24]), .025, [f + h * .125 - .035, low - .01], [f + h * .125 + .035, low - .01]); else oval(f + h * .125, low - .01, .032, .042, 0, ink_); limb(p.head === 'shawl' ? hair : tone([38, 26, 24]), .025, [f + h * .125 - .055, low - .1 - p.up * .02], [f + h * .125, low - .125 - p.up * .03], [f + h * .125 + .055, low - .1 - p.up * .02]); }
    limb(blend(p.tan, [120, 50, 40], .35), .025, [f * 1.25, low + .01], [f * 1.25 + (t < 0 ? -.03 : .03), low + .08], [f * 1.25, low + .085]); if (p.says) oval(f, low + .185, .055, .02 + .035 * abs(sin(now * 11)), 0, ink(tone([110, 40, 40]))); else limb(tone([120, 50, 46]), .028, [f - .075, low + .17], [f, low + .215], [f + .075, low + .17]);
    if (p.i === 3) { g.strokeStyle = ink_; g.lineWidth = .022; for (const h of [-1, 1]) { g.beginPath(); g.arc(f + h * .125, low, .085, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(f - .04, low - .01); g.lineTo(f + .04, low - .01); g.stroke(); }
    g.fillStyle = ink(hair); g.beginPath();
    if (p.head === 'shawl') { oval(0, -.02, .1, .1, 0, 'transparent'); g.fillStyle = ink(tone(CLOTH.veil)); g.beginPath(); g.moveTo(-.36, .3); g.bezierCurveTo(-.46, -.3, -.3, -.47, 0, -.47); g.bezierCurveTo(.3, -.47, .46, -.3, .36, .3); g.bezierCurveTo(.34, -.1, .2, -.24, 0, -.25); g.bezierCurveTo(-.2, -.24, -.34, -.1, -.36, .3); g.fill(); g.fillStyle = ink(hair); g.beginPath(); g.moveTo(-.25, -.12); g.quadraticCurveTo(-.12, -.27, 0, -.26); g.quadraticCurveTo(.12, -.27, .25, -.12); g.quadraticCurveTo(.1, -.2, 0, -.19); g.quadraticCurveTo(-.1, -.2, -.25, -.12); g.fill(); }
    else if (p.head === 'long') { g.moveTo(-.35, .12); g.bezierCurveTo(-.4, -.3, -.2, -.44, .02, -.43); g.bezierCurveTo(.26, -.43, .4, -.26, .35, .12); g.bezierCurveTo(.3, -.08, .2, -.2, .06, -.24); g.bezierCurveTo(-.08, -.14, -.28, -.12, -.35, .12); g.fill(); }
    else if (p.head === 'curls') for (let i = 0; i < 6; i++) oval(-.24 + i * .096, -.27 - sin(i / 5 * PI) * .06, .105, .1, 0, ink(hair));
    else { g.moveTo(-.335, -.02); g.bezierCurveTo(-.38, -.34, -.18, -.45, .03, -.44); g.bezierCurveTo(.28, -.43, .38, -.28, .335, -.02); g.bezierCurveTo(.3, -.14, .24, -.2, .14, -.21); g.quadraticCurveTo(-.1, -.2, -.22, -.24); g.quadraticCurveTo(-.3, -.14, -.335, -.02); g.fill(); }
    g.restore();
  }
  /* ---------- The agents: small, quick, no moustache. They work; people decide ---------- */
  const tread = (z) => z > EDGE ? 0 : -STEP * min(3, 1 + (EDGE - z | 0)), WORK = 4.6; // seconds from their start to the moment they stand before the person who checks
  const agents = ['water', 'gold', 'lapis'].map((tone, i) => { const home_ = [-4.1 + i * .752, EDGE - 2.3], meet = [[2.55, 3.2, 5.75][i], EDGE - 1.7], out = [home_, [-1.28, EDGE - 1.6], [-1.28, -.6], [-.5 + i * .5, 11]], back_ = [out[3], [1.28, -.6], [1.28, EDGE - 1.4], meet]; return { i, tone, home_, meet, out, back_, px: home_[0], pz: home_[1], py: tread(home_[1]), run: 0, page: false, beat: i * 2 }; });
  function along(list, k) { const long = list.slice(1).map((p, i) => hypot(p[0] - list[i][0], p[1] - list[i][1])); let d = clamp(k) * long.reduce((a, b) => a + b); for (let i = 0; i < long.length; i++) { if (d <= long[i] || i === long.length - 1) return [mix(list[i][0], list[i + 1][0], min(1, d / long[i])), mix(list[i][1], list[i + 1][1], min(1, d / long[i]))]; d -= long[i]; } }
  function work(dt) {
    const t = talk?.team ? talk.t - 1.5 : -1; for (const a of agents) {
      const q = t - a.i * .16; let to = a.home_; a.page = false; if (t >= 0 && q > 0) { if (q < 2) to = along(a.out, ease(q / 2)); else { a.page = talk.u < 4.6; to = q < 4.3 ? along(a.back_, ease((q - 2) / 2.3)) : talk.u < 5 ? a.meet : along([a.meet, [1.3, EDGE - 2.4], a.home_], ease((talk.u - 5) / 1.3)); } }
      const d = hypot(to[0] - a.px, to[1] - a.pz); a.run = d > .004 ? a.run + dt * 17 : 0; [a.px, a.pz] = to; a.py = mix(a.py, tread(a.pz), min(1, dt * 14)); a.beat += dt;
    }
  }
  function agent(a) {
    const [x, y, s] = at(a.px, a.py, a.pz), dim = night ? .28 - .18 * warm : 0, tone = (c) => blend(c, [16, 14, 24], dim), col = tone(CLOTH[a.tone]), hop = a.run ? abs(sin(a.run)) * .07 : 0; g.save(); g.translate(x, y); g.scale(s * .7, s * .7); g.lineCap = 'round'; oval(0, .01, .24, .05, 0, night ? 'rgba(0,0,0,.35)' : ink(C.dark, .3)); g.translate(0, -hop);
    for (const h of [-1, 1]) limb(tone(C.text), .065, [h * .1, -.2], [h * .1 + (a.run ? sin(a.run + (h > 0 ? PI : 0)) * .1 : 0), -.02 + hop - (a.run ? max(0, cos(a.run + (h > 0 ? PI : 0))) * .08 : 0)]); limb(tone(C.text), .045, [0, -.68], [0, -.8]); oval(0, -.83, .05, .05, 0, ink(tone(C.text)));
    g.fillStyle = ink(col); g.beginPath(); g.roundRect(-.27, -.7, .54, .52, .13); g.fill(); g.fillStyle = ink([16, 23, 28]); g.beginPath(); g.roundRect(-.19, -.62, .38, .2, .1); g.fill(); const e = clamp(-a.px / 5, -1, 1) * .05, shut = a.beat % 4.1 < .14 * calm; for (const h of [-1, 1]) oval(h * .075 + e, -.52, .026, shut ? .008 : .045, 0, ink([244, 239, 230]));
    if (a.page) { g.fillStyle = ink(tone([250, 245, 230])); g.fillRect(-.24, -1.3, .48, .42); g.strokeStyle = ink(CLOTH.ink, .55); g.lineWidth = .025; g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(-.16, -1.2 + i * .11); g.lineTo(i === 2 ? .04 : .16, -1.2 + i * .11); } g.stroke(); for (const h of [-1, 1]) limb(col, .055, [h * .27, -.45], [h * .33, -.7], [h * .22, -.92]);
      const k = talk ? ease((talk.u - 3.7 - a.i * .16) / .25) : 0; if (k > 0) { oval(.24, -1.3, .15 * k, .15 * k, 0, ink(tone([46, 140, 96]))); g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = .045; g.beginPath(); g.moveTo(.17, -1.3); g.lineTo(.22, -1.24); g.lineTo(.32, -1.37); if (k > .8) g.stroke(); } }
    g.restore();
  }

  /* The free seat: a cushion and a glass of tea. It is yours */
  const YOU = [2.05, -STEP, EDGE - .8];
  function seat() { const [x, y, s] = at(...YOU), c = blend(CLOTH.garnet, C.bg, night ? .3 : .04); g.save(); g.translate(x, y); g.scale(s, s); oval(0, .03, .78, .12, 0, night ? 'rgba(0,0,0,.35)' : ink(C.dark, .3)); g.fillStyle = ink(c); g.beginPath(); g.roundRect(-.68, -.27, 1.36, .32, .15); g.fill(); g.strokeStyle = ink(blend(CLOTH.gold, C.bg, night ? .2 : 0)); g.lineWidth = .035; g.beginPath(); g.moveTo(-.58, -.11); for (let i = 0; i <= 8; i++) g.lineTo(-.56 + i * .14, i % 2 ? -.17 : -.05); g.stroke(); oval(1.0, .02, .2, .05, 0, ink(blend(CLOTH.cream, C.bg, night ? .25 : 0))); glassOfTea(1.0, .03, 1.1); g.restore(); }
  function steam() { g.lineCap = 'round'; for (const [a, b, c, h] of [[YOU[0] + 1, YOU[1] + .4, YOU[2], .55]]) for (let i = 0; i < 2; i++) { const [x, y, s] = at(a + (i - .5) * .13, b, c), t = (now * .35 + i * .5) % 1; g.strokeStyle = ink(C.text, .2 * sin(PI * t) * calm); g.lineWidth = max(1, .05 * s); g.beginPath(); for (let j = 0; j <= 6; j++) { const v = j / 6; g[j ? 'lineTo' : 'moveTo'](x + sin(v * 5 + now * 2 + i) * .06 * s, y - (t * .35 + v * h) * s); } g.stroke(); } }

  /* ---------- The book in the middle ---------- */
  const BOOK = [0, .1, -1.75]; let page = 1, written = 0;
  function book() {
    const [bx, by, bz] = BOOK, w = 1, paper = blend(CLOTH.cream, [255, 250, 235], .5), dim = blend(paper, C.bg, night ? .22 - .16 * warm : 0), leaf = (a, col) => { const x = cos(a) * w, y = sin(a) * w * .75; quad(col, [bx, by, bz - .5], [bx + x, by + .08 + y, bz - .5], [bx + x, by + .5 + y, bz + .55], [bx, by + .42, bz + .55]); };
    if (night || page < 1) { const [x, y, s] = at(bx, by + .3, bz), r = 2.3 * s, h = g.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, ink([255, 214, 140], .16 + .3 * sin(PI * clamp(page)))); h.addColorStop(1, ink([255, 214, 140], 0)); g.fillStyle = h; g.fillRect(x - r, y - r, r * 2, r * 2); }
    quad(ink(blend(CLOTH.wood, C.bg, night ? .2 : 0)), [bx - w * 1.07, by, bz - .56], [bx + w * 1.07, by, bz - .56], [bx + w * 1.07, by + .5, bz + .6], [bx - w * 1.07, by + .5, bz + .6]); leaf(.03, ink(dim)); leaf(PI - .03, ink(blend(dim, C.dark, .07)));
    g.strokeStyle = ink(CLOTH.ink, .5); g.lineWidth = max(.7, S * .022); g.beginPath(); for (const h of [-1, 1]) for (let i = 0; i < 5; i++) { const v = .16 + i * .16, a = at(bx + h * .16, by + .1 + v * .42, bz + .45 - v * .95), b = at(bx + h * (i === 4 ? .5 : .84), by + .1 + v * .42, bz + .45 - v * .95); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
    if (page < 1) leaf(PI * ease(page), ink(blend(dim, C.dark, .12 * sin(PI * page))));
  }

  /* ---------- A talk ---------- */
  let talk = null, turn = 0, told = 0, spark = null;
  const faceOf = (p) => { const [x, y, s] = at(p.px, p.py, p.pz), hip = p.way === 'cross' ? .16 : mix(1.16, .16, ease(p.sit)); return [x, y - (hip + 1.36) * BODY * s, s]; };
  function begin(i = turn) { const t = TALKS[i % TALKS.length]; if (people[t[0]].sit < 1 || people[t[1]].sit < 1) return false; turn = i + 1; talk = { team: t[6], u: 0, by: people[t[0]], to: people[t[1]], en: [t[2], t[3]], fa: [t[4], t[5]], t: 0, flower: flowers.find((f) => !f.on) }; told++; return true; }
  function speech(p, text, a, over) { // over: the box of the other one, so that two bubbles never lie on each other
    if (a <= 0) return null; const [x, y, s] = faceOf(p), fs = clamp(H * .0275, 13, 17); g.save(); g.globalAlpha = ease(a); g.font = `600 ${fs}px ${C.font}`; g.direction = fa() ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + fs * 1.5, h = fs * (fa() ? 2.15 : 1.95), cx = clamp(x, w / 2 + W * .035, W - w / 2 - W * .035), own = y - .62 * s - h / 2, cy = (over && abs(cx - over[0]) < (w + over[2]) / 2 + 6 && abs(own - over[1]) < h * 1.18 ? mix(own, over[1] - h * 1.18, over[3]) : own) - 5 * (1 - ease(a));
    g.fillStyle = ink(C.text); g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, fs * .75); g.fill(); g.beginPath(); const tx = clamp(x, cx - w / 2 + fs, cx + w / 2 - fs); g.moveTo(tx - fs * .4, cy + h / 2 - 1); g.lineTo(tx + fs * .4, cy + h / 2 - 1); g.lineTo(mix(tx, x, .8), cy + h / 2 + fs * .5); g.fill(); g.fillStyle = ink(C.bg); g.fillText(text, cx, cy + fs * .08); g.restore(); return [cx, own, w, ease(a)];
  }
  function bubbles() { if (!talk) return; const { u: t, by, to } = talk, [q, a] = talk[fa() ? 'fa' : 'en']; const box = speech(to, a, min((t - 2.6) / .3, (5.9 - t) / .4)); speech(by, q, min((t - .35) / .3, (5.6 - t) / .4), box); }
  function flying() { if (!spark) return; const { a, b, t } = spark, k = ease(t), x = mix(a[0], b[0], k), y = mix(a[1], b[1], k) - sin(PI * k) * S * 1.1; for (let i = 0; i < 6; i++) { const q = ease(max(0, t - i * .035)), X = mix(a[0], b[0], q), Y = mix(a[1], b[1], q) - sin(PI * q) * S * 1.1; oval(X, Y, max(1, S * (.13 - i * .018)), max(1, S * (.13 - i * .018)), 0, ink([255, 206, 110], .95 - i * .15)); } }

  /* ---------- Columns are doors: each is a part of the book ---------- */
  const parts = [...home.querySelectorAll('.part')].slice(0, columns.length); let hot = null;
  const partOf = (c) => parts[c.row * 2 + ((c.hand > 0) === fa() ? 0 : 1)], nameOf = (c) => partOf(c)?.querySelector(`h2[lang=${home.lang}]`)?.textContent.replace(/\.$/, '') || '';
  const columnAt = (x, y) => columns.find((c) => { const [cx, foot, s] = at(c.hand * side, 0, c.z); return abs(x - cx) < max(.75 * s, 15) && y < foot && y > at(0, ROOF, c.z)[1]; }), personAt = (x, y) => people.find((p) => { const [cx, cy, s] = faceOf(p); return p.sit === 1 && abs(x - cx) < .75 * s && y > cy - .6 * s && y < cy + 1.9 * s; });
  function glow(c) { if (c.glow < .01) return; const [x, foot, s] = at(c.hand * side, 0, c.z), top = at(0, ROOF, c.z)[1], f = g.createLinearGradient(x - s, 0, x + s, 0); f.addColorStop(0, ink([255, 190, 90], 0)); f.addColorStop(.5, ink([255, 190, 90], .42 * c.glow)); f.addColorStop(1, ink([255, 190, 90], 0)); g.fillStyle = f; g.fillRect(x - s, top, s * 2, foot - top); }
  function sign(c) { if (c.glow < .05) return; const [x, foot] = at(c.hand * side, 0, c.z), y = mix(foot, at(0, TOP, c.z)[1], .5), fs = clamp(H * .03, 13, 18), text = nameOf(c); g.save(); g.globalAlpha = c.glow; g.font = `600 ${fs}px ${C.font}`; g.direction = fa() ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + fs * 1.6, h = fs * 2.2, cx = clamp(x, w / 2 + W * .035, W - w / 2 - W * .035); g.fillStyle = ink(C.gold); g.beginPath(); g.roundRect(cx - w / 2, y - h / 2, w, h, fs * .6); g.fill(); g.fillStyle = ink(night ? [23, 19, 10] : [255, 250, 240]); g.fillText(text, cx, y + fs * .08); g.restore(); }

  function draw() {
    if (!W) return; if (stale) stand(); front.setTransform(1, 0, 0, 1, 0, 0); front.clearRect(0, 0, canvas.width, canvas.height); front.drawImage(back.canvas, 0, 0); front.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const c of columns) glow(c); for (const f of flowers) if (f.on && f.lit < 1) flowerOf(f); let laid = false; for (const p of [...people, ...agents].sort((a, b) => b.pz - a.pz)) { if (!laid && p.pz <= BOOK[2] + .3) { book(); laid = true; } p.tone ? agent(p) : person(p); } if (!laid) book(); if (calm > .02) steam(); flying(); bubbles(); for (const c of columns) sign(c);
  }

  /* ---------- Time ---------- */
  let now = 0, until = 0, last = 0, frame = 0, seen = false, pointer = null, calm = 0, cost = 0, timer = 0; const guest = people[4], ROAD = [[0, 21], [0, 3], [-1.5, .2], [-1.55, EDGE + .2], [guest.x, EDGE - .8]];
  guest.sit = 0; [guest.px, guest.pz] = ROAD[0]; guest.leg = 0; guest.py = 0;
  function walk(dt) { // the newcomer
    if (guest.sit >= 1) return; const to = ROAD[guest.leg + 1];
    if (to) { const dx = to[0] - guest.px, dz = to[1] - guest.pz, d = hypot(dx, dz), v = (guest.pz > 3 ? 4.6 : 2.6) * dt; if (d <= v) { [guest.px, guest.pz] = to; guest.leg++; } else { guest.px += dx / d * v; guest.pz += dz / d * v; } guest.step += dt * 8.5; guest.py = mix(guest.py, guest.pz < EDGE ? guest.y : 0, min(1, dt * 12)); }
    else { guest.step = 0; guest.py = guest.y; guest.sit = min(1, guest.sit + dt * 1.7); }
  }
  function step(dt) {
    now += dt; if (rise < 1) { rise = min(1, rise + dt / 1.1); stale = true; } calm = mix(calm, now < until || talk || guest.sit < 1 ? 1 : 0, min(1, dt * 3)); walk(dt);
    for (const f of flowers) if (f.on && f.lit < 1 && (f.lit = min(1, f.lit + dt * 1.1)) === 1) stale = true; for (const c of columns) c.glow = clamp(c.glow + (c === hot ? dt * 6 : -dt * 4)); if (page < 1) page = min(1, page + dt * 1.5);
    if (talk) {
      const o = talk, t0 = o.u; o.t += dt; o.u = !o.team || o.t < 2.4 ? o.t : max(2.4, o.t - WORK); const is = (t) => t0 < t && o.u >= t, l = o.flower; // u stands still while the agents work
      if (is(4.6)) { const b = at(...BOOK); const m = agents[1], f = at(m.px, m.py + .9, m.pz); spark = { a: o.team ? f : faceOf(o.to), b: [b[0], b[1] - .4 * b[2]], t: 0 }; } if (is(5.4)) page = 0;
      if (is(5.9) && l) { const b = at(...BOOK); spark = { a: [b[0], b[1] - .4 * b[2]], b: spot(l), t: 0 }; } if (is(6.6)) { if (l) l.on = true; dispatchEvent(new Event('patoq:answer')); } if (o.u > 7.3) { talk = null; soon(told < 3 ? .7 : 9); }
    }
    if (spark && (spark.t += dt * 1.35) >= 1) spark = null;
    work(dt); const say = talk && talk.u < 5.6 ? talk.u < 2.6 ? talk.by : talk.to : null, visitor = pointer && now < until ? personAt(...pointer) : null;
    for (const p of people) {
      p.beat += dt * 1.6; p.says = say === p && (talk.u < 2.6 ? talk.t > .35 && talk.t < 2 : talk.u < 4.4); p.sip = p.has === 'tea' ? ease(sin(now * .5) * 4 - 2.6) * calm : 0;
      const me = faceOf(p), eye = p === visitor || (pointer && p.sit === 1 && !talk && now < until) ? pointer : say && say !== p ? faceOf(say) : guest.sit < 1 && guest.pz < 9 && p !== guest ? faceOf(guest) : at(BOOK[0], .4, BOOK[2]); if (p.sit === 1) p.turn = mix(p.turn, clamp((eye[0] - me[0]) / (S * 2.6), -1, 1), min(1, dt * 5)); else p.turn = 0;
      p.nod = mix(p.nod, say || visitor === p ? 0 : 1, min(1, dt * 4)); p.up = clamp(p.up + ((talk && talk.by === p && talk.t < 1.6) || p === visitor ? dt * 3.4 : -dt * 3));
    }
  }
  const busy = () => talk || spark || guest.sit < 1 || rise < 1 || page < 1 || now < until || calm > .02 || flowers.some((f) => f.on && f.lit < 1) || columns.some((c) => (c === hot ? c.glow < 1 : c.glow > 0)) || people.some((p) => p.up > 0);
  function tick(time) {
    frame = 0; if (!seen || document.hidden) return; if (time - last < 30) { frame = requestAnimationFrame(tick); return; } // 30 times a second is enough, and half the work
    const dt = min(.05, (time - last) / 1000), began = performance.now(); last = time; step(dt); draw(); cost = mix(cost, performance.now() - began, .08); if (cost > 12 && ratio > 1) { ratio = 1; size(); cost = 0; } // an old phone gets fewer points
    if (busy()) frame = requestAnimationFrame(tick);
  }
  function wake(seconds = 0) { if (still) { draw(); return; } until = max(until, now + seconds); if (!frame && seen) { last = performance.now() - 31; frame = requestAnimationFrame(tick); } }
  function soon(seconds) { clearTimeout(timer); timer = setTimeout(() => { if (told >= 9) return; if (!seen || document.hidden) { soon(4); return; } if (!talk && !begin()) soon(1); wake(); }, seconds * 1000); } // a few talks, then the evening is quiet until you come near
  function rest() { calm = 1; guest.sit = 1; [guest.px, guest.py, guest.pz] = [guest.x, guest.y, guest.z]; for (const f of flowers) { f.on = true; f.lit = 1; } begin(1); talk.t = talk.u = 3.6; for (const p of people) { p.sip = 0; p.turn = clamp(-p.x / 3, -.8, .8); } talk.by.up = 0; } // the picture for those who want no motion

  colours(); measure(); for (const p of people) p.sip = 0; if (still) rest();
  new ResizeObserver(() => { measure(); draw(); }).observe(canvas); document.fonts?.ready.then(() => draw());
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { wake(2); if (!told && !still) soon(1.6); } }, { threshold: .15 }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(1); });
  addEventListener('patoq:change', () => { const was = night; colours(); stale = true; if (was !== night && !still) { rise = 0; wake(2.5); } else draw(); });
  const stage = canvas.closest('.open'), place = (e) => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return x < 0 || y < 0 || x > W || y > H || e.target.closest?.('a, button, dialog') ? null : [x, y]; };
  stage.addEventListener('pointermove', (e) => { pointer = place(e); const c = pointer && !personAt(...pointer) ? columnAt(...pointer) : null; if (c !== hot) { hot = c || null; stage.style.cursor = c ? 'pointer' : ''; } if (pointer) wake(1.5); }, { passive: true });
  stage.addEventListener('pointerleave', () => { pointer = hot = null; wake(); }, { passive: true });
  stage.addEventListener('click', (e) => { // press a person and they ask; press a column and it takes you to its part
    const q = place(e); if (!q) return; const p = personAt(...q), c = !p && columnAt(...q); if (p && !talk && !still) { const own = TALKS.findIndex((t, i) => t[0] === p.i && i >= turn % TALKS.length), i = own < 0 ? TALKS.findIndex((t) => t[0] === p.i) : own; told = min(told, 8); begin(i); clearTimeout(timer); wake(); } else if (c) partOf(c)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  });
  window.APADANA = { get cost() { return cost; }, get moving() { return !!frame; }, get now() { return now; }, get lit() { return flowers.filter((f) => f.on).length; }, begin, skip(seconds) { for (let i = 0; i < seconds * 30; i++) step(1 / 30); draw(); } }; // for the checks
});
