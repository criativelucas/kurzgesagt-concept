// Scroll is the timeline: one number, s, drives every scene, line of text and label.
import { clamp, smooth, ramp, keys } from './util.js';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], root = document.documentElement;
const canvas = $('#c'), roll = $('#roll'), leads = $('#leads'), LAST = 25;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const says = $$('.say').map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to, off: null })), layers = $$('#layers li'), phases = $$('#phases li');
if (touch) $$('[data-touch]').forEach(e => { e.textContent = e.dataset.touch; });

// ---- how big is the thing on screen? scroll -> power of ten, in metres
const SIZE = [[0, 26.945], [.9, 26.5], [2.3, 20.98], [3.9, 20.9], [4.55, 12.5], [5.2, 7.105], [7.9, 7.105], [9, 1], [10.7, .7], [11.2, -.62], [14.1, -.62], [15, -4.7], [16.4, -4.75], [17.2, -8.05], [18.3, -8.1], [19.8, -9.82], [21.3, -9.82], [22, -14.27], [22.3, -14.6], [22.9, 26.945]];
const NAMES = [[25, 'the observable universe'], [20, 'the Milky Way'], [11, 'the Solar System'], [6.5, 'the Earth'], [2, 'the sky'], [.4, 'a street'], [-1.3, 'a bird'], [-3, 'its eye'], [-6.5, 'a cell'], [-8.5, 'its membrane'], [-9.4, 'your DNA'], [-11.5, 'an atom'], [-99, 'its core']];
const UNITS = [[9.461e24, ' billion light-years', 9.461e24], [9.461e21, ' million light-years', 9.461e21], [9.461e15, ' light-years', 9.461e15], [1e12, ' billion km', 1e12], [1e9, ' million km', 1e9], [1e3, ' km', 1e3], [1, ' m', 1], [1e-2, ' cm', 1e-2], [1e-3, ' mm', 1e-3], [1e-6, ' µm', 1e-6], [1e-9, ' nm', 1e-9], [1e-12, ' pm', 1e-12], [0, ' fm', 1e-15]];
const size = m => { const [, u, d] = UNITS.find(q => m >= q[0]), v = m / d, p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return (v < 10 ? v.toFixed(1).replace('.0', '') : (Math.round(v / p) * p).toLocaleString('en-US')) + u; };
const big = $('#scale b'), small = $('#scale span');

// ---- the ruler
const STOPS = [['Universe', 0], ['Milky Way', 3.1], ['Earth', 5.7], ['Inside the Earth', 7.25], ['Birds', 9.8], ['A video, taken apart', 13.1], ['A cell', 15.6], ['Its membrane', 17.7], ['An atom', 20.2], ['Your turn', 24.65]];
const per = () => (roll.offsetHeight - innerHeight) / LAST, smoothTo = v => scrollTo({ top: v * per(), behavior: still ? 'auto' : 'smooth' });
const stops = STOPS.map(([name, v]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<span>${name}</span><i></i>`; b.addEventListener('click', () => jump(v)); $('#ruler').append(b); return { b, v }; });
let W = 1, H = 1, HV = 1, s = 0, goal = 0, world = null, ready = false, began = 0, time = 0, before = performance.now(), dirty = true, forced = null, flying = false, dpr = 1, cap = touch ? 1.75 : 2, mean = 16, frames = 0, manual = false;
// long jumps cut straight to the scene instead of replaying twenty screens
const jump = v => { if (Math.abs(v - s) > 3) { scrollTo(0, v * per()); s = goal = readScroll(); dirty = true; } else smoothTo(v); };
const readScroll = () => clamp(scrollY / per(), 0, LAST);
const ptr = { x: 0, y: 0, inside: false, down: false };

const plain = why => { console.warn('Showing the plain page:', why); root.classList.add('plain'); };

async function start() {
  const art = await import('./art.js');
  dressFooter(art);
  const THREE = await import('./three/three.min.js'), { createWorld, LANGS, FREE } = await import('./world.js');
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.sortObjects = false; // drawn in the order it was added, like paper on paper
  world = await createWorld(r, touch); world.gl = r; measure(); world.compile();
  world.onLang = i => { const w = $('#word'); [w.textContent, w.lang] = LANGS[i]; clearing(); }; clearing(); document.fonts?.ready.then(clearing);
  const LINES = ['Missed.', 'Too slow.', 'It was never really there.', 'Heisenberg says hi.', 'Nope.', 'Still no.']; world.onMiss = n => { $('#miss').textContent = LINES[(n - 1) % LINES.length]; };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); world = null; plain('the graphics context was lost'); });
  ready = true; $('#load').classList.add('gone'); began = time;
}

// birds leave room for whatever the headline says
function clearing() { if (!world) return; dirty = true; const w = $('#word'), p = w.parentElement; world.zone = [Math.min(1.2, (p.offsetLeft + Math.max(w.offsetWidth, p.offsetWidth * .9) + 26) / W * 2 - 1), 1 - (p.offsetTop + p.offsetHeight + 14) / H * 2]; }

function measure() {
  W = canvas.clientWidth; H = canvas.clientHeight; HV = $('#says').clientHeight; dpr = Math.min(devicePixelRatio || 1, cap); leads.setAttribute('viewBox', `0 0 ${W} ${HV}`);
  if (world) { world.gl.setPixelRatio(dpr); world.gl.setSize(W, H, false); world.size(Math.round(W * dpr), Math.round(H * dpr)); clearing(); } dirty = true;
}

// ---- text
function texts() {
  const intro = still || s > .05 ? 1 : ready ? smooth((time - began - 1.1) / .6) : 0;
  for (const q of says) {
    const a = q.from < 0 ? intro : smooth((s - q.from) / .13), z = smooth((s - q.to) / .13), o = a * (1 - z), k = o.toFixed(3); if (q.k === k) continue; q.k = k; q.el.style.opacity = k;
    if (q.el.id !== 'here') q.el.style.transform = `translateY(${((1 - a) * 26 - z * 26).toFixed(1)}px)`; const off = o < .5; if (off !== q.off) { q.off = off; q.el.classList.toggle('off', off); q.el.inert = off && !!q.el.querySelector('button'); }
  }
  const m = 10 ** keys(SIZE, s); big.textContent = size(m); const l = Math.log10(m); small.textContent = s > 22.35 && s < 22.9 ? 'wait' : NAMES.find(q => l >= q[0])[1];
  let on = 0; stops.forEach((q, i) => { if (s >= q.v - .7) on = i; }); stops.forEach((q, i) => { if (i === on) q.b.setAttribute('aria-current', 'true'); else q.b.removeAttribute('aria-current'); });
  canvas.classList.toggle('hole', !touch && ptr.inside && s > 2.5 && s < 3.85);
}

// ---- labels with lead lines
let drawn = false;
function labels() {
  const wide = W / H > 1.1, E = s > 6.7 && s < 7.8, P = s > 12.2 && s < 13.75; let svg = '';
  if (says[2].k > 0) { const [x, y] = world.pinAt(W, H, W / H, s), el = says[2].el; el.style.transform = `translate(${x}px,${y}px) translate(-50%,-150%)`; }
  if (!E) layers.forEach(l => { l.style.opacity = 0; }); if (!P) phases.forEach(l => { l.style.opacity = 0; }); if (!E && !P) { if (drawn) leads.innerHTML = ''; drawn = false; return; } drawn = true;
  const lead = (x0, y0, x1, y1, o, across) => { const d = across ? `M${x0} ${y0}H${x1}V${y1}` : `M${x0} ${y0}V${y1}`; svg += `<g opacity="${o.toFixed(2)}"><path d="${d}"/><circle cx="${x1}" cy="${y1}" r="7"/></g>`; }, f = v => +v.toFixed(1);
  const list = E ? layers : phases, a = E ? 6.95 : 12.6, z = E ? 7.6 : 13.55, n = list.length;
  if (wide) list.forEach((li, i) => {
    const o = smooth((s - a - i * .05) / .12) * (1 - ramp(s, z, z + .12)); li.style.opacity = o; const w = li.offsetWidth, h = li.offsetHeight; let x, y;
    if (E) { const right = i % 2 === 0, [px, py] = li.dataset.p.split(',').map(Number), [ax, ay] = world.earthAt(px, py, W, H); x = right ? W * .5 + H * .42 + 34 : W * .5 - H * .42 - 34 - w; x = clamp(x, 28, W - w - 28); y = i < 2 ? HV * .2 : HV * .64; li.style.textAlign = right ? 'left' : 'right'; const edge = right ? x - 14 : x + w + 14, ly = y + 16; if (o > .02) { svg += `<g opacity="${o.toFixed(2)}"><path d="M${f(edge)} ${f(ly)}H${f(ax)}V${f(ay)}"/><circle cx="${f(ax)}" cy="${f(ay)}" r="7"/></g>`; } }
    else { const up = i % 2 === 0, [ax, ay] = world.cardAt(i, up ? -.1 : 0, up ? .45 : -.45, W, H); x = clamp(ax - w * .5, 24, W - w - 24 - (W > 820 ? 40 : 0)); y = up ? Math.max(92, HV * .12) : HV - h - Math.max(26, HV * .05); if (o > .02) lead(f(ax), f(up ? y + h + 10 : y - 10), f(ax), f(ay), o, false); }
    li.style.transform = `translate(${f(x)}px,${f(y)}px)`;
  });
  else { const t = (s - a + .1) / (z - a + .1) * n, j = Math.floor(t); list.forEach((li, i) => {
    const d = t - i, o = smooth(d / .14) * (1 - smooth((d - .87) / .13)); li.style.opacity = o; li.style.textAlign = ''; li.style.transform = `translateY(${f((1 - smooth(d / .3)) * 14)}px)`; if (i !== j || o < .02) return;
    let ax, ay; if (E) { const [px, py] = li.dataset.p.split(',').map(Number);[ax, ay] = world.earthAt(px, py, W, H); } else [ax, ay] = world.cardAt(i, .72, -.3, W, H); const ly = li.offsetTop - 14, lx = ax > W / 2 ? W - 22 : 22; svg += `<g opacity="${o.toFixed(2)}"><path d="M${f(ax)} ${f(ay)}H${lx}V${f(ly)}"/><circle cx="${f(ax)}" cy="${f(ay)}" r="7"/></g>`; }); }
  leads.innerHTML = svg;
}

// ---- the loop
function frame(now, fixed) {
  const raw = now - before, dt = fixed ?? clamp(raw / 1000, 0, .05); before = now; time += dt; goal = readScroll(); const d = goal - s; s = forced ?? (still || Math.abs(d) < .0006 ? goal : s + d * (1 - Math.exp(-dt * 9)));
  if (world && ready && scrollY < roll.offsetHeight && (!still || dirty || Math.abs(d) > .0005 || ptr.inside || flying)) {
    dirty = false; world.intro = still || s > .3 ? 9 : time - began; world.update(dt, s, ptr, W / H, still); world.render(); texts(); labels();
    if (fixed === undefined && raw < 200) { frames++; mean += (raw - mean) * .03; if (mean > 27 && cap > 1 && frames > 90) { cap = Math.max(1, cap - .35); mean = 16; frames = 0; measure(); } }
  } else if (!world || !ready) texts();
  root.classList.toggle('bright', ready && s > 8.2 && s < 8.88); root.classList.toggle('eye', ready && s > 14.48 && s < 14.86); root.classList.toggle('landed', !root.classList.contains('plain') && scrollY > roll.offsetHeight - H * .75);
  const end = $('#end'), free = !!world?.free; end.classList.toggle('free', free); end.classList.toggle('used', free && world.used); const say = !free ? 'Keep scrolling' : touch ? (flying ? 'Drag anywhere. The rocket follows.' : 'The rocket is yours.') : 'Click and drag, or use the arrow keys. The rocket follows.'; if ($('#how').textContent !== say) $('#how').textContent = say; if (flying && !free) stopFlying();
  if (fixed === undefined && !manual) requestAnimationFrame(frame);
}

// ---- hands
const at = e => { ptr.x = e.clientX / W * 2 - 1; ptr.y = 1 - e.clientY / H * 2; };
let x0 = 0, y0 = 0;
addEventListener('pointermove', e => { at(e); if (e.pointerType === 'mouse') ptr.inside = true; }, { passive: true });
addEventListener('touchmove', e => at(e.touches[0]), { passive: true });
root.addEventListener('pointerleave', () => { ptr.inside = false; });
canvas.addEventListener('pointerdown', e => { at(e); x0 = e.clientX; y0 = e.clientY; ptr.down = ptr.inside = true; if (world?.free && (flying || e.pointerType === 'mouse')) { world.hold(true); canvas.setPointerCapture(e.pointerId); } });
const lift = e => { ptr.down = false; world?.hold(false); if (e.pointerType !== 'mouse') ptr.inside = false; };
addEventListener('pointerup', e => { if (e.target === canvas && Math.hypot(e.clientX - x0, e.clientY - y0) < 9) world?.tap(ptr, s, W / H); lift(e); }); addEventListener('pointercancel', lift);
const stopFlying = () => { flying = false; canvas.classList.remove('held'); $('#fly').textContent = 'Fly the rocket'; };
$('#fly').addEventListener('click', () => { if (flying) return stopFlying(); if (!world?.free) return; flying = true; canvas.classList.add('held'); $('#fly').textContent = 'Stop flying'; });
$('#clear').addEventListener('click', () => { world?.clear(); dirty = true; }); $('#next').addEventListener('click', () => world?.nextLang()); $('#go').addEventListener('click', () => smoothTo(3.1)); $('#again').addEventListener('click', () => jump(0)); $('#home').addEventListener('click', e => { e.preventDefault(); jump(0); });
// arrow keys fly the rocket at the end of the fall; everywhere else they scroll as usual
addEventListener('keydown', e => { if (!e.key.startsWith('Arrow') || !world?.free || scrollY >= roll.offsetHeight - H * .7 || e.target.closest?.('input,textarea')) return; e.preventDefault(); world.key(e.key, true); dirty = true; });
addEventListener('keyup', e => world?.key(e.key, false)); addEventListener('blur', () => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].forEach(k => world?.key(k, false)));
addEventListener('resize', () => { if (Math.abs(canvas.clientWidth - W) > 1 || Math.abs(canvas.clientHeight - H) > 1) measure(); });

// a row of birds sits on the edge of the footer
function dressFooter(art) {
  const P = [['#FF3D5E', '#C4126B', '#FF9A3D'], ['#8B3DFF', '#5A17C9', '#FF6BD6'], ['#1F7BFF', '#1F2BC9', '#35D6FF'], ['#FF8A1F', '#F2383A', '#FFD21F'], ['#FF5FB0', '#C41F8F', '#FFC2DE'], ['#F4EDFF', '#B99BFF', '#FF6BD6']];
  const dye = (a, p) => a.replace(/<[^>]*data-t="35"[^>]*>/g, '').replace(/<[^>]*data-t="(\d)"[^>]*>/g, (m, k) => m.replace(/#fff/g, p[k === '1' ? 0 : k === '3' ? 1 : 2]));
  const L = [[4, 1, 1], [15, 3, -1], [23, 0, 1], [41, 2, 1], [52, 5, -1], [66, 4, 1], [74, 'k', -1], [88, 1, -1]];
  $('#perch').innerHTML = L.map(([x, k, f], i) => `<svg viewBox="-112 -110 200 196" style="left:${x}%;transform:scaleX(${f})">${k === 'k' ? art.kiskadee : dye(art.flock[k], P[(i * 5 + 2) % 6])}</svg>`).join('');
}

s = goal = readScroll(); measure(); requestAnimationFrame(frame);
start().catch(e => { console.error(e); plain(e.message); });
// test hook: freeze the timeline anywhere, or step it frame by frame
window.__nutshell = { set at(v) { forced = v; dirty = true; }, get at() { return s; }, go: v => { scrollTo(0, v * per()); s = goal = readScroll(); dirty = true; }, get world() { return world; }, get ms() { return mean; }, get cap() { return cap; }, ptr, step: dt => frame(before + dt * 1000, dt), manual: v => { manual = v; if (!v) requestAnimationFrame(frame); } };
