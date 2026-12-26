// セル風の人物。骨格→胴・手足の筒を毎コマ作り直す（関節がなめらかに曲がり、伸び縮みできる）
import * as THREE from 'three';
import { clamp, mix, rng, trk, D2R } from './anim.js';
const V3 = THREE.Vector3, v = (x, y, z) => new V3(x, y, z);
export const LIGHT = { seed: { value: 0 }, line: { value: 1 } };
const ramp = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1); ramp.needsUpdate = true; ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...o });
const inkOf = (c) => { const h = {}; new THREE.Color(c).getHSL(h); return new THREE.Color().setHSL((h.h + (h.h > .22 && h.h < .6 ? .04 : h.h > .08 && h.h < .22 ? -.07 : -.02) + 1) % 1, clamp(h.s * .75 + .08, 0, .6), clamp(h.l * .3, .05, .17)); };
export const ink = (c, w = 1) => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { c: { value: inkOf(c) }, w: { value: w }, seed: LIGHT.seed, line: LIGHT.line }, // 線は面の色に合わせ、太さを揺らす
  vertexShader: 'uniform float w,seed,line; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); float k=.72+.38*sin(dot(position,vec3(17.,11.,23.))+seed*2.4)*sin(dot(position,vec3(-9.,21.,7.))+seed*1.7); m.xyz+=n*w*line*k*.0042*pow(max(-m.z,.3),.72); gl_Position=projectionMatrix*m; }',
  fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.); \n#include <colorspace_fragment>\n }' });
const SKIN = new Set(['#F2C39C', '#E6B088', '#EDBB92', '#DDA67E']); // 肌の影は暗くしすぎない
export function solid(geo, color, parent, w = 1, cast = true) { const g = new THREE.Group(), m = new THREE.Mesh(geo, toon(color, SKIN.has(color) ? { emissive: color, emissiveIntensity: .13 } : {})); m.castShadow = cast; m.receiveShadow = true; g.add(m); if (w) { const o = new THREE.Mesh(geo, ink(color, w)); g.add(o); } g.traverse((x) => (x.frustumCulled = false)); parent?.add(g); return g; }
class Loft { // 輪を並べた筒
  constructor(n, m, color, parent, w = 1) {
    this.n = n; this.m = m; const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n * m + 2) * 3), 3)); const ix = [];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; ix.push(a, b, a + m, b, b + m, a + m); }
    for (let j = 0; j < m; j++) { ix.push(n * m, (j + 1) % m, j, n * m + 1, (n - 1) * m + j, (n - 1) * m + (j + 1) % m); }
    g.setIndex(ix); this.obj = solid(g, color, parent, w);
  }
  set(rings, c0, c1) {
    const p = this.geo.attributes.position.array, { n, m } = this;
    rings.forEach((r, i) => { for (let j = 0; j < m; j++) { const a = j / m * 6.28319, c = Math.cos(a) * r.a, s = Math.sin(a) * r.b, k = (i * m + j) * 3; p[k] = r.p.x + r.x.x * c + r.z.x * s; p[k + 1] = r.p.y + r.x.y * c + r.z.y * s; p[k + 2] = r.p.z + r.x.z * c + r.z.z * s; } });
    (c0 || rings[0].p).toArray(p, n * m * 3); (c1 || rings[n - 1].p).toArray(p, n * m * 3 + 3); this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
// 点の列と太さから筒を作る（ref は断面の向き）
function tube(L, pts, rad, ref, flat = 1, cap = .6) {
  const n = pts.length, R = pts.map((p, i) => { const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), x = new V3().crossVectors(t, ref); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const z = new V3().crossVectors(x, t).normalize(); return { p, x: z, z: x, a: rad[i], b: rad[i] * flat, t }; });
  L.set(R, pts[0].clone().addScaledVector(R[0].t, -rad[0] * cap), pts[n - 1].clone().addScaledVector(R[n - 1].t, rad[n - 1] * cap));
}
const ik = (a, c, l1, l2, pole) => { const d = c.clone().sub(a), L = Math.max(d.length(), .001), dir = d.clone().divideScalar(L); if (L >= (l1 + l2) * .999) return a.clone().addScaledVector(d, l1 / (l1 + l2)); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), q = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(); return a.clone().addScaledVector(dir, x).addScaledVector(q, h); };
const limb = (a, k, c, u) => { const l = u < .5 ? a.clone().lerp(k, u * 2) : k.clone().lerp(c, u * 2 - 1), ctl = k.clone().addScaledVector(a.clone().add(c).multiplyScalar(.5).sub(k), -.3), b = a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(ctl, 2 * u * (1 - u)).addScaledVector(c, u * u); return l.lerp(b, .5); };
const U = (n, a = 0, b = 1) => Array.from({ length: n }, (_, i) => mix(a, b, i / (n - 1)));
const headPt = (az, el, k = 1) => { const y = Math.sin(el), c = Math.cos(el), f = Math.cos(az), low = Math.max(0, -y); return v(Math.sin(az) * c * .186 * (1 - .2 * low ** 1.4), y * .185 - .012 * low, f * c * (f > 0 ? .172 : .185) + low * .018).multiplyScalar(k); };
function grid(nu, nv, fn, close) { const p = [], uv = [], ix = []; for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const q = fn(j / nu, i / nv); p.push(q.x, q.y, q.z); uv.push(.5 + q.x / .4, .5 + q.y / .4); } for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j; ix.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); if (close) { const n = g.attributes.normal, w = nu + 1; for (let i = 0; i <= nv; i++) { const a = i * w, b = a + nu, q = v(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, q.x, q.y, q.z); n.setXYZ(b, q.x, q.y, q.z); } } return g; }
export const KID = { hip: .068, legU: .235, legL: .245, ank: .055, torso: .30, sh: .125, arm: .30, head: 1, r: 1 };
export const ADULT = { hip: .092, legU: .40, legL: .41, ank: .065, torso: .47, sh: .205, arm: .52, head: .93, r: 1.38, pants: true, cap: true };
export class Person {
  constructor(d, scene) {
    this.d = d = { ...(d.adult ? ADULT : KID), ...d }; const g = this.g = new THREE.Group(); scene.add(g); const L = (n, m, c, w) => new Loft(n, m, c, g, w);
    this.neck = L(4, 14, d.skin, .7); this.thigh = [0, 1].map(() => L(9, 14, d.pants ? d.shorts : d.skin)); this.arm = [0, 1].map(() => L(11, 12, d.skin));
    this.shirt = L(11, 24, d.shirt); this.sleeve = [0, 1].map(() => L(6, 14, d.shirt)); if (!d.pants) this.sock = [0, 1].map(() => L(6, 14, d.sock));
    this.short = [0, 1].map(() => L(6, 16, d.shorts)); this.pelv = L(5, 20, d.shorts, .6); this.shoe = [0, 1].map(() => L(8, 14, d.shoe)); this.hand = [0, 1].map(() => { const h = new THREE.Group(); g.add(h); solid(new THREE.SphereGeometry(1, 16, 12).scale(.04 * d.r, .05 * d.r, .03 * d.r).translate(0, -.03 * d.r, 0), d.skin, h, .8); const th = solid(new THREE.SphereGeometry(1, 10, 8).scale(.014 * d.r, .028 * d.r, .015 * d.r), d.skin, h, .7); th.position.set(0, -.022 * d.r, .035 * d.r); th.rotation.x = -.6; h.th = th; return h; });
    const H = this.head = new THREE.Group(); g.add(H); solid(grid(36, 24, (a, b) => headPt((a - .5) * 6.28319, (b - .5) * 3.14159), true), d.skin, H);
    [1, -1].forEach((s) => { const e = solid(new THREE.SphereGeometry(1, 14, 10).scale(.018, .04, .03), d.skin, H, .8); e.position.set(s * .186, -.022, -.008); e.rotation.y = s * .35; });
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 512; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const face = new THREE.Mesh(grid(24, 20, (a, b) => headPt((a - .5) * 2.9, mix(-1.25, .95, b), 1.012)), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); face.frustumCulled = false; H.add(face);
    this.buildHair(d); if (d.num) this.number(d); this.lastFace = '';
  }
  number(d) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#FFF8EC'; x.font = '900 104px ZenMaru'; x.textAlign = 'center'; x.fillText(d.num, 64, 102); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.num = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15, 6, 1), toon('#fff', { map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -3 })); this.num.receiveShadow = true; this.num.frustumCulled = false; const p = this.num.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getX(i) / .15) ** 2) * .07); this.num.geometry.computeVertexNormals(); this.g.add(this.num); }
  buildHair(d) {
    const R = rng(d.seed * 31), h = this.hair = new THREE.Group(); this.head.add(h); this.tufts = []; const st = d.hairStyle, line = (az) => { const f = Math.cos(az); return f > 0 ? mix(-.05, st === 'short' ? .72 : .5, Math.min(1, f * 1.7)) : mix(-.05, -.62, Math.min(1, -f * 1.6)); };
    if (!d.cap || true) solid(grid(40, 16, (a, b) => { const az = (.5 - a) * 6.28319, k = Math.min(1, b / .93), el = mix(1.5708, line(az), k); return headPt(az, el, b > .93 ? .97 : 1.075 + .03 * Math.sin(k * 3.1)); }, true), d.hair, h);
    const tuft = (az, el, to, len, w) => { const b = headPt(az, el, el > .5 && w > .06 ? .98 : 1.05), L = new Loft(7, 10, d.hair, h, .85), dir = to.clone().normalize(), out = b.clone().normalize(), pts = U(7).map((u) => b.clone().multiplyScalar(1 - .0 * u).addScaledVector(dir, len * u).addScaledVector(out, .035 * Math.sin(u * 2.6))); pts.forEach((p) => p.sub(b)); tube(L, pts, U(7).map((u) => w * (1 - u) ** .7 * (.75 + .6 * Math.sin(u * 2.2)) + .001), out, .42, .1); L.obj.position.copy(b); L.obj.k = .7 + R() * .8; this.tufts.push(L.obj); };
    if (d.cap) { const c = this.capG = new THREE.Group(); this.head.add(c); solid(grid(36, 10, (a, b) => { const az = (.5 - a) * 6.28319, k = Math.min(1, b / .9); return headPt(az, mix(1.5708, .34 - .1 * Math.max(0, -Math.cos(az)), k), b > .9 ? 1.0 : 1.14 + .03 * Math.sin(k * 3)); }, true), d.cap === true ? '#2B4A6B' : d.cap, c); const br = solid(grid(20, 6, (a, b) => { const q = (a - .5) * 2.3, r = .19 + .115 * Math.cos(q * .75) * b; return v(Math.sin(q) * r * .98, .072 - .05 * b * b - .03 * Math.abs(Math.sin(q)) * b, Math.cos(q) * r); }), '#23405F', c); br.children[0].material.side = THREE.DoubleSide; br.children[0].castShadow = false; return; }
    const N = { spiky: 9, bowl: 9, swept: 8, short: 0 }[st];
    for (let i = 0; i < N; i++) { const u = i / (N - 1) - .5, az = u * 2.5 + (R() - .5) * .1; if (st === 'spiky') tuft(az, .72, v(u * .7 + .12, -.75, .22), .105 + R() * .035, .036); if (st === 'bowl') tuft(az, .72, v(u * .25, -1, .18), .125 + R() * .02, .036); if (st === 'swept') tuft(az, .78, v(.75, -.55, .25), .13 + R() * .03, .036); }
    if (st === 'spiky') for (let i = 0; i < 11; i++) { const az = i / 11 * 6.28 + R() * .3, el = .55 + R() * .5; tuft(az + .3, el, headPt(az, el).normalize().add(v((R() - .5) * .5, .15, -.45)), .075 + R() * .045, .066); }
    if (st === 'swept') for (let i = 0; i < 6; i++) { const az = 2.2 + i / 5 * 1.9; tuft(az, .1 + R() * .4, headPt(az, .2).normalize().add(v(.2, -.6, 0)), .1, .045); }
    for (let i = 0; i < 8; i++) { const az = 2.55 + i / 7 * 1.18 + (R() - .5) * .1; tuft(az, -.4 - R() * .1, headPt(az, -.4).normalize().multiplyScalar(-.1).add(v((R() - .5) * .3, -1, 0)), .045 + R() * .02, .027); }
    if (st === 'bowl') tuft(2.6, 1.2, v(.35, .6, -.6), .06, .026); // ねぐせ
  }
  face(e) { // 表情は手描き風に毎回描く
    const { gx = 0, gy = 0, open = 1, brow = 0, mouth = 'line', sweat = 0, blush = 0, wide = 0 } = e, key = [gx.toFixed(2), gy.toFixed(2), open.toFixed(2), brow.toFixed(2), mouth, sweat.toFixed(2), wide].join(); if (key === this.lastFace) return; this.lastFace = key;
    const x = this.cv.getContext('2d'), inkc = '#33201E'; x.clearRect(0, 0, 512, 512); x.lineCap = x.lineJoin = 'round'; const ad = this.d.adult;
    x.fillStyle = 'rgba(232,104,80,.30)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(256 + s * 128, 330, 30, 16, 0, 0, 7); x.fill(); }
    for (const s of [-1, 1]) {
      const cx = 256 + s * 82, cy = 268, rx = ad ? 25 : 31, ry = (ad ? 32 : 45) * (1 + .18 * wide), o = open; x.save();
      if (o > .12) { x.beginPath(); x.ellipse(cx, cy + ry * (1 - o) * .5, rx, ry * o, 0, 0, 7); x.fillStyle = '#FFFDF7'; x.fill(); x.save(); x.clip(); const ix = cx + gx * rx * .62, iy = cy + gy * ry * .5, ir = (ad ? 16 : 21) * (1 - .22 * wide); x.fillStyle = this.d.iris || '#5A3426'; x.beginPath(); x.ellipse(ix, iy, ir, ir * 1.28, 0, 0, 7); x.fill(); x.fillStyle = '#24130F'; x.beginPath(); x.ellipse(ix, iy - 2, ir * .6, ir * .85, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(ix - ir * .32, iy - ir * .55, ir * .32, ir * .36, 0, 0, 7); x.fill(); x.restore();
        x.strokeStyle = inkc; x.lineWidth = 11; x.beginPath(); x.ellipse(cx, cy + ry * (1 - o) * .5, rx + 2, ry * o + 2, 0, Math.PI * 1.03, Math.PI * 1.97); x.stroke(); x.lineWidth = 4; x.beginPath(); x.ellipse(cx, cy + ry * (1 - o) * .5, rx, ry * o, 0, .5, 2.64); x.stroke();
      } else { x.strokeStyle = inkc; x.lineWidth = 11; x.beginPath(); if (mouth === 'grin' || mouth === 'smile') x.arc(cx, cy + 26, 32, Math.PI * 1.16, Math.PI * 1.84); else { x.moveTo(cx - 30, cy + 14); x.quadraticCurveTo(cx, cy + 28, cx + 30, cy + 14); } x.stroke(); }
      x.restore(); x.strokeStyle = this.d.adult ? '#2E211E' : this.d.browC || inkc; x.lineWidth = ad ? 15 : 11; const by = cy - ry - 24 - brow * 16; x.beginPath(); x.moveTo(cx - s * 26, by + (brow < 0 ? -brow * 20 : 3)); x.quadraticCurveTo(cx, by - 9, cx + s * 30, by + (brow < 0 ? -4 : 6)); x.stroke();
    }
    x.strokeStyle = 'rgba(120,60,45,.75)'; x.lineWidth = 6; x.beginPath(); x.moveTo(259, 308); x.quadraticCurveTo(267, 318, 256, 321); x.stroke();
    const mx = 256, my = 376; x.strokeStyle = inkc; x.lineWidth = 9; x.fillStyle = '#8E2F2B'; const P = (f) => { x.beginPath(); f(); }, tongue = (y, r) => { x.save(); x.clip(); x.fillStyle = '#E8796B'; x.beginPath(); x.ellipse(mx, y, r, r * .6, 0, 0, 7); x.fill(); x.restore(); };
    if (mouth === 'line') { P(() => { x.moveTo(mx - 22, my); x.quadraticCurveTo(mx, my + 4, mx + 22, my - 1); }); x.stroke(); }
    if (mouth === 'smile') { P(() => { x.moveTo(mx - 34, my - 6); x.quadraticCurveTo(mx, my + 20, mx + 34, my - 8); }); x.stroke(); }
    if (mouth === 'wavy') { P(() => { x.moveTo(mx - 32, my); x.bezierCurveTo(mx - 16, my - 14, mx - 8, my + 14, mx + 6, my); x.bezierCurveTo(mx + 14, my - 10, mx + 22, my + 6, mx + 32, my - 3); }); x.stroke(); }
    if (mouth === 'o') { P(() => x.ellipse(mx, my + 2, 13, 17, 0, 0, 7)); x.fill(); x.lineWidth = 7; x.stroke(); }
    if (mouth === 'half') { P(() => x.ellipse(mx, my, 24, 12, 0, 0, 7)); x.fill(); x.lineWidth = 7; x.stroke(); }
    if (mouth === 'open') { P(() => { x.moveTo(mx - 34, my - 12); x.quadraticCurveTo(mx, my - 18, mx + 34, my - 12); x.quadraticCurveTo(mx + 26, my + 40, mx, my + 40); x.quadraticCurveTo(mx - 26, my + 40, mx - 34, my - 12); }); x.fill(); x.stroke(); tongue(my + 38, 26); }
    if (mouth === 'grin') { P(() => { x.moveTo(mx - 46, my - 14); x.quadraticCurveTo(mx, my - 4, mx + 46, my - 14); x.quadraticCurveTo(mx + 30, my + 34, mx, my + 34); x.quadraticCurveTo(mx - 30, my + 34, mx - 46, my - 14); }); x.fillStyle = '#FFFDF7'; x.fill(); x.stroke(); }
    if (sweat > 0) { const y = 170 + sweat * 60; x.fillStyle = '#9ED8EE'; x.strokeStyle = '#3E7C99'; x.lineWidth = 5; P(() => { x.moveTo(400, y - 30); x.bezierCurveTo(424, y + 6, 416, y + 24, 400, y + 24); x.bezierCurveTo(384, y + 24, 376, y + 6, 400, y - 30); }); x.fill(); x.stroke(); }
    this.tex.needsUpdate = true;
  }
  pose(o, extra = {}) {
    const d = this.d, r = d.r, sq = clamp(o.sq, .7, 1.35), wd = 1 / Math.sqrt(sq), Y = o.yaw, fw = v(Math.sin(Y), 0, Math.cos(Y)), lf = v(Math.cos(Y), 0, -Math.sin(Y)), up = v(0, 1, 0), stand = d.legU + d.legL + d.ank - .012;
    const pel = v(o.x, Math.max(stand * .3, stand - o.crouch * stand + o.bob + o.lift), o.z).addScaledVector(fw, -o.lean * d.torso * .22 - o.crouch * d.torso * .5);
    const upT = up.clone().addScaledVector(fw, Math.tan(clamp(o.lean, -.9, 1.1))).addScaledVector(lf, Math.tan(clamp(o.side, -.7, .7))).normalize(), tl = d.torso * sq, bend = fw.clone().multiplyScalar(-.05 * r * clamp(o.lean * 1.4 + o.crouch * .6, -1, 1));
    const spine = (u) => pel.clone().addScaledVector(up, tl * u * (1 - u) * .5).addScaledVector(upT, tl * u - tl * u * (1 - u) * .5).addScaledVector(bend, Math.sin(u * 3.14));
    const cy = Y + o.twist, cl = v(Math.cos(cy), 0, -Math.sin(cy)); cl.addScaledVector(upT, -cl.dot(upT)).normalize(); const cf = new V3().crossVectors(cl, upT).normalize(), neck = spine(1);
    // 胴
    const prof = [[-.22, .15, .124], [-.19, .155, .128], [-.02, .134, .106], [.2, .112, .088], [.42, .113, .086], [.62, .122, .087], [.78, .13, .085], [.88, .136, .078], [.95, .114, .068], [1.0, .07, .056], [1.03, .05, .046]], ringAt = ([u, a, b]) => { const k = clamp(u), x = lf.clone().lerp(cl, k).normalize(), z = fw.clone().lerp(cf, k).normalize(), p = spine(u), h = Math.max(0, .35 - u) / .5; p.addScaledVector(lf, o.hem[0] * h * r).addScaledVector(fw, o.hem[1] * h * r); const A = d.adult ? .118 * r * (a / .125) * (u > .5 ? 1.12 : 1) : a; return { p, x, z: z.negate(), a: A * wd, b: b * r * wd * (d.adult ? .92 : 1) }; };
    const rs = prof.map(ringAt); this.shirt.set(rs, rs[0].p.clone().addScaledVector(up, .03), neck); if (this.num) { const q = spine(.52).addScaledVector(cf, -.094 * wd); this.num.position.copy(q); this.num.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(cl.clone().negate(), upT, cf.clone().negate())); }
    // 頭
    const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.headPitch, o.headYaw, o.headRoll, 'YXZ')), tilt = new THREE.Quaternion().setFromUnitVectors(up, up.clone().lerp(upT, .45).normalize()), base = new THREE.Quaternion().setFromAxisAngle(up, Y + o.twist * .5), hs = d.head * (d.adult ? 1.0 : 1.0), top = neck.clone().addScaledVector(upT, .012 * r);
    this.head.quaternion.copy(tilt).multiply(base).multiply(hq); const hUp = v(0, 1, 0).applyQuaternion(this.head.quaternion), hc = top.clone().addScaledVector(hUp, .175 * hs + (d.adult ? .035 : 0)); hc.addScaledVector(v(0, 0, 1).applyQuaternion(this.head.quaternion), .018 + clamp(o.headPitch, -.5, .7) * .05);
    this.head.position.copy(hc); const sm = clamp(Math.abs(o.vHead) * .012, 0, .16); this.head.scale.set(hs * wd * (1 + sm), hs * (1 + (sq - 1) * .7) * (1 - sm * .35), hs * wd * (1 + sm)); // 速い首ふりは横に伸ばす
    tube(this.neck, U(4).map((u) => neck.clone().addScaledVector(upT, -.03 * r).lerp(hc, u * .55)), [.05, .046, .044, .044].map((x) => x * r * .92), fw);
    this.tufts.forEach((q) => { q.rotation.set(clamp(o.hair[1] + o.hair[2], -.5, .5) * q.k, 0, clamp(o.hair[0], -.5, .5) * q.k); }); if (this.capG) this.capG.position.y = clamp(o.hair[2] * .1, 0, .03);
    // 脚
    const poleYaw = (f) => { const a = Y + Math.atan2(Math.sin(f[3] - Y), Math.cos(f[3] - Y)) * .6; return v(Math.sin(a), .12, Math.cos(a)); }; const pr = [[-.38, .05, .05], [-.24, .098, .08], [0, .113, .088], [.12, .112, .09], [.2, .1, .08]].map(ringAt); this.pelv.set(pr);
    o.feet.forEach((f, i) => {
      const s = i ? -1 : 1, hip = pel.clone().addScaledVector(lf, s * d.hip).addScaledVector(up, -.015), fd = v(Math.sin(f[3]) * Math.cos(f[4]), -Math.sin(f[4]), Math.cos(f[3]) * Math.cos(f[4])), fu = v(Math.sin(f[3]) * Math.sin(f[4]), Math.cos(f[4]), Math.cos(f[3]) * Math.sin(f[4])); let toe = v(f[0], Math.max(0, f[1]), f[2]).addScaledVector(v(Math.sin(f[3]), 0, Math.cos(f[3])), .055 * r); const ank = toe.clone().addScaledVector(fd, -.055 * r).addScaledVector(fu, d.ank);
      const mx = (d.legU + d.legL) * 1.05, dd = ank.clone().sub(hip); if (dd.length() > mx) { const ex = dd.clone().multiplyScalar(1 - mx / dd.length()); ank.sub(ex); toe.sub(ex); }
      const kn = ik(hip, ank, d.legU, d.legL, poleYaw(f)), at = (u) => limb(hip, kn, ank, u);
      const rr = d.pants ? (u) => mix(.058, .062, u) * r + .022 * r * Math.sin(Math.min(1, u * 2.2) * 1.57) * (1 - u * .8) : (u) => (u < .5 ? mix(.068, .05, u * 2) : mix(.05, .036, (u - .5) * 2) + .009 * Math.sin((u - .5) * 6.28)); const lo = d.pants ? 0 : .2; tube(this.thigh[i], U(9, lo).map(at), U(9, lo).map(rr), fw); const sr = U(6, 0, .46);
      if (!d.pants) { tube(this.short[i], sr.map(at), sr.map((u) => mix(.036, .092, Math.min(1, u / .34) ** .8)), fw, 1, .1); tube(this.sock[i], U(6, .6, 1).map(at), [.058, .056, .056, .051, .046, .045], fw, 1, .15); } else this.short[i].obj.visible = false;
      const x = new V3().crossVectors(fu, fd).normalize(), S = [[-.062, .022, .03], [-.05, .036, .045], [-.02, .042, .05], [.01, .043, .046], [.045, .046, .037], [.08, .044, .03], [.105, .034, .023], [.118, .016, .013]]; this.shoe[i].set(S.map(([z, a, b]) => ({ p: ank.clone().addScaledVector(fu, -d.ank + b * r).addScaledVector(fd, z * r), x: x.clone(), z: fu.clone(), a: a * r, b: b * r })));
    });
    // 腕
    o.hands.forEach((h, i) => {
      const s = i ? -1 : 1, sh = spine(.86).addScaledVector(cl, s * d.sh * wd), W = (q) => cl.clone().multiplyScalar(q[0]).addScaledVector(upT, q[1]).addScaledVector(cf, q[2]), tgt = sh.clone().add(W(h)), l = d.arm / 2, dd = tgt.clone().sub(sh); if (dd.length() > d.arm * 1.12) tgt.copy(sh).addScaledVector(dd.normalize(), d.arm * 1.12);
      const pole = W([s * (h[1] > .05 ? .9 : .55), h[1] > .05 ? -.1 : -.25, -.8]), el = ik(sh, tgt, l, l, pole), at = (u) => limb(sh, el, tgt, u); tube(this.arm[i], U(11, .22).map(at), U(11, .22).map((u) => mix(.039, .029, u) * r), cf); const q = U(6, -.02, d.adult ? .46 : .44).map(at); q[0] = sh.clone().addScaledVector(cl, -s * .03 * r); tube(this.sleeve[i], q, [.036, .054, .061, .061, .063, .066].map((x) => x * r * (d.adult ? .92 : .95)), cf, 1, .1);
      const dir = tgt.clone().sub(at(.8)).normalize(), H = this.hand[i], y = dir.clone().negate(), z0 = cf.clone().addScaledVector(up, h[1] > .1 ? 0 : 0); z0.addScaledVector(y, -z0.dot(y)).normalize(); const x = new V3().crossVectors(y, z0); H.position.copy(tgt); H.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z0));
    });
  }
}
