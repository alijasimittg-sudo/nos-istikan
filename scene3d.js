// مشهد السايت 3D — شركة نص استكان للصناعات الثقيلة
// يقرا البيانات من window.NOS (السكربت الرئيسي)، وإذا فشل WebGL يبقى المشهد المسطح.
import * as THREE from 'three';
import { GLTFLoader } from './lib/three/addons/loaders/GLTFLoader.js';

try { await Promise.race([Promise.all([document.fonts.load('800 40px Lalezar'), document.fonts.load('700 30px Cairo')]), new Promise(r => setTimeout(r, 2000))]); } catch (e) { }
const N = window.NOS, host = document.getElementById('site'), svg = document.getElementById('scene');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const cv = renderer.domElement; cv.setAttribute('aria-hidden', 'true'); cv.style.cursor = 'grab';
host.appendChild(cv);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(32, 2, 0.1, 300);
const hemi = new THREE.HemisphereLight(0xffe2b8, 0xc9925a, 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd4a0, 2.2);
sun.position.set(-18, 22, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 18, bottom: -18, near: 1, far: 80 }); sun.shadow.bias = -0.0005;
scene.add(sun);

const at = (o, x, y, z) => (o.position.set(x, y, z), o);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o });
const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = g.receiveShadow = true; return g; };
const cyl = (rt, rb, h, m, s = 24) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m); g.castShadow = g.receiveShadow = true; return g; };

// منع الاصطدام: كل مبنى وسيارة واقفة يسجّل صندوق على الأرض، والشخصيات ما تدخله
const OBST = [];
function addObst(o, tag = '', pad = .4) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); if (!isFinite(b.min.x)) return; OBST.push({ tag, x0: b.min.x - pad, x1: b.max.x + pad, z0: b.min.z - pad, z1: b.max.z + pad }); }
function dropObst(tag) { for (let i = OBST.length - 1; i >= 0; i--) if (OBST[i].tag === tag) OBST.splice(i, 1); }
function blocked(x, z) { for (const b of OBST) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return true; return false; }
// يحاول يمشي؛ إذا انسد الطريق ينزلق على طول الجدار، وإذا ما گدر يرجع false
function stepTo(S, nx, nz) { if (!blocked(nx, nz)) { S.x = nx; S.z = nz; return true; } if (!blocked(nx, S.z)) { S.x = nx; return true; } if (!blocked(S.x, nz)) { S.z = nz; return true; } return false; }
function moveToward(S, tx, tz, v) {
  const dx = tx - S.x, dz = tz - S.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  if (stepTo(S, S.x + ux * v, S.z + uz * v)) return true;
  for (const a of [.8, -.8, 1.5, -1.5]) { const c = Math.cos(a), s2 = Math.sin(a); if (stepTo(S, S.x + (ux * c - uz * s2) * v, S.z + (ux * s2 + uz * c) * v)) return true; }
  return false;
}

// الأرض والكثبان والطريق
const groundM = M(0xe7c48c);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 150), groundM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const duneM = M(0xe9b978);
[[-60, -52, 26], [-18, -60, 30], [26, -58, 28], [66, -48, 24], [-80, -20, 22], [84, -16, 22]].forEach(([x, z, r]) => { const d = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12), duneM); d.scale.y = .22; d.position.set(x, 0, z); scene.add(d); });
const roadM = M(0xc4a57c);
// طريق السايت: مستطيل بزوايا مدوّرة يلف حوالين كل المباني (ما يعبر التلال)
const RD = { a: 33, b: 15, cz: -2, r: 6, w: 1.4 };
function rrect(sh, a, b, r, hole) { const p = hole ? new THREE.Path() : sh; p.moveTo(-a + r, -b); p.lineTo(a - r, -b); p.quadraticCurveTo(a, -b, a, -b + r); p.lineTo(a, b - r); p.quadraticCurveTo(a, b, a - r, b); p.lineTo(-a + r, b); p.quadraticCurveTo(-a, b, -a, b - r); p.lineTo(-a, -b + r); p.quadraticCurveTo(-a, -b, -a + r, -b); if (hole) sh.holes.push(p); }
{ const sh = new THREE.Shape(); rrect(sh, RD.a, RD.b, RD.r); rrect(sh, RD.a - RD.w, RD.b - RD.w, RD.r - RD.w, true);
  const road = new THREE.Mesh(new THREE.ShapeGeometry(sh, 16), roadM); road.rotation.x = -Math.PI / 2; road.position.set(0, .02, RD.cz); road.receiveShadow = true; scene.add(road); }
const ROAD_P = (() => { const a = RD.a - RD.w / 2, b = RD.b - RD.w / 2, r = RD.r - RD.w / 2; return 4 * (a - r) + 4 * (b - r) + 2 * Math.PI * r; })();
function roadPoint(d) {
  const a = RD.a - RD.w / 2, b = RD.b - RD.w / 2, r = RD.r - RD.w / 2, sx = 2 * (a - r), sz = 2 * (b - r), q = Math.PI * r / 2, P = 2 * sx + 2 * sz + 4 * q; d = ((d % P) + P) % P;
  const seg = [[sx, 'L', -a + r, -b, 1, 0], [q, 'A', a - r, -b + r, -Math.PI / 2], [sz, 'L', a, -b + r, 0, 1], [q, 'A', a - r, b - r, 0], [sx, 'L', a - r, b, -1, 0], [q, 'A', -a + r, b - r, Math.PI / 2], [sz, 'L', -a, b - r, 0, -1], [q, 'A', -a + r, -b + r, Math.PI]];
  for (const g of seg) { if (d <= g[0]) { if (g[1] === 'L') return [g[2] + g[4] * d, RD.cz + g[3] + g[5] * d, Math.atan2(g[4], g[5])]; const t = g[4] + d / r; return [g[2] + Math.cos(t) * r, RD.cz + g[3] + Math.sin(t) * r, Math.atan2(-Math.sin(t), Math.cos(t))]; } d -= g[0]; }
  return [0, 0, 0];
}

// نص لافتة (sprite من canvas)
function label(text, { size = 64, fg = '#fff', bg = 'rgba(29,42,82,.88)', h = .9 } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); const f = `800 ${size}px Lalezar, Cairo, sans-serif`;
  x.font = f; const w = Math.ceil(x.measureText(text).width) + size; c.width = w; c.height = size * 1.7;
  x.font = f; x.direction = 'rtl'; x.fillStyle = bg; const r = size * .5;
  x.beginPath(); x.roundRect(0, 0, c.width, c.height, r); x.fill();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height * .54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(h * c.width / c.height, h, 1); s.center.set(.5, 0); s.renderOrder = 10; return s;
}

// لافتة حقيقية: لوح بوجه مكتوب وأعمدة (أو بدون أعمدة للواجهة)
function signBoard(text, { w = 3, h = .8, bg = '#1d2a52', fg = '#fff', sub = '', posts = 0, edge = '#f5b33c' } = {}) {
  const g = new THREE.Group(), c = document.createElement('canvas'), k = 220; c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = edge; x.lineWidth = c.height * .06; x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, c.width - x.lineWidth, c.height - x.lineWidth);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
  let fs = c.height * (sub ? .4 : .52); x.font = `800 ${fs}px Lalezar, Cairo, sans-serif`; while (x.measureText(text).width > c.width * .9 && fs > 10) { fs -= 2; x.font = `800 ${fs}px Lalezar, Cairo, sans-serif`; }
  x.fillText(text, c.width / 2, c.height * (sub ? .38 : .54));
  if (sub) { x.globalAlpha = .9; x.font = `700 ${c.height * .26}px Cairo, sans-serif`; x.fillText(sub, c.width / 2, c.height * .76); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const side = M(0x1d2a52), face = new THREE.MeshStandardMaterial({ map: t, roughness: .6 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, .1), [side, side, side, side, face, side]); board.castShadow = true; board.position.y = posts + h / 2; g.add(board);
  if (posts) [-1, 1].forEach(d => g.add(at(box(.1, posts + h * .8, .1, M(0x5d6582, { metalness: .5 })), d * (w / 2 - .25), (posts + h * .8) / 2, -.08)));
  g.userData.redraw = () => { t.needsUpdate = true; };
  return g;
}

// الإدارة العامة: الاستكان العملاق
function istikan() {
  const g = new THREE.Group();
  const stall = box(5.2, 1.8, 3, M(0x8a4b2a)); stall.position.y = .9; g.add(stall);
  const roof = box(5.8, .35, 3.4, M(0xd6452b)); roof.position.y = 1.95; g.add(roof);
  const saucer = cyl(1.9, 1.6, .18, M(0xffffff, { roughness: .4 }), 40); saucer.position.y = 2.22; g.add(saucer);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.85, .06, 8, 40), M(0xf5b33c, { metalness: .6, roughness: .3 })); rim.rotation.x = Math.PI / 2; rim.position.y = 2.32; g.add(rim);
  const prof = [[0, 0], [.95, 0], [1.05, .3], [.82, 1.6], [.9, 2.6], [1.25, 3.6], [1.2, 3.62]].map(([r, y]) => new THREE.Vector2(r, y));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .32, side: THREE.DoubleSide, clearcoat: 1 }));
  glass.position.y = 2.32; g.add(glass);
  const tea = new THREE.Mesh(new THREE.LatheGeometry(prof.slice(0, 4).map(v => new THREE.Vector2(v.x * .94, v.y)).concat([new THREE.Vector2(.85, 1.8), new THREE.Vector2(0, 1.8)]), 48), M(0xc8501e, { roughness: .25 }));
  tea.position.y = 2.36; tea.castShadow = true; g.add(tea);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 4.2, 8), M(0xd8d8e0, { metalness: .9, roughness: .2 })); sp.position.set(.4, 4.6, 0); sp.rotation.z = -.35; g.add(sp);
  g.add(at(signBoard('استكان الشركة', { w: 3.6, h: .7, bg: '#d6452b' }), 0, .55, 1.56));
  return g;
}
const hq = istikan(); scene.add(hq); addObst(hq, 'hq');

// بئر نفط (مضخة حمار) متحرك
function pumpjack() {
  const g = new THREE.Group(), navy = M(0x1d2a52), red = M(0xd6452b);
  g.add(at(box(4.4, .35, 1.4, M(0x5d6582)), 0, .17, 0));
  [-.35, .35].forEach(z => { const l = box(.18, 3, .18, navy); l.position.set(-.3, 1.7, z); l.rotation.x = z > 0 ? -.1 : .1; g.add(l); });
  const pivot = new THREE.Group(); pivot.position.set(-.3, 3.15, 0); g.add(pivot);
  const beam = box(4.2, .32, .4, red); beam.position.x = .3; pivot.add(beam);
  const head = box(.5, 1.2, .45, red); head.position.set(2.4, -.3, 0); pivot.add(head);
  const rod = box(.06, 2.6, .06, navy); rod.position.set(1.9, 1.3, 0); g.add(rod);
  const crank = cyl(.55, .55, .3, navy, 16); crank.rotation.x = Math.PI / 2; crank.position.set(-1.9, 1.2, 0); g.add(crank);
  g.userData.tick = t => { pivot.rotation.z = Math.sin(t * 1.6) * .22; crank.rotation.y = t * 1.6; rod.position.y = 1.3 + Math.sin(t * 1.6) * .45; };
  return g;
}
function mine() {
  const g = new THREE.Group();
  const hill = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0x7a5a3a)); hill.scale.y = .9; hill.castShadow = hill.receiveShadow = true; g.add(hill);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, .6, 20, 1, false, 0, Math.PI), M(0x241a12)); hole.rotation.z = Math.PI / 2; hole.rotation.y = Math.PI / 2; hole.position.set(0, 0, 3.05); g.add(hole);
  const beamM = M(0xc8a06a); [-1.1, 1.1].forEach(x => g.add(at(box(.2, 1.3, .2, beamM), x, .65, 3.2))); g.add(at(box(2.6, .22, .25, beamM), 0, 1.3, 3.2));
  return g;
}
function tower() {
  const g = new THREE.Group();
  const b = box(3, 9, 3, M(0x1d2a52, { roughness: .5 })); b.position.y = 4.5; g.add(b);
  const winM = new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb84a, emissiveIntensity: .6 });
  for (let y = 1; y < 9; y += 1.3) g.add(at(box(2.4, .5, .05, winM), 0, y, 1.53));
  const top = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.4, 4), M(0xf5b33c, { metalness: .5, roughness: .3 })); top.rotation.y = Math.PI / 4; top.position.y = 10.2; top.castShadow = true; g.add(top);
  return g;
}

// تحميل مجسمات Kenney
const loader = new GLTFLoader(), cache = {};
const glb = p => cache[p] || (cache[p] = new Promise((ok, no) => loader.load('assets/models/' + p + '.gltf.json', r => { r.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); ok(r.scene); }, undefined, no)));
async function model(p, s = 1) { const m = (await glb(p)).clone(true); m.scale.setScalar(s); return m; }

// المراحل: لكل مرحلة مكان ومبنى
const STAGE_POS = { stall: [0, 0], kiosk: [-6.5, -2], shop: [-13, -4.5], pump: [8, -3], refinery: [15.5, -6.5], mine: [-25, -9.5], tower: [25, -10.5] };
const builders = {
  kiosk: async () => { const g = await model('city-kit-industrial/building-g', 2.2); return g; },
  shop: async () => { const g = new THREE.Group(); g.add(await model('city-kit-industrial/building-c', 2.6)); const c = await model('city-kit-industrial/chimney-medium', 2); c.position.set(2.6, 0, -1.2); g.add(c); return g; },
  pump: async () => pumpjack(),
  refinery: async () => { const g = new THREE.Group(); const a = await model('city-kit-industrial/detail-tank-large', 2.6); g.add(a); const b = await model('city-kit-industrial/detail-tank', 2.4); b.position.set(-3.2, 0, 1); g.add(b); const c = await model('city-kit-industrial/chimney-large', 2.8); c.position.set(3.2, 0, -1); g.add(c); const fl = new THREE.Mesh(new THREE.ConeGeometry(.35, 1.4, 12), new THREE.MeshBasicMaterial({ color: 0xffb340 })); fl.position.set(3.2, 5.6, -1); g.add(fl); g.userData.tick = t => { fl.scale.set(1, 1 + Math.sin(t * 9) * .2, 1); }; return g; },
  mine: async () => { const g = mine(); const s = await model('car-kit/tractor-shovel', 1.3); s.position.set(3.4, 0, 3.6); s.rotation.y = -.8; g.add(s); return g; },
  tower: async () => tower(),
};
function ghostify(obj) { obj.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .2, depthWrite: false }); o.castShadow = false; } }); }

const stageGroup = new THREE.Group(); scene.add(stageGroup);
const movers = new THREE.Group(); scene.add(movers);
let tickers = [], drivers = [], built = -1;

async function buildStages(s) {
  if (s === built) return; built = s;
  stageGroup.clear(); movers.clear(); tickers = []; drivers = []; dropObst('stage');
  const ST = N.STAGES;
  for (let i = 1; i < ST.length; i++) {
    const k = ST[i].k, [x, z] = STAGE_POS[k]; let o;
    try { o = await builders[k](); } catch (e) { continue; }
    if (built !== s) return;
    o.position.set(x, 0, z);
    if (i <= s) { if (o.userData.tick) tickers.push(o.userData.tick); }
    else { ghostify(o); if (i <= s + 2) { const l = label('يفتح بـ ' + N.fmt(ST[i].at) + ' موظف', { h: .85, bg: 'rgba(255,255,255,.92)', fg: '#1d2a52' }); l.position.set(x, k === 'tower' ? 11.5 : 4.4, z); stageGroup.add(l); } }
    stageGroup.add(o); addObst(o, 'stage');
  }
  // إكسسوارات حسب المرحلة
  const props = [];
  if (s >= 1) props.push(['car-kit/cone', 1.4, -3, 3.4, 0], ['car-kit/cone', 1.4, 3.4, 3.2, 0], ['factory-kit/box-large', 1.4, -9, 1, .3]);
  if (s >= 2) props.push(['city-kit-industrial/shipping-container-a', 1.6, -15, 1.5, .2], ['factory-kit/warning-traffic', 1.4, 6.5, 2.2, 0]);
  if (s >= 3) props.push(['factory-kit/crane', 1.6, -3.5, -7, -.6], ['factory-kit/pipe-large-long', 1.8, 9, -6.5, 0]);
  if (s >= 4) props.push(['city-kit-industrial/water-tower', 2.4, 21, -1, 0], ['city-kit-industrial/shipping-container-b', 1.6, -16, -.5, -.1], ['city-kit-industrial/shipping-container-c', 1.6, -16, -.5 + 0, 1.4]);
  if (s >= 6) props.push(['factory-kit/robot-arm-a', 2, 24, -3, 0], ['factory-kit/hopper-high-round', 2, -24, -2, 0]);
  for (const [p, sc, x, z, r] of props) { try { const m = await model(p, sc); if (built !== s) return; m.position.set(x, 0, z); m.rotation.y = r; movers.add(m); if (p.endsWith('crane')) tickers.push(t => { m.rotation.y = -.6 + Math.sin(t * .4) * .7; }); } catch (e) { } }
  // شاحنات تدور على الطريق
  const trucks = s >= 3 ? ['car-kit/truck-flat', 'car-kit/truck', 'car-kit/delivery'] : s >= 2 ? ['car-kit/truck-flat', 'car-kit/delivery'] : s >= 1 ? ['car-kit/delivery'] : [];
  trucks.forEach(async (p, i) => { try { const m = await model(p, 1.2); if (built !== s) return; movers.add(m); drivers.push({ m, ph: i * 2.1, sp: .09 + i * .015 }); } catch (e) { } });
}

// أسطول النقل والتأجير: بيكبات، شوكيات، تريلات لوبد، شاحنات نقل (كلها تواجه +z)
const blk = M(0x23232b), steel = M(0x9aa3b5, { metalness: .5, roughness: .4 }), glassM = M(0x9fd3ff, { roughness: .1, metalness: .2 });
function wheel(g, x, z, r = .24, w = .2) { const c = cyl(r, r, w, blk, 14); c.rotation.z = Math.PI / 2; c.position.set(x, r, z); g.add(c); return c; }
function pickup(col = 0xffffff) {
  const g = new THREE.Group(), body = M(col, { roughness: .45 });
  g.add(at(box(.95, .3, 2.3, blk), 0, .42, 0));
  g.add(at(box(.95, .45, .8, body), 0, .78, .7));            // مقدمة
  g.add(at(box(.92, .5, .85, body), 0, 1.02, .05));          // كابينة
  g.add(at(box(.86, .32, .04, glassM), 0, 1.08, .49));       // جام أمامي
  g.add(at(box(.95, .12, 1.05, body), 0, .62, -.72));        // أرضية الحوض
  g.add(at(box(.06, .32, 1.05, body), -.45, .82, -.72)); g.add(at(box(.06, .32, 1.05, body), .45, .82, -.72)); g.add(at(box(.95, .32, .06, body), 0, .82, -1.22));
  [[-.47, .72], [.47, .72], [-.47, -.75], [.47, -.75]].forEach(([x, z]) => wheel(g, x, z));
  return g;
}
function forklift() {
  const g = new THREE.Group(), y = M(0xf5b33c, { roughness: .5 });
  g.add(at(box(.9, .55, 1.25, y), 0, .5, 0)); g.add(at(box(.92, .45, .35, M(0x5d6582)), 0, .55, -.62));   // جسم وثقل
  [[-.4, .35], [.4, .35], [-.4, -.4], [.4, -.4]].forEach(([x, z]) => g.add(at(box(.06, 1.1, .06, blk), x, 1.3, z))); g.add(at(box(.9, .05, .85, blk), 0, 1.85, 0));  // القفص
  g.add(at(box(.35, .3, .35, blk), 0, .95, -.1));                                                         // الكرسي
  [-.3, .3].forEach(x => g.add(at(box(.08, 2, .08, steel), x, 1.1, .72)));                                // الصاري
  const lift = new THREE.Group(); lift.position.set(0, .15, .78); g.add(lift);
  [-.22, .22].forEach(x => lift.add(at(box(.08, .04, .8, steel), x, 0, .4)));
  lift.add(at(box(.75, .12, .75, M(0xa0723d)), 0, .09, .42)); lift.add(at(box(.6, .5, .6, M(0xd6452b)), 0, .4, .42));   // طبلية وصندوق
  [[-.38, .45, .3], [.38, .45, .3], [-.38, -.45, .22], [.38, -.45, .22]].forEach(([x, z, r]) => wheel(g, x, z, r, .18));
  g.userData.lift = lift; return g;
}
async function lowbed(load = true) {
  const g = new THREE.Group(), red = M(0xd6452b, { roughness: .5 });
  g.add(at(box(1.1, .3, 1.9, blk), 0, .45, 3.1));                         // شاصي الراس
  g.add(at(box(1.1, 1.05, .95, red), 0, 1.15, 3.55)); g.add(at(box(1.02, .4, .04, glassM), 0, 1.35, 4.03));   // كابينة
  g.add(at(box(.12, .9, .12, steel), .45, 1.6, 3.0));                     // صالنسة
  [[-.55, 3.75], [.55, 3.75], [-.55, 2.75], [.55, 2.75], [-.55, 2.4], [.55, 2.4]].forEach(([x, z]) => wheel(g, x, z, .3, .24));
  g.add(at(box(1.15, .35, .9, M(0x1d2a52)), 0, .95, 2.35));               // رقبة التريلة
  g.add(at(box(1.15, .18, 4.6, M(0x1d2a52)), 0, .42, -.3));               // سطح لوبد واطي
  g.add(at(box(1.15, .3, .5, M(0x1d2a52)), 0, .55, -2.75));
  [[-.58, -2.1], [.58, -2.1], [-.58, -2.7], [.58, -2.7]].forEach(([x, z]) => wheel(g, x, z, .24, .24));
  if (load) { try { const c = await model('city-kit-industrial/shipping-container-a', 1.25); c.position.set(0, .51, -.4); c.rotation.y = 0; g.add(c); } catch (e) { } }
  return g;
}
const fleetYard = new THREE.Group(); scene.add(fleetYard);
let fleetTicks = [], fleetDrivers = [];
async function buildFleet() {
  const Y = [13.5, 5];
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 6.2), M(0xb9b2a6)); pad.rotation.x = -Math.PI / 2; pad.position.set(Y[0], .03, Y[1]); pad.receiveShadow = true; fleetYard.add(pad);
  const lineM = new THREE.MeshBasicMaterial({ color: 0xffffff }); for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.08, 2.6), lineM); l.rotation.x = -Math.PI / 2; l.position.set(Y[0] - 4.5 + i * 1.8, .04, Y[1] - 1.6); fleetYard.add(l); }
  const sign = signBoard('أسطول النقل والتأجير', { w: 5.6, h: .9, bg: '#d6452b', sub: 'نقل • لوبد • شوكيات • بيكبات' }); sign.position.set(Y[0], 2.5, Y[1] - 3.2); fleetYard.add(sign);
  [-.8, .8].forEach(dx => fleetYard.add(at(box(.12, 3.3, .12, M(0x1d2a52)), Y[0] + dx * 2.6, 1.65, Y[1] - 3.2)));
  const p1 = pickup(0xf4f4f6); p1.position.set(Y[0] - 3.6, 0, Y[1] - 1.6); fleetYard.add(p1); addObst(p1, 'fleet');
  const p2 = pickup(0x1d2a52); p2.position.set(Y[0] - 1.8, 0, Y[1] - 1.6); fleetYard.add(p2); addObst(p2, 'fleet');
  try { const t = await model('car-kit/truck', 1.15); t.position.set(Y[0], 0, Y[1] - 1.6); fleetYard.add(t); addObst(t, 'fleet'); } catch (e) { }
  try { const t = await model('car-kit/truck-flat', 1.15); t.position.set(Y[0] + 1.8, 0, Y[1] - 1.6); fleetYard.add(t); addObst(t, 'fleet'); } catch (e) { }
  const lb = await lowbed(true); lb.rotation.y = Math.PI / 2; lb.scale.setScalar(.85); lb.position.set(Y[0] - .8, 0, Y[1] + 1.7); fleetYard.add(lb); addObst(lb, 'fleet');
  const fk = forklift(); fk.position.set(Y[0] + 3.6, 0, Y[1] - 1); fleetYard.add(fk); { const fb = { tag: 'fleet', x0: Y[0] + 2.9, x1: Y[0] + 4.3, z0: Y[1] - 2.6, z1: Y[1] + 1.2 }; OBST.push(fb); }
  fleetTicks.push(t => { const k = (Math.sin(t * .6) + 1) / 2; fk.userData.lift.position.y = .15 + k * 1.2; fk.position.z = Y[1] - .6 + Math.sin(t * .3) * .9; });
  // على الطريق: تريلة لوبد وبيكب
  const r1 = await lowbed(true); scene.add(r1); fleetDrivers.push({ m: r1, ph: 4.2, sp: .055 });
  const r2 = pickup(0xffffff); scene.add(r2); fleetDrivers.push({ m: r2, ph: 1.0, sp: .12 });
}
buildFleet();

// جراب الهوا (السلامة): عمود وجراب برتقالي/أبيض يلف ويا الريح ويرفرف
const sock = new THREE.Group(); sock.position.set(9.5, 0, 10); scene.add(sock);
sock.add(at(cyl(.08, .1, 5, M(0x9aa3b5, { metalness: .6 }), 10), 0, 2.5, 0));
sock.add(at(cyl(.3, .3, .1, M(0x5d6582), 12), 0, .05, 0));
const sockArm = new THREE.Group(); sockArm.position.y = 4.85; sock.add(sockArm);
const sockBody = new THREE.Group(); sockArm.add(sockBody);
for (let i = 0; i < 5; i++) { const r0 = .42 - i * .055, r1 = r0 - .055; const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, .5, 16, 1, true), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0xff6a1a, side: THREE.DoubleSide, roughness: .7 })); seg.rotation.z = -Math.PI / 2; seg.position.x = .25 + i * .5; seg.castShadow = true; sockBody.add(seg); }
sockArm.add(at(new THREE.Mesh(new THREE.TorusGeometry(.42, .03, 6, 16), M(0x9aa3b5)), 0, 0, 0)); sockArm.children[sockArm.children.length - 1].rotation.y = Math.PI / 2;
OBST.push({ tag: 'sock', x0: 9.1, x1: 9.9, z0: 9.6, z1: 10.4 });
{ const sl = signBoard('اتجاه الريح', { w: 1.8, h: .45, bg: '#ff6a1a', edge: '#fff', posts: .9 }); sl.position.set(9.5, 0, 10.5); scene.add(sl); }
function sockTick(t) { const wind = .9 + Math.sin(t * .23) * .35; sockArm.rotation.y = wind; sockBody.rotation.z = -.18 - Math.abs(Math.sin(t * .7)) * .12; sockBody.children.forEach((c, i) => { c.rotation.x = Math.sin(t * 6 + i * .9) * .08 * i; }); }

// سيارة إطفاء وإسعاف واگفات گدام قسم السلامة، وضواية تنطفي وتشتعل
const emerg = []; 
(async () => {
  for (const [p, x] of [['car-kit/firetruck', -21.2], ['car-kit/ambulance', -17.9]]) {
    try { const m = await model(p, 1.25); m.position.set(x, 0, 8.4); m.rotation.y = Math.PI / 2; scene.add(m); addObst(m, 'emerg', .3);
      const r = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a })), b = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2a6bff }));
      r.position.set(x - .2, 1.95, 8.15); b.position.set(x - .2, 1.95, 8.65); scene.add(r, b); emerg.push([r, b]); } catch (e) { }
  }
  const sl = signBoard('طوارئ', { w: 1.6, h: .5, bg: '#d6452b', edge: '#fff', posts: 1.1 }); sl.position.set(-15.9, 0, 8.9); scene.add(sl);
})();
function emergTick(t) { const on = Math.floor(t * 4) % 2; emerg.forEach(([r, b]) => { r.visible = !!on; b.visible = !on; }); }

// علي
// علي: نفس الكاركتر (النظارات والوجه) بخوذة سلامة حمرة، بس هسه بقاط المدير العام ورجلين ويمشي
function aliSVG(a, wave) {
  const leg = (x, r) => `<g transform="rotate(${r} ${x} 196)"><rect x="${x - 11}" y="194" width="22" height="64" rx="10" fill="#141c38"/><path d="M${x - 13} 254h30q6 0 6 8v4h-36z" fill="#0b0f1f"/></g>`;
  const arm = (x, r, side) => `<g transform="rotate(${r} ${x} 140)"><rect x="${x - 11}" y="134" width="22" height="62" rx="11" fill="#1d2a52"/><rect x="${x - 11}" y="184" width="22" height="7" fill="#fff"/><circle cx="${x}" cy="200" r="13" fill="#eef1f8" stroke="#ccd3e6" stroke-width="2"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300">
  <ellipse cx="100" cy="292" rx="44" ry="6" fill="#0003"/>
  ${leg(84, a)}${leg(116, -a)}
  ${arm(54, wave ? 0 : -a * .7)}
  <path d="M56 140q0-26 44-26t44 26v66q0 8-8 8H64q-8 0-8-8z" fill="#1d2a52"/>
  <path d="M84 116h32l-16 40z" fill="#fff"/><path d="M100 124l-6 8 6 44 6-44z" fill="#d6452b"/>
  <path d="M84 116l16 40-22-8-6-28zM116 116l-16 40 22-8 6-28z" fill="#26356a"/>
  <circle cx="124" cy="146" r="7" fill="#f5b33c" stroke="#fff3c4" stroke-width="2"/>
  <rect x="98" y="168" width="4" height="4" rx="2" fill="#0b0f1f"/><rect x="98" y="186" width="4" height="4" rx="2" fill="#0b0f1f"/>
  ${wave ? `<g transform="rotate(-150 146 140)">${arm(146, 0).replace(/<g[^>]*>|<\/g>/g, '')}</g>` : arm(146, a * .7)}
  <circle cx="50" cy="80" r="11" fill="#4fd8ec"/><circle cx="50" cy="80" r="5" fill="#1d2a52"/><circle cx="150" cy="80" r="11" fill="#4fd8ec"/><circle cx="150" cy="80" r="5" fill="#1d2a52"/>
  <path d="M54 72q0-30 46-30t46 30v26q0 22-46 22T54 98z" fill="#eef1f8"/>
  <path d="M54 80q0-10 8-14v22h-8zM146 80q0-10-8-14v22h8z" fill="#1d2a52"/>
  <path d="M52 66q0-46 48-46t48 46z" fill="#d6452b"/><path d="M92 22q8-3 16 0v44H92z" fill="#b8361f"/>
  <path d="M60 58q4-26 26-32" stroke="#ff8a6e" stroke-width="5" fill="none" stroke-linecap="round"/>
  <rect x="40" y="60" width="120" height="12" rx="6" fill="#d6452b" stroke="#9e2c18" stroke-width="2"/>
  <g transform="translate(118 36)"><circle r="10" fill="#fff"/><path d="M-5-6h10l-2 12h-6z" fill="none" stroke="#1d2a52" stroke-width="1.8"/><path d="M-4.2 0h8.4l-1 6h-6.4z" fill="#d6452b"/></g>
  <path d="M72 70h18M110 70h18" stroke="#141c38" stroke-width="5" stroke-linecap="round"/>
  <g fill="#dbeaf7" stroke="#0b0f1f" stroke-width="5"><rect x="64" y="76" width="32" height="26" rx="9"/><rect x="104" y="76" width="32" height="26" rx="9"/></g><path d="M96 86h8M64 84h-10M136 84h10" stroke="#0b0f1f" stroke-width="4"/>
  <path d="M73 91q7-7 14 0M113 91q7-7 14 0" stroke="#2d3a5a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <ellipse cx="68" cy="106" rx="8" ry="4" fill="#ff9aa8"/><ellipse cx="132" cy="106" rx="8" ry="4" fill="#ff9aa8"/>
  <path d="M88 108q12 9 24 0" stroke="#141c38" stroke-width="4" fill="none" stroke-linecap="round"/>
</svg>`;
}
function svgTex(str) { const c = document.createElement('canvas'); c.width = 200; c.height = 300; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0); t.needsUpdate = true; }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str); return t; }
const aliWalk = Array.from({ length: 8 }, (_, i) => svgTex(aliSVG(Math.round(Math.sin(i / 8 * Math.PI * 2) * 16), false)));
const aliWave = svgTex(aliSVG(0, true));
const ali = new THREE.Sprite(new THREE.SpriteMaterial({ map: aliWave, transparent: true, alphaTest: .3 })); ali.center.set(.5, 0); ali.scale.set(1.9, 2.85, 1); ali.position.set(3.6, 0, 2.2); scene.add(ali);
const aliLabel = label('علي — المدير العام والمديون العام', { h: .58 }); aliLabel.position.set(3.6, 3.0, 2.2); scene.add(aliLabel);
const aliPath = [[3.8, 2.6, 3], [7.4, 4.4, 2], [-4, 8.6, 1.5], [-14, 10.3, 0], [-28, 10.3, .2], [-28, 7.6, 3.5], [-24, 10.3, 0], [-12, 9.6, 2], [0, 4.2, 1.5]];
const aliS = { i: 0, wait: 2, x: 3.8, z: 2.6, dir: 1 };
function aliTick(t, dt) {
  const [tx, tz, pause] = aliPath[(aliS.i + 1) % aliPath.length];
  if (aliS.wait > 0) { aliS.wait -= dt; ali.material.map = aliWave; }
  else {
    const dx = tx - aliS.x, dz = tz - aliS.z, d = Math.hypot(dx, dz);
    if (d < .08) { aliS.i = (aliS.i + 1) % aliPath.length; aliS.wait = pause; }
    else { const ox = aliS.x; if (!moveToward(aliS, tx, tz, Math.min(d, 1.15 * dt))) { aliS.i = (aliS.i + 1) % aliPath.length; } if (Math.abs(aliS.x - ox) > .001) aliS.dir = aliS.x < ox ? -1 : 1; ali.material.map = aliWalk[Math.floor(t * 9) % 8]; }
  }
  const bob = aliS.wait > 0 ? 0 : Math.abs(Math.sin(t * 9 * Math.PI / 4)) * .05;
  ali.position.set(aliS.x, bob, aliS.z); ali.scale.x = 1.9 * aliS.dir; aliLabel.position.set(aliS.x, 3.0 + bob, aliS.z);
}

// أبو جاسم: باع الشركة بـ 500 دينار وهرب، هسه يباوع من ورا التل ويضحك
function abuSVG(f) {
  const up = f ? -4 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300">
  <ellipse cx="100" cy="292" rx="46" ry="6" fill="#0003"/>
  <path d="M50 150q0-28 50-28t50 28l10 136H40z" fill="#e9e6df"/>
  <path d="M100 124v160" stroke="#d4cfc4" stroke-width="3"/>
  <path d="M46 152q-4 70 0 134h30l6-120zM154 152q4 70 0 134h-30l-6-120z" fill="#5a3a22"/>
  <path d="M46 152q-4 70 0 134" stroke="#f5b33c" stroke-width="3" fill="none"/><path d="M154 152q4 70 0 134" stroke="#f5b33c" stroke-width="3" fill="none"/>
  <g transform="translate(0 ${up})">
   <rect x="${f ? 28 : 36}" y="${f ? 120 : 150}" width="22" height="58" rx="11" fill="#5a3a22" transform="rotate(${f ? -35 : 10} 47 150)"/>
   <circle cx="${f ? 30 : 40}" cy="${f ? 132 : 206}" r="12" fill="#e8c4a0"/>
   <g transform="rotate(${f ? 30 : -12} 153 150)"><rect x="142" y="148" width="22" height="58" rx="11" fill="#5a3a22"/><circle cx="153" cy="208" r="12" fill="#e8c4a0"/>
   <rect x="134" y="200" width="44" height="22" rx="3" fill="#3fa65a" stroke="#1f6b35" stroke-width="2"/><text x="156" y="216" font-size="13" font-weight="800" text-anchor="middle" fill="#0d3b1c" font-family="Arial">500</text></g>
   <path d="M50 72q0 54 50 58t50-58z" fill="#e8c4a0"/>
   <clipPath id="kf${f}"><path d="M38 64q0-46 62-46t62 46l-6 64q-14 20-24 24l4-62q0-14-36-14t-36 14l4 62q-10-4-24-24z"/></clipPath><path d="M38 64q0-46 62-46t62 46l-6 64q-14 20-24 24l4-62q0-14-36-14t-36 14l4 62q-10-4-24-24z" fill="#fff"/>
   <g stroke="#d6452b" stroke-width="2.2" opacity=".7" clip-path="url(#kf${f})"><path d="M48 40l104 64M60 28l96 60M44 60l70 44M70 22l88 54M52 92l46-30M70 112l70-44M64 132l84-52M84 140l66-40"/><path d="M152 40L48 104M140 28L44 88M156 60l-70 44M130 22L42 76M148 92l-46-30M130 112L60 68"/></g>
   <path d="M44 62q56-14 112 0" stroke="#0b0b10" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M46 52q54-14 108 0" stroke="#0b0b10" stroke-width="8" fill="none" stroke-linecap="round"/>
   <path d="M66 82q8-5 16 0" stroke="#2a1a10" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M118 80q8-4 16 2" stroke="#2a1a10" stroke-width="5" fill="none" stroke-linecap="round"/>
   ${f ? '<path d="M68 92q6-5 12 0M120 92q6-5 12 0" stroke="#2a1a10" stroke-width="4" fill="none" stroke-linecap="round"/>' : '<circle cx="74" cy="93" r="4.5" fill="#2a1a10"/><path d="M120 93q6-4 12 0" stroke="#2a1a10" stroke-width="4" fill="none" stroke-linecap="round"/>'}
   <path d="M86 104q14 6 28 0q-4 10-14 10t-14-10z" fill="#d9a882"/>
   <path d="M66 112q34-14 68 0q-10 12-34 6q-24 6-34-6z" fill="#2a1a10"/>
   ${f ? '<path d="M82 120q18 18 36 0z" fill="#7a1f1f"/><path d="M86 121h28" stroke="#fff" stroke-width="4"/>' : '<path d="M84 122q16 10 34-2" stroke="#7a1f1f" stroke-width="4" fill="none" stroke-linecap="round"/>'}
   <g fill="#8a8a8a" opacity=".5"><circle cx="70" cy="126" r="1.5"/><circle cx="80" cy="130" r="1.5"/><circle cx="120" cy="130" r="1.5"/><circle cx="130" cy="126" r="1.5"/><circle cx="100" cy="133" r="1.5"/></g>
   <ellipse cx="64" cy="106" rx="7" ry="4" fill="#ff9aa8" opacity=".7"/><ellipse cx="136" cy="106" rx="7" ry="4" fill="#ff9aa8" opacity=".7"/>
  </g>
</svg>`;
}
const abuT = [svgTex(abuSVG(0)), svgTex(abuSVG(1))];
const abu = new THREE.Sprite(new THREE.SpriteMaterial({ map: abuT[0], transparent: true, alphaTest: .3 })); abu.center.set(.5, 0); abu.scale.set(3.2, 4.8, 1); abu.position.set(14, -.6, -20.5); scene.add(abu);
{ const hill = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 12), duneM); hill.scale.set(1.3, .42, .8); hill.position.set(14, 0, -18.6); hill.castShadow = hill.receiveShadow = true; scene.add(hill); }
const abuLabel = label('أبو جاسم — باع الشركة بـ 500 دينار وهرب', { h: .9, bg: 'rgba(90,58,34,.94)' }); abuLabel.position.set(14, 4.6, -20.5); scene.add(abuLabel);
function abuTick(t) { const f = Math.floor(t * 3) % 2; abu.material.map = abuT[f]; abu.position.y = -.6 + (f ? .12 : 0) + Math.max(0, Math.sin(t * .5)) * .5; abuLabel.position.y = abu.position.y + 5.2; }

// مجمع المكاتب: المدير والموارد البشرية مشغولة، والباقي شاغر
const OFF = [
  { k: 'ceo', name: 'مكتب المدير العام', who: 'علي', x: -28 },
  { k: 'hr', name: 'الموارد البشرية', who: 'فاطمة', x: -23.8 },
  { k: 'hse', name: 'قسم السلامة', who: '', x: -19.6, m: 'city-kit-industrial/building-k' },
  { k: 'acc', name: 'المحاسبة', who: '', x: -15.4, m: 'city-kit-industrial/building-m' },
  { k: 'fleet', name: 'إدارة الأسطول', who: '', x: -11.2, m: 'city-kit-industrial/building-a' }];
const OFF_Z = 4.6;
const offices = new THREE.Group(); scene.add(offices);
function ceoOffice() {
  const g = new THREE.Group(), glassB = new THREE.MeshStandardMaterial({ color: 0x5aa0e6, roughness: .15, metalness: .4 });
  g.add(at(box(3.6, .4, 3, M(0xe9edf5)), 0, .2, 0));
  g.add(at(box(3.2, 3.4, 2.6, glassB), 0, 2.1, 0));
  for (let y = 1.1; y < 3.8; y += .85) g.add(at(box(3.26, .08, 2.66, M(0xe9edf5)), 0, y, 0));
  g.add(at(box(3.5, .3, 2.9, M(0x1d2a52)), 0, 3.95, 0));
  g.add(at(box(1, .9, .4, M(0xf5b33c, { metalness: .5, roughness: .3 })), 0, 4.55, 0));
  g.add(at(box(.9, 1.4, .1, M(0x1d2a52)), 0, 1.1, 1.31));
  return g;
}
function hrOffice() {
  const g = new THREE.Group(), wall = M(0xf3e6f7), pur = M(0x8a3fd1);
  g.add(at(box(3.2, 2.6, 2.6, wall), 0, 1.3, 0)); g.add(at(box(3.5, .3, 2.9, pur), 0, 2.75, 0));
  [-0.9, 0.9].forEach(x => g.add(at(box(.8, .7, .06, glassM), x, 1.7, 1.31)));
  g.add(at(box(.8, 1.3, .08, pur), 0, .65, 1.32));
  return g;
}
async function buildOffices() {
  for (const o of OFF) {
    let b;
    if (o.k === 'ceo') b = ceoOffice(); else if (o.k === 'hr') b = hrOffice(); else { try { b = await model(o.m, 1.9); } catch (e) { b = box(3, 2.4, 2.6, M(0xcfd6e6)); } }
    b.position.set(o.x, 0, OFF_Z); offices.add(b); addObst(b, 'office');
    const vac = !o.who; b.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(b);
    const sg = signBoard(o.name, { w: Math.min(3.4, bb.max.x - bb.min.x + .2), h: .85, sub: vac ? 'شاغر' : o.who, bg: vac ? '#e9edf5' : (o.k === 'hr' ? '#8a3fd1' : '#1d2a52'), fg: vac ? '#5d6582' : '#fff', edge: vac ? '#9aa3b5' : '#f5b33c', posts: .35 });
    sg.position.set(o.x, bb.max.y - .05, bb.max.z - .6); offices.add(sg);
  }

}
buildOffices();

// سكن الموظفين: كرفان لكل موظف، واليوزر على الباب
const camp = new THREE.Group(); scene.add(camp); const campTicks = [];
function caravan(c) {
  const g = new THREE.Group(), w = M(0xf4f4f6), st = M(c);
  g.add(at(box(2.3, 1.1, 1.05, w), 0, .75, 0)); g.add(at(box(2.32, .14, 1.07, st), 0, .55, 0)); g.add(at(box(2.36, .08, 1.1, M(0x9aa3b5)), 0, 1.34, 0));
  g.add(at(box(.42, .8, .04, M(0x1d2a52)), .55, .72, .54)); g.add(at(box(.6, .35, .04, glassM), -.45, .9, .54));
  g.add(at(box(.5, .12, .3, M(0x9aa3b5)), .55, .18, .72));
  [-.8, .8].forEach(x => g.add(at(box(.1, .25, .9, blk), x, .12, 0)));
  return g;
}
function buildCamp() {
  camp.clear(); dropObst('camp');
  const E = N.emp(), list = E.slice(-13).reverse(), cols = 7, sx = 3.0, x0 = -4, z0 = -12.5;
  const sign = signBoard('سكن الموظفين', { w: 3.6, h: .8, sub: 'كرفانات', posts: 1.2 }); sign.position.set(x0 + 9, 0, z0 + 2.2); camp.add(sign);
  // أول كرفان: محجوز للموظف الجاي، مضوّي وفوگه «اسمك»
  const next = caravan(0xf5b33c); next.position.set(x0, 0, z0); camp.add(next); addObst(next, 'camp');
  next.traverse(o => { if (o.isMesh && o.material === glassM) { o.material = new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc04a, emissiveIntensity: 1.4 }); } });
  const glow = new THREE.PointLight(0xffc04a, 6, 7, 1.6); glow.position.set(x0, 1.6, z0 + 1); camp.add(glow);
  const you = label('اسمك', { h: 1.5, bg: 'rgba(255,255,255,.96)', fg: '#1d2a52' }); you.position.set(x0, 1.8, z0); camp.add(you);
  const wait = label('الكرفان رقم ' + N.fmt(E.length + 1) + ' ينتظر صاحبه', { h: .85, bg: 'rgba(245,179,60,.95)', fg: '#1d2a52', size: 48 }); wait.position.set(x0, 3.6, z0); camp.add(wait);
  campTicks.splice(0, campTicks.length, t => { glow.intensity = 5 + Math.sin(t * 3) * 2; you.position.y = 1.8 + Math.sin(t * 2.2) * .08; });
  for (let i = 1; i < 14; i++) {
    const e = list[i - 1], x = x0 + (i % cols) * sx, z = z0 - Math.floor(i / cols) * 2.2;
    const cv2 = caravan(e ? Number(N.RANKS[e.r].c.replace('#', '0x')) : 0xcfd6e6); cv2.position.set(x, 0, z);
    if (!e) cv2.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .35, depthWrite: false }); o.castShadow = false; } });
    camp.add(cv2); addObst(cv2, 'camp');
    if (e) { const l = label('@' + e.u, { h: .38, bg: 'rgba(29,42,82,.9)', fg: '#fff', size: 48 }); l.position.set(x, 1.5, z); camp.add(l); }
  }
}

// أراضي فارغة للتوسع
{ const plotM = M(0xd9b680), stakeM = M(0xd6452b), tape = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  [[-30, -3.5, 5, 4.5], [27, 2.5, 6, 6], [20, -11.5, 6, 4.5], [-14, -12, 7, 4]].forEach(([x, z, w, d]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), plotM); p.rotation.x = -Math.PI / 2; p.position.set(x, .025, z); p.receiveShadow = true; scene.add(p);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx2, sz]) => scene.add(at(box(.12, .7, .12, stakeM), x + sx2 * w / 2, .35, z + sz * d / 2)));
    [[0, -d / 2, w, .05], [0, d / 2, w, .05], [-w / 2, 0, .05, d], [w / 2, 0, .05, d]].forEach(([dx, dz, tw, td]) => scene.add(at(box(tw, .05, td, tape), x + dx, .55, z + dz)));
    const l = signBoard('أرض فارغة للتوسع', { w: 2.6, h: .6, bg: '#fff8ee', fg: '#5d6582', edge: '#d6452b', posts: .7 }); l.position.set(x, 0, z + d / 2 - .3); scene.add(l);
  }); }

// فاطمة: مديرة الموارد البشرية
function fatimaSVG(a, wave) {
  const shoe = (x, dy) => `<path d="M${x - 14} ${262 + dy}h24q8 0 8 7v3h-32z" fill="#3a2440"/>`;
  const arm = (x, r) => `<g transform="rotate(${r} ${x} 142)"><rect x="${x - 11}" y="136" width="22" height="60" rx="11" fill="#6b3fa0"/><circle cx="${x}" cy="200" r="12" fill="#f3d9c4"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300">
  <ellipse cx="100" cy="292" rx="42" ry="6" fill="#0003"/>
  ${shoe(84, a > 0 ? -6 : 0)}${shoe(118, a < 0 ? -6 : 0)}
  <path d="M66 190h68l6 74H60z" fill="#2d2350"/>
  ${arm(56, wave ? 0 : -a * .7)}
  <path d="M58 142q0-26 42-26t42 26v62H58z" fill="#6b3fa0"/>
  <path d="M86 118h28l-14 30z" fill="#fff"/><path d="M86 118l14 30-18-6-4-22zM114 118l-14 30 18-6 4-22z" fill="#7d4fb5"/>
  <path d="M100 150v26" stroke="#f5b33c" stroke-width="2"/><rect x="90" y="174" width="20" height="26" rx="3" fill="#fff" stroke="#f5b33c" stroke-width="2"/><rect x="94" y="178" width="12" height="9" rx="2" fill="#8a3fd1"/><rect x="93" y="191" width="14" height="3" fill="#c9c2d9"/>
  ${wave ? `<g transform="rotate(-150 144 142)"><rect x="133" y="136" width="22" height="60" rx="11" fill="#6b3fa0"/><circle cx="144" cy="200" r="12" fill="#f3d9c4"/></g>` : `${arm(144, a * .7)}<rect x="132" y="168" width="30" height="38" rx="3" fill="#a0723d" transform="rotate(${a * .7} 144 142)"/><rect x="136" y="174" width="22" height="28" fill="#fff" transform="rotate(${a * .7} 144 142)"/>`}
  <path d="M50 92q0-62 50-62t50 62q0 34-14 44H64q-14-10-14-44z" fill="#1f6f78"/>
  <path d="M60 96q0-44 40-44t40 44v6q0 26-40 26T60 102z" fill="#f3d9c4"/>
  <path d="M58 92q2-48 42-48t42 48q-6-30-42-30T58 92z" fill="#24818b"/>
  <path d="M74 82h16M110 82h16" stroke="#3a2440" stroke-width="4" stroke-linecap="round"/>
  <g fill="#e8f3fb" stroke="#3a2440" stroke-width="3"><circle cx="82" cy="96" r="12"/><circle cx="118" cy="96" r="12"/></g><path d="M94 96h12" stroke="#3a2440" stroke-width="3"/>
  <path d="M76 98q6-6 12 0M112 98q6-6 12 0" stroke="#3a2440" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="70" cy="112" rx="7" ry="4" fill="#ff9aa8"/><ellipse cx="130" cy="112" rx="7" ry="4" fill="#ff9aa8"/>
  <path d="M90 114q10 8 20 0" stroke="#b03a52" stroke-width="4" fill="none" stroke-linecap="round"/>
</svg>`;
}
const fatWalk = Array.from({ length: 8 }, (_, i) => svgTex(fatimaSVG(Math.round(Math.sin(i / 8 * Math.PI * 2) * 16), false)));
const fatWave = svgTex(fatimaSVG(0, true));
const fat = new THREE.Sprite(new THREE.SpriteMaterial({ map: fatWave, transparent: true, alphaTest: .3 })); fat.center.set(.5, 0); fat.scale.set(1.75, 2.62, 1); scene.add(fat);
const fatLabel = label('فاطمة — مديرة الموارد البشرية', { h: .55, bg: 'rgba(138,63,209,.92)' }); scene.add(fatLabel);
const fatPath = [[-23.8, 7.6, 3], [-23.8, 10.3, 0], [-14, 10.3, .5], [-6.5, 6.5, 2.5], [-14, 10.4, 0], [-23.8, 10.4, 0]];
const fatS = { i: 0, wait: 2, x: -23.8, z: 7.6, dir: 1 };
function walkTick(S, path, spr, lab, walkT, waveT, sc, ly, t, dt) {
  const [tx, tz, pause] = path[(S.i + 1) % path.length];
  if (S.wait > 0) { S.wait -= dt; spr.material.map = waveT; }
  else { const dx = tx - S.x, dz = tz - S.z, d = Math.hypot(dx, dz);
    if (d < .08) { S.i = (S.i + 1) % path.length; S.wait = pause; }
    else { const ox = S.x; if (!moveToward(S, tx, tz, Math.min(d, 1.15 * dt))) { S.i = (S.i + 1) % path.length; } if (Math.abs(S.x - ox) > .001) S.dir = S.x < ox ? -1 : 1; spr.material.map = walkT[Math.floor(t * 9) % 8]; } }
  const bob = S.wait > 0 ? 0 : Math.abs(Math.sin(t * 9 * Math.PI / 4)) * .05;
  spr.position.set(S.x, bob, S.z); spr.scale.x = sc * S.dir; lab.position.set(S.x, ly + bob, S.z);
}


// الموظفين: sprites من كاركتر SVG
const texCache = new Map();
function charTex(u, r) {
  const key = u + '|' + r; if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = 200; c.height = 280; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const img = new Image(); img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, 200, 280); t.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(N.charSVG(u, r).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="280" '));
  texCache.set(key, t); return t;
}
const crew = new THREE.Group(); scene.add(crew);
let workers = [], emptyLabel = null;
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rnd(w) { for (let k = 0; k < 20; k++) { w.tx = -9 + Math.random() * 17; w.tz = 1.5 + Math.random() * 7.5; if (!blocked(w.tx, w.tz)) return; } }
function buildCrew() {
  crew.clear(); workers = [];
  const E = N.emp(); const pick = [...E].sort((a, b) => N.pts(b) - N.pts(a)).slice(0, 24).concat(E.slice(-24)).filter((e, i, a) => a.indexOf(e) === i).slice(0, 40);
  pick.forEach(e => { const h = hash(e.u); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: charTex(e.u, e.r), transparent: true, alphaTest: .4 })); s.center.set(.5, 0); s.scale.set(.95, 1.33, 1);
    const w = { e, s, x: -9 + (h % 1700) / 100, z: 1 + (h >>> 8) % 750 / 100, sp: .8 + (h >>> 4) % 50 / 100, ph: h % 100 }; for (let k = 0; k < 20 && blocked(w.x, w.z); k++) { w.x = -9 + Math.random() * 17; w.z = 2 + Math.random() * 7; } rnd(w); s.position.set(w.x, 0, w.z); s.userData.w = w; crew.add(s); workers.push(w); });
  if (emptyLabel) { scene.remove(emptyLabel); emptyLabel = null; }
  if (!E.length) { emptyLabel = label('السايت فارغ… بانتظار أول موظف', { h: .7 }); emptyLabel.position.set(-8, 0, 5); scene.add(emptyLabel); }
}

// الكاميرا والتحكم بالسحب
let yaw = 0, drag = null, w0 = 0, h0 = 0, zoom = 1;
{ const zb = document.createElement('div'); zb.className = 'zoom3d'; zb.innerHTML = '<button type="button" aria-label="تقريب">+</button><button type="button" aria-label="تبعيد">−</button>'; host.appendChild(zb);
  const [zi, zo] = zb.children; zi.onclick = () => { zoom = Math.max(.45, zoom - .15); }; zo.onclick = () => { zoom = Math.min(1.3, zoom + .15); }; }
function resize() { const w = host.clientWidth, h = host.clientHeight; if (w === w0 && h === h0) return; w0 = w; h0 = h; renderer.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(host);
cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y0: yaw, moved: false }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
cv.addEventListener('pointermove', e => { if (drag) { const d = e.clientX - drag.x; if (Math.abs(d) > 4) drag.moved = true; yaw = Math.max(-.9, Math.min(.9, drag.y0 - d * .004)); } else hover(e); });
cv.addEventListener('pointerup', e => { const was = drag; drag = null; cv.style.cursor = 'grab'; if (was && !was.moved) click(e); });

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const tip = document.createElement('div'); tip.className = 'tip3d'; tip.hidden = true; host.appendChild(tip);
function hit(e) { const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(crew.children, false)[0]; return h && h.object.userData.w; }
function hover(e) { const w = hit(e); if (w) { tip.hidden = false; tip.textContent = '@' + w.e.u; const r = cv.getBoundingClientRect(); tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top - 18) + 'px'; cv.style.cursor = 'pointer'; } else { tip.hidden = true; cv.style.cursor = 'grab'; } }
function click(e) { const w = hit(e); if (w) N.pick(w.e); }

// الثيم: غروب أو ليل
function theme() {
  const d = isDark();
  hemi.color.set(d ? 0x6e7bb8 : 0xffe2b8); hemi.groundColor.set(d ? 0x2a2a4a : 0xc9925a); hemi.intensity = d ? .7 : 1.1;
  sun.color.set(d ? 0xb8c6ff : 0xffd4a0); sun.intensity = d ? .8 : 2.2;
  groundM.color.set(d ? 0x3a3550 : 0xe7c48c); duneM.color.set(d ? 0x2e2c48 : 0xe9b978); roadM.color.set(d ? 0x4a4560 : 0xc4a57c);
}
new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);

// الحلقة
let visible = true; new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(host);
const clock = new THREE.Clock(); const tmp = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame); if (!visible) return; resize();
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  const sway = reduce ? 0 : Math.sin(t * .12) * .1, a = yaw + sway, nar = cam.aspect < 1.2, R = (nar ? 50 : 34) * zoom;
  cam.position.set(Math.sin(a) * R, (nar ? 19 : 12.5) * zoom, Math.cos(a) * R + 2); cam.lookAt(0, 1.2, -1);
  tickers.forEach(f => f(t)); fleetTicks.forEach(f => f(t)); aliTick(t, dt); abuTick(t); sockTick(t); emergTick(t); campTicks.forEach(f => f(t)); walkTick(fatS, fatPath, fat, fatLabel, fatWalk, fatWave, 1.75, 3.1, t, dt);
  { const all = drivers.concat(fleetDrivers), gap = ROAD_P / Math.max(all.length, 1); all.forEach((d, i) => { const [x, z, ang] = roadPoint(t * 2.4 + i * gap); d.m.position.set(x, 0, z); d.m.rotation.y = ang; }); }
  workers.forEach(w => { const dx = w.tx - w.x, dz = w.tz - w.z, dist = Math.hypot(dx, dz); if (dist < .2) rnd(w); else if (!moveToward(w, w.tx, w.tz, w.sp * dt * 1.4)) rnd(w); w.s.position.set(w.x, Math.abs(Math.sin(t * 8 + w.ph)) * .08, w.z); w.s.material.rotation = 0; w.s.scale.x = (dx < 0 ? -1 : 1) * .95; });
  renderer.render(scene, cam);
}

window.NOS3D = { update() { buildStages(N.stageOf(N.emp().length)); buildCrew(); buildCamp(); } };
theme(); resize(); window.NOS3D.update(); frame();
svg.style.visibility = 'hidden'; host.classList.add('is3d');
