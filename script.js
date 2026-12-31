{
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function el(parent, tag, attrs = {}, text) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text) n.textContent = text;
  parent.append(n);
  return n;
}

// Runs step(dt) only while the element is on screen. With reduced motion,
// it runs only for a few seconds after someone interacts.
function animate(node, step) {
  let on = false, last = 0, raf = 0, until = 0;
  const frame = t => {
    raf = 0;
    if (!on || (calm.matches && t > until)) return;
    step(Math.min((t - last) / 1000, 0.033));
    last = t;
    raf = requestAnimationFrame(frame);
  };
  const start = () => { if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const wake = (ms = 4000) => { until = Math.max(until, performance.now() + ms); start(); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; start(); }).observe(node);
  calm.addEventListener('change', start);
  for (const type of ['pointermove', 'pointerdown']) node.addEventListener(type, () => wake());
  step(0.016);
  return wake;
}

// Two-link arm with a gripper that always points down.
// L: link length, w: link half-width, b: size of the thing it grips.
function makeArm(parent, L, w, b) {
  const root = el(parent, 'g');
  const link = (a, c) => {
    const g = el(root, 'g');
    el(g, 'path', { class: 'metal', d: `M0 ${-a}L${L} ${-c}A${c} ${c} 0 0 1 ${L} ${c}L0 ${a}A${a} ${a} 0 0 1 0 ${-a}Z` });
    el(g, 'path', { class: 'shade', d: `M0 ${a * .3}L${L} ${c * .3}L${L + c * .95} ${c * .3}A${c} ${c} 0 0 1 ${L} ${c}L0 ${a}Z` });
    return g;
  };
  const upper = link(w, w * .8), fore = link(w * .8, w * .55);
  const hand = el(root, 'g');
  const joint = r => { const g = el(root, 'g'); el(g, 'circle', { class: 'joint', r }); el(g, 'circle', { class: 'pin', r: r * .32 }); return g; };
  const shoulder = joint(w * 1.15), elbow = joint(w * .95);
  el(hand, 'rect', { class: 'dark', x: -b * .1, y: 0, width: b * .2, height: b * .3 });
  el(hand, 'rect', { class: 'dark', x: -b * .72, y: b * .24, width: b * 1.44, height: b * .16, rx: b * .05 });
  const fingers = [-1, 1].map(() => el(hand, 'rect', { class: 'dark', y: b * .3, width: b * .12, height: b * .85, rx: b * .04 }));
  el(hand, 'circle', { class: 'joint', r: w * .7 });
  el(hand, 'circle', { class: 'pin', r: w * .22 });

  let q1 = -1.9, q2 = 2.4, side = 1;
  const G = b * .95;
  const arm = {
    S: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, open: 1, G, root,
    // Nearest point the gripper can actually reach.
    limit(p) {
      const dx = p.x - arm.S.x, dy = p.y - G - arm.S.y, d = Math.hypot(dx, dy) || 1;
      const r = clamp(d, L * .32, L * 1.96) / d;
      return { x: arm.S.x + dx * r, y: arm.S.y + dy * r + G };
    },
    move(p, k) {
      const dx = p.x - arm.S.x, dy = p.y - G - arm.S.y;
      const d = clamp(Math.hypot(dx, dy), 1, L * 1.999), a = Math.atan2(dy, dx), bend = Math.acos(d / 2 / L);
      // Pick the elbow-up solution, with a dead zone so it doesn't flicker overhead.
      if (Math.abs(dx) > L * .15) side = dx > 0 ? -1 : 1;
      const t1 = a + side * bend, t2 = a - side * bend;
      // Shoulder angle is measured around "up", so it never swings through the bench.
      const up = -Math.PI / 2;
      q1 += (wrap(t1 - up) - wrap(q1 - up)) * k;
      q2 += wrap(t2 - q2) * k;
      arm.draw();
    },
    draw() {
      const { S } = arm, ex = S.x + L * Math.cos(q1), ey = S.y + L * Math.sin(q1);
      const wx = ex + L * Math.cos(q2), wy = ey + L * Math.sin(q2);
      const put = (g, x, y, q) => g.setAttribute('transform', `translate(${x} ${y})` + (q === undefined ? '' : `rotate(${q * 180 / Math.PI})scale(1 ${Math.cos(q) < 0 ? -1 : 1})`));
      put(upper, S.x, S.y, q1); put(fore, ex, ey, q2);
      put(shoulder, S.x, S.y); put(elbow, ex, ey); put(hand, wx, wy);
      const f = b * (.51 + .15 * arm.open);
      fingers[0].setAttribute('x', -f - b * .12); fingers[1].setAttribute('x', f);
      arm.tip = { x: wx, y: wy + G };
    }
  };
  return arm;
}

/* ---------- Hero: pick and place ---------- */
{
  const stage = $('stage'), svg = $('arm'), say = $('say'), button = $('stack');
  const hint = say.textContent;
  let W, H, L, b, ground, half, arm, cast, layer, aim, mouse = null, held = null, queue = [], clock = 0, dirty = false, wake;
  const blocks = [...'DEEP'].map(ch => ({ ch }));

  const slot = i => arm.S.x - half - b * .8 - (3 - i) * b * 1.3;
  const towerX = () => arm.S.x + half + b * .8;
  const near = (x, r, not) => blocks.filter(o => o !== held && o !== not && Math.abs(o.tx - x) < r);

  function layout() {
    const old = arm && { x: arm.S.x, b };
    if (stage.clientWidth < 200) return;
    W = stage.clientWidth; H = stage.clientHeight;
    const small = W <= 760;
    L = small ? Math.min(W * .3, 170) : Math.min(H * .29, W * .185);
    b = small ? clamp(W * .1, 32, 54) : clamp(L * .3, 40, 66);
    ground = H - (small ? 104 : 112);
    half = b * .75;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    const S = { x: W * (small ? .76 : .7), y: ground - b * 1.5 };
    el(svg, 'circle', { class: 'reach', cx: S.x, cy: S.y, r: L * 1.96 + b * .5 });
    el(svg, 'rect', { class: 'bench', y: ground, width: W, height: H - ground });
    el(svg, 'rect', { class: 'edge', y: ground, width: W, height: 8 });
    cast = el(svg, 'ellipse', { class: 'cast', cy: ground + 4, ry: 4 });
    layer = el(svg, 'g');
    const base = el(svg, 'g', { transform: `translate(${S.x} ${ground})` });
    el(base, 'path', { class: 'metal', d: `M${-half * .55} ${-b * 1.5}H${half * .55}L${half * .8} ${-b * .25}H${-half * .8}Z` });
    el(base, 'path', { class: 'shade', d: `M${half * .1} ${-b * 1.5}H${half * .55}L${half * .8} ${-b * .25}H${half * .15}Z` });
    el(base, 'rect', { class: 'dark', x: -half, y: -b * .25, width: half * 2, height: b * .25, rx: 3 });
    arm = makeArm(svg, L, b * .3, b);
    arm.S = S;
    blocks.forEach((o, i) => {
      o.g = el(layer, 'g', { class: 'block' });
      el(o.g, 'rect', { x: -b / 2, y: -b / 2, width: b, height: b, rx: b * .1 });
      el(o.g, 'path', { class: 'side', d: `M${-b / 2} ${b * .36}H${b / 2}V${b * .4}a${b * .1} ${b * .1} 0 0 1 ${-b * .1} ${b * .1}H${-b * .4}a${b * .1} ${b * .1} 0 0 1 ${-b * .1} ${-b * .1}Z` });
      el(o.g, 'text', { y: b * .2, 'font-size': b * .68 }, o.ch);
      o.tx = old ? S.x + (o.tx - old.x) * b / old.b : slot(i);
      o.x = o.tx; o.v = 0;
      o.y = old ? ground - (o.up || 0) * b - b / 2 : ground - b / 2;
    });
    queue = []; if (held) drop();
    aim = { x: S.x - L * .9, y: S.y - L * .7 };
    mouse = null;
    arm.move(aim, 1);
  }

  function drop() {
    const o = held;
    let x = arm.tip.x;
    held = null;
    const reach = Math.sqrt((L * 1.94) ** 2 - (ground - b / 2 - arm.G - arm.S.y) ** 2);
    const lo = Math.max(b * .7, arm.S.x - reach), hi = Math.min(W - b * .7, arm.S.x + reach), keep = half + b * .7;
    let sat = false;
    for (let i = 0; i < 12 && !sat; i++) {
      x = clamp(x, lo, hi);
      if (Math.abs(x - arm.S.x) < keep) x = arm.S.x + (x < arm.S.x ? -keep : keep);
      const n = near(x, b * 1.28, o).sort((p, q) => Math.abs(p.tx - x) - Math.abs(q.tx - x))[0];
      if (!n) break;
      if (Math.abs(n.tx - x) < b * .55 || i > 8) { x = n.tx; sat = true; }
      else x = n.tx + (x < n.tx ? -1 : 1) * b * 1.3;
    }
    o.tx = x; o.v = 0;
    for (const n of near(x, b * .9, o)) o.y = Math.min(o.y, n.y - b);
    dirty = true;
  }

  // Blocks fall until something holds them up.
  function settle(dt) {
    let still = true;
    const done = [];
    for (const o of blocks.filter(o => o !== held).sort((p, q) => q.y - p.y)) {
      let up = 0;
      for (const n of done) if (Math.abs(n.tx - o.tx) < b * .9) up = Math.max(up, n.up + 1);
      o.up = up;
      const rest = ground - b / 2 - up * b;
      o.v += 2600 * dt; o.y += o.v * dt;
      if (o.y >= rest) { o.y = rest; o.v = o.v > 260 ? -o.v * .22 : 0; }
      if (o.y < rest - 1) still = false;
      o.x += (o.tx - o.x) * ease(16, dt);
      done.push(o);
    }
    if (still && dirty && !held) { dirty = false; read(); }
  }

  const isTower = () => blocks.every(o => Math.abs(o.tx - blocks[0].tx) < b * .5) && [...blocks].sort((p, q) => q.up - p.up).map(o => o.ch).join('') === 'DEEP';

  function read() {
    if (queue.length) return;
    const row = blocks.every(o => !o.up) && [...blocks].sort((p, q) => p.tx - q.tx).map(o => o.ch).join('');
    button.textContent = isTower() ? 'Line them up' : 'Stack the blocks';
    say.textContent = isTower() || row === 'DEEP' ? 'That’s my name.' : row === 'PEED' ? 'Let’s not.' : hint;
  }

  const go = (x, y) => ({ go: { x, y } });
  const pick = o => [() => go(o.x, o.y - b * 1.3), () => go(o.x, o.y), () => { held = o; return { wait: .16 }; }];
  const high = () => ground - b * 4.9;
  const carry = (o, x, level) => [...pick(o), () => go(o.x, high()), () => go(x(), high()),
    () => go(x(), ground - b / 2 - level() * b - 3), () => { drop(); return { wait: .14 }; }, () => go(arm.tip.x, high())];

  function auto() {
    if (held) drop();
    const D = blocks[0], E1 = blocks[1], E2 = blocks[2], P = blocks[3];
    let jobs = [];
    if (isTower()) {
      jobs = [D, E1, E2].sort((p, q) => q.up - p.up).concat(P)
        .flatMap(o => carry(o, () => slot(o === D ? 0 : o === P ? 3 : o === E1 ? 1 : 2), () => 0));
      say.textContent = 'Unstacking.';
    } else {
      const x = towerX();
      // Clear anything already standing where the tower goes.
      for (const o of near(x, b * 1.28).sort((p, q) => q.up - p.up)) {
        let to;
        jobs.push(...carry(o, () => to ??= [3, 2, 1, 0].map(slot).find(s => !near(s, b * 1.25, o).length) ?? slot(0), () => near(to, b * .9, o).length));
      }
      [P, E2, E1, D].forEach((o, i) => jobs.push(...carry(o, () => x, () => i)));
      say.textContent = 'On it.';
    }
    queue = jobs; current = null; dirty = true;
  }

  let current = null, age = 0;
  function run(dt) {
    if (!current) {
      if (!queue.length) return false;
      current = queue[0](); age = 0;
    }
    age += dt;
    let done;
    if (current.go) {
      const p = arm.limit(current.go);
      aim.x += (p.x - aim.x) * ease(13, dt); aim.y += (p.y - aim.y) * ease(13, dt);
      done = Math.hypot(arm.tip.x - p.x, arm.tip.y - p.y) < 3 || age > 2.5;
    } else done = age > current.wait;
    if (done) { queue.shift(); current = null; if (!queue.length) dirty = true; }
    return true;
  }

  function step(dt) {
    clock += dt;
    if (!run(dt)) {
      let p = mouse || { x: arm.S.x - L * (.85 + .3 * Math.sin(clock * .7)), y: arm.S.y - L * (.55 + .3 * Math.cos(clock * .9)) };
      // Leave the headline alone and stay off the bench and the base.
      const left = W > 760 && p.y < H * .62 ? W * .5 : 0;
      p = arm.limit({ x: Math.max(p.x, left), y: Math.min(p.y, ground - b * .5 - 2) });
      if (Math.abs(p.x - arm.S.x) < half + b * .7) p.y = Math.min(p.y, arm.S.y - b * .6);
      p.y = Math.min(p.y, ground - b * .5 - 2);
      aim.x += (p.x - aim.x) * ease(8, dt); aim.y += (p.y - aim.y) * ease(8, dt);
    }
    arm.move(aim, ease(26, dt));
    arm.open += ((held ? 0 : 1) - arm.open) * ease(22, dt);
    arm.draw();
    if (held) { held.x += (arm.tip.x - held.x) * ease(40, dt); held.y += (arm.tip.y - held.y) * ease(40, dt); }
    settle(dt);
    for (const o of blocks) o.g.setAttribute('transform', `translate(${o.x} ${o.y})`);
    const lift = clamp((ground - arm.tip.y) / (L * 2), 0, 1);
    cast.setAttribute('cx', arm.tip.x); cast.setAttribute('rx', b * (1 - lift * .5));
  }

  const at = e => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // Listen on the whole hero so the arm keeps following over the text.
  stage.parentElement.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse = at(e); wake(); } });
  stage.parentElement.addEventListener('pointerleave', () => { if (!held) mouse = null; });
  svg.addEventListener('click', e => {
    const p = at(e);
    const auto = queue.length > 1;
    queue = []; current = null; mouse = p;
    if (held) {
      if (auto) return drop();
      const x = p.x, y = Math.min(p.y, ground - b / 2 - 3);
      queue = [() => go(x, y), () => { drop(); return { wait: .14 }; }];
      return;
    }
    const o = blocks.map(o => ({ o, d: Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) })).sort((m, n) => m.d - n.d)[0];
    if (o.d < b * .8) {
      queue = [...pick(o.o), () => go(o.o.x, o.o.y - b * 1.2)];
      say.textContent = 'Got it. Click where it should go.';
    }
  });
  button.addEventListener('click', () => { auto(); wake(40000); });

  layout();
  wake = animate(stage, step);
  let size = W + 'x' + H;
  const watch = new ResizeObserver(() => {
    const now = stage.clientWidth + 'x' + stage.clientHeight;
    if (now !== size) { size = now; layout(); step(.016); }
  });
  watch.observe(stage);
}

const local = (svg, e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };

/* ---------- Teleoperation: the follower copies the leader ---------- */
{
  const svg = $('teleop'), floor = 356;
  el(svg, 'rect', { class: 'bench', y: floor, width: 900, height: 80 });
  el(svg, 'rect', { class: 'edge', y: floor, width: 900, height: 6 });
  const trail = el(svg, 'path', { fill: 'none', stroke: 'var(--red)', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const make = (x, L, w, b, name) => {
    const h = b * 1.3;
    el(svg, 'path', { class: 'metal', d: `M${x - w} ${floor - h}h${w * 2}l${w * .6} ${h}h${-w * 3.2}Z` });
    el(svg, 'path', { class: 'shade', d: `M${x + w * .2} ${floor - h}h${w * .8}l${w * .6} ${h}h${-w * 1.3}Z` });
    const arm = makeArm(svg, L, w, b);
    arm.S = { x, y: floor - h };
    el(svg, 'text', { x, y: floor + 38, fill: 'var(--ink)', 'font-size': 20, 'text-anchor': 'middle' }, name);
    return { arm, L };
  };
  const lead = make(250, 76, 11, 26, 'Leader'), follow = make(610, 142, 22, 48, 'Follower');
  let u = { x: -.9, y: -.6 }, v = { ...u }, user = null, t = 0, dots = [];
  svg.addEventListener('pointermove', e => {
    const p = local(svg, e), a = p.x < 400 ? lead : follow;
    user = { x: (p.x - a.arm.S.x) / a.L, y: (p.y - a.arm.G - a.arm.S.y) / a.L };
  });
  svg.addEventListener('pointerleave', () => user = null);
  animate(svg, dt => {
    t += dt;
    const g = { ...(user || { x: .95 * Math.sin(t * .8), y: -1 + .4 * Math.sin(t * 1.6) }) };
    const d = Math.hypot(g.x, g.y) || 1, r = clamp(d, .4, 1.9) / d;
    g.x *= r; g.y = Math.min(g.y * r, -.25);
    u.x += (g.x - u.x) * ease(9, dt); u.y += (g.y - u.y) * ease(9, dt);
    v.x += (u.x - v.x) * ease(7, dt); v.y += (u.y - v.y) * ease(7, dt);
    for (const [a, q] of [[lead, u], [follow, v]])
      a.arm.move({ x: a.arm.S.x + q.x * a.L, y: a.arm.S.y + q.y * a.L + a.arm.G }, ease(24, dt));
    dots.push(follow.arm.tip);
    if (dots.length > 80) dots.shift();
    trail.setAttribute('d', 'M' + dots.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L'));
  });
}

/* ---------- Playground: loads only when someone starts it ---------- */
{
  const box = $('play'), canvas = box.querySelector('canvas'), still = box.querySelector('img'), go = $('play-go'), say = $('play-say'), extra = $('play-buttons');
  const tabs = [...$('play-tabs').children];
  const about = {
    arm: ['An arm that picks up a block and holds it wherever you point.', 'Click anywhere to move the target, or click the block to knock it away.'],
    racket: ['An arm that keeps a ball in the air, at the height you choose. It would have been handy in 2015.', 'Click above the racket to set the height, or click the ball to knock it.'],
    walker: ['A four-legged robot that walks where you send it and catches itself when shoved.', 'Click the floor to send it there, or click the robot to shove it.'],
  };
  let robots, on = false, name = 'arm', turn = 0;
  const words = () => { $('play-what').textContent = about[name][0]; say.textContent = about[name][1]; };
  const run = v => { on = v; robots.play(v); extra.lastChild.textContent = v ? 'Pause' : 'Carry on'; };
  const button = (text, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', act); extra.append(b); };
  const oops = e => { console.warn('Playground:', e); say.textContent = 'The robots couldn’t load here. They need WebGL and a connection.'; };
  async function show() {
    const mine = ++turn, acts = await robots.show(name);
    if (mine !== turn) return;
    extra.replaceChildren(); extra.hidden = false;
    for (const [text, act] of acts) button(text, () => { if (!on) run(true); act(); });
    button('Pause', () => run(!on)); run(true);
  }
  for (const t of tabs) t.addEventListener('click', () => {
    name = t.dataset.demo; tabs.forEach(b => b.setAttribute('aria-pressed', b === t)); words();
    if (robots) show().catch(oops); else still.src = `play/${name}.webp`;
  });
  go.addEventListener('click', async () => {
    go.disabled = true; go.textContent = 'Waking them up';
    try {
      const { open } = await import('./play/play.js');
      canvas.hidden = false; robots ??= await open(canvas, t => { say.textContent = t; });
      await show(); box.classList.add('live'); go.remove(); extra.firstChild.focus({ preventScroll: true });
    } catch (e) { oops(e); canvas.hidden = true; go.disabled = false; go.textContent = 'Try again'; }
  });
  words();
}

/* ---------- Self-parking car ---------- */
{
  const svg = $('park'), lane = 210, R = 62, ARC = R * Math.PI / 2, IN = 70;
  const paint = '#ffffff', dark = '#1b1d20';
  const icons = {
    regular: g => el(g, 'text', { y: 13, 'text-anchor': 'middle', 'font-size': 36, 'font-weight': 600, fill: paint }, 'P'),
    electric: g => el(g, 'path', { d: 'M4 -18-12 4H-1L-4 18 12 -4H1Z', fill: paint }),
    accessible: g => {
      el(g, 'circle', { cx: -3, cy: -15, r: 4.5, fill: paint });
      el(g, 'path', { d: 'M-3 -8V4H8L13 15M-3 -3H6M-7 -1A10 10 0 1 0 6 12', fill: 'none', stroke: paint, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }
  };
  const drawCar = (parent, body, glass) => {
    const g = el(parent, 'g');
    for (const x of [-30, 14]) for (const y of [-25, 19]) el(g, 'rect', { x, y, width: 16, height: 6, rx: 2, fill: '#0e0f10' });
    el(g, 'rect', { x: -43, y: -22, width: 86, height: 44, rx: 13, fill: body });
    el(g, 'path', { d: 'M12 -17Q22 0 12 17L3 14V-14Z M-27 -16Q-33 0-27 16L-20 13V-13Z', fill: glass });
    el(g, 'path', { d: 'M38 -16v7M38 9v7', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round' });
    return g;
  };
  // null means someone is already parked there.
  const plan = [[null, 'electric', null, 'regular', null], ['accessible', null, null, 'electric', 'regular']];
  const spots = plan.flatMap((row, j) => row.map((kind, i) => ({ kind, x: 100 + i * 100, dir: j ? 1 : -1 })));
  for (const y of [14, 406]) el(svg, 'path', { d: Array.from({ length: 6 }, (_, i) => `M${50 + i * 100} ${y}V${y < 200 ? 132 : 288}`).join(''), stroke: paint, 'stroke-width': 4, 'stroke-linecap': 'round' });
  for (const o of spots) {
    const cy = lane + o.dir * (R + IN);
    if (!o.kind) { drawCar(svg, '#e6e8ea', '#858b93').setAttribute('transform', `translate(${o.x} ${cy})rotate(${o.dir * 90})`); continue; }
    o.box = el(svg, 'rect', { x: o.x - 42, y: cy - 56, width: 84, height: 112, rx: 8, fill: dark, stroke: '#fff', 'stroke-width': 4 });
    icons[o.kind](el(svg, 'g', { transform: `translate(${o.x} ${cy})` }));
  }
  const waves = el(svg, 'path', { fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round' });
  const car = drawCar(svg, '#ee4f1a', '#f6f7f7');
  const free = spots.filter(o => o.kind);

  // The car drives along the lane (x), then along a quarter turn and a straight into a spot (d).
  let x = 300, d = 0, v = 0, spot = null, goal = free[1], rest = 0, t = 0;
  const travel = (from, to, dt) => {
    const gap = to - from, top = Math.min(190, Math.sqrt(2 * 260 * Math.abs(gap)) + 4);
    v += (Math.sign(gap) * top - v) * ease(9, dt);
    return Math.abs(gap) < 1 ? (v = 0, to) : Math.abs(v * dt) > Math.abs(gap) ? to : from + v * dt;
  };
  svg.addEventListener('click', e => {
    const p = local(svg, e), o = free.find(o => Math.abs(o.x - p.x) < 50 && (p.y - lane) * o.dir > 60);
    if (o) { goal = o; rest = -5; }
  });
  animate(svg, dt => {
    t += dt;
    if (spot && spot !== goal) { d = travel(d, 0, dt); if (!d) spot = null; }
    else if (!spot) { x = travel(x, goal.x - R, dt); if (x === goal.x - R) spot = goal; }
    else if (d < ARC + IN) d = travel(d, ARC + IN, dt);
    else if ((rest += dt) > 1.6) { rest = 0; const next = free.filter(o => o !== goal); goal = next[Math.floor(Math.random() * next.length)]; }
    const a = Math.min(d, ARC) / R, s = spot ? spot.dir : 1;
    const cx = x + R * Math.sin(a), cy = lane + s * (R * (1 - Math.cos(a)) + Math.max(0, d - ARC)), q = s * a;
    car.setAttribute('transform', `translate(${cx} ${cy})rotate(${q * 180 / Math.PI})`);
    for (const o of free) {
      const see = Math.hypot(o.x - cx, lane + o.dir * (R + IN) - cy) < 215;
      o.box.setAttribute('stroke-opacity', o === goal ? 1 : see ? .55 : 0);
      o.box.setAttribute('fill-opacity', o === goal ? .55 : see ? .2 : 0);
    }
    // Ultrasonic pings from whichever end is moving.
    const f = v < 0 ? Math.PI : 0;
    waves.setAttribute('d', Math.abs(v) < 3 ? '' : [0, .5].map(k => {
      const r = 14 + 26 * ((t * 1.6 + k) % 1), m = q + f, ox = cx + 36 * Math.cos(m), oy = cy + 36 * Math.sin(m);
      return `M${ox + r * Math.cos(m - .5)} ${oy + r * Math.sin(m - .5)}A${r} ${r} 0 0 1 ${ox + r * Math.cos(m + .5)} ${oy + r * Math.sin(m + .5)}`;
    }).join(''));
  });
}

/* ---------- Particle filter ---------- */
{
  const svg = $('mcl'), N = 420, WW = 600, HH = 420, noise = 20;
  const marks = [[70, 70], [520, 60], [540, 350], [90, 345]].map(([x, y]) => ({ x, y }));
  const rnd = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.6;
  const fresh = () => ({ x: Math.random() * WW, y: Math.random() * HH, q: Math.random() * 6.283 });
  const beams = el(svg, 'path', { stroke: '#e6e8ea', 'stroke-width': 1.5, 'stroke-dasharray': '3 7', opacity: .55 });
  for (const m of marks) el(svg, 'rect', { x: m.x - 9, y: m.y - 9, width: 18, height: 18, rx: 3, fill: '#e6e8ea', transform: `rotate(45 ${m.x} ${m.y})` });
  const cloud = el(svg, 'path', { stroke: '#ff8a5e', 'stroke-width': 4.5, 'stroke-linecap': 'round' });
  const bot = el(svg, 'g');
  el(bot, 'circle', { r: 17, fill: '#fff' });
  el(bot, 'path', { d: 'M4 -7 13 0 4 7Z', fill: '#ee4f1a' });
  const guess = el(svg, 'circle', { r: 27, fill: 'none', stroke: '#fff', 'stroke-width': 2.5 });
  let r = { x: 300, y: 300, q: 0 }, ps = Array.from({ length: N }, fresh), t = 0, g = { x: 300, y: 210 };
  const drive = (o, d, turn) => { o.q += turn; o.x += d * Math.cos(o.q); o.y += d * Math.sin(o.q); };

  function sense() {
    const z = marks.map(m => Math.hypot(m.x - r.x, m.y - r.y) + rnd() * 6);
    let sum = 0, best = 0;
    for (const p of ps) {
      let e = 0;
      marks.forEach((m, i) => { e += (Math.hypot(m.x - p.x, m.y - p.y) - z[i]) ** 2; });
      p.w = Math.exp(-e / (2 * noise * noise * 4)) + 1e-12;
      sum += p.w; best = Math.max(best, p.w);
    }
    // If nothing fits, scatter more fresh guesses: that is how it recovers.
    const lost = best < .3 ? .35 : .015;
    const next = [];
    let c = ps[0].w, i = 0;
    const jump = sum / N, u = Math.random() * jump;
    for (let k = 0; k < N; k++) {
      while (u + k * jump > c && i < N - 1) c += ps[++i].w;
      next.push(Math.random() < lost ? fresh() : { x: ps[i].x + rnd() * 5, y: ps[i].y + rnd() * 5, q: ps[i].q + rnd() * .12 });
    }
    ps = next;
  }
  svg.addEventListener('click', e => { const p = local(svg, e); r.x = clamp(p.x, 40, 560); r.y = clamp(p.y, 40, 380); r.q = Math.random() * 6.283; });
  const step = dt => {
    t += dt;
    // Wander, steering back to the middle near the walls.
    const edge = r.x < 110 || r.x > 490 || r.y < 100 || r.y > 320;
    const turn = (edge ? clamp(wrap(Math.atan2(210 - r.y, 300 - r.x) - r.q), -1, 1) * 1.6 : .5 * Math.sin(t * .7)) * dt;
    drive(r, 46 * dt, turn);
    for (const p of ps) drive(p, 46 * dt, turn);
    if ((step.since = (step.since || 0) + dt) > .16) { step.since = 0; sense(); }
    // Median is steady even with a few stray guesses.
    const mid = k => ps.map(p => p[k]).sort((a, b) => a - b)[N >> 1];
    g.x += (mid('x') - g.x) * ease(8, dt); g.y += (mid('y') - g.y) * ease(8, dt);
    cloud.setAttribute('d', ps.map(p => `M${p.x.toFixed(1)} ${p.y.toFixed(1)}h.01`).join(''));
    beams.setAttribute('d', marks.map(m => `M${r.x} ${r.y}L${m.x} ${m.y}`).join(''));
    bot.setAttribute('transform', `translate(${r.x} ${r.y})rotate(${r.q * 180 / Math.PI})`);
    guess.setAttribute('cx', g.x); guess.setAttribute('cy', g.y);
  };
  for (let i = 0; i < 40; i++) step(.03);
  animate(svg, step);
}

/* ---------- Badminton ---------- */
{
  const svg = $('rally'), floor = 262, ink = 'var(--ink)';
  el(svg, 'rect', { class: 'bench', y: floor, width: 900, height: 38, rx: 6 });
  el(svg, 'rect', { class: 'edge', y: floor, width: 900, height: 6, rx: 3 });
  const mesh = Array.from({ length: 6 }, (_, i) => `M438 ${150 + i * 12}h24`).join('') + 'M446 150v60M454 150v60';
  el(svg, 'path', { d: mesh, stroke: ink, 'stroke-width': 1.5, opacity: .5 });
  el(svg, 'path', { d: `M438 ${floor}V146M462 ${floor}V146M434 148h32`, stroke: ink, 'stroke-width': 5, 'stroke-linecap': 'round' });
  const bots = [1, -1].map(dir => {
    const g = el(svg, 'g');
    const f = el(g, 'g', { transform: `scale(${dir} 1)` });
    for (const x of [-30, 0, 30]) { el(f, 'circle', { cx: x, cy: -13, r: 13, class: 'dark' }); el(f, 'circle', { cx: x, cy: -13, r: 5, fill: '#fff' }); }
    el(f, 'rect', { x: -48, y: -52, width: 96, height: 32, rx: 9, class: 'joint' });
    el(f, 'rect', { x: -24, y: -104, width: 40, height: 56, rx: 8, class: 'metal' });
    el(f, 'rect', { x: -26, y: -134, width: 50, height: 32, rx: 10, class: 'metal' });
    el(f, 'rect', { x: -8, y: -126, width: 28, height: 15, rx: 7, fill: '#1b1d20' });
    el(f, 'circle', { cx: 11, cy: -118.5, r: 4, fill: '#c3c7cc' });
    const arm = el(f, 'g');
    el(arm, 'path', { d: 'M0 0L34 -14L52 -34', fill: 'none', stroke: 'var(--red)', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    el(arm, 'ellipse', { cx: 68, cy: -56, rx: 17, ry: 24, fill: '#fff', 'fill-opacity': .55, stroke: ink, 'stroke-width': 4, transform: 'rotate(38 68 -56)' });
    return { g, arm, dir, x: dir > 0 ? 150 : 750, home: dir > 0 ? 150 : 750, swing: 0 };
  });
  const bird = el(svg, 'g');
  el(bird, 'path', { d: 'M-4 -6L-24 -13V13L-4 6Z', fill: '#fff', stroke: '#1b1d20', 'stroke-width': 2, 'stroke-linejoin': 'round' });
  el(bird, 'circle', { r: 7, class: 'joint' });
  // One shot flies from a to b, both at racket height.
  const Y0 = floor - 142;
  let who = 0, u = 0, a = 218, b = 682, smash = false, now = false, trail = el(svg, 'path', { fill: 'none', stroke: 'var(--red)', 'stroke-width': 3, 'stroke-dasharray': '2 9', 'stroke-linecap': 'round' });
  svg.addEventListener('click', () => smash = true);
  const pos = k => ({ x: a + (b - a) * k, y: Y0 - (now ? 26 : 96) * 4 * k * (1 - k) });
  animate(svg, dt => {
    u += dt / (now ? .5 : 1.35);
    if (u >= 1) {
      u = 0; who = 1 - who; a = b;
      bots[who].swing = 1;
      const r = bots[1 - who];
      b = r.home + r.dir * 68 + (Math.random() - .5) * 110;
      now = smash; smash = false;
    }
    const p = pos(u), n = pos(Math.min(u + .02, 1.02));
    bird.setAttribute('transform', `translate(${p.x} ${p.y})rotate(${Math.atan2(n.y - p.y, n.x - p.x) * 180 / Math.PI})`);
    const back = Array.from({ length: 8 }, (_, i) => pos(Math.max(0, u - .02 - i * .022)));
    trail.setAttribute('d', 'M' + back.map(q => `${q.x} ${q.y}`).join('L'));
    bots.forEach((o, i) => {
      const want = i === who ? o.home : b - o.dir * 68;
      o.x += (want - o.x) * ease(now ? 9 : 4, dt);
      o.swing *= Math.exp(-6 * dt);
      const wind = i !== who ? clamp((u - .6) / .4, 0, 1) : 0;
      o.g.setAttribute('transform', `translate(${o.x} ${floor})`);
      o.arm.setAttribute('transform', `translate(0 -88)rotate(${-28 * wind + 34 * o.swing * (1 - o.swing) * 4})`);
    });
  });
}

/* ---------- Photo: blocks that clear from wherever you touch ---------- */
{
  const me = $('me'), c = me.querySelector('canvas'), ctx = c.getContext('2d'), Q = 25, SOFT = 220, FULL = 1330 + SOFT;
  const colors = ['#1b1d20', '#3a3e44', '#6b7078', '#959ba2', '#c9ccd0', '#f3f4f5'];
  // One digit per block, dark to light, made from me.webp. If the photo changes, this must too.
  const rows = [
    '....................................',
    '....................................',
    '...............13333................',
    '.............021033333..............',
    '...........000111123320.............',
    '...........0000121000100............',
    '..........000000000110002...........',
    '.........00000133345430024..........',
    '.........00002445555544003..........',
    '.........00034555555555100..........',
    '.........00344555555555300..........',
    '.........00331024554334300..........',
    '.........0041110044001220...........',
    '.........0042001154001230...........',
    '.........0144334455433440...........',
    '.........4145555555555542...........',
    '.........424555455555554............',
    '.........433454403345554............',
    '..........33344431344443............',
    '..........33343234434443............',
    '...........234334444444.............',
    '...........123443234443.............',
    '............0244455543..............',
    '............0024444431..............',
    '............3001222203..............',
    '...........343001111343.............',
    '..........03443333344440............',
    '.......110034444444455431...........',
    '....21111100444445555552122.........',
    '..3321111000044444444441122333......',
    '33222111110000233344452012233333....',
    '3222111111000000012331012223333333..',
    '13111111111000000000001122223333343.',
    '022111121111000000011111222222333312',
    '012111122111100011011212222222233313',
    '002111221111110012111112222222133133',
    '001111222111110012212222222211122133',
    '001111221221121002222222222111121223',
    '001101222121121101222222222100110122',
  ];
  let r = 0, open = false, from = { x: 450, y: 480 };
  const wake = animate(me, dt => {
    if (calm.matches) r = open ? FULL : 0;
    else r = clamp(r + (open ? 1150 : -1700) * dt, 0, FULL);
    ctx.clearRect(0, 0, 900, 975);
    rows.forEach((row, j) => {
      for (let i = 0; i < 36; i++) {
        const x = i * Q + Q / 2, y = j * Q + Q / 2;
        const k = r ? clamp((Math.hypot(x - from.x, y - from.y) - r + SOFT) / SOFT, 0, 1) : 1;
        if (!k) continue;
        // Empty blocks hide the photo's soft edge until they clear.
        ctx.fillStyle = row[i] === '.' ? '#c3c7cc' : colors[row[i]];
        const s = Q * k + (k === 1 ? .5 : 0);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    });
  });
  const set = (on, e) => {
    if (on && r === 0 && e && e.clientX) { const b = me.getBoundingClientRect(); from = { x: (e.clientX - b.left) / b.width * 900, y: (e.clientY - b.top) / b.height * 975 }; }
    open = on; me.setAttribute('aria-pressed', on); wake();
  };
  me.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') set(true, e); });
  me.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') set(false); });
  me.addEventListener('click', e => { if (e.pointerType !== 'mouse') set(!open, e); });
}

/* ---------- Footer robot: watches the cursor and waves ---------- */
{
  const svg = $('pal'), foot = $('contact');
  el(svg, 'ellipse', { cx: 180, cy: 278, rx: 130, ry: 10, fill: '#000', opacity: .25 });
  const wave = el(svg, 'g');
  el(wave, 'path', { d: 'M0 0L34 -26L40 -74', fill: 'none', stroke: '#e6e8ea', 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  el(wave, 'path', { d: 'M26 -98V-80Q40 -66 54 -80V-98', fill: 'none', stroke: '#ee4f1a', 'stroke-width': 9, 'stroke-linecap': 'round' });
  el(svg, 'path', { d: 'M96 92V30', stroke: '#e6e8ea', 'stroke-width': 5, 'stroke-linecap': 'round' });
  el(svg, 'path', { d: 'M97 26l44 14-44 14z', fill: '#ee4f1a', class: 'blink' });
  el(svg, 'rect', { x: 66, y: 100, width: 210, height: 142, rx: 34, fill: '#fff' });
  el(svg, 'path', { d: 'M66 196h210v12a34 34 0 0 1-34 34H100a34 34 0 0 1-34-34z', fill: '#e6e8ea' });
  el(svg, 'rect', { x: 76, y: 84, width: 190, height: 26, rx: 13, fill: '#ee4f1a' });
  el(svg, 'rect', { x: 92, y: 122, width: 158, height: 66, rx: 26, fill: '#1b1d20' });
  const eyes = [138, 204].map(x => { const g = el(svg, 'g'); el(g, 'ellipse', { rx: 13, ry: 15, fill: '#c3c7cc' }); return { g, x }; });
  for (const x of [104, 171, 238]) { el(svg, 'circle', { cx: x, cy: 250, r: 28, fill: '#0e0f10' }); el(svg, 'circle', { cx: x, cy: 250, r: 10, fill: '#e6e8ea' }); }
  let look = { x: 0, y: 0 }, go = { x: -1, y: 0 }, t = 0;
  const wake = animate(svg, dt => {
    t += dt;
    look.x += (go.x - look.x) * ease(9, dt); look.y += (go.y - look.y) * ease(9, dt);
    const shut = t % 3.7 < .13 ? .1 : 1;
    for (const e of eyes) e.g.setAttribute('transform', `translate(${e.x + look.x * 20} ${155 + look.y * 13})scale(1 ${shut})`);
    wave.setAttribute('transform', `translate(270 150)rotate(${8 + 13 * Math.sin(t * 5) * (Math.sin(t * .9) > -.2 ? 1 : 0)})`);
  });
  foot.addEventListener('pointermove', e => {
    const p = local(svg, e), dx = p.x - 171, dy = p.y - 155, d = Math.max(Math.hypot(dx, dy), 60);
    go = { x: dx / d, y: dy / d }; wake();
  });
}
}
