// Every drawing on the page, as SVG markup centred on 0,0. Baked once into flat, vertex-coloured triangles.
// House rules: no outlines, round caps, shadows that change hue instead of going grey, pills for detail.
// data-t tags: 1 main colour, 2 light accent, 3 shade, 35 eyelid (main colour, shows while blinking), 4 pupil.
import * as THREE from './three/three.min.js';
import { seeded } from './util.js';

export const C = { void: '#07003B', deep: '#14007A', royal: '#1F2BE8', violet: '#7A1FFF', lilac: '#B99BFF', magenta: '#F02BD0', pink: '#FF3D7F', red: '#FF4A4A', orange: '#FF8A1F', yellow: '#FFD21F', lime: '#B8F02B', green: '#22D66B', teal: '#12C7B0', cyan: '#1FC8FF', wine: '#A30F4F', bark: '#8A3B2B', ink: '#21104F' };

// ---- shape helpers
const n = v => +v.toFixed(2);
export const poly = (p, f, x = '') => `<path fill="${f}" ${x} d="M${p.map(q => n(q[0]) + ' ' + n(q[1])).join('L')}Z"/>`;
export const soft = (p, f, r = 3, x = '') => `<path fill="${f}" stroke="${f}" stroke-width="${r * 2}" stroke-linejoin="round" ${x} d="M${p.map(q => n(q[0]) + ' ' + n(q[1])).join('L')}Z"/>`;
export const circ = (x, y, r, f, e = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}" ${e}/>`;
export const oval = (x, y, a, b, f, e = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" fill="${f}" ${e}/>`;
export const rect = (x, y, w, h, r, f, e = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${f}" ${e}/>`;
export const line = (d, c, w, e = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${e}/>`;
export const pill = (x0, y0, x1, y1, w, c, e = '') => line(`M${n(x0)} ${n(y0)}L${n(x1)} ${n(y1)}`, c, w, e);
export const arc = (cx, cy, a, b, t0, t1, c, w, e = '') => { const k = Math.max(3, Math.ceil(Math.abs(t1 - t0) * 7)); return line('M' + Array.from({ length: k + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / k; return n(cx + Math.cos(t) * a) + ' ' + n(cy + Math.sin(t) * b); }).join('L'), c, w, e); };
export const at = (x, y, s, art, r = 0) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${r}) scale(${s})">${art}</g>`;
// the part of an ellipse between two curves: how every stripe and shadow stays inside its body
export const band = (a, b, top, bot, f, e = '', cx = 0, cy = 0) => {
  const up = [], dn = [], T = typeof top === 'function' ? top : () => top, B = typeof bot === 'function' ? bot : () => bot;
  for (let i = 0; i <= 200; i++) {
    const x = -a * Math.cos(i / 200 * Math.PI), h = b * Math.sqrt(Math.max(0, 1 - x * x / a / a)), y0 = Math.max(-h, T(x)), y1 = Math.min(h, B(x));
    if (y1 >= y0) { up.push([cx + x, cy + y0]); dn.unshift([cx + x, cy + y1]); }
  }
  return up.length > 1 ? poly([...up, ...dn], f, e) : '';
};
const T = k => `data-t="${k}"`, W = '#fff', TAU = Math.PI * 2;

// ---- birds, in profile, facing right. Feet rest on y = 86
const leg = (x, y, c = C.orange) => pill(x, y, x, 81, 6, c) + pill(x, 82, x + 13, 82, 7, c);
const eye = (x, y, r, tag = 1) => circ(x, y, r, W) + (tag ? circ(x, y, r + .7, W, T(35)) : '');
const BODY = 'M30 -72C58 -72 72 -52 70 -30C69 -12 66 0 62 14C56 46 30 62 0 62C-34 62 -58 40 -66 10C-72 -4 -60 -14 -44 -10C-22 -4 -10 -18 -8 -38C-6 -58 10 -72 30 -72Z';
const BACK = 'M-8 -34C-10 -18 -22 -4 -44 -10C-60 -14 -72 -4 -66 10C-60 32 -46 48 -30 55C-34 30 -10 14 6 -8Z';
// the great kiskadee: yellow belly, black mask, white brow
const mask = (x, y) => band(39.6, 39.6, -99, v => -12 - v * .16, C.ink, '', x, y) + band(39.6, 39.6, -99, v => -34 + (v + 3) * (v + 3) * .017, C.yellow, '', x, y) + band(39.6, 39.6, v => -21 - v * .16, v => -11 - v * .12, W, '', x, y) + band(39.6, 39.6, v => -11 - v * .12, v => 12 + v * .02, C.ink, '', x, y) + band(39.6, 39.6, v => 12 + v * .02, v => 26 - v * .1, W, '', x, y);
const bill = soft([[70, -41], [101, -30], [70, -24]], '#3D2A86', 3.5) + soft([[70, -41], [101, -30], [70, -32]], '#6A55C9', 3.5);
export const EYE = [38, -33];
export const kiskadee = pill(-52, 6, -106, -6, 15, '#6B2440') + pill(-50, 14, -98, 14, 13, C.bark) + leg(-10, 54) + leg(14, 54) + `<path fill="${C.yellow}" d="${BODY}"/><path fill="${C.orange}" d="M-52 34C-40 52 -22 62 0 62C30 62 56 46 62 14C64 8 65 2 66 -4C54 24 10 48 -52 34Z"/><path fill="${C.bark}" d="${BACK}"/>` + mask(30.5, -32.4)
  + `<path fill="#6B2440" d="M-62 2C-34 -16 10 -6 22 12C14 42 -30 46 -62 2Z"/>` + pill(-34, 9, 0, 11, 7, '#C25A3A') + pill(-20, 22, 2, 22, 7, '#C25A3A') + bill + eye(...EYE, 12.5, 0);

// six flockmates of our own. Main, shade and accent are filled in per bird
const M = d => `<path fill="#fff" ${T(1)} d="${d}"/>`, D = d => `<path fill="#fff" ${T(3)} d="${d}"/>`, L = d => `<path fill="#fff" ${T(2)} d="${d}"/>`;
const wing = D('M-60 2C-34 -18 12 -8 22 12C12 44 -32 44 -60 2Z') + pill(-32, 8, 2, 11, 7, W, T(1)) + pill(-18, 21, 4, 22, 7, W, T(1));
export const flock = [
  // thrush
  pill(-50, 8, -104, -14, 15, W, T(3)) + pill(-50, 16, -96, 8, 13, W, T(1)) + leg(-10, 54) + leg(14, 54) + M(BODY) + L('M66 -4C64 30 38 62 0 62C-8 62 -16 61 -24 58C16 52 40 26 44 -8Z') + wing + soft([[70, -40], [90, -30], [70, -25]], C.yellow, 3.5) + eye(40, -36, 13),
  // parrot: tall, crest, hooked bill
  pill(-34, 30, -84, 74, 17, W, T(3)) + pill(-26, 34, -66, 80, 13, W, T(2)) + leg(0, 56) + leg(20, 56) + pill(10, -72, -14, -96, 12, W, T(2)) + pill(20, -74, 10, -104, 12, W, T(3)) + pill(28, -72, 32, -98, 11, W, T(2)) + M('M22 -84C52 -84 62 -62 60 -36C58 -10 58 6 54 24C48 50 28 62 6 60C-24 58 -44 38 -46 10C-46 -10 -30 -14 -22 -34C-18 -62 -4 -84 22 -84Z') + D('M-44 4C-24 -20 16 -12 24 8C22 40 -16 58 -40 34C-44 24 -45 14 -44 4Z') + pill(-22, 6, 4, 10, 7, W, T(2)) + pill(-20, 22, 0, 26, 7, W, T(1)) + `<path fill="${C.yellow}" d="M56 -62C82 -62 88 -40 74 -22C72 -34 66 -38 56 -36Z"/>` + pill(48, -28, 56, -28, 10, W, T(2)) + eye(32, -52, 14),
  // wader: long neck, long bill, long legs
  pill(-12, 40, -12, 80, 5.5, C.pink) + pill(-12, 82, 0, 82, 6.5, C.pink) + pill(10, 40, 10, 80, 5.5, C.pink) + pill(10, 82, 23, 82, 6.5, C.pink) + pill(-50, 4, -86, 16, 14, W, T(3)) + M('M-66 4C-50 -26 -6 -24 16 -20C24 -40 14 -62 22 -80C32 -98 58 -92 56 -70C54 -48 52 -30 46 -4C38 32 2 46 -24 40C-48 34 -62 22 -66 4Z') + D('M-68 4C-44 -18 -4 -16 10 0C4 28 -36 34 -68 4Z') + pill(-40, 4, -8, 6, 7, W, T(2)) + pill(-28, 17, -10, 17, 6, W, T(1)) + soft([[56, -80], [102, -66], [55, -69]], C.orange, 3) + eye(39, -76, 11),
  // puff: mostly a ball
  leg(-6, 56) + leg(14, 56) + pill(-46, -10, -72, -38, 15, W, T(3)) + pill(-46, 0, -80, -18, 13, W, T(2)) + circ(4, 4, 58, W, T(1)) + band(58, 58, x => 22 - x * x * .006 - x * .2, 99, W, T(2), 4, 4) + D('M-52 0C-34 -20 0 -14 8 4C0 34 -34 38 -52 0Z') + pill(-32, 3, -10, 5, 7, W, T(1)) + soft([[60, -18], [78, -10], [60, -4]], C.orange, 3.5) + eye(30, -16, 15),
  // hoatzin-ish: fan tail and spiky crest
  [-150, -168, -186].map((a, i) => { const t = a * Math.PI / 180; return pill(-36, 8, -36 + Math.cos(t) * 62, 8 + Math.sin(t) * 62 * 1.1, 17, W, T(i % 2 ? 2 : 3)); }).join('') + leg(-8, 54) + leg(14, 54) + pill(18, -64, 0, -92, 9, W, T(2)) + pill(28, -68, 20, -100, 9, W, T(3)) + pill(38, -68, 40, -98, 9, W, T(2)) + M(BODY) + D('M66 -4C62 34 34 62 0 62C-26 62 -46 50 -56 34C0 52 44 26 66 -4Z') + D('M-60 2C-34 -18 12 -8 22 12C12 44 -32 44 -60 2Z') + pill(-32, 8, 2, 11, 7, W, T(2)) + circ(42, -36, 20, W, T(2)) + soft([[70, -40], [88, -32], [70, -26]], '#3D2A86', 3.5) + eye(42, -36, 12.5),
  // kingfisher: all bill
  pill(-46, 14, -80, 6, 15, W, T(3)) + pill(-4, 56, -4, 81, 6, C.red) + pill(-4, 82, 8, 82, 7, C.red) + pill(14, 56, 14, 81, 6, C.red) + pill(14, 82, 26, 82, 7, C.red) + pill(2, -58, -22, -72, 13, W, T(3)) + pill(-2, -46, -26, -52, 13, W, T(1)) + M('M22 -76C50 -76 62 -56 60 -34C58 -14 54 10 46 30C38 54 16 62 -8 60C-38 56 -58 38 -58 14C-58 -4 -40 -2 -26 -12C-16 -22 -16 -36 -12 -50C-6 -66 6 -76 22 -76Z') + L('M56 -14C54 14 46 40 24 54C30 30 26 4 14 -12Z') + D('M-58 8C-34 -12 6 -8 16 12C6 42 -36 42 -58 8Z') + pill(-32, 11, -2, 14, 7, W, T(1)) + soft([[60, -46], [112, -30], [60, -27]], C.orange, 3.5) + soft([[60, -32], [106, -28], [60, -27]], C.red, 3) + eye(32, -42, 13)
];

// ---- the clouds you fall through
export const cloud = v => { const P = [[[-70, 70, 26], [-96, 40, 0], [-34, 92, -26], [-20, 40, -50]], [[-60, 54, 14], [-34, 72, -12], [-24, 22, -36]], [[-100, 84, 24], [-60, 104, -4], [-82, 30, -30], [-30, 62, -56]]][v]; return P.map(([a, b, y]) => pill(a, y + 8, b, y + 8, 30, '#A9DBFF')).join('') + P.map(([a, b, y]) => pill(a, y, b - 4, y, 26, W)).join('') + P.map(([a, b, y], i) => pill(a + 14 + i * 4, y + 3, a + 34 + i * 5, y + 3, 7, '#D6EFFF')).join(''); };

export const post = pill(0, -300, 0, 340, 15, '#2A0F8C') + pill(-4, -292, -4, 100, 5, '#7A3DFF') + [-262, -196].map(y => pill(-72, y, 72, y, 12, '#2A0F8C') + pill(-68, y - 3, -20, y - 3, 4, '#7A3DFF') + [-62, -30, 30, 62].map(x => pill(x, y - 16, x, y - 8, 10, '#B99BFF')).join('')).join('');

// ---- one video, taken apart. Cards are 160 x 90, and these are the two layers the code draws itself
export const strung = line('M-79 6Q0 15 79 6', '#2A0F8C', 1.5) + line('M-79 -20Q0 -12 79 -20', '#2A0F8C', 1.1);
export const motion =
  rect(-80, -45, 160, 90, 7, C.teal, 'fill-opacity=".26"') + line('M-62 24C-40 -44 10 -40 0 3', W, 2) + line('M-62 24L-46 -22', '#8FFFF0', 1.1) + line('M0 3L12 -30', '#8FFFF0', 1.1) + [[-46, -22], [12, -30]].map(([x, y]) => circ(x, y, 3, C.lime)).join('') + [[-62, 24], [0, 3]].map(([x, y]) => rect(x - 3, y - 3, 6, 6, 1.4, W)).join('')
    + Array.from({ length: 9 }, (_, i) => { const t = i / 9, u = 1 - t; return circ(u * u * u * -62 + 3 * u * u * t * -40, u * u * u * 24 - 3 * u * u * t * 44 - 3 * u * t * t * 40 + t * t * t * 3, 2, C.yellow); }).join('')
    + pill(-70, 34, 70, 34, 2, W) + [-60, -44, -22, -6, 18, 30, 52].map((x, i) => soft([[x, 30.4], [x + 3.6, 34], [x, 37.6], [x - 3.6, 34]], i % 3 ? W : C.yellow, .8)).join('');
export const player = pill(-57, 36, 70, 36, 3.4, W, 'stroke-opacity=".5"') + pill(-57, 36, -8, 36, 3.4, C.pink) + circ(-8, 36, 4.2, W) + pill(-70, 32.6, -70, 39.4, 3, W) + pill(-64.6, 32.6, -64.6, 39.4, 3, W);

// ---- inside you
export const vesicle = circ(0, 0, 100, C.orange) + circ(-6, -8, 82, C.yellow) + pill(-44, -36, -26, -50, 22, W);

// ---- atom
const blob = (f, d, l) => circ(0, 0, 100, f) + `<path fill="${d}" d="M70.7 -70.7A100 100 0 1 1 -70.7 70.7A112 112 0 0 0 70.7 -70.7Z"/>` + arc(0, 0, 80, 80, 3.0, 3.9, l, 13) + arc(0, 0, 80, 80, 4.2, 4.3, l, 13);
export const proton = blob('#FF3D7F', '#C4126B', '#FFB0CE') + circ(-14, 0, 17, W) + circ(34, 0, 17, W);
export const neutron = blob('#5B5BFF', '#3A1FD0', '#BFC4FF') + pill(-26, 4, -4, 4, 9, C.ink) + pill(24, 4, 44, 4, 9, C.ink);
export const electron = circ(0, 0, 100, C.cyan, 'fill-opacity=".22"') + circ(0, 0, 66, C.cyan, 'fill-opacity=".5"') + circ(0, 0, 42, W);

// ---- the rocket. Points up
export const flame = [-38, 38, 0].map(x => pill(x, 0, x, x ? 34 : 60, 24, C.orange) + pill(x, 0, x, x ? 18 : 38, 15, C.yellow) + pill(x, 0, x, x ? 4 : 14, 8, W)).join('');

// ---- SVG markup to one geometry: position, rgba, tag
const loader = new THREE.SVGLoader(), hex = new THREE.Color();
export function bake(markup, seg = 30) {
  const { paths } = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`), pos = [], col = [], tag = [], idx = [];
  const add = (g, fill, a, t) => { const p = g.attributes.position, o = pos.length / 3; hex.setStyle(fill, THREE.LinearSRGBColorSpace); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), -p.getY(i), 0); col.push(hex.r, hex.g, hex.b, a); tag.push(t); } if (g.index) for (const i of g.index.array) idx.push(i + o); else for (let i = 0; i < p.count; i++) idx.push(i + o); g.dispose(); };
  for (const p of paths) {
    const st = p.userData.style, t = +(p.userData.node.getAttribute('data-t') || 0), cap = Math.max(6, seg / 2 | 0);
    if (st.fill && st.fill !== 'none') for (const s of p.toShapes()) add(new THREE.ShapeGeometry(s, seg), st.fill, st.fillOpacity ?? 1, t);
    if (st.stroke && st.stroke !== 'none') for (const s of p.subPaths) { const g = THREE.SVGLoader.pointsToStroke(s.getPoints(Math.min(seg * 2, 40)), st, cap); if (g) add(g, st.stroke, st.strokeOpacity ?? 1, t); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('rgba', new THREE.BufferAttribute(new Float32Array(col), 4)); g.setAttribute('tag', new THREE.BufferAttribute(new Float32Array(tag), 1)); g.setIndex(idx);
  return g;
}

// ---- traced SVG files. Every <g> becomes one flat geometry, measured around its own origin (data-o: x, y, units per pixel).
// Curves are cut only as finely as they bend, which keeps a whole landscape at a few thousand triangles.
const rings = (d, tol) => {
  const k = d.match(/[A-Za-z]|-?\d*\.?\d+/g), out = []; let i = 0, c = '', x = 0, y = 0, r; const n = () => +k[i++];
  while (i < k.length) {
    if (k[i] > '@') { c = k[i++]; if (c === 'Z') { [x, y] = [r[0].x, r[0].y]; continue; } }
    const o = c > 'Z', ox = o ? x : 0, oy = o ? y : 0;
    if (c === 'M' || c === 'm') { x = ox + n(); y = oy + n(); out.push(r = [new THREE.Vector2(x, y)]); c = o ? 'l' : 'L'; }
    else if (c === 'L' || c === 'l') { x = ox + n(); y = oy + n(); r.push(new THREE.Vector2(x, y)); }
    else if (c === 'C' || c === 'c') {
      const ax = ox + n(), ay = oy + n(), bx = ox + n(), by = oy + n(), ex = ox + n(), ey = oy + n(), dev = Math.max(Math.abs(x - 2 * ax + bx), Math.abs(y - 2 * ay + by), Math.abs(ax - 2 * bx + ex), Math.abs(ay - 2 * by + ey)), m = Math.max(1, Math.ceil(Math.sqrt(.75 * dev / tol)));
      for (let j = 1; j <= m; j++) { const t = j / m, u = 1 - t, p = u * u * u, q = 3 * u * u * t, v = 3 * u * t * t, w = t * t * t; r.push(new THREE.Vector2(p * x + q * ax + v * bx + w * ex, p * y + q * ay + v * by + w * ey)); } x = ex; y = ey;
    } else throw new Error('Unexpected path command ' + c);
  }
  return out.filter(r => r.length > 2);
};
export function pieces(text, tol = .3) {
  const out = {}, area = r => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p.x * q.y - q.x * p.y; }, 0);
  for (const [, id, o, body] of text.matchAll(/<g id="([^"]+)" data-o="([^"]+)">([\s\S]*?)<\/g>/g)) {
    const [cx, cy, k] = o.split(',').map(Number), pos = [], col = [], tag = [], idx = [];
    for (const [, a] of body.matchAll(/<path([^>]*)\/>/g)) {
      const at = n => a.match(` ${n}="([^"]*)"`)?.[1], t = +(at('data-t') || 0), al = +(at('fill-opacity') || 1); hex.setStyle(at('fill'), THREE.LinearSRGBColorSpace);
      const shapes = []; let sign = 0; for (const r of rings(at('d'), tol)) { const s = Math.sign(area(r)); if (!shapes.length || s === sign) { sign = s; shapes.push([r]); } else shapes.at(-1).push(r); }
      for (const [edge, ...holes] of shapes) { const base = pos.length / 3, tri = THREE.ShapeUtils.triangulateShape(edge, holes); for (const p of [edge, ...holes].flat()) { pos.push((p.x - cx) * k / 100, (cy - p.y) * k / 100, 0); col.push(hex.r, hex.g, hex.b, al); tag.push(t); } for (const f of tri) idx.push(f[0] + base, f[1] + base, f[2] + base); }
    }
    const g = out[id] = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('rgba', new THREE.BufferAttribute(new Float32Array(col), 4)); g.setAttribute('tag', new THREE.BufferAttribute(new Float32Array(tag), 1)); g.setIndex(idx);
  }
  return out;
}
export const svg = (markup, box = 100) => `<svg viewBox="${-box} ${-box} ${box * 2} ${box * 2}" aria-hidden="true">${markup}</svg>`;
