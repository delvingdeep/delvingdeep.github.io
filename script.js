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

/* ---------- Top bar: turns white once you scroll, and marks the section you're in ---------- */
{
  const bar = $('bar'), links = [...bar.querySelectorAll('nav a')], parts = links.map(a => document.querySelector(a.hash));
  const look = () => {
    bar.classList.toggle('away', scrollY > document.querySelector('.hero').offsetHeight - 20);
    const k = parts.findLastIndex(p => p.getBoundingClientRect().top < innerHeight * .4);
    links.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', look, { passive: true }); addEventListener('resize', look); look();
}

/* ---------- Opening: two trained robots rally. A still picture shows until they're ready ---------- */
{
  const box = $('rally'), pause = $('rally-pause');
  let game, on = true;
  const play = v => { on = v; game.play(v); pause.textContent = v ? 'Pause' : 'Play'; };
  const start = async () => {
    if (game) return;
    try {
      const { openRally } = await import('./play/play.js');
      game = await openRally(box.querySelector('canvas'), () => {}, null, { lines: matchMedia('(prefers-color-scheme: dark)').matches ? '#5d747c' : '#ffffff' });
      box.classList.add('live'); pause.hidden = false; play(true);
    } catch (e) { console.warn('Opening picture:', e); }
  };
  pause.addEventListener('click', () => play(!on));
  // Keep the still picture for anyone who asked for less motion or less data.
  if (!calm.matches && !navigator.connection?.saveData) {
    const soon = () => (window.requestIdleCallback || setTimeout)(start);
    if (document.readyState === 'complete') soon(); else addEventListener('load', soon);
  }
}

const local = (svg, e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };

/* ---------- One robot, several jobs: loads when you get near it ---------- */
if ($('cell')) {
  const box = $('cell'), tasks = $('cell-tasks'), say = $('cell-say');
  let robot, on = true;
  const play = v => { on = v; robot.play(v); hold.textContent = v ? 'Pause' : 'Carry on'; };
  const chip = (text, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', act); tasks.append(b); return b; };
  let hold;
  const watch = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return; watch.disconnect();
    try {
      const { openCell } = await import('./play/play.js');
      robot = await openCell(box.querySelector('canvas'), t => { say.textContent = t; });
      const chips = robot.names.map(n => { const b = chip(robot.label(n), () => { robot.run(n); if (!on) play(true); }); b.setAttribute('aria-pressed', false); return b; });
      robot.onrun = n => chips.forEach((b, i) => b.setAttribute('aria-pressed', robot.names[i] === n));
      hold = chip('Pause', () => play(!on)); box.classList.add('live'); tasks.hidden = false; play(true);
      // With reduced motion it waits for you to pick something.
      if (calm.matches) { robot.user = true; say.textContent = 'Pick an instruction'; } else robot.run('stack', true);
    } catch (e) { console.warn('Robot:', e); }
  }, { rootMargin: '300px' });
  watch.observe(box);
}

/* ---------- Playground: loads only when someone starts it ---------- */
if ($('play')) {
  const box = $('play'), [canvas, court, bench] = box.querySelectorAll('canvas'), score = $('play-score'), still = box.querySelector('img'), go = $('play-go'), say = $('play-say'), extra = $('play-buttons');
  const tabs = [...$('play-tabs').children];
  const about = {
    planner: ['A machine that thinks before it pushes. Its world model imagines hundreds of pushes, then it makes the best one.', 'Click the table to move the target, or click the part to knock it.'],
    follow: ['One network reads the instruction, looks at the bench and moves the arm. Coral shows what it has decided to do.', 'Pick an instruction, or drag a part while it works.'],
    see: ['An arm that only knows what its camera shows it. One network finds the part in the small picture, and another moves the arm. If it isn’t sure, it waits.', 'Click the table to move the part, or make the camera’s life harder.'],
    rover: ['A rover that finds its way through a moving crowd. All it sees is the distance to what’s around it.', 'Click the floor to send it there, or click the rover to block its path.'],
    drone: ['A drone with no flight controller. The network sets the power of each motor itself, and it can recover from upside down.', 'Click anywhere to send it there, or click the drone to swat it.'],
    walker: ['A four-legged robot that walks where you send it and catches itself when shoved.', 'Click the floor to send it there, or click the robot to shove it.'],
    rally: ['Play badminton against a robot that learned the game in simulation. It would have been handy in 2015.', matchMedia('(hover: hover)').matches ? 'Move over the court to take the left side.' : 'Slide a finger along the court to take the left side.'],
  };
  const links = { '#badminton': 'rally', '#follow': 'follow' }, orders = $('play-tell'), asks = [...orders.querySelectorAll('button')];
  let robots, match, arm, hard = false, started = false, on = false, name = links[location.hash] || 'planner', turn = 0;
  const words = () => { $('play-what').textContent = about[name][0]; say.textContent = about[name][1]; };
  const run = v => { on = v; ({ rally: match, follow: arm }[name] || robots).play(v); extra.lastChild.textContent = v ? 'Pause' : 'Carry on'; };
  const button = (text, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', act); extra.append(b); };
  const oops = e => { console.warn('Playground:', e); say.textContent = 'The robots couldn’t load here. They need WebGL and a connection.'; };
  // Badminton has its own court and equations, so it doesn't need the physics engine the others share.
  async function stage() {
    const { open, openRally, openCell } = await import('./play/play.js');
    if (name === 'follow') {
      bench.hidden = false; arm ??= await openCell(bench, t => { if (name === 'follow' && say.textContent !== t) say.textContent = t; }, true);
      arm.onrun = text => asks.forEach(b => b.setAttribute('aria-pressed', b.dataset.say === text)); arm.asks = asks.map(b => b.dataset.say);
      if (!arm.now) { if (calm.matches) arm.user = true; arm.tell(arm.asks[0], !calm.matches); }
      return [];
    }
    if (name !== 'rally') { canvas.hidden = false; robots ??= await open(canvas, t => { if (name !== 'rally') say.textContent = t; }); return robots.show(name); }
    court.hidden = false; match ??= await openRally(court, t => { if (name === 'rally') say.textContent = t; }, s => { score.textContent = s.human ? `You ${s.you}, robot ${s.robot}` : `Rally: ${s.rally}`; });
    return [[hard ? 'Go easy on me' : 'Make it play to win', b => { hard = !hard; match.hard(hard); b.textContent = hard ? 'Go easy on me' : 'Make it play to win'; }]];
  }
  async function show() {
    const mine = ++turn, rally = name === 'rally', words = name === 'follow'; robots?.play(false); match?.play(false); arm?.play(false);
    const acts = await stage(); if (mine !== turn) return;
    canvas.hidden = rally || words; court.hidden = score.hidden = !rally; bench.hidden = orders.hidden = !words;
    extra.replaceChildren(); extra.hidden = false;
    for (const [text, act] of acts) button(text, e => { if (!on) run(true); act(e.currentTarget); });
    button('Pause', () => run(!on)); run(true);
  }
  const pick = () => { tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.demo === name)); words(); if (started) show().catch(oops); else still.src = `/play/${name}.webp`; };
  for (const t of tabs) t.addEventListener('click', () => { name = t.dataset.demo; pick(); });
  const follow = () => { if (links[location.hash]) { name = links[location.hash]; pick(); box.scrollIntoView({ block: 'center' }); } };
  addEventListener('hashchange', follow);
  for (const b of asks) b.addEventListener('click', () => { arm.tell(b.dataset.say); if (!on) run(true); });
  go.addEventListener('click', async () => {
    go.disabled = true; go.textContent = 'Waking them up';
    try { await show(); started = true; box.classList.add('live'); go.remove(); extra.firstChild.focus({ preventScroll: true }); }
    catch (e) { oops(e); canvas.hidden = court.hidden = true; go.disabled = false; go.textContent = 'Try again'; }
  });
  follow();
  words();
}

// A car from above, facing right.
const drawCar = (parent, body, glass) => {
  const g = el(parent, 'g');
  for (const x of [-30, 14]) for (const y of [-25, 19]) el(g, 'rect', { x, y, width: 16, height: 6, rx: 2, fill: '#0b0d0e' });
  el(g, 'rect', { x: -43, y: -22, width: 86, height: 44, rx: 13, fill: body });
  el(g, 'path', { d: 'M12 -17Q22 0 12 17L3 14V-14Z M-27 -16Q-33 0-27 16L-20 13V-13Z', fill: glass });
  el(g, 'path', { d: 'M38 -16v7M38 9v7', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round' });
  return g;
};

/* ---------- End to end: the car sees traffic, predicts where it's going, and plans its own path ---------- */
if ($('drive')) {
  const svg = $('drive'), LANES = [126, 210, 294], EGO = 290, COLORS = ['#dee8eb', '#bccbd1', '#8fa5ad'];
  const near = matchMedia('(max-width: 760px)'), info = el(svg, 'g'), frame = () => { svg.setAttribute('viewBox', near.matches ? '150 0 640 420' : '0 0 1100 420'); info.setAttribute('transform', `translate(${near.matches ? 0 : -140})`); }; near.addEventListener('change', frame); frame();
  for (const y of [-10, 340]) el(svg, 'rect', { x: 0, y, width: 1100, height: 90, fill: '#1c2a2f' });
  el(svg, 'path', { d: 'M0 84H1100M0 336H1100', stroke: '#dee8eb', 'stroke-width': 3, opacity: .7 });
  const dashes = el(svg, 'path', { d: 'M0 168H1100M0 252H1100', stroke: '#dee8eb', 'stroke-width': 3, 'stroke-dasharray': '34 46', opacity: .5 });
  const maybe = el(svg, 'path', { fill: 'none', stroke: '#72b4c5', 'stroke-width': 2, opacity: .3 });
  const path = el(svg, 'path', { fill: 'none', stroke: '#9fd3e0', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const future = el(svg, 'path', { fill: 'none', stroke: 'var(--spot)', 'stroke-width': 4, 'stroke-dasharray': '2 10', 'stroke-linecap': 'round' });
  const layer = el(svg, 'g'), seen = el(svg, 'path', { fill: 'none', stroke: 'var(--spot)', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const steps = el(svg, 'path', { fill: 'none', stroke: 'var(--spot)', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .5 });
  const body = drawCar(svg, '#72b4c5', '#17181b');
  svg.append(info);
  const head = el(info, 'text', { x: 170, y: 54, fill: '#fff', 'font-size': 23, 'font-weight': 600 }, 'Clear ahead');
  [['Seen', 'M0 -8v-7h9M21 -15h9v7M30 1v7h-9M9 8H0V1', 3], ['Predicted', 'M0 -3H30', 4], ['Planned', 'M2 -3H28', 9]].forEach(([name, d, w], i) => {
    const g = el(info, 'g', { transform: `translate(${174 + i * 200} 386)` });
    el(g, 'path', { d, fill: 'none', stroke: i < 2 ? 'var(--spot)' : '#9fd3e0', 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-dasharray': i === 1 ? '2 10' : 'none' });
    el(g, 'text', { x: 44, y: 4, fill: '#dee8eb', 'font-size': 20 }, name);
  });

  const car = { x: 0, y: 210, v: 150, vy: 0 }, want = { y: 210, v: 165 };
  const others = [[330, 0, 95], [640, 1, 80], [900, 2, 105], [-190, 2, 120]].map(([x, lane, top], i) => ({ x, y: LANES[lane], ty: LANES[lane], v: top, top, vy: 0, brake: 0, L: 90, W: 51, g: drawCar(layer, COLORS[i % 3], '#33434a') }));
  let cones = [], people = [], next = 1, think = 0, shuffle = 4, tries = [], best = [], mood = '', held = 0;
  const things = () => [...others, ...cones, ...people];
  // A walking body as a handful of joints. The same rule draws the person now and the guess a second from now.
  function pose(x, y, k) {
    const limb = (px, py, a, b, l) => { const mx = px + l * Math.sin(a), my = py + l * Math.cos(a); return `M${px} ${py}L${mx.toFixed(1)} ${my.toFixed(1)}L${(mx + l * Math.sin(b)).toFixed(1)} ${(my + l * Math.cos(b)).toFixed(1)}`; };
    const s = Math.sin(k), c = Math.cos(k), leg = (s, c) => limb(x, y + 3, .55 * s, .55 * s - .7 * Math.max(0, c), 9.5), arm = s => limb(x, y - 9, .6 * s, .6 * s + .5, 7);
    return `M${x - 4.5} ${y - 18}a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0M${x} ${y - 13}V${y + 3}` + leg(s, c) + leg(-s, -c) + arm(-s) + arm(s);
  }
  function walk(x, down) { const g = el(layer, 'g'), line = el(g, 'path', { fill: 'none', stroke: '#fff', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); people.push({ x, y: down ? 66 : 346, ty: down ? 348 : 64, v: 0, vy: down ? 52 : -52, L: 68, W: 39, k: 0, g, line, person: true }); }
  // Cars stop for anyone about to step into their lane, unless they're already level or can't stop in time.
  const nearby = (p, o) => {
    if (!p.person) return Math.abs(p.y - o.y) < 48;
    if (Math.abs(p.y - o.y) < 39 || (o.ty !== o.y && Math.abs(p.y - o.ty) < 60)) return true;
    const on = p.y + p.vy * 2.4, gap = p.x - o.x - 62;
    return (o.y - p.y) * p.vy > 0 && Math.min(p.y, on) < o.y + 44 && Math.max(p.y, on) > o.y - 44 && gap > o.v * o.v / 560;
  };
  // People look before each lane: they wait for a car still moving towards them, and walk around one that has stopped in the way.
  const waits = p => { const on = p.y + Math.sign(p.vy) * 3; return [car, ...others].find(c => { const gap = p.x - c.x; return [c.y, c.v > 14 ? c.ty ?? c.y : c.y].some(y => Math.abs(y - on) < 42 && Math.abs(y - p.y) > 39) && gap > -58 && gap < 58 + (c.v > 14 ? c.v * 1.4 : 0); }); };

  // How the car moves. The planner imagines with exactly the same rule.
  const drive = (s, y, v, dt) => {
    s.v += clamp(v - s.v, -240 * dt, 110 * dt);
    const most = Math.abs(s.v) * .42; s.vy = clamp(s.vy + (clamp((y - s.y) * 1.7, -most, most) - s.vy) * ease(5, dt), -most, most);
    s.x += s.v * dt; s.y += s.vy * dt;
  };
  // Try 25 futures, score each one against where everybody else should be, and keep the best.
  function plan() {
    const all = things(); let low = Infinity, pick = want; tries = [];
    const level = o => o.person && Math.abs(o.x - car.x) < 76 && Math.abs(o.y - car.y) >= o.W;
    // Give people on foot far more room than cars and cones.
    for (const o of all) o.room = o.person && !level(o) && (Math.abs(o.x - car.x) > o.L + 8 || Math.abs(o.y - car.y) > 58) ? 58 : o.W;
    for (const y of [126, 168, 210, 252, 294]) for (const v of [-45, 0, 70, 120, 165]) {
      const s = { ...car }, line = [[s.x, s.y]];
      const ahead = all.filter(o => v < 0 || o.x > car.x || Math.abs(o.y - car.y) > o.W);
      let cost = Math.abs(y - want.y) * .16 + (y % 84 === 42 ? 0 : 22) + (v < 0 ? 60 : 0), hit = false;
      for (let t = .15; t < 4 && !hit; t += .15) {
        drive(s, y, v, .15); line.push([s.x, s.y]);
        for (const o of ahead) {
          const dx = Math.abs(o.x + o.v * t - s.x), dy = Math.abs(clamp(o.y + (level(o) ? 0 : o.vy) * t, Math.min(o.y, o.ty), Math.max(o.y, o.ty)) - s.y);
          if (dx < o.L + 8 && dy < o.room) { hit = true; cost += 400 + 1600 * (1 - t / 4); break; }
          if (dx < o.L + 40 && dy < o.room + 5) cost += 5;
        }
      }
      cost -= (s.x - car.x) * .5; tries.push(line);
      if (cost < low) { low = cost; best = line; pick = { y, v }; }
    }
    want.y = pick.y; want.v = pick.v;
  }
  const free = (o, y) => ![car, ...things()].some(p => p !== o && Math.abs(p.x - o.x) < 150 && (Math.abs(p.y - y) < 50 || p.ty === y)) && !people.some(p => Math.abs(p.x - o.x) < 260);
  const change = o => { const i = LANES.indexOf(o.ty), to = [i - 1, i + 1].filter(k => LANES[k] && free(o, LANES[k])); if (to.length) o.ty = LANES[to[Math.floor(Math.random() * to.length)]]; };
  function traffic(dt) {
    for (const o of others) {
      let lead = null; for (const p of [car, ...things()]) if (p !== o && p.x > o.x && nearby(p, o) && (!lead || p.x < lead.x)) lead = p;
      const gap = lead ? lead.x - o.x - (lead.L || 88) : 1e4; if (lead?.cone && gap < 300 && o.ty === o.y) change(o);
      const v = (o.brake -= dt) > 0 ? 0 : clamp((lead ? Math.max(0, lead.v) : 0) + (gap - 24) * 1.1, 0, o.top);
      o.v += clamp(v - o.v, -300 * dt, 90 * dt);
      const most = Math.min(60, o.v * .5); o.vy = clamp((o.ty - o.y) * 2.2, -most, most); o.y += o.vy * dt; o.x += o.v * dt; if (Math.abs(o.ty - o.y) < .5) { o.y = o.ty; o.vy = 0; }
      // Anyone who leaves the picture comes back at the other end.
      const r = o.x - car.x, put = r < -420 ? 900 : r > 1000 ? -400 : 0;
      if (put) { const spot = LANES.filter(y => !things().some(p => p !== o && Math.abs(p.x - car.x - put) < 190 && Math.abs(p.y - y) < 50)); if (spot.length) { o.x = car.x + put; o.y = o.ty = spot[Math.floor(Math.random() * spot.length)]; o.vy = 0; o.top = put > 0 ? 70 + Math.random() * 45 : 120; o.v = o.top; } }
    }
    people = people.filter(p => {
      const c = waits(p); if (!c) { p.y += p.vy * dt; p.k += 7 * dt; }
      else if (c.v < 14) { const x = p.x + (p.x < c.x - 20 ? -36 : 36) * dt; if (![car, ...others].some(o => Math.abs(o.y - p.y) < 39 && Math.abs(o.x - x) < 58)) { p.x = x; p.k += 5 * dt; } }
      const keep = (p.ty - p.y) * p.vy > 0 && p.x - car.x > -420; if (!keep) p.g.remove(); return keep; });
    if ((next -= dt) < 0) { next = 11; if (!people.length) walk(car.x + 620, Math.random() < .5); }
    if ((shuffle -= dt) < 0) { shuffle = 4 + Math.random() * 4; const o = others.filter(o => o.x - car.x > 150 && o.x - car.x < 700 && o.y === o.ty)[0]; if (o) change(o); }
    cones = cones.filter(c => { const keep = (c.age += dt) < 9 && c.x - car.x > -420; if (!keep) c.g.remove(); return keep; });
  }
  const box = (x, y, w, h) => `M${x - w} ${y - h + 9}v-9h9M${x + w - 9} ${y - h}h9v9M${x + w} ${y + h - 9}v9h-9M${x - w + 9} ${y + h}h-9v-9`;
  const draw = () => {
    const X = EGO - car.x, to = l => 'M' + l.map(([x, y]) => `${(x + X).toFixed(1)} ${y.toFixed(1)}`).join('L');
    dashes.setAttribute('stroke-dashoffset', car.x % 80); body.setAttribute('transform', `translate(${EGO} ${car.y})rotate(${Math.atan2(car.vy * Math.sign(car.v), Math.max(Math.abs(car.v), 50)) * 57.3})`);
    for (const o of others) o.g.setAttribute('transform', `translate(${o.x + X} ${o.y})rotate(${Math.atan2(o.vy, Math.max(o.v, 60)) * 57.3})`);
    for (const c of cones) c.g.setAttribute('transform', `translate(${c.x + X} ${c.y})`);
    for (const p of people) { p.g.setAttribute('transform', `translate(${p.x + X} ${p.y})`); p.line.setAttribute('d', pose(0, 0, p.k)); }
    steps.setAttribute('d', people.filter(p => (p.ty - p.y - p.vy * 1.5) * p.vy > 0).map(p => pose(p.x + X, p.y + p.vy * 1.5, p.k + 10.5)).join(''));
    maybe.setAttribute('d', tries.map(to).join('')); path.setAttribute('d', to([[car.x + 40, car.y], ...best.filter(p => p[0] > car.x + 52)]));
    seen.setAttribute('d', others.map(o => box(o.x + X, o.y, 53, 32)).join('') + cones.map(c => box(c.x + X, c.y, 23, 23)).join('') + people.map(p => box(p.x + X, p.y, 19, 31)).join(''));
    future.setAttribute('d', others.filter(o => o.v > 8).map(o => to(Array.from({ length: 9 }, (_, i) => [o.x + 56 + o.v * i * .16, clamp(o.y + o.vy * i * .2, Math.min(o.y, o.ty), Math.max(o.y, o.ty))]))).join('')
      + people.map(p => { const to = p.y + p.vy * 1.5, a = p.y + Math.sign(p.vy) * 34, b = to - Math.sign(p.vy) * 25, end = p.vy > 0 ? Math.min(b, p.ty) : Math.max(b, p.ty); return (end - a) * p.vy > 0 ? `M${(p.x + X).toFixed(1)} ${a.toFixed(1)}V${end.toFixed(1)}` : ''; }).join(''));
  };
  svg.addEventListener('click', e => {
    const p = local(svg, e), x = p.x - EGO + car.x, on = (o, w, h) => Math.abs(o.x - x) < w && Math.abs(o.y - p.y) < h;
    const c = cones.find(c => on(c, 26, 26)); if (c) { c.g.remove(); cones = cones.filter(o => o !== c); return; }
    const o = others.find(o => on(o, 54, 34)); if (o) { o.brake = 2.5; return; }
    if (x < car.x + 130) return;
    if (p.y < 84 || p.y > 336) { if (people.length < 4) { walk(x, p.y < 84); next = 11; } return; }
    const g = el(layer, 'g'); el(g, 'rect', { x: -14, y: -14, width: 28, height: 28, rx: 5, fill: '#17181b' }); el(g, 'circle', { r: 11, fill: '#fff' }); el(g, 'circle', { r: 6, fill: 'var(--spot)' });
    cones.push({ x, y: clamp(p.y, 104, 316), v: 0, vy: 0, L: 62, W: 41, age: 0, cone: true, g }); cones.at(-1).ty = cones.at(-1).y; if (cones.length > 8) cones.shift().g.remove(); think = 0;
  });
  const step = dt => {
    traffic(dt); if ((think -= dt) < 0) { think = .1; plan(); } drive(car, want.y, want.v, dt); draw();
    const cross = people.some(p => p.x > car.x && p.x - car.x < 420 && p.y > 84 && p.y < 336);
    const now = cross ? (want.v < 70 ? 'Giving way' : 'Someone crossing') : want.v < 0 ? 'Backing up' : car.v < 12 ? 'Waiting for a gap' : Math.abs(want.y - car.y) > 22 ? 'Moving over' : want.v < car.v - 15 ? 'Slowing down' : want.v < 150 ? 'Following' : 'Clear ahead';
    held = now === mood ? held + dt : 0; mood = now; if (held > .25 && head.textContent !== now) head.textContent = now;
  };
  for (let i = 0; i < 90; i++) step(.03);
  animate(svg, step);
}

/* ---------- Siren: the car hears an ambulance first, and sees it once nothing is in the way ---------- */
if ($('siren')) {
  const svg = $('siren'), me = { x: 327, y: 336 };
  const blocks = [[-20, -20, 251, 121], [369, -20, 251, 121], [-20, 239, 251, 201], [369, 239, 251, 201]];
  for (const [x, y, w, h] of blocks) { el(svg, 'rect', { x, y, width: w, height: h, rx: 10, fill: '#1c2a2f' }); el(svg, 'rect', { x: x + 14, y: y + 14, width: w - 28, height: h - 28, rx: 4, fill: '#24343a' }); }
  el(svg, 'path', { d: 'M0 170H226M374 170H600M300 0V96M300 244V420', stroke: '#dee8eb', 'stroke-width': 3, 'stroke-dasharray': '16 16', opacity: .45 });
  const rings = [0, 1, 2].map(() => el(svg, 'circle', { fill: 'none', stroke: '#dee8eb', 'stroke-width': 2.5 }));
  const beam = el(svg, 'path', { fill: 'var(--spot)' });
  const van = el(svg, 'g');
  el(van, 'rect', { x: -36, y: -19, width: 72, height: 38, rx: 7, fill: '#fff' });
  el(van, 'path', { d: 'M20 -14Q27 0 20 14L30 12V-12Z', fill: '#33434a' });
  el(van, 'path', { d: 'M-18 -8V8M-26 0H-10', stroke: '#23788f', 'stroke-width': 6 });
  const flash = ['#9fd3e0', '#23788f'].map((fill, i) => el(van, 'rect', { x: 4, y: i ? 1 : -13, width: 8, height: 12, rx: 2, fill }));
  const found = el(svg, 'rect', { width: 100, height: 100, rx: 6, fill: 'none', stroke: 'var(--spot)', 'stroke-width': 4 });
  const car = el(svg, 'g', { transform: `translate(${me.x} ${me.y})rotate(-90)` });
  el(car, 'rect', { x: -40, y: -20, width: 80, height: 40, rx: 12, fill: '#72b4c5' });
  el(car, 'path', { d: 'M11 -15Q20 0 11 15L2 12V-12ZM-25 -14Q-31 0-25 14L-18 11V-11Z', fill: '#17181b' });
  for (const [cx, cy] of [[30, -14], [30, 14], [-32, -14], [-32, 14]]) el(car, 'circle', { cx, cy, r: 3.5, fill: '#fff' });
  const head = el(svg, 'text', { x: 26, y: 340, fill: '#fff', 'font-size': 23, 'font-weight': 600 }), note = el(svg, 'text', { x: 26, y: 372, fill: '#dee8eb', 'font-size': 19 });

  // Streets form a cross. The ambulance keeps to the right-hand lane and only comes down as far as the crossing.
  const snap = p => Math.abs(p.y - 170) < Math.abs(p.x - 300) || p.y > 170 ? { x: clamp(p.x, 46, 554), y: 170 } : { x: 300, y: clamp(p.y, 40, 170) };
  const side = p => Math.abs(p.x - 300) > 30 ? 'x' : p.y < 112 ? 'y' : '';
  const tour = [{ x: 554, y: 170 }, { x: 300, y: 40 }, { x: 46, y: 170 }, { x: 300, y: 40 }];
  let p = { x: 60, y: 170 }, q = 0, lane = { x: 0, y: 27 }, user = null, leg = 0, rest = 0, t = 0, aim = 0, face = 0;
  const steer = e => { user = snap(local(svg, e)); };
  svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') steer(e); });
  svg.addEventListener('pointerdown', steer);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') user = null; });
  const hidden = (a, b) => blocks.some(([x, y, w, h]) => {
    let lo = 0, hi = 1;
    for (const [s, d, min, max] of [[a.x, b.x - a.x, x, x + w], [a.y, b.y - a.y, y, y + h]]) {
      if (Math.abs(d) < 1e-6) { if (s < min || s > max) return false; continue; }
      const m = (min - s) / d, n = (max - s) / d; lo = Math.max(lo, Math.min(m, n)); hi = Math.min(hi, Math.max(m, n));
    }
    return lo < hi;
  });
  animate(svg, dt => {
    t += dt;
    const goal = user || tour[leg], turn = side(p) && side(goal) && side(p) !== side(goal) ? { x: 300, y: 170 } : goal;
    const dx = turn.x - p.x, dy = turn.y - p.y, d = Math.hypot(dx, dy), go = Math.min(d, 150 * dt);
    if (d > 1) {
      p.x += dx / d * go; p.y += dy / d * go;
      face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : Math.PI) : dy > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else if (!user && (rest += dt) > .8) { rest = 0; leg = (leg + 1) % tour.length; }
    q += wrap(face - q) * ease(7, dt);
    lane.x += (-27 * Math.sin(face) - lane.x) * ease(6, dt); lane.y += (27 * Math.cos(face) - lane.y) * ease(6, dt);
    const v = { x: p.x + lane.x, y: p.y + lane.y }, far = Math.hypot(v.x - me.x, v.y - me.y), sees = !hidden(me, v);
    aim += wrap(Math.atan2(v.y - me.y, v.x - me.x) + (sees ? 0 : .05 * Math.sin(t * 5)) - aim) * ease(9, dt);
    van.setAttribute('transform', `translate(${v.x} ${v.y})rotate(${q * 180 / Math.PI})`);
    flash.forEach((f, i) => f.setAttribute('opacity', Math.sin(t * 9) > 0 === !i ? 1 : .25));
    rings.forEach((c, i) => { const k = (t * .55 + i / 3) % 1; c.setAttribute('cx', v.x); c.setAttribute('cy', v.y); c.setAttribute('r', 30 + 190 * k); c.setAttribute('opacity', .5 * (1 - k)); });
    const w = sees ? .05 : .17, n = sees ? far - 46 : 120, at = (r, a) => `${me.x + r * Math.cos(a)} ${me.y + r * Math.sin(a)}`;
    beam.setAttribute('d', `M${at(44, aim - w)}L${at(Math.max(n, 46), aim - w)}A${n} ${n} 0 0 1 ${at(Math.max(n, 46), aim + w)}L${at(44, aim + w)}Z`);
    beam.setAttribute('opacity', sees ? .35 : .85);
    found.setAttribute('x', v.x - 50); found.setAttribute('y', v.y - 50); found.setAttribute('opacity', sees ? 1 : 0);
    const off = wrap(aim + Math.PI / 2), where = Math.abs(off) < .3 ? 'Straight ahead' : off < 0 ? 'Ahead, to the left' : 'Ahead, to the right';
    const h = sees ? 'Heard and seen' : 'Heard, not seen yet'; if (head.textContent !== h) head.textContent = h; if (note.textContent !== where) note.textContent = where;
  });
}

/* ---------- Self-parking car ---------- */
if ($('park')) {
  const svg = $('park'), lane = 210, R = 62, ARC = R * Math.PI / 2, IN = 70;
  const paint = '#ffffff', dark = '#17181b';
  const icons = {
    regular: g => el(g, 'text', { y: 13, 'text-anchor': 'middle', 'font-size': 36, 'font-weight': 600, fill: paint }, 'P'),
    electric: g => el(g, 'path', { d: 'M4 -18-12 4H-1L-4 18 12 -4H1Z', fill: paint }),
    accessible: g => {
      el(g, 'circle', { cx: -3, cy: -15, r: 4.5, fill: paint });
      el(g, 'path', { d: 'M-3 -8V4H8L13 15M-3 -3H6M-7 -1A10 10 0 1 0 6 12', fill: 'none', stroke: paint, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }
  };
  // null means someone is already parked there.
  const plan = [[null, 'electric', null, 'regular', null], ['accessible', null, null, 'electric', 'regular']];
  const spots = plan.flatMap((row, j) => row.map((kind, i) => ({ kind, x: 100 + i * 100, dir: j ? 1 : -1 })));
  for (const y of [14, 406]) el(svg, 'path', { d: Array.from({ length: 6 }, (_, i) => `M${50 + i * 100} ${y}V${y < 200 ? 132 : 288}`).join(''), stroke: paint, 'stroke-width': 4, 'stroke-linecap': 'round' });
  for (const o of spots) {
    const cy = lane + o.dir * (R + IN);
    if (!o.kind) { drawCar(svg, '#dee8eb', '#7b8c94').setAttribute('transform', `translate(${o.x} ${cy})rotate(${o.dir * 90})`); continue; }
    o.box = el(svg, 'rect', { x: o.x - 42, y: cy - 56, width: 84, height: 112, rx: 8, fill: dark, stroke: 'var(--spot)', 'stroke-width': 5 });
    icons[o.kind](el(svg, 'g', { transform: `translate(${o.x} ${cy})` }));
  }
  const waves = el(svg, 'path', { fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round' });
  const car = drawCar(svg, '#72b4c5', '#17181b');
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

/* ---------- Photo: blocks that clear from wherever you touch ---------- */
if ($('me')) {
  const me = $('me'), c = me.querySelector('canvas'), ctx = c.getContext('2d'), Q = 25, SOFT = 220, FULL = 1330 + SOFT;
  const colors = ['#17181b', '#33434a', '#647880', '#8fa1a8', '#c2d0d5', '#f4f7f8'];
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
        ctx.fillStyle = row[i] === '.' ? '#dee8eb' : colors[row[i]];
        const s = Q * k + (k === 1 ? .5 : 0);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    });
  });
  const set = (on, e) => {
    if (on && r === 0 && e && e.clientX) { const b = me.getBoundingClientRect(); from = { x: (e.clientX - b.left) / b.width * 900, y: (e.clientY - b.top) / b.height * 975 }; }
    open = on; me.setAttribute('aria-pressed', on); hint(); wake();
  };
  // Blocks until you hover with a mouse, tap, or press it from the keyboard.
  const hint = () => { $('me-say').textContent = matchMedia('(hover: hover)').matches ? 'Hover to see me' : `Tap to ${open ? 'pixelate' : 'see'} me`; };
  let mouse = false;
  me.addEventListener('pointerenter', e => { mouse = e.pointerType === 'mouse'; if (mouse) set(true, e); });
  me.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { mouse = false; set(false); } });
  me.addEventListener('click', e => { if (!mouse || !e.detail) set(!open, e); });
  hint();
}

/* ---------- Footer robot: watches the cursor and waves ---------- */
if ($('pal')) {
  const svg = $('pal'), foot = $('contact');
  el(svg, 'ellipse', { cx: 180, cy: 278, rx: 130, ry: 10, fill: '#000', opacity: .25 });
  const wave = el(svg, 'g');
  el(wave, 'path', { d: 'M0 0L34 -26L40 -74', fill: 'none', stroke: '#dee8eb', 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  el(wave, 'path', { d: 'M26 -98V-80Q40 -66 54 -80V-98', fill: 'none', stroke: '#9fd3e0', 'stroke-width': 9, 'stroke-linecap': 'round' });
  el(svg, 'path', { d: 'M96 92V30', stroke: '#dee8eb', 'stroke-width': 5, 'stroke-linecap': 'round' });
  el(svg, 'path', { d: 'M97 26l44 14-44 14z', fill: '#9fd3e0', class: 'blink' });
  el(svg, 'rect', { x: 66, y: 100, width: 210, height: 142, rx: 34, fill: '#fff' });
  el(svg, 'path', { d: 'M66 196h210v12a34 34 0 0 1-34 34H100a34 34 0 0 1-34-34z', fill: '#dee8eb' });
  el(svg, 'rect', { x: 76, y: 84, width: 190, height: 26, rx: 13, fill: '#9fd3e0' });
  el(svg, 'rect', { x: 92, y: 122, width: 158, height: 66, rx: 26, fill: '#17181b' });
  const eyes = [138, 204].map(x => { const g = el(svg, 'g'); el(g, 'ellipse', { rx: 13, ry: 15, fill: '#bccbd1' }); return { g, x }; });
  for (const x of [104, 171, 238]) { el(svg, 'circle', { cx: x, cy: 250, r: 28, fill: '#0b0d0e' }); el(svg, 'circle', { cx: x, cy: 250, r: 10, fill: '#dee8eb' }); }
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
