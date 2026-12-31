// Illustrations. Any <svg data-art="name"> in index.html is filled from here.
{
const P = '#e6e8ea', L = '#f6f7f7', W = '#fff', R = '#ee4f1a', RD = '#c43c0e', D = '#3a3e44', K = '#1b1d20', M = '#858b93', Y = '#c3c7cc';
const at = (x, y, s, r = 0) => `<g transform="translate(${x} ${y})rotate(${r})scale(${s})">`;
const bg = c => `<rect width="240" height="150" fill="${c}"/>`;
const line = (d, c, w = 4, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const dot = (x, y, r, c, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`;
const box = (x, y, w, h, c, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${more}/>`;
const wheel = x => dot(x, -7, 9, K) + dot(x, -7, 3.5, P);
// Side view, wheels on y=0, facing right.
const car = (x, y, c, s = 1, r = 0) => at(x, y, s, r) + `<path d="M-46 -8v-12q0-6 7-8l14-3 12-14q3-3 8-3h18q6 0 10 4l12 13 8 3q4 2 4 7v13z" fill="${c}"/><path d="M-20 -31l9-10q2-2 5-2h4v12zM3 -31v-12h9q4 0 7 3l9 9z" fill="${L}"/>` + box(-46, -13, 93, 6, K, 2, 'opacity=".2"') + wheel(-25) + wheel(27) + '</g>';
// From above, facing right.
const top = (x, y, c, s = 1, r = 0) => at(x, y, s, r) + [-30, 14].map(a => box(a, -25, 16, 50, '#0e0f10', 3)).join('') + box(-43, -22, 86, 44, c, 13) + `<path d="M12 -17Q22 0 12 17L3 14V-14ZM-27 -16Q-33 0-27 16L-20 13V-13Z" fill="${L}"/></g>`;
// Sound or sonar arcs opening to the right.
const arcs = (x, y, c, r = 0, n = 3, s = 1) => at(x, y, s, r) + [1, 2, 3].slice(0, n).map(i => line(`M${i * 9} ${-i * 8}Q${i * 14} 0 ${i * 9} ${i * 8}`, c, 4, `class="ping" style="animation-delay:${i * .2}s"`)).join('') + '</g>';
const person = (x, y, c, s = 1) => at(x, y, s) + dot(0, -46, 8, c) + `<path d="M-10 -34h20q4 0 4 5v14h-6v15h-16v-15h-6v-14q0-5 4-5z" fill="${c}"/></g>`;
const trees = (y, c) => [18, 60, 196, 226].map((x, i) => dot(x, y - 12 - i % 2 * 6, 17, c)).join('');
const corner = (x, y, w, h, c) => line(`M${x} ${y + 10}V${y}h10M${x + w - 10} ${y}h10v10M${x + w} ${y + h - 10}v10h-10M${x + 10} ${y + h}h-10v-10`, c, 3.5);

const art = {
  pose: () => bg(D) + `<path d="M20 128L92 98H236L188 150H20z" fill="#565b62"/>` + box(14, 14, 40, 26, P, 6) + dot(56, 27, 9, K) + dot(56, 27, 4, Y) + line('M66 30L104 52M60 38L92 104', Y, 2.5, 'stroke-dasharray="2 8"')
    + `<g class="turn"><path d="M140 44l40 18-40 18-40-18z" fill="${Y}"/><path d="M100 62l40 18v44l-40-18z" fill="${R}"/><path d="M180 62l-40 18v44l40-18z" fill="${RD}"/>`
    + line('M140 80V18M132 27l8-10 8 10', W, 5) + line('M140 80L206 110M194 113l13-2-7-11', P, 5) + line('M140 80L78 108M85 97l-8 11 13 2', K, 5) + dot(140, 80, 6, W) + '</g>',
  policy: () => bg(P) + box(0, 122, 240, 28, D) + box(0, 122, 240, 4, '#6b7078')
    + [[18, 34], [18, 62], [18, 90]].flatMap(([x, y]) => [[54, 48], [54, 76]].map(([a, b]) => line(`M${x} ${y}L${a} ${b}`, M, 2))).join('') + [[54, 48], [54, 76]].map(([a, b]) => line(`M${a} ${b}L84 62`, M, 2)).join('')
    + [[18, 34], [18, 62], [18, 90], [54, 48], [54, 76]].map(([x, y], i) => dot(x, y, 8, i > 2 ? R : K, `class="ping" style="animation-delay:${i * .2}s"`)).join('') + dot(84, 62, 9, R)
    + line('M136 66Q124 96 132 108', M, 3, 'stroke-dasharray="1 8"') + line('M136 66Q158 84 160 108', R, 4, 'stroke-dasharray="1 8"') + line('M136 66Q180 80 184 108', M, 3, 'stroke-dasharray="1 8"')
    + box(146, 110, 28, 12, K, 3) + box(208, 92, 20, 30, W, 3) + line('M218 90L206 34', W, 14) + line('M206 34L136 34', W, 10) + dot(218, 90, 10, R) + dot(206, 34, 9, R) + dot(218, 90, 3, W) + dot(206, 34, 3, W) + line('M136 36v8M122 66V48h28v18', K, 5) + dot(136, 62, 9, R),

  trener: () => bg(P) + dot(160, 118, 92, L) + box(0, 118, 240, 32, D) + box(0, 118, 240, 4, '#6b7078')
    + [[60, .25], [92, .5]].map(([x, o]) => box(x, 62, 26, 26, R, 3, `opacity="${o}"`)).join('') + line('M46 104Q60 50 124 50', M, 3, 'stroke-dasharray="1 8"')
    + box(28, 92, 26, 26, R, 3) + box(170, 88, 24, 30, W, 3) + box(160, 112, 44, 6, K, 2)
    + `<g class="sway">${line('M182 86L190 34', W, 14)}${line('M190 34L138 42', W, 10)}${dot(182, 86, 10, R)}${dot(190, 34, 9, R)}${dot(182, 86, 3, W)}${dot(190, 34, 3, W)}${line('M138 44v10M124 74V56h28v18', K, 5)}${box(127, 60, 22, 22, R, 3)}</g>`,

  perception: () => bg(D) + `<path d="M104 40h32l70 110H34z" fill="#565b62"/>` + line('M120 48v10M120 74v16M120 110v26', W, 4) + line('M104 40L34 150M136 40l70 110', Y, 4)
    + at(92, 112, .62) + box(-30, -34, 60, 40, P, 9) + box(-22, -28, 44, 16, D, 4) + box(-26, 4, 12, 10, K, 2) + box(14, 4, 12, 10, K, 2) + '</g>'
    + at(143, 74, .4) + box(-30, -34, 60, 40, P, 9) + box(-22, -28, 44, 16, D, 4) + '</g>' + person(196, 98, P, .62)
    + corner(66, 84, 52, 42, R) + corner(126, 54, 34, 28, R) + corner(180, 60, 32, 46, R),

  language: () => bg(P) + [[8, 40, 40], [54, 24, 34], [176, 34, 52]].map(([x, y, w]) => box(x, y, w, 90, Y, 2)).join('') + box(0, 112, 240, 38, D) + [128, 146, 164, 182].map(x => box(x, 116, 10, 28, L)).join('')
    + person(158, 128, K, .8) + car(58, 138, R, .9) + box(76, 12, 98, 40, W, 12) + '<path d="M88 48l-6 20 24-18z" fill="#fff"/>'
    + `<text x="125" y="38" text-anchor="middle" font-size="17" font-weight="600" fill="${K}">Let them go</text>`,

  gesture: () => bg(R) + box(0, 118, 240, 32, RD) + dot(120, 38, 13, P) + `<path d="M104 32q16-16 32 0l3 4h-38z" fill="${K}"/>` + box(103, 54, 34, 44, W, 7) + box(103, 66, 34, 7, Y) + box(106, 98, 11, 32, K, 3) + box(123, 98, 11, 32, K, 3)
    + line('M107 60L70 64', W, 10) + dot(66, 64, 7, P) + `<g class="beckon">${line('M133 60L160 50L166 22', W, 10)}${dot(167, 17, 7, P)}</g>` + line('M184 18q10 14 2 30M200 12q14 22 2 44', W, 4, 'opacity=".7"'),

  sound: () => bg(D) + box(0, 118, 240, 32, K) + arcs(136, 82, Y, 180, 3, 1.5) + car(52, 122, P, .9)
    + at(186, 122, .85) + box(-48, -56, 96, 48, W, 7) + `<path d="M-48 -28l12-22h20v24h-32z" fill="${M}"/>` + box(-48, -20, 96, 7, R) + line('M20 -46v18M11 -37h18', R, 7) + box(-20, -66, 18, 10, R, 4, 'class="blink"') + wheel(-26) + wheel(28) + '</g>',

  light: () => bg(P) + dot(120, 70, 62, L) + box(114, 112, 12, 40, K) + box(94, 14, 52, 104, K, 14) + dot(120, 36, 13, R, 'class="blink"') + dot(120, 66, 13, '#565b62') + dot(120, 96, 13, '#565b62') + corner(80, 4, 80, 124, R),

  depth: () => bg(D) + ['#c3c7cc', '#a2a7ae', '#7a8088', '#565b62'].map((c, i) => `<path d="M${-20 + i * 32} 150L120 ${40}L${260 - i * 32} 150z" fill="${c}" opacity=".9"/>`).slice(0, 2).join('') + '<path d="M106 58h28l72 92H34z" fill="#1b1d20"/>' + line('M106 58L34 150M134 58l72 92', W, 5) + line('M120 66v8M120 88v14M120 120v20', W, 4)
    + box(0, 0, 240, 56, P) + dot(196, 30, 13, R) + trees(56, M) + corner(98, 62, 44, 28, Y) + box(106, 68, 28, 16, R, 4),

  kiwi: () => bg(R) + box(0, 118, 240, 32, RD) + line('M156 58V22', K, 4) + `<path d="M157 20l28 9-28 9z" fill="${W}" class="blink"/>` + `<g class="bob">${box(72, 54, 96, 56, W, 16)}${box(72, 92, 96, 9, P)}${box(82, 63, 52, 26, K, 11)}${dot(98, 76, 6, Y)}${dot(119, 76, 6, Y)}${box(78, 46, 84, 12, K, 6)}</g>` + [88, 120, 152].map(x => dot(x, 114, 13, K) + dot(x, 114, 5, P)).join(''),

  surround: () => bg(P) + [0, 90, 180, 270].map((a, i) => at(120, 75, 1, a) + `<path d="M${i % 2 ? 18 : 38} 0L${i % 2 ? 78 : 112} -46V46z" fill="${i % 2 ? Y : W}" opacity=".75" class="ping" style="animation-delay:${i * .3}s"/></g>`).join('') + top(120, 75, K) + [[164, 75], [76, 75], [120, 52], [120, 98]].map(([x, y]) => dot(x, y, 5, R)).join(''),

  hill: () => bg(P) + dot(194, 36, 17, W) + `<path d="M0 142L240 62V150H0z" fill="${D}"/>` + line('M0 142L240 62', '#6b7078', 5) + car(112, 103, R, 1.15, -18.4)
    + box(166, 78, 12, 9, W, 2, 'transform="rotate(-18.4 172 83)"') + line('M70 40a24 24 0 0 1 30-10M100 30l-10-6M100 30l-8 8', K, 4),

  siren: () => bg(R) + box(0, 118, 240, 32, RD) + at(150, 124, 1.15) + box(-48, -56, 96, 48, W, 7) + `<path d="M48 -28l-12-22h-20v24h32z" fill="${M}"/>` + box(-48, -20, 96, 7, R) + line('M-20 -46v18M-29 -37h18', R, 7) + box(2, -66, 18, 10, K, 4, 'class="blink"') + wheel(-26) + wheel(28) + '</g>' + arcs(72, 78, W, 180, 3, 1.4) + corner(84, 44, 132, 90, W),

  grid: () => bg(D) + Array.from({ length: 40 }, (_, i) => box(4 + i % 8 * 29.5, 5 + (i / 8 | 0) * 28.5, 26, 25, [6, 7, 14, 15, 22, 30].includes(i) ? R : '#565b62', 3)).join('') + top(76, 76, P, .9) + arcs(116, 76, W, 0, 3, 1.4),
  nearfield: () => bg(R) + `<ellipse cx="120" cy="75" rx="92" ry="60" fill="${W}" opacity=".2"/><ellipse cx="120" cy="75" rx="70" ry="44" fill="${W}" opacity=".25" class="ping"/>` + top(120, 75, K, 1) + person(208, 104, W, .8),
  blend: () => bg(P) + box(120, 0, 120, 150, K) + box(0, 122, 120, 28, M) + box(120, 122, 120, 28, D) + '<clipPath id="lh"><path d="M0 0h120v150H0z"/></clipPath><clipPath id="rh"><path d="M120 0h120v150H120z"/></clipPath>' + `<g clip-path="url(#lh)">${person(120, 134, M, 2.1)}</g><g clip-path="url(#rh)">${person(120, 134, R, 2.1)}${person(120, 126, Y, 1.75)}</g>` + line('M120 8v134', W, 3, 'stroke-dasharray="2 9"'),
  bev: () => bg(P) + box(14, 36, 88, 78, W, 8) + car(58, 100, R, .72) + line('M110 75h20M124 67l8 8-8 8', K, 5) + box(142, 20, 84, 110, D, 8) + line('M170 28v94M198 28v94M150 56h68M150 92h68', '#858b93', 2) + top(184, 76, Y, .62, -90),
  map: () => bg(D) + line('M-10 128C60 130 40 60 110 70S170 130 250 40', '#858b93', 26) + line('M-10 128C60 130 40 60 110 70S170 130 250 40', P, 3, 'stroke-dasharray="8 11"') + [[40, 46], [160, 32], [206, 116]].map(([x, y]) => box(x - 8, y - 8, 16, 16, Y, 3, `transform="rotate(45 ${x} ${y})"`)).join('') + `<g class="bob"><path d="M110 72C90 46 92 22 110 22s20 24 0 50z" fill="${R}"/>${dot(110, 40, 7, W)}</g>`,
  arrow: () => bg(P) + box(56, 0, 128, 150, K) + line('M120 6v20M120 46v20M120 86v20M120 126v20', W, 4) + line('M88 60V24M76 36l12-13 12 13', W, 6) + line('M152 26v36M140 50l12 13 12-13', W, 6) + top(88, 108, R, .72, -90) + top(152, 112, Y, .72, 90),
  spots: () => bg(R) + line('M30 20v110M90 20v110M150 20v110M210 20v110', W, 4) + top(60, 75, P, .95, 90) + top(180, 75, P, .95, 90) + box(98, 26, 44, 98, K, 6, 'opacity=".5"') + line('M108 76l9 10 16-22', W, 6),
  strategy: () => bg(P) + box(0, 96, 240, 54, D) + line('M20 124H110Q170 124 176 84', W, 4, 'stroke-dasharray="2 10"') + box(148, 14, 58, 58, R, 10) + `<text x="177" y="58" text-anchor="middle" font-size="44" font-weight="600" fill="${W}">P</text>` + box(173, 72, 8, 26, K) + car(56, 132, R, .95),
};
for (const n of document.querySelectorAll('[data-art]')) {
  n.setAttribute('viewBox', '0 0 240 150');
  n.setAttribute('aria-hidden', 'true');
  n.innerHTML = art[n.dataset.art]();
}
}
