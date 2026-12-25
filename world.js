// One continuous fall. Every scene is a layer hung at its own depth on a single log-scale zoom.
import * as THREE from './three/three.min.js';
import * as A from './art.js';
import * as S from './shaders.js';
import { clamp, smooth, ramp, mix, keys, seeded } from './util.js';
THREE.ColorManagement.enabled = false;

// zoom (log) along the scroll, and the depth at which each layer is life-size
const ZOOM = [[0, 0], [.9, .3], [2.3, 4], [3.9, 4.45], [5.2, 11], [7.9, 11], [9, 15.5], [10.7, 15.62], [11.2, 15.62], [14.05, 15.2], [15, 20], [16.4, 20.2], [17.25, 23.5], [18.35, 23.55], [18.95, 25.45], [19.3, 25.8], [19.8, 27.5], [21.3, 27.75], [22.7, 33.5]];
const DEPTH = { galaxy: 4, solar: 8, earth: 11, wires: 15.5, cell: 20, membrane: 23.5, dna: 25.7, atom: 27.5 };
export const FREE = 24.6; // from here on the rocket is yours
export const LANGS = [['Curiosity', 'en'], ['Neugier', 'de'], ['Curiosidad', 'es'], ['Curiosité', 'fr'], ['Curiosidade', 'pt'], ['فضول', 'ar'], ['जिज्ञासा', 'hi'], ['好奇心', 'ja'], ['호기심', 'ko']];
const FEATHERS = [['#FF3D5E', '#C4126B', '#FF9A3D'], ['#14C9A8', '#0A7F9E', '#B8F02B'], ['#8B3DFF', '#5A17C9', '#FF6BD6'], ['#FF8A1F', '#F2383A', '#FFD21F'], ['#1F7BFF', '#1F2BC9', '#35D6FF'], ['#FF5FB0', '#C41F8F', '#FFC2DE'], ['#3ED65A', '#0F9A78', '#F0F03A'], ['#A30F4F', '#6E0A45', '#FFB01F'], ['#F4EDFF', '#B99BFF', '#FF6BD6']]; // main, shade, accent
// traced pictures, and how finely each one's curves are cut (in its own pixels)
const FILES = [['astronaut', .3], ['space', .35], ['clouds', .35], ['galaxies', .5], ['galaxy', .4], ['planets', .5], ['earth', .5], ['dusk', .35], ['city', .4], ['desk', .4], ['script', .4], ['frame', .4], ['sound', .4], ['micro', .4], ['organelles', .4], ['membrane', 1.1], ['outside', .4], ['inside', .4], ['molecules', .4], ['rocket', .4]];
const rgb = h => { const c = new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b); };
// sky: top, bottom, glow, bokeh colour, glow amount, bokeh amount
const SKY = [
  [0, '#0B0050', '#07003B', '#3A12C4', '#000000', .85, 0], [1.6, '#0B0050', '#07003B', '#3A12C4', '#000000', .85, 0], [2.4, '#0A0048', '#060033', '#1B1FD0', '#000000', .9, 0], [4, '#0A0048', '#060033', '#1B1FD0', '#000000', .9, 0],
  [5.2, '#0A0048', '#060033', '#1A1290', '#000000', .7, 0], [8, '#0A0048', '#060033', '#1A1290', '#000000', .7, 0], [8.75, '#6A1FE0', '#FF7A4A', '#FF4F9A', '#FFC46B', .75, 0], [11, '#6A1FE0', '#FF7A4A', '#FF4F9A', '#FFC46B', .75, 0],
  [11.7, '#1C0A8C', '#0E0058', '#4A1FE0', '#7A3DFF', .75, 0], [14, '#1C0A8C', '#0E0058', '#4A1FE0', '#7A3DFF', .75, 0], [14.95, '#0B3F8C', '#07145E', '#0F7FA8', '#2FE0B0', .8, 1], [17, '#0B3F8C', '#07145E', '#0F7FA8', '#2FE0B0', .8, 1], [18.2, '#1A2BB8', '#083A7A', '#1F6BE0', '#4FE0F0', .7, .9],
  [19.6, '#12006B', '#07003B', '#3A12C4', '#7A3DFF', .8, .5], [21.4, '#12006B', '#07003B', '#3A12C4', '#7A3DFF', .8, .5], [22.6, '#10005E', '#07003B', '#4A14C9', '#000000', .85, 0]
].map(([s, a, b, c, d, m, w]) => [s, rgb(a), rgb(b), rgb(c), rgb(d), m, w]);

const quad = (w = 1, h = w) => new THREE.PlaneGeometry(w * 2, h * 2);
const tr = o => ({ transparent: true, depthTest: false, depthWrite: false, ...o });

// puppet pins on the video cards: centre, reach, solid core, pivot
const PINS = { desk: [[-.755, .22, .30, .12, -.74, .02], [-.31, -.66, .34, .16]], script: [[1.0, -.14, .46, .2, .92, -.42]], sound: [[-1.022, -.44, .46, .24], [-.02, -.44, .46, .24, -.02, -.74], [1.378, -.14, .40, .2, 1.37, -.4], [-.768, .338, .40, .16], [-.004, .338, .42, .18], [.76, .338, .40, .16]] };

export async function createWorld(r, light) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(2 * Math.atan(1 / 5) * 180 / Math.PI, 1, .1, 40); cam.position.z = 5;
  const rnd = seeded(77), rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthBuffer: false });
  const U = { t: { value: 0 }, z: { value: 0 }, foc: { value: new THREE.Vector2() }, asp: { value: 1 } }, one = { value: 1 };

  // ---- kit
  const layer = () => { const g = new THREE.Group(); g.alpha = { value: 1 }; scene.add(g); return g; };
  const flatU = (alpha, x) => ({ alpha, look: { value: new THREE.Vector2() }, tint: { value: new THREE.Vector3(1, 1, 1) }, wash: { value: new THREE.Vector3(1, .5, .5) }, blink: { value: 0 }, squash: { value: 1 }, dim: { value: 0 }, time: U.t, ...x });
  const art = {}; await Promise.all(FILES.map(async ([n, tol]) => { const q = await fetch(`art/${n}.svg`); if (!q.ok) throw new Error(`art/${n}.svg is missing`); const text = await q.text(); await new Promise(f => setTimeout(f)); Object.assign(art, A.pieces(text, tol)); }));
  const flat = (alpha, defines = {}, x = {}) => new THREE.ShaderMaterial(tr({ uniforms: flatU(alpha, x), vertexShader: S.FLAT_VS, fragmentShader: S.FLAT_FS, defines, side: 2 }));
  const add = (parent, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; parent.add(m); return m; };
  const UNIT = .01, bake = (art, seg) => { const g = A.bake(art, seg); g.scale(UNIT, UNIT, 1); return g; };
  const sprite = (parent, art, x = 0, y = 0, s = 1, alpha = parent.alpha) => { const m = add(parent, typeof art === 'string' ? bake(art) : art, flat(alpha)); m.position.set(x, y, 0); m.scale.setScalar(s); return m; };
  // a traced picture that can move: puppet pins bend a region around a pivot, wob makes the whole sheet breathe
  const piece = (parent, geo, { x = 0, y = 0, s = 1, pins, wob, twist, clip, alpha = parent.alpha } = {}) => {
    const d = {}, u = {}; if (wob) d.WOB = wob.toFixed(4); if (twist) { d.TWIST = 1; u.twist = twist; } if (clip) { d.CLIP = 1; u.clip = clip; }
    if (pins) { d.PINS = pins.length; u.pA = { value: pins.map(p => new THREE.Vector4(p[0], p[1], p[2], p[3])) }; u.pB = { value: pins.map(p => new THREE.Vector4(p[4] ?? p[0], p[5] ?? p[1], 0, 0)) }; u.pC = { value: pins.map(() => new THREE.Vector2()) }; }
    const m = add(parent, geo, flat(alpha, d, u)); m.position.set(x, y, 0); m.scale.setScalar(s); if (pins) { m.turn = u.pB.value; m.shift = u.pC.value; } return m;
  };
  const swarm = (parent, art, n, defines = {}, x = {}) => {
    const src = typeof art === 'string' ? bake(art, 14) : art, g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    const at = (k, w) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * w), w); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; };
    const m = add(parent, g, flat(parent.alpha, { INST: 1, ...defines }, x)); m.a = at('iA', 4); m.c = at('iT', 4); if (defines.BIRD) { m.d = at('iD', 3); m.l = at('iL', 3); } m.b = at('iB', 4); m.n = n; g.instanceCount = n;
    m.put = (i, px, py, s, rot = 0, squash = 1, blink = 0, haze = 0, al = 1) => { m.a.setXYZW(i, px, py, s, rot); m.b.setXYZW(i, squash, blink, haze, al); };
    m.dirty = () => { m.a.needsUpdate = m.b.needsUpdate = true; }; for (let i = 0; i < n; i++) { m.put(i, 0, 0, 1); m.c.setXYZW(i, 1, 1, 1, 1); } return m;
  };
  const shade = (parent, size, fs, uniforms = {}, vs = S.PLANE_VS) => add(parent, quad(size), new THREE.ShaderMaterial(tr({ uniforms: { t: U.t, alpha: parent.alpha ?? one, ...uniforms }, vertexShader: vs, fragmentShader: fs })));

  // ---- sky and stars
  const skyU = { a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, c: { value: new THREE.Vector3() }, d: { value: new THREE.Vector3() }, amt: { value: 1 }, bok: { value: 0 }, t: U.t, z: U.z, asp: U.asp, foc: U.foc };
  shade(scene, 1, S.SKY_FS, skyU, S.QUAD_VS);
  const NS = light ? 620 : 950, sg = new THREE.InstancedBufferGeometry(), sq = quad(1); sg.index = sq.index; sg.setAttribute('position', sq.attributes.position);
  const iS = new Float32Array(NS * 4), iK = new Float32Array(NS * 2); for (let i = 0; i < NS; i++) { iS.set([(rnd() - .5) * 7, (rnd() - .5) * 6, (i % 5 + rnd() * .6) / 5, 0], i * 4); iK.set([rnd(), rnd()], i * 2); }
  sg.setAttribute('iS', new THREE.InstancedBufferAttribute(iS, 4)); sg.setAttribute('iK', new THREE.InstancedBufferAttribute(iK, 2)); sg.instanceCount = NS;
  const starU = { t: U.t, z: U.z, foc: U.foc, alpha: { value: 1 }, warp: { value: 0 } }; const stars = add(scene, sg, new THREE.ShaderMaterial(tr({ uniforms: starU, vertexShader: S.STAR_VS, fragmentShader: S.STAR_FS })));

  // ---- universe: a river of stars, little galaxies in front of it, clouds in front of those
  const uni = layer(), river = piece(uni, art.space, { wob: .004 }), gals = [[-1.18, .62, .2, 0], [-.30, .74, .11, 1], [.12, .40, .055, 4], [-1.62, .12, .11, 5], [-.62, .16, .06, 3], [1.62, -.36, .15, 6], [-.05, -.42, .10, 7], [.62, .84, .07, 2], [.30, -.80, .09, 3], [-2.2, .55, .16, 6], [-2.0, -.4, .13, 4]].map(([x, y, s, k]) => Object.assign(sprite(uni, art['g' + k], x, y, s), { home: [x, y, s, 0] }));
  // the cloud frame lies on its side when the screen stands up. k > 1 has already flown past you
  const frameA = piece(uni, art.clouds, { wob: .007 }), frame = (m, k, ox, oy, asp, flip = 1) => { const up = asp <= 1.1, w = up ? 1 / 1.7778 : Math.max(asp / 1.7778, .72), h = up ? Math.max(asp, .5625) : 1; m.rotation.z = up ? -Math.PI / 2 : 0; m.scale.set(w * k * 1.01 * flip, h * k * 1.01, 1); m.position.set(ox * (1 - k), oy * (1 - k), 0); };

  // ---- the Milky Way: a picture taken from above, tipped over and set spinning
  const fadeB = { value: 0 }, gal = layer(), tilt = new THREE.Group(); tilt.alpha = gal.alpha; gal.add(tilt); tilt.position.set(-.40, .16, 0); tilt.rotation.z = .34; tilt.scale.set(1.62, .74, 1); const coil = { value: 0 }, disc = piece(tilt, art.galaxy, { twist: coil }), frameB = piece(gal, art.clouds, { wob: .007, alpha: fadeB });

  // ---- the Sun and its family. Earth sits on the origin
  const sol = layer(), RAD = [.62, .98, 1.5, 2.02, 2.95, 3.9, 5.2]; const orb = shade(sol, 6, S.ORBIT_FS, { rad: { value: RAD } }); orb.position.x = -1.5;
  const sunS = sprite(sol, art.sun, -1.5, 0, .40); [['moon', 0, 1.9, .036], ['pink', 1, -.75, .055], ['rust', 3, .62, .055], ['gas', 4, -.24, .13], ['ring', 5, .3, .2], ['ice', 6, -.1, .16]].forEach(([k, o, a, s]) => sprite(sol, art[k], -1.5 + Math.cos(a) * RAD[o], Math.sin(a) * RAD[o], s)); const comet = sprite(sol, art.comet, 0, 0, .07);

  // ---- Earth
  const earth = layer(), map = landTexture(await fetch('land.json').then(x => x.json()));
  const inner = new THREE.WebGLRenderTarget(light ? 1024 : 1536, light ? 1024 : 1536, { samples: 4, depthBuffer: false }); { const sc = new THREE.Scene(), m = add(sc, art.earth, flat(one)); m.scale.setScalar(.98); r.setRenderTarget(inner); r.render(sc, new THREE.Camera()); r.setRenderTarget(null); }
  const eU = { map: { value: map }, inner: { value: inner.texture }, lon: { value: 0 }, lens: { value: new THREE.Vector3() } }; shade(earth, 1.32, S.EARTH_FS, eU);
  const lens = { x: 0, y: 0, k: 0 };

  // ---- clouds you fall through
  const puffs = layer(), PF = [0, 1, 2].map(v => swarm(puffs, bake(A.cloud(v), 56), 8)), puffL = Array.from({ length: 24 }, (_, i) => { const a = i * 2.4 + .4; return { m: PF[i % 3], i: i / 3 | 0, d: 12.1 + i * .145, x: Math.cos(a) * mix(.35, 1.25, rnd()), y: Math.sin(a) * mix(.25, .9, rnd()) }; });

  // ---- birds on wires
  const scape = layer(), dusk = piece(scape, art.dusk), city = piece(scape, art.city, { pins: [[1.42, -.10, .16, .08, 1.42, -.17], [-1.17, -.10, .16, .08, -1.17, -.17]] });
  const wires = layer(), ROWS = [[.80, .062], [.625, .072], [.455, .083], [.27, .095], [0, .112], [-.33, .132]], KS = .2;
  const posts = [-1.62, 1.86].map(x => sprite(wires, A.post, x, -.02, .3));
  const SEG = 72, wireG = new THREE.BufferGeometry(), wireP = new Float32Array(ROWS.length * (SEG + 1) * 6), wIdx = [], wCol = new Float32Array(ROWS.length * (SEG + 1) * 8), hot = rgb('#E0439A'), ink = rgb('#2A0F8C');
  ROWS.forEach((_, j) => { for (let i = 0; i <= SEG; i++) { const o = j * (SEG + 1) * 2 + i * 2, h = .62 * (1 - j / 5); for (const k of [0, 1]) wCol.set([mix(ink.x, hot.x, h), mix(ink.y, hot.y, h), mix(ink.z, hot.z, h), 1], (o + k) * 4); if (i < SEG) wIdx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } });
  wireG.setAttribute('position', new THREE.BufferAttribute(wireP, 3)); wireG.setAttribute('rgba', new THREE.BufferAttribute(wCol, 4)); wireG.setAttribute('tag', new THREE.BufferAttribute(new Float32Array(ROWS.length * (SEG + 1) * 2), 1)); wireG.setIndex(wIdx); add(wires, wireG, flat(wires.alpha));
  const birds = []; ROWS.forEach(([y, s], j) => { const gap = s * 2.05; for (let x = -3 + rnd() * gap; x < 3; x += gap * mix(.82, 1.25, rnd())) if ((j !== 4 || Math.abs(x) > .3) && rnd() > .1) birds.push({ x, j, y, s: s * mix(.9, 1.1, rnd()), kind: rnd() * 6 | 0, face: rnd() < .5 ? 1 : -1, turn: 1, c: rnd() * 9 | 0, hop: 9, wait: -1, nap: rnd() * 6, vis: 1 }); });
  const coat = FEATHERS.map(p => p.map(rgb)), FL = A.flock.map((f, k) => { const mine = birds.filter(b => b.kind === k); const m = swarm(wires, f, mine.length, { BIRD: 1 }); mine.forEach((b, i) => { b.m = m; b.i = i; b.col = coat[b.c].map(c => c.clone()); }); m.material.uniforms.wash.value = hot; return m; });
  const paint = b => { const [c, d, l] = b.col; b.m.c.setXYZ(b.i, c.x, c.y, c.z); b.m.d.setXYZ(b.i, d.x, d.y, d.z); b.m.l.setXYZ(b.i, l.x, l.y, l.z); b.m.d.needsUpdate = b.m.l.needsUpdate = true; }; birds.forEach(paint);
  const kisk = sprite(wires, A.kiskadee, 0, 0, KS); let kiskFace = 1;
  let lang = 0, onLang = () => {};
  const wave = (x, y) => { lang = (lang + 1) % 9; for (const b of birds) { b.wait = Math.hypot(b.x - x, b.y - y) * .42; b.next = (b.c + 2 + lang % 3) % 9; } kiskHop = 0; onLang(lang); }; let kiskHop = 9;

  const mist = add(puffs, quad(4), flat({ value: 0 })); mist.geometry.setAttribute('rgba', new THREE.BufferAttribute(new Float32Array(16).fill(1), 4)); mist.geometry.setAttribute('tag', new THREE.BufferAttribute(new Float32Array(4).fill(1), 1)); const WHITE = rgb('#ffffff'), ROSE = rgb('#FFC3CF'); PF.forEach(m => m.material.uniforms.wash.value = ROSE); puffs.remove(mist); puffs.children.unshift(mist); mist.parent = puffs; scene.add(puffs);

  // ---- one video in five layers
  const film = layer(), five = ['sound', '', 'script', 'desk', 'frame'].map(k => { const g = new THREE.Group(); g.alpha = { value: 1 }; film.add(g); if (k) g.pic = piece(g, art[k], { s: .45, pins: PINS[k] }); else sprite(g, A.motion); return g; }); sprite(five[4], A.strung); const FK = [-.12, .112, .25], filmBird = sprite(five[4], bake(A.kiskadee, 64), FK[0], FK[1], FK[2]), hud = sprite(five[4], A.player, 0, 0, 1, { value: 0 });
  const SPREAD = [[1.36, .11, -.4, .63, 1.05], [.92, -.11, -.28, .64, 1.05], [.47, .11, -.14, .62, 1.05], [.04, -.11, 0, .62, 1.05], [-.94, -.03, .2, .95, .5]]; // where each card goes on a wide screen: x, y, z, scale, turn
  const EYE_R = .125 * FK[2], eye = { x: 0, y: 0, r: 0 };
  const ghosts = [[-.62, -.24], [-.38, .16], [-.2, .2]].map(([x, y], i) => sprite(five[1], A.kiskadee, x, y + .03, .11, { get value() { return five[1].alpha.value * (.28 + i * .16); } }));

  // ---- a cell, which is what the bird's pupil turns out to be
  // Three places, three backdrops, deepest first. Loose molecules hang in front of each one at their own depth, so near things outrun far ones
  const clip = { value: new THREE.Vector3() }, place3 = (geo, shadow, dim, tallX, rest, bits, x) => { const g = layer(); g.pic = piece(g, geo, { wob: .005, ...x }); const u = g.pic.material.uniforms; u.wash.value = rgb(shadow); u.dim.value = dim; g.bits = bits.map(([k, x, y, s, d, a]) => { const m = sprite(g, art[k]); m.material.uniforms.wash.value = u.wash.value; m.material.uniforms.dim.value = .6 * (1 - d); return Object.assign(m, { x, y, s, d, a }); }); return Object.assign(g, { tallX, rest }); };
  const inside = place3(art.inside, '#01131F', 0, .95, 1.37, [['spool', 1.04, -.62, .16, .75, .3], ['sugar', -1.36, -.12, .11, .35, 1], ['helix', .46, .66, .10, .3, 0], ['molecule', -.60, .70, .09, .4, .4], ['spool', -1.02, .50, .11, .5, -.5], ['pod', 1.5, .02, .11, .6, .2], ['molecule', .30, -.80, .13, .8, 2]]);
  const outside = place3(art.outside, '#08022E', .2, .8, 1.43, [['antibody', 1.30, -.60, .17, .55, -.35], ['sugar', .62, -.74, .11, .35, .5], ['helix', -.62, .76, .10, .2, .2], ['blob', .22, -.56, .07, .1, 0], ['antibody', .28, .80, .09, .25, .6], ['sugar', 1.66, .10, .12, .45, -1], ['pod', 1.02, -.92, .10, .7, 0]]);
  const deep = place3(art.micro, '#050640', .46, 0, 1.05, [], { wob: .006, clip }), cell = layer(); shade(cell, 1.15, S.CELL_FS);
  const parts = [['er', .36, .42, .27, -.2], ['er', -.44, -.52, .25, .5], ['nucleus', -.20, .10, .36, 0], ['golgi', .40, -.44, .22, .2], ['mito', .60, .02, .19, .1], ['mito2', -.60, .50, .16, -.3], ['mito', .02, -.62, .18, .9], ['mito2', .12, .72, .14, .4], ['mito2', -.74, -.08, .14, .5], ['lyso', .24, .02, .075, 0], ['lyso', -.14, -.38, .065, .4], ['vesicle', .78, .32, .07, 0], ['vesicle', -.32, .72, .06, .5], ['vesicle', .70, -.32, .055, 1], ['ribo', .20, .22, .06, 0], ['ribo', -.62, .22, .055, .8], ['ribo', .30, -.74, .055, .3], ['ribo', .52, .70, .05, 1.2], ['walker', .14, -.20, .15, 0]].map(([k, x, y, s, rot]) => { const pet = k.startsWith('mito') || k === 'walker', m = k === 'walker' ? piece(cell, art[k], { x, y, s, pins: [[-.39, -.72, .42, .2, -.16, -.46], [.36, -.72, .42, .2, .2, -.37], [.34, .52, .52, .44]] }) : sprite(cell, art[k], x, y, s); m.rotation.z = rot; return Object.assign(m, { hx: x, hy: y, s, rot, ox: 0, oy: 0, vx: 0, vy: 0, hop: 9, pet }); }), walker = parts.at(-1);
  const sparks = swarm(cell, A.vesicle, 48), sp = Array.from({ length: 48 }, () => ({ life: 9, x: 0, y: 0, vx: 0, vy: 0 })); let spN = 0;

  // ---- its membrane
  const mem = layer(), bU = { push: { value: new THREE.Vector4() }, open_: { value: 0 } }, PER = 66, lip = swarm(mem, art.lipid.translate(0, -.594, 0).scale(.5, .56, 1), PER * 6, { BILAYER: 1 }, bU); lip.material.uniforms.wash.value = rgb('#1F4BD0');
  { let i = 0; for (let j = 2; j >= 0; j--) for (let k = 0; k < PER; k++) for (const up of [1, -1]) { let x = (k - (PER - 1) / 2) * .078 + (j % 2) * .039; x += Math.sign(x || 1) * .33; const s = .165 * (1 - j * .09); lip.put(i, x, up * .215 * (1 - j * .06) + j * .06, s, up > 0 ? 0 : Math.PI, 1, 0, j * .3); i++; } lip.dirty(); }
  art.gate.translate(-.53, 0, 0); const GS = .37, gateL = sprite(mem, art.gate, 0, 0, GS), gateR = sprite(mem, art.gate, 0, 0, GS); gateR.scale.x = -GS; const virus = sprite(mem, art.virus, 0, 0, .19); const push = { side: 1, f: 0, v: 0, x: 0, w: 9, amp: 0 };
  const ions = swarm(mem, A.vesicle, 60), ion = Array.from({ length: 60 }, (_, i) => ({ x: (rnd() - .5) * 4.4, y: i % 3 ? -mix(.42, 1.5, rnd()) : mix(.42, .56, rnd()), s: mix(.012, .034, rnd()), p: rnd() * 9 })); ion.forEach((q, i) => { if (q.y < 0 && q.x < -.3) q.x *= -1; /* the headline sits there */ const c = rgb(['#ffffff', '#8FF5E8', '#FFB0D2'][i % 3]); ions.c.setXYZW(i, c.x, c.y, c.z, 1); });

  // ---- DNA
  const dna = layer(), dg = new THREE.InstancedBufferGeometry(), dq = quad(1), ND = 132; dg.index = dq.index; dg.setAttribute('position', dq.attributes.position); { const a = new Float32Array(ND * 9); let o = 0; for (const k of [0, 1, 2]) for (let i = 0; i < ND; i++) { a.set([i - ND / 2, k, rnd()], o); o += 3; } dg.setAttribute('iD', new THREE.InstancedBufferAttribute(a, 3)); dg.instanceCount = ND * 3; }
  for (const part of [0, 1, 2]) add(dna, dg, new THREE.ShaderMaterial(tr({ uniforms: { t: U.t, alpha: dna.alpha, part: { value: part } }, vertexShader: S.DNA_VS, fragmentShader: S.DNA_FS }))); dna.rotation.z = .62;

  // ---- a carbon atom
  const atom = layer(); shade(atom, 1, S.SHELL_FS); const core = new THREE.Group(); core.alpha = atom.alpha; atom.add(core);
  { const pG = bake(A.proton), nG = bake(A.neutron); const L = [[-.9, .75, 1], [.95, .7, 0], [.1, 1.25, 1], [-1.3, -.15, 0], [1.35, -.1, 1], [-.75, -.95, 1], [.8, -1, 0], [0, -1.35, 1], [-.5, .35, 0], [.55, .3, 1], [.05, -.55, 0], [0, 0, 1]]; core.b = L.map(([x, y, p], i) => { const m = sprite(core, p ? pG : nG, x, y, 1); m.h = [x, y, i]; return m; }); }
  const es = Array.from({ length: 6 }, (_, i) => Object.assign(sprite(atom, A.electron, 0, 0, .034), { R: i < 2 ? .42 : .7, a: i < 2 ? i * Math.PI : i * Math.PI / 2, w: i < 2 ? 1.5 : -.85, pop: 9, hx: 0, hy: 0 })); let caught = 0;

  // ---- the last sky: a rocket that writes, then listens
  const last = layer(), balls = [['pink', .80, .58, .12], ['ring', -.82, .62, .14], ['gas', .9, -.5, .11], ['moon', .22, .84, .06], ['rust', -.94, -.02, .07], ['ice', .46, -.86, .06], ['probe', -.42, .86, .09]].map(([k, x, y, s]) => Object.assign(sprite(last, art[k], 0, 0, s), { fx: x, fy: y, s, ox: 0, oy: 0, vx: 0, vy: 0, spin: 0 }));
  const NT = 2600, tg = new THREE.InstancedBufferGeometry(); tg.index = sq.index; tg.setAttribute('position', sq.attributes.position); const iP = new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4), iB = new THREE.InstancedBufferAttribute(new Float32Array(NT * 2), 2); iP.setUsage(THREE.DynamicDrawUsage); iB.setUsage(THREE.DynamicDrawUsage); tg.setAttribute('iP', iP); tg.setAttribute('iB', iB); tg.instanceCount = 0;
  const clock = { value: 0 }; add(last, tg, new THREE.ShaderMaterial(tr({ uniforms: { t: clock, alpha: last.alpha }, vertexShader: S.TRAIL_VS, fragmentShader: S.TRAIL_FS }))); const ship = new THREE.Group(); ship.alpha = last.alpha; last.add(ship); const flame = sprite(ship, A.flame, 0, -.90, 1), hull = piece(ship, art.rocket, { pins: [[-.02, .07, .22, .14, -.02, -.12]] });
  const WOW = new THREE.CatmullRomCurve3([[-2.6, -.9], [-1.9, -.35], [-1.42, .42], [-1.2, .3], [-1.06, -.3], [-.96, -.32], [-.82, .1], [-.68, -.32], [-.58, -.3], [-.44, .3], [-.32, .2], [-.12, .3], [-.27, .06], [-.22, -.22], [0, -.34], [.22, -.22], [.27, .05], [.16, .28], [-.02, .32], [.08, .16], [.3, .2], [.46, .36], [.6, -.28], [.7, -.32], [.84, .1], [.98, -.32], [1.08, -.3], [1.24, .34], [1.4, .52]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getSpacedPoints(300);
  let nT = 0, wrote = 0, free = false, used = false, held = false; const fly = { p: new THREE.Vector2(), v: new THREE.Vector2(), a: 0, last: new THREE.Vector2(), since: 0 }, keysDown = new Set();
  const seg = (a, b, big) => { const i = nT % NT; iP.setXYZW(i, a.x, a.y, b.x, b.y); iB.setXY(i, clock.value, big ? 1 : 0); nT++; tg.instanceCount = Math.min(nT, NT); iP.needsUpdate = iB.needsUpdate = true; }, wipe = () => { nT = 0; wrote = 0; tg.instanceCount = 0; };

  // ---- the astronaut, who tags along until the clouds
  const astro = layer(), pal = new THREE.Group(); pal.alpha = astro.alpha; astro.add(pal); const jets = piece(pal, art.flame), suit = piece(pal, art.body, { pins: [[.60, .02, .36, .22, .317, -.075], [0, .37, .42, .30, 0, .07], [0, -.70, .27, .13, -.07, -.56], [.36, -.62, .27, .13, .27, -.48], [-.60, -.24, .24, .12, -.46, -.04]] }); let palX = 0, palY = 0, palF = 1;

  // ---- final pass
  const pU = { tex: { value: rt.texture }, bh: { value: new THREE.Vector3() }, asp: U.asp, flash: { value: 0 } }, post = new THREE.Scene(), pc = new THREE.Camera(); add(post, quad(1), new THREE.ShaderMaterial({ uniforms: pU, vertexShader: S.QUAD_VS, fragmentShader: S.POST_FS, depthTest: false }));
  const hole = { x: 0, y: 0, k: 0, v: 0 };

  // ---- where the zoom is aimed on screen
  const focus = (s, asp) => asp > 1.1
    ? [keys([[0, .40 * asp], [1, .36 * asp], [2.3, .34 * asp], [4, .34 * asp], [5.2, .44 * asp], [6.4, .44 * asp], [6.9, 0], [7.9, 0], [9, .16 * asp], [11.2, .16 * asp], [14, 0], [15, .36 * asp], [16.5, .36 * asp], [17.2, 0], [18.8, 0], [19.8, .32 * asp], [21.3, .32 * asp], [22.4, 0]], s, smooth), keys([[0, .06], [2.3, -.1], [4, -.1], [5.2, 0], [7.9, 0], [9, -.2], [11.2, -.2], [14, 0], [17.2, .2], [18.8, .1], [19.8, 0]], s, smooth)]
    : [keys([[0, .0], [4, .1], [5.2, 0]], s, smooth), keys([[0, .2], [2.3, .16], [4, .16], [5.2, .24], [7.9, .24], [9, -.16], [11.2, -.16], [14, .1], [15, .26], [16.5, .26], [17.2, .16], [18.8, .16], [19.8, .26], [21.3, .26], [22.4, .12]], s, smooth)];

  const v3 = new THREE.Vector3(), lastC = { z: 0 };
  const show = (g, on, a = 1) => { g.visible = on && a > .004; g.alpha.value = a; return g.visible; };
  const blinkOf = (t, p) => { const k = (t * .45 + p) % 3; return k < .07 ? 1 : 0; };

  function update(dt, s, ptr, asp, quiet) {
    if (!quiet) U.t.value += dt; clock.value += dt; const t = U.t.value, Z = keys(ZOOM, s, smooth), [fx, fy] = focus(s, asp), tall = asp <= 1.1, fit = tall ? clamp(asp * 1.62, .4, 1) : 1;
    cam.aspect = asp; cam.updateProjectionMatrix(); U.asp.value = asp; U.z.value = Z; U.foc.value.set(fx, fy); const mx = ptr.x * asp, my = ptr.y, warp = clamp(Math.abs(Z - lastC.z) / Math.max(dt, .001), 0, 14); lastC.z = Z; starU.warp.value += (warp - starU.warp.value) * (1 - Math.exp(-dt * 8));
    const place = (g, depth, px = 0, py = 0, k = 1) => { const q = Math.exp(Z - depth) * fit * k; g.position.set(fx - px * q, fy - py * q, 0); g.scale.setScalar(q); return q; };
    // sky
    { let i = 1; while (i < SKY.length - 1 && s > SKY[i][0]) i++; const p = SKY[i - 1], n = SKY[i], k = smooth((s - p[0]) / (n[0] - p[0])); ['a', 'b', 'c', 'd'].forEach((c, j) => skyU[c].value.copy(p[j + 1]).lerp(n[j + 1], k)); skyU.amt.value = mix(p[5], n[5], k); skyU.bok.value = mix(p[6], n[6], k); }
    starU.alpha.value = Math.max(1 - ramp(s, 8.1, 8.6), ramp(s, 21.9, 22.6)); stars.visible = starU.alpha.value > .01;

    // universe
    if (show(uni, s < 3 || s > 22.2, s < 3 ? 1 - ramp(s, 1.9, 2.6) : ramp(s, 22.2, 22.9))) { const early = s < 3, q = early ? Math.exp(Z * .62) : mix(.6, 1, ramp(s, 22.2, 23.2)), ax = Math.max(asp / 1.7, .5), ox = early ? fx : 0, oy = early ? fy : 0;
      { const k = early ? Math.exp(Z * .3) : mix(.9, 1, ramp(s, 22.2, 23.2)), c = Math.max(asp / 1.7778, 1) * 1.05 * k; river.scale.set(c, c, 1); river.position.set(ox * (1 - k) + (tall ? -.42 : .34 * asp / 1.7) * k - mx * .01, oy * (1 - k) - my * .01, 0); }
      gals.forEach((g, i) => { const [x, y, gs] = g.home, k = early ? q * (1 + (i % 4) * .05 * Z) : q; g.position.set(ox + (x * ax - ox) * k - mx * .012 * (1 + i % 3), oy + (y - oy) * k - my * .012 * (1 + i % 3), 0); g.scale.setScalar(gs * k * intro(1 + i * .05) * (early ? 1 : .6)); g.rotation.z = Math.sin(t * .12 + i) * .09; });
      frame(frameA, early ? Math.exp(Z * .8) * mix(1.6, 1, intro(.7)) : mix(1.35, 1.04, ramp(s, 22.2, 23.4)), ox - mx * .05, oy - my * .05, asp); }
    // Milky Way
    if (show(gal, s > .3 && s < 5.1, ramp(s, .45, 1.1) * (1 - ramp(s, 4.1, 4.45)))) { const q = place(gal, DEPTH.galaxy); disc.rotation.z = -t * .035 - s * .12; coil.value = Math.sin(t * .11) * .2 + (3 - s) * .22; fadeB.value = ramp(s, 2.15, 2.5) * (1 - ramp(s, 4, 4.3)); frameB.visible = fadeB.value > .004;
      if (frameB.visible) { frame(frameB, Math.max(1, Math.exp((Z - 4.2) * .9)) * mix(1.5, 1, ramp(s, 2.15, 2.9)), fx - mx * .05, fy - my * .05, asp, tall ? 1 : -1); frameB.position.x = (frameB.position.x - fx) / q; frameB.position.y = (frameB.position.y - fy) / q; frameB.scale.x /= q; frameB.scale.y /= q; } }
    // Sun and planets
    if (show(sol, s > 4.1 && s < 5.6, ramp(s, 4.25, 4.5) * (1 - ramp(s, 5.0, 5.3)))) { place(sol, DEPTH.solar); sunS.rotation.z = Math.sin(t * .3) * .06; sunS.scale.setScalar(.40 + Math.sin(t * 1.4) * .006); const u = (t * .05 + .3) % 1; comet.position.set(mix(2.2, -1.2, u), mix(1.5, -.4, u) - .4, 0); }
    // Earth
    if (show(earth, s > 4.2 && s < 8.42, ramp(s, 4.25, 4.45))) {
      const q = place(earth, DEPTH.earth, 0, 0, tall ? .82 : .74), open = ramp(s, 6.45, 7.0) * (1 - ramp(s, 7.65, 7.95)), on = ramp(s, 5.15, 5.4); eU.lon.value = -.95 + t * .016 + (s - 5) * .12;
      let tx, ty; if (ptr.inside) { tx = (mx - fx) / q; ty = (my - fy) / q; } else { tx = .42 * Math.sin(t * .7 + s * 2); ty = .4 * Math.cos(t * .5 + s) - .15; } const e = 1 - Math.exp(-dt * 10); lens.x += (tx - lens.x) * e; lens.y += (ty - lens.y) * e;
      eU.lens.value.set(mix(lens.x, 0, open), mix(lens.y, 0, open), on * (.36 + open * 1.0) * (1 - ramp(s, 7.75, 8)));
    }
    // clouds
    if (show(puffs, s > 7.9 && s < 9.45, 1)) { const zc = 11 + (s - 7.9) * 4.5, dusky = ramp(s, 8.45, 9.1); mist.material.uniforms.alpha.value = ramp(s, 8.15, 8.36) * (1 - ramp(s, 8.46, 9.3)); mist.material.uniforms.tint.value.lerpVectors(WHITE, ROSE, dusky); for (const p of puffL) { const q = Math.exp((zc - p.d) * 1.25), a = ramp(q, .02, .2) * (1 - ramp(q, 1.1, 4.5)) * (1 - ramp(s, 8.8, 9.4)); p.m.put(p.i, fx + p.x * q * .9, fy + p.y * q * .9, q * .55, 0, 1, 0, dusky * .8, a); } PF.forEach(m => m.dirty()); }

    // birds on wires, over a landscape that hardly moves
    if (show(scape, s > 8.42 && s < 11.35, 1 - ramp(s, 11.1, 11.3))) { const c = Math.max(1.05, asp / 1.7778 * 1.05), near = ramp(s, 10.7, 11.2), k = mix(mix(1.12, 1, ramp(s, 8.42, 9.4)), 1.24, near), ox = tall ? -.52 : 0; dusk.scale.setScalar(c * k); dusk.position.set(ox - mx * .012, .02 - my * .012, 0); const ck = k * mix(1.25, 1, ramp(s, 8.42, 9.6)); city.scale.setScalar(c * ck); city.position.set((tall ? -.2 : 0) - mx * .035, mix(-.85, -.46, ramp(s, 8.5, 9.6)) * c - my * .02, 0); city.turn[0].z = Math.sin(t * .5) * .5; city.turn[1].z = Math.sin(t * .37 + 2) * .5; }
    const filmK = Math.max(asp * 2 / 1.6, 2.23) * 1.3;
    if (show(wires, s > 8.42 && s < 11.35, 1 - ramp(s, 11.1, 11.3))) {
      const into = ramp(s, 10.7, 11.2), base = Math.exp((Math.min(Z, 15.62) - DEPTH.wires) * .2) * (tall ? .86 : Math.max(1, asp / 1.9)), q = mix(base, FK[2] * filmK / KS, into * into); wires.position.set(fx, fy, 0); wires.scale.setScalar(q); const cx = (mx - fx) / q, cy = (my - fy) / q, zx = (api.zone[0] * asp - fx) / q, zy = into > 0 ? 9 : (api.zone[1] - fy) / q; let hopped = false;
      for (const b of birds) {
        if (b.wait >= 0 && (b.wait -= dt) < 0) { b.hop = 0; b.c = b.next; hopped = true; }
        if (b.hop < .7) { b.hop += dt; b.col.forEach((c, i) => c.lerp(coat[b.c][i], 1 - Math.exp(-dt * 26))); paint(b); }
        const toward = ptr.inside ? (Math.abs(cx - b.x) > .08 ? Math.sign(cx - b.x) : b.face) : (Math.sin(t * .23 + b.nap * 9) > 0 ? 1 : -1); b.face = toward; b.turn += (toward - b.turn) * (1 - Math.exp(-dt * (9 + b.nap))); b.m.c.setW(b.i, b.turn);
        const wy = wireY(b.j, b.x, t, quiet), away = b.x - b.s < zx && wy + b.s * 2.1 > zy; b.vis += ((away ? 0 : 1) - b.vis) * (1 - Math.exp(-dt * 9)); const bs = b.s * b.vis;
        const u = b.hop / .46, air = u < 1 && !quiet ? 4 * u * (1 - u) : 0, land = u >= 1 && u < 1.4 ? Math.sin((u - 1) / .4 * Math.PI) : 0, sq = 1 + air * .12 - land * .2 + (quiet ? 0 : Math.sin(t * 2.2 + b.nap * 3) * .012);
        b.m.put(b.i, b.x, wy + bs * .86 + air * b.s * 1.1, bs, Math.sin(t * .8 + b.nap) * .03 * (quiet ? 0 : 1), sq, blinkOf(t, b.nap), .5 * (1 - b.j / 5) ** 1.3, 1);
      }
      FL.forEach(m => { m.dirty(); m.c.needsUpdate = true; });
      for (let j = 0; j < ROWS.length; j++) for (let i = 0; i <= SEG; i++) { const x = (i / SEG - .5) * 7, y = wireY(j, x, t, quiet), w = mix(.0028, .0062, j / 5), o = (j * (SEG + 1) + i) * 6; wireP[o] = wireP[o + 3] = x; wireP[o + 1] = y - w; wireP[o + 4] = y + w; } wireG.attributes.position.needsUpdate = true;
      kiskHop += dt; const u = kiskHop / .5, air = u < 1 && !quiet ? 4 * u * (1 - u) : 0; kisk.position.set(0, air * .1 * (1 - into), 0); kisk.material.uniforms.squash.value = 1 + air * .08; const kf = into > 0 || !ptr.inside || cx > -.05 ? 1 : -1; kiskFace += (kf - kiskFace) * (1 - Math.exp(-dt * 16)); kisk.scale.x = KS * (into > .5 ? 1 : kiskFace);
    }

    // the dive: one steady zoom that starts on the card and ends when the bird's eye is wider than the screen
    const rest = tall ? asp * 2 * .9 / 1.6 : Math.min(asp * 2 * .6 / 1.6, 1.25), dive = s < 14.05 ? 0 : clamp((Z - 15.2) / 4.8), [ex, ey] = focus(15, asp), span = Math.log(Math.hypot(asp + Math.abs(ex), 1 + Math.abs(ey)) * 1.16 / (EYE_R * rest));
    // the video comes apart
    if (show(film, s > 11.05 && s < 15.02, ramp(s, 11.08, 11.2))) {
      const e = ramp(s, 12.05, 12.7) * (1 - ramp(s, 13.55, 14)), out = ramp(s, 11.2, 11.75), k0 = Math.exp(mix(Math.log(filmK), Math.log(rest), out)), big = tall ? asp * 1.02 : asp / 1.7778, px = FK[0] + .38 * FK[2], py = FK[1] + .33 * FK[2], q = dive > 0 ? rest * Math.exp(dive * span) : mix(k0, big, e), pv = ramp(s, 14.05, 14.45), tx = mix(fx, 0, out), ty = mix(fy, tall ? .14 : .03, out);
      film.scale.setScalar(q); film.rotation.set(((tall ? -.98 : 0) - my * .1) * e, (tall ? .15 : mx * .08) * e, tall ? .07 * e : 0); const ax = out < 1 ? FK[0] * (1 - out) : 0, ay = out < 1 ? FK[1] * (1 - out) : 0; film.position.set(mix(tx, fx, pv) - (ax + px * pv) * q, mix(ty, fy, pv) - (ay + py * pv) * q, 0);
      eye.x = mix(tx, fx, pv) + px * q * (1 - pv); eye.y = mix(ty, fy, pv) + py * q * (1 - pv); eye.r = EYE_R * q;
      five.forEach((g, i) => { if (tall) g.position.set(0, 0, (i - 2) * .62 * e); else { const [x, y, z, k, yaw] = SPREAD[i]; g.position.set(x * e, y * e, z * e); g.scale.setScalar(mix(1, k * Math.min(1, 1.7778 / asp), e)); g.rotation.y = -yaw * e; } g.alpha.value = film.alpha.value * (i === 4 ? 1 : ramp(e, .02, .2)); g.visible = g.alpha.value > .004 || i === 4; });
      hud.material.uniforms.alpha.value = ramp(s, 11.3, 11.55) * (1 - ramp(s, 12.0, 12.2)) + ramp(s, 13.85, 13.98) * (1 - ramp(s, 14.02, 14.2)); hud.visible = hud.material.uniforms.alpha.value > .01; if (!quiet) { const [n, , c, d] = five.map(g => g.pic); d.turn[0].z = Math.max(0, Math.sin(t * 3.1)) * -.16; d.shift[1].set(Math.sin(t * .9) * .05, Math.cos(t * .7) * .03); c.turn[0].z = Math.sin(t * 2.6) * .05; const beat = Math.abs(Math.sin(t * 3.4)); n.shift[0].y = beat * .035; n.shift[1].y = (1 - beat) * .04; n.turn[1].z = Math.sin(t * 3.4) * .05; n.turn[2].z = Math.sin(t * 3.4) * .07; for (let i = 0; i < 3; i++) n.turn[3 + i].w = Math.sin(t * 6.8 + i * 1.9) * .14 - .06; } filmBird.material.uniforms.squash.value = 1 + (quiet ? 0 : Math.sin(t * 2.4) * .008 * (1 - ramp(dive, 0, .2)));
    }

    // cell
    // A pupil opens in the white of the eye, and the cell is what lies behind it. Both ride on the eye, so nothing arrives from elsewhere
    const inEye = s < 15, pupil = eye.r * .9 * ramp(dive, .05, .42);
    // k: how far this backdrop has been zoomed. dx, dy: how far the camera has slid
    const wander = (g, k, dy = 0) => { const c = Math.max(1, asp / 1.7778) * 1.07, dx = tall ? g.tallX : 0, ax = Math.max(asp / 1.7778, .42); g.pic.scale.setScalar(c * k); g.pic.position.set(fx * (1 - k) + dx * k - mx * .02, fy * (1 - k) + dy - my * .02, 0); g.bits.forEach((b, i) => { const n = (k / g.rest) ** (1 + b.d * 2.2), w = 1 + b.d * 3; b.position.set(fx + (b.x * ax - fx) * n - mx * .03 * w + Math.sin(t * .35 + i * 2) * .02, fy + (b.y - fy) * n - my * .03 * w + dy * w + Math.cos(t * .42 + i * 3) * .025, 0); b.scale.setScalar(tall && g === outside && b.y < 0 ? 0 : b.s * n); b.rotation.z = b.a + Math.sin(t * .2 + i) * .25; }); };
    if (show(inside, s > 18.5 && s < 19.75, 1 - ramp(s, 19.4, 19.72))) wander(inside, Math.exp((Z - 23.55) * .14 + Math.max(Z - 25.8, 0) * .45), tall ? 0 : (1 - ramp(s, 18.5, 19)) * -.06);
    if (show(outside, s > 16.6 && s < 19, 1 - ramp(s, 18.62, 18.95))) wander(outside, Math.exp((Math.min(Z, 23.5) - 20.2) * .105 + Math.max(Z - 23.5, 0) * .6) + Math.max(s - 17.2, 0) * .05, ramp(s, 18.45, 18.95) * .35);
    if (show(deep, s > 14.05 && s < 17.2, 1 - ramp(s, 16.72, 17.12))) { if (inEye) { const k = mix(.35, 1, smooth(dive / .74)), c = Math.max(1, asp / 1.7778) * 1.07; deep.pic.scale.setScalar(c * k); deep.pic.position.set(eye.x - ex * k - mx * .02 * dive, eye.y - ey * k - my * .02 * dive, 0); clip.value.set(eye.x, eye.y, pupil); } else { wander(deep, (1 + (s - 15) * .07) * Math.exp(Math.max(Z - 20.2, 0) * .5)); clip.value.z = 99; } }
    if (show(cell, s > 14.05 && s < 17.4, 1 - ramp(s, 16.95, 17.2))) {
      const pan = ramp(s, 16.35, 16.75), q = place(cell, DEPTH.cell, 0, pan * 1.0, tall ? .8 : .78), cx = (mx - fx) / q, cy = (my - fy) / q + pan; if (inEye) { cell.position.set(eye.x, eye.y, 0); cell.scale.setScalar(Math.min((tall ? .8 : .78) * fit * Math.exp((dive - 1) * span), pupil * .5)); }
      for (const m of parts) { const dx = m.hx + m.ox - cx, dy = m.hy + m.oy - cy, d = Math.hypot(dx, dy) + 1e-4, R = m.s + .16, f = ptr.inside && d < R ? (R - d) * 26 : 0; m.vx += (dx / d * f - m.ox * 30 - m.vx * 5) * dt; m.vy += (dy / d * f - m.oy * 30 - m.vy * 5) * dt; m.ox += m.vx * dt; m.oy += m.vy * dt; m.hop += dt;
        const h = m.hop < .9 ? Math.exp(-m.hop * 4) * Math.sin(m.hop * 22) : 0, w = quiet ? 0 : 1; m.position.set(m.hx + m.ox + Math.sin(t * .5 + m.hx * 9) * .012 * w, m.hy + m.oy + Math.cos(t * .6 + m.hy * 9) * .012 * w, 0); m.rotation.z = m.rot + Math.sin(t * .4 + m.hx * 5) * .06 * w; m.scale.set(m.s * (1 + h * .25), m.s * (1 - h * .25), 1); if (m === walker && !quiet) { const g = Math.sin(t * 4.2); m.turn[0].z = g * .55; m.turn[1].z = -g * .5; m.shift[2].set(0, Math.abs(Math.cos(t * 4.2)) * .05); m.position.x += Math.sin(t * .16) * .3; m.position.y += Math.abs(g) * .006; } if (m.pet) { const a = -m.rotation.z, lx = cx - m.position.x, ly = cy - m.position.y, l = Math.hypot(lx, ly) + .15; m.material.uniforms.look.value.set((lx * Math.cos(a) - ly * Math.sin(a)) / l * .04, (lx * Math.sin(a) + ly * Math.cos(a)) / l * .04); } }
      sp.forEach((p, i) => { p.life += dt; const a = p.life < 1.3 ? 1 - ramp(p.life, .7, 1.3) : 0; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2 * dt; p.vy *= 1 - 2 * dt; sparks.put(i, p.x, p.y, a ? .022 : 0, 0, 1, 0, 0, a); }); sparks.dirty();
    }

    // membrane
    if (show(mem, s > 16.7 && s < 19.5, ramp(s, 17.03, 17.19) * (1 - ramp(s, 18.7, 19.0)))) {
      const op = ramp(s, 18.25, 18.7), pan = ramp(s, 18.45, 19.2), q = place(mem, DEPTH.membrane, 0, -pan * 1.15, tall ? .78 : 1), cx = (mx - fx) / q, cy = (my - fy) / q; let want = 0;
      if (ptr.inside && op < .1) { if (Math.abs(cy) > .42) push.side = Math.sign(cy); const d = cy * push.side; if (d < .42) want = -push.side * Math.min(.42 - d, .62); push.x += (cx - push.x) * (1 - Math.exp(-dt * 14)); } else if (op < .1 && !quiet) { want = Math.sin(t * 1.3) * .16; push.x = Math.sin(t * .43) * .8; }
      if (Math.abs(want) < .02 && Math.abs(push.f) > .16 && push.w > .6) { push.w = 0; push.amp = push.f * .5; } push.v += ((want - push.f) * 190 - push.v * 15) * dt; push.f += push.v * dt; push.w += dt; bU.push.value.set(push.x, push.f, push.w < 3 ? push.amp : 0, push.w); bU.open_.value = op * 1.0; lip.material.uniforms.look.value.set(t * 1.1, 0);
      const bend = push.f * Math.exp(-push.x * push.x * 4.2), sep = op * 1.5; gateL.position.set(-sep, bend, 0); gateR.position.set(sep, bend, 0); for (const [g, m] of [[gateL, 1], [gateR, -1]]) { const ex = g.position.x - m * .23, ey = bend + .13, d = Math.hypot(cx - ex, cy - ey) + .1; g.material.uniforms.look.value.set((cx - ex) / d * .045 * m, (cy - ey) / d * .045); }
      virus.position.set((tall ? .1 : .95) + Math.sin(t * .31) * .12, .62 + Math.abs(Math.sin(t * .9)) * .07 + op * .5, 0); virus.rotation.z = Math.sin(t * .4) * .25; { const dx = cx - virus.position.x, dy = cy - virus.position.y, d = Math.hypot(dx, dy) + .2, a = -virus.rotation.z, u = dx / d * .11, w = dy / d * .06; virus.material.uniforms.look.value.set(u * Math.cos(a) - w * Math.sin(a), u * Math.sin(a) + w * Math.cos(a)); }
      ion.forEach((p, i) => ions.put(i, p.x + Math.sin(t * .4 + p.p) * .07, p.y + Math.cos(t * .5 + p.p * 2) * .06, tall && p.y < 0 ? 0 : p.s, 0)); ions.dirty();
    }
    // DNA drifts by
    if (show(dna, s > 18.4 && s < 19.95, ramp(s, 18.45, 18.7) * (1 - ramp(s, 19.55, 19.85)))) { place(dna, DEPTH.dna, .05, .34); }

    // atom
    if (show(atom, s > 19 && s < 22.6, ramp(s, 19.45, 19.75) * (1 - ramp(s, 22.05, 22.4)))) {
      const q = place(atom, DEPTH.atom, 0, 0, tall ? .82 : .8), cx = (mx - fx) / q, cy = (my - fy) / q; core.scale.setScalar(.026 * mix(1, .8, ramp(s, 21.4, 22))); core.b.forEach(m => { const [x, y, i] = m.h, j = quiet ? 0 : .09 * (1 - ramp(s, 21.4, 21.8)); m.position.set(x + Math.sin(t * 9 + i * 2) * j, y + Math.cos(t * 8 + i * 3) * j, 0); });
      for (const e of es) { e.a += e.w * dt * (quiet ? 0 : 1); e.pop += dt; const x = Math.cos(e.a) * e.R, y = Math.sin(e.a) * e.R; if (ptr.inside && e.pop > .35 && Math.hypot(x - cx, y - cy) < .13 && s > 19.7 && s < 21.4) { e.a += Math.PI * mix(.6, 1.4, Math.random()); e.pop = 0; caught++; api.onMiss(caught); } e.position.set(Math.cos(e.a) * e.R, Math.sin(e.a) * e.R, 0); e.scale.setScalar(.034 * (1 + Math.exp(-e.pop * 7) * 2.2)); }
    }
    pU.flash.value = ramp(s, 21.95, 22.25) * (1 - ramp(s, 22.25, 22.75));

    // the last sky
    if (show(last, s > 22.2, ramp(s, 22.45, 22.9))) {
      const k = tall ? asp * .66 : Math.min(asp * .56, .92); last.position.set(0, fy, 0); last.scale.setScalar(k); const bx = asp / k, by = 1 / k; const cx = mx / k, cy = (my - fy) / k;
      if (free && s < FREE - .25) { free = used = held = false; wipe(); }
      if (!free) { const n = Math.round(clamp((s - 22.9) / (FREE - 22.9)) * 300); if (n < wrote) { nT = 0; const c = clock.value; clock.value = c - 5; for (let i = 1; i <= n; i++) seg(WOW[i - 1], WOW[i], i % 13 === 0); clock.value = c; tg.instanceCount = nT; } else for (let i = wrote + 1; i <= n; i++) seg(WOW[i - 1], WOW[i], i % 13 === 0); wrote = n;
        const p = WOW[n], q = WOW[Math.min(n + 2, 300)], o = WOW[Math.max(0, Math.min(n + 2, 300) - 4)]; fly.a = Math.atan2(q.y - o.y, q.x - o.x); fly.p.set(p.x, p.y); fly.v.set(0, 0); fly.last.copy(fly.p); if (n >= 300) free = true; }
      else {
        const ax = (keysDown.has('ArrowRight') ? 1 : 0) - (keysDown.has('ArrowLeft') ? 1 : 0), ay = (keysDown.has('ArrowUp') ? 1 : 0) - (keysDown.has('ArrowDown') ? 1 : 0); if ((held || ax || ay) && !used) { used = true; wipe(); }
        if (held) { fly.v.x += (cx - fly.p.x) * 13 * dt; fly.v.y += (cy - fly.p.y) * 13 * dt; } fly.v.x += ax * 7 * dt; fly.v.y += ay * 7 * dt; const drag = Math.exp(-(held || ax || ay ? 2.6 : 1.1) * dt); fly.v.multiplyScalar(drag); const sp = fly.v.length(); if (sp > 4.5) fly.v.multiplyScalar(4.5 / sp); fly.p.addScaledVector(fly.v, dt);
        const X = bx - .1, Y1 = by - fy / k - .12, Y0 = -by - fy / k + .12; if (Math.abs(fly.p.x) > X) { fly.p.x = Math.sign(fly.p.x) * X; fly.v.x *= -.6; } if (fly.p.y > Y1) { fly.p.y = Y1; fly.v.y *= -.6; } if (fly.p.y < Y0) { fly.p.y = Y0; fly.v.y *= -.6; }
        if (sp > .05) { const a = Math.atan2(fly.v.y, fly.v.x), d = Math.atan2(Math.sin(a - fly.a), Math.cos(a - fly.a)); fly.a += d * (1 - Math.exp(-dt * 9)); } if (used) { const d = fly.p.distanceTo(fly.last); if (d > .022) { fly.since += d; const big = fly.since > .26; if (big) fly.since = 0; seg(fly.last, fly.p, big); fly.last.copy(fly.p); } }
      }
      ship.position.set(fly.p.x, fly.p.y, 0); ship.rotation.z = fly.a - Math.PI / 2; ship.scale.setScalar(tall ? .15 : .125); const thr = free ? clamp(fly.v.length() / 2, .25, 1.3) : 1; flame.scale.set(1, thr * (.85 + Math.sin(t * 40) * .12), 1); ship.visible = s > 22.7;
      for (const b of balls) { const hx = b.fx * bx * .92, hy = b.fy * by * .9 - fy / k * .6, x = hx + b.ox, y = hy + b.oy, dx = x - fly.p.x, dy = y - fly.p.y, d = Math.hypot(dx, dy), R = b.s + .1; if (d < R && free) { b.vx += dx / d * 3.2; b.vy += dy / d * 3.2; fly.v.x -= dx / d * 1.6; fly.v.y -= dy / d * 1.6; b.spin = 7; } b.vx += (-b.ox * 26 - b.vx * 3) * dt; b.vy += (-b.oy * 26 - b.vy * 3) * dt; b.ox += b.vx * dt; b.oy += b.vy * dt; b.spin *= Math.exp(-dt * 1.6); b.rotation.z += b.spin * dt; b.position.set(x, y + (quiet ? 0 : Math.sin(t * .6 + b.fx * 9) * .015), 0); }
      hull.turn[0].z = Math.sin(t * 2.2) * .09;
    }

    // the astronaut
    if (show(astro, s < 8.1, 1 - ramp(s, 7.95, 8.1))) {
      const w = !tall, K = (a, b) => keys(w ? a : b, s, smooth), x = K([[0, fxAt(0, asp)], [.9, .40 * asp], [2.2, .74 * asp], [4, .74 * asp], [5.2, -.02 * asp], [6.4, -.02 * asp], [7, -.62 * asp], [7.6, -.62 * asp], [8.1, 0]], [[0, 0], [2.2, .62 * asp], [4, .62 * asp], [5.2, -.66 * asp], [7.6, -.66 * asp], [8.1, 0]]), y = K([[0, .02], [2.2, .42], [4, .42], [5.2, .56], [6.4, .56], [7, .0], [7.6, .0], [8.1, 0]], [[0, .2], [2.2, .62], [4, .62], [5.2, .68], [7.6, .68], [8.1, .2]]), k = K([[0, .66], [.9, .60], [2.2, .17], [4, .17], [5.2, .155], [7.6, .155], [8.1, .07]], [[0, .42], [2.2, .15], [4, .15], [5.2, .12], [7.6, .12], [8.1, .07]]), turn = K([[0, -.12], [1.2, .2], [2.2, 6.45], [4, 6.2], [5.2, 6.6], [6.4, 6.4], [7.6, 6.2], [8.1, 9]], [[0, -.1], [2.2, 6.4], [7.6, 6.2], [8.1, 9]]);
      palX += (mx * .03 - palX) * .05; palY += (my * .03 - palY) * .05; const inn = intro(.55); pal.position.set(x + palX + Math.sin(t * .5) * .012, y + palY + Math.sin(t * .9) * .022, 0); { const want = ptr.inside && mx < x - .05 ? -1 : 1; palF += (want - palF) * (1 - Math.exp(-dt * 12)); } pal.scale.set(k * inn * palF, k * inn, 1); pal.rotation.z = turn + Math.sin(t * .6) * .05 + (1 - inn) * 2;
      { const hi = .5 + .5 * Math.sin(t * .8), up = clamp((my - y) * .3, -.14, .14); suit.turn[0].z = Math.sin(t * 5.2) * .3 * hi * hi + .05; suit.turn[1].z = up + Math.sin(t * .9) * .03; suit.turn[2].z = Math.sin(t * 1.7) * .13; suit.turn[3].z = Math.sin(t * 1.7 + 2) * .15; suit.turn[4].z = Math.sin(t * 1.1 + 1) * .1; const f = 1 + Math.sin(t * 31) * .12 + Math.sin(t * 19) * .1 + Math.min(warp * .1, .6); jets.scale.set(1, f, 1); jets.position.y = -.53 * (1 - f); suit.material.uniforms.blink.value = blinkOf(t, 1.4); }
    }

    // black hole
    { const on = ramp(s, 2.35, 2.6) * (1 - ramp(s, 3.7, 4.0)); let tx = mx, ty = my; if (!ptr.inside) { tx = fx * .2 + Math.sin(t * .5) * .5 * Math.min(asp, 1); ty = .2 + Math.cos(t * .37) * .32; } const e = 1 - Math.exp(-dt * 7); hole.x += (tx - hole.x) * e; hole.y += (ty - hole.y) * e; pU.bh.value.set(hole.x, hole.y, on * (ptr.down ? .26 : .17) * .85 + (pU.bh.value.z - on * (ptr.down ? .26 : .17) * .85) * Math.exp(-dt * 9)); if (on < .001) pU.bh.value.z = 0; }
  }
  const fxAt = (s, asp) => focus(s, asp)[0]; let introT = 0; const intro = d => { const u = clamp((introT - d) / .7) - 1; return introT > d + .7 ? 1 : introT <= d ? 0 : 1 + 2.4 * u * u * u + 1.4 * u * u; };
  const wireY = (j, x, t, quiet) => ROWS[j][0] - KS * .86 * (j === 4 ? 1 : 0) - (j === 4 ? 0 : .06) + .035 * (x - .1) * (x - .1) + (quiet ? 0 : Math.sin(t * .9 + j * 1.7 + x * 1.3) * .004);
  const toPx = (obj, x, y, z, W, H) => { v3.set(x, y, z).applyMatrix4(obj.matrixWorld).project(cam); return [(v3.x * .5 + .5) * W, (.5 - v3.y * .5) * H]; };

  const api = {
    zone: [-9, 9], update, onMiss: () => {}, set onLang(f) { onLang = f; }, get free() { return free; }, get used() { return used; }, set intro(v) { introT = v; },
    size(w, h) { rt.setSize(w, h); },
    render() { r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(null); r.render(post, pc); },
    compile() { r.compile(scene, cam); r.compile(post, pc); },
    hold(on) { held = on && free; }, key(k, on) { on ? keysDown.add(k) : keysDown.delete(k); }, clear() { wipe(); fly.last.copy(fly.p); if (free) used = true; else wrote = 300; },
    nextLang() { wave(0, 0); },
    tap(ptr, s, asp) {
      const mx = ptr.x * asp, my = ptr.y;
      if (s > 9 && s < 10.8) wave((mx - wires.position.x) / wires.scale.x, (my - wires.position.y) / wires.scale.x);
      if (s > 14.9 && s < 16.6) { const x = (mx - cell.position.x) / cell.scale.x, y = (my - cell.position.y) / cell.scale.x; for (const m of parts) if (Math.hypot(m.position.x - x, m.position.y - y) < m.s + .04) { m.hop = 0; if (m.pet) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + Math.random(); Object.assign(sp[spN++ % 48], { life: 0, x: m.position.x, y: m.position.y, vx: Math.cos(a) * .7, vy: Math.sin(a) * .7 }); } return m.pet; } }
    },
    earthAt: (x, y, W, H) => toPx(earth, x, y, 0, W, H), cardAt: (i, x, y, W, H) => toPx(five[4 - i], x, y, 0, W, H), pinAt: (W, H, asp, s) => { const [x, y] = focus(s, asp); return [(x / asp * .5 + .5) * W, (.5 - y * .5) * H]; }
  };
  return api;
}

// Real coastlines, simplified the hard way: each band of latitude becomes a row of pills, joined by short necks.
// Everything is then blurred, and the shader cuts it at half height, which turns the joints into soft fillets.
function landTexture(polys) {
  const W = 1024, H = 512, ROW = 34, make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; return g; };
  const raw = make(), out = make(), sky = make(), r = seeded(9);
  for (const p of polys) { raw.beginPath(); for (let i = 0; i < p.length; i += 2) raw.lineTo((p[i] + 180) / 360 * W, (90 - p[i + 1]) / 180 * H); raw.fill(); }
  const px = raw.getImageData(0, 0, W, H).data, pill = (g, x0, x1, y, h) => { for (const d of [-W, 0, W]) { g.beginPath(); g.roundRect(x0 + d, y, x1 - x0, h, h / 2); g.fill(); } };
  let prev = []; for (let j = 0; j * ROW < H; j++) {
    const runs = []; let a = -1, gap = 0; for (let x = 0; x <= W; x++) { let n = 0; if (x < W) for (let k = 0; k < 5; k++) { const y = Math.min(H - 1, j * ROW + 4 + k * 6); n += px[(y * W + x) * 4] > 99 ? 1 : 0; } if (n >= 3) { if (a < 0) a = x; gap = 0; } else if (a >= 0 && (++gap > 16 || x === W)) { if (x - gap - a > 20) runs.push([a, Math.max(x - gap, a + 34)]); a = -1; gap = 0; } }
    for (const [x0, x1] of runs) { pill(out, x0, x1, j * ROW + 4, ROW - 8); for (const [u0, u1] of prev) { const l = Math.max(x0, u0) + 12, m = Math.min(x1, u1) - 12; if (m > l) { const w = Math.min(m - l, 34), c = mix(l, m - w, r()); out.fillRect(c, j * ROW - 8, w, 20); } } } prev = runs;
  }
  for (let i = 0; i < 17; i++) { let x = i / 17 * W + r() * 30, y = 70 + r() * 330, u; for (let k = 0, m = 1 + (r() * r() * 3.4 | 0); k < m; k++) { const h = 12 + r() * 14, l = 34 + r() * r() * 120; if (u) x = u[0] + (r() < .5 ? -.55 * l + 20 : (u[1] - u[0]) - 34 - r() * 20); pill(sky, x, x + l, y, h); if (u) { const a = Math.max(x, u[0]), b = Math.min(x + l, u[1]), c = (a + b) / 2; if (b - a > 26) sky.fillRect(c - 7, y - 13, 14, 18); } u = [x, x + l]; y += h + 9; } }
  const soft = (g, R) => { let a = Float32Array.from({ length: W * H }, ((d => (_, i) => d[i * 4]))(g.getImageData(0, 0, W, H).data)); for (let pass = 0; pass < 2; pass++) for (const [st, len, lines, next] of [[1, W, H, W], [W, H, W, 1]]) { const b = new Float32Array(W * H); for (let l = 0; l < lines; l++) { let sum = 0; const o = l * next, at = i => a[o + (st === 1 ? (i + len) % len : clamp(i, 0, len - 1)) * st]; for (let i = -R; i <= R; i++) sum += at(i); for (let i = 0; i < len; i++) { b[o + i * st] = sum / (2 * R + 1); sum += at(i + R + 1) - at(i - R); } } a = b; } return a; };
  const L = soft(out, 4), K = soft(sky, 2), img = raw.createImageData(W, H); for (let i = 0; i < W * H; i++) { img.data[i * 4] = L[i]; img.data[i * 4 + 1] = K[i]; img.data[i * 4 + 3] = 255; } raw.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(raw.canvas); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; return t;
}
