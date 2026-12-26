import * as THREE from 'three';
import { CLIPS, ClipId, V, ballAt, clamp, faceAt, feetAt, mix, posAt, velAt } from './motion';

// 17本目の3D世界：照明のついた夕暮れの校庭。「見えている所だけ明るい」は2つの光の玉（uS1, uS2）で決める
export const COL = { atk: '#FFB91F', def: '#5A45D8', mint: '#5CFFCF', red: '#FF4D3D', white: '#FFF6E6' };
const U = { uDark: { value: 0 }, uGhost: { value: 0.1 }, uS1: { value: new THREE.Vector4(0, 0, 0, 1) }, uS2: { value: new THREE.Vector4(0, 0, 0, 0.001) } };
const patch = <M extends THREE.Material>(m: M, extra?: (s: any) => void): M => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; uniform float uDark, uGhost; uniform vec4 uS1, uS2;
      float ball1(vec4 q){ return 1.0 - smoothstep(0.62, 1.0, distance(vWp, q.xyz) / max(q.w, 1e-3)); }
      float seen(){ return max(ball1(uS1), ball1(uS2)); }`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      { float v = seen(); vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); vec3 dk = vec3(0.05, 0.09, 0.2) * uGhost * (l * 5.0 + 0.12); gl_FragColor.rgb = mix(c, mix(dk, c * 1.12, v), uDark); }`);
    extra?.(s);
  };
  m.customProgramCacheKey = () => (extra ? extra.toString() : 'base'); // 差し込みの違うシェーダが使い回されないように
  return m;
};
const std = (c: string, r = 0.75) => patch(new THREE.MeshStandardMaterial({ color: c, roughness: r }));
const glow = (c: string) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); return m; };

// 校庭の1対1コート（8m×12m）。土の外側と、芝の内側
const ground = () => patch(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), (s) => {
  s.fragmentShader = s.fragmentShader.replace('float ball1(vec4 q){', `
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    float ln(float d, float w0){ float w = fwidth(d); return 1.0 - smoothstep(w0, w0 + w * 1.2, abs(d)); }
    float ball1(vec4 q){`).replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 p = vWp.xz; vec2 q = abs(p); bool inn = q.x < 4.0 && q.y < 6.0;
      float st = smoothstep(-0.04, 0.04, sin(p.y * 2.0944));
      vec3 g = mix(vec3(0.05, 0.21, 0.13), vec3(0.075, 0.275, 0.165), st); if (!inn) g = vec3(0.045, 0.165, 0.115);
      g *= 0.8 + 0.2 * vn(p * 1.1) + 0.2 * vn(p * 15.0) + 0.16 * h21(floor(p * 70.0));
      float side = ln(max(q.x - 4.0, q.y - 6.0), 0.045); float goal = q.x < 4.0 ? ln(q.y - 6.0, 0.075) : 0.0;
      vec3 lc = vec3(0.92, 0.92, 0.88); diffuseColor.rgb = mix(mix(g, lc, side * 0.85), p.y < 0.0 ? vec3(1.0, 0.74, 0.16) : vec3(0.62, 0.54, 1.0), goal); }`);
});

const cap = (r: number, l: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m); o.castShadow = true; return o; };
const TH = 0.37, SH = 0.4; // もも・すねの長さ
type Leg = { th: THREE.Group; sh: THREE.Group; ft: THREE.Group };
type Fig = { g: THREE.Group; body: THREE.Group; head: THREE.Group; eyes: THREE.Group[]; brows: THREE.Mesh[]; mouth: THREE.Mesh; legs: Leg[]; arms: THREE.Group[]; k: number };
const figure = (shirt: string, hair: string, skin: string, shoe: string, k = 1): Fig => {
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const mS = std(shirt, 0.6), mH = std(hair, 0.9), mK = std(skin, 0.65), mP = std('#191b26', 0.8), mE = std('#120e0c', 0.25), mW = std('#ffffff', 0.35), mB = std(shoe, 0.45), mM = std('#7a2a22', 0.7), mSo = std(COL.white, 0.7);
  const t = cap(0.21, 0.36, mS); t.position.y = 0.36; t.scale.set(1.08, 1, 0.82); body.add(t);
  const p = cap(0.19, 0.1, mP); p.position.y = 0.05; p.scale.set(1.1, 1, 0.88); body.add(p);
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 14), mK); n.position.y = 0.68; body.add(n);
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 24), mK); s.castShadow = true; head.add(s);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.271, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), mH); h.rotation.x = -0.46; h.position.y = 0.014; h.castShadow = true; head.add(h);
  const eyes: THREE.Group[] = [], brows: THREE.Mesh[] = [];
  [-1, 1].forEach((q) => {
    const e = new THREE.Group(); const w = new THREE.Mesh(new THREE.SphereGeometry(0.056, 18, 14), mW); w.scale.set(0.82, 1.1, 0.45); e.add(w);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), mE); pu.position.z = 0.02; pu.scale.set(0.95, 1.15, 0.45); e.add(pu); e.position.set(0.09 * q, 0.0, 0.222); e.rotation.y = 0.36 * q; head.add(e); eyes.push(e);
    const b = cap(0.011, 0.06, mH); b.position.set(0.092 * q, 0.092, 0.228); b.rotation.z = Math.PI / 2; head.add(b); brows.push(b);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), mK); ear.position.set(0.245 * q, -0.02, 0); head.add(ear);
  });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), mM); mouth.position.set(0, -0.112, 0.216); mouth.scale.set(0.75, 0.12, 0.3); head.add(mouth);
  head.position.y = 0.93; body.add(head); g.add(body);
  const legs = [0, 1].map((): Leg => {
    const th = new THREE.Group(), sh = new THREE.Group(), ft = new THREE.Group();
    const a = cap(0.088, TH - 0.08, mK); a.position.y = -TH / 2; th.add(a); const sho = cap(0.122, 0.12, mP); sho.position.y = -0.1; th.add(sho);
    const b = cap(0.076, SH - 0.1, mSo); b.position.y = -SH / 2 - 0.02; sh.add(b); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.084, 14, 12), mK); sh.add(kn);
    const f = cap(0.078, 0.15, mB); f.rotation.x = Math.PI / 2; f.position.set(0, 0.0, 0.055); ft.add(f); const so = cap(0.08, 0.15, mW); so.rotation.x = Math.PI / 2; so.scale.set(1, 1, 0.3); so.position.set(0, -0.06, 0.055); ft.add(so);
    g.add(th, sh, ft); return { th, sh, ft };
  });
  const arms = [-1, 1].map((q) => { const l = new THREE.Group(); l.position.set(0.255 * q, 0.56, 0); const a = cap(0.07, 0.12, mS); a.position.y = -0.07; l.add(a); const b = cap(0.054, 0.32, mK); b.position.y = -0.27; l.add(b); body.add(l); return l; });
  return { g, body, head, eyes, brows, mouth, legs, arms, k };
};
const UP = new THREE.Vector3(0, 1, 0);
const bone = (o: THREE.Group, from: THREE.Vector3, to: THREE.Vector3) => { o.position.copy(from); o.quaternion.setFromUnitVectors(UP, from.clone().sub(to).normalize()); };

export type Face = { look?: number; mouth?: number; brow?: number }; // look: 目の上下（-1=足元のボール … 0=正面）
export type State = {
  clip: ClipId; ct: number; cam: THREE.PerspectiveCamera; now: number; dark: number; ghost?: number; s1?: [number, number, number, number]; s2?: [number, number, number, number];
  hideA?: boolean; hideD?: boolean; coachX?: number; faceA?: Face; faceD?: Face; headA?: number; yawA?: number; door?: number; open?: number; side?: 1 | -1; path?: number; shock?: number; foot?: number; coach?: number; coachTalk?: number; mega?: number; kidsUp?: number; lineA?: number; lineD?: number;
};
const DOOR = { w: 1.5, h: 1.95 };
export const doorAt = (clip: ClipId, side: number): V => { const s = CLIPS[clip].steps, e = s[s.length - 1]; const z = posAt(CLIPS[clip], 1, e[1])[1]; return [side * 1.2, z]; };
export class World {
  r: THREE.WebGLRenderer; sc = new THREE.Scene(); figs: Fig[]; coach: Fig; kids: Fig[]; ball = new THREE.Group(); sun: THREE.DirectionalLight; sky: THREE.Mesh; lamps: THREE.Mesh[] = [];
  door = new THREE.Group(); posts: THREE.Mesh[]; panels: THREE.Mesh[]; pane: THREE.Mesh; way: THREE.Mesh; shock: THREE.Mesh[]; footG: THREE.Mesh; lines: THREE.Mesh[];
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); this.r.setSize(1080, 1920, false);
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.2; const sc = this.sc;
    const G = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), ground()); G.rotation.x = -Math.PI / 2; G.receiveShadow = true; sc.add(G);
    sc.add(new THREE.HemisphereLight('#8fa6ff', '#2c3a3a', 1.15));
    this.sun = new THREE.DirectionalLight('#fff3da', 3.7); this.sun.position.set(-8, 13, 7); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.radius = 4; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02;
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 11, bottom: -11, near: 1, far: 34 }); sc.add(this.sun);
    const rim = new THREE.DirectionalLight('#ff9a6b', 1.5); rim.position.set(9, 5, -14); sc.add(rim);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uDark: U.uDark }, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 p; uniform float uDark; float h(vec2 q){ return fract(sin(dot(q, vec2(12.98,78.23)))*43758.5); } void main(){ float y = clamp(p.y,0.0,1.0); vec3 g = mix(vec3(0.95,0.38,0.22), vec3(0.30,0.13,0.36), smoothstep(0.0,0.2,y)); g = mix(g, vec3(0.018,0.03,0.12), smoothstep(0.12,0.6,y));
        vec2 q = vec2(atan(p.x,p.z)*60.0, p.y*70.0); vec2 c = floor(q); float s = step(0.975,h(c))*smoothstep(0.22,0.0,length(fract(q)-0.5))*smoothstep(0.25,0.6,y); g += s*0.7;
        gl_FragColor = vec4(mix(g, vec3(0.002,0.004,0.012), uDark),1.0);
#include <colorspace_fragment>
 }` })); sc.add(this.sky);
    // 校舎（窓あかり）・木・照明塔
    const wall = patch(new THREE.MeshStandardMaterial({ color: '#3a3f63', roughness: 1 }), (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 q = vec2(vWp.x + vWp.z, vWp.y) / vec2(2.1, 2.3); vec2 f = fract(q), c = floor(q); float w = step(0.18,f.x)*step(f.x,0.82)*step(0.3,f.y)*step(f.y,0.78); float on = step(0.45, fract(sin(dot(c, vec2(12.98,78.23)))*43758.5)); totalEmissiveRadiance += w * mix(vec3(0.02,0.03,0.07), vec3(1.0,0.72,0.34)*0.75, on); }`); });
    [[-10, -36, 26, 9.4], [15, -39, 20, 7], [0, 38, 34, 9.4]].forEach(([x, z, w, h]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 5), wall); b.position.set(x, h / 2, z); sc.add(b); });
    const tm = [std('#1d4a40', 1), std('#25523f', 1), std('#173d3a', 1)];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2 + Math.sin(i * 7) * 0.06, R = 25 + 3 * Math.sin(i * 12.9), h = 1.7 + 1.5 * Math.abs(Math.sin(i * 4.7)); const o = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), tm[i % 3]); o.scale.set(h * 0.95, h, h * 0.95); o.position.set(Math.cos(a) * R, h * 0.6, Math.sin(a) * R); sc.add(o); }
    const pole = std('#8a90a8', 0.5); [[-10, -17], [10, -17], [-11, 15], [11, 15]].forEach(([x, z]) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 10.5, 10), pole); o.position.set(x, 5.25, z); sc.add(o);
      for (let j = 0; j < 6; j++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, toneMapped: false })); l.position.set(x + (j % 3 - 1) * 0.8, 10.3 + Math.floor(j / 3) * 0.8, z); l.lookAt(0, 1, 0); sc.add(l); this.lamps.push(l);
        } const gl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { o: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 u; uniform float o; void main(){ float d = length(u-0.5)*2.0; gl_FragColor = vec4(vec3(1.0,0.9,0.7)*pow(max(0.0,1.0-d),2.6)*0.55*o,1.0); }' })); gl.position.set(x, 10.7, z); gl.lookAt(0, 2, 0); sc.add(gl); this.lamps.push(gl); });
    const cone = std('#ff7a3a', 0.55); [[-4, -6], [4, -6], [-4, 6], [4, 6]].forEach(([x, z]) => { const o = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.42, 20), cone); o.position.set(x, 0.21, z); o.castShadow = true; sc.add(o); });
    this.figs = [figure(COL.atk, '#2a1a12', '#f0b88c', '#ff5a3a'), figure(COL.def, '#15110f', '#e8ab7c', '#5CFFCF')]; this.coach = figure('#e9edf7', '#2b2622', '#e6ac80', '#20232f', 1.3);
    this.kids = [[COL.def, '#4a2a16', '#f4c49c'], [COL.atk, '#1a1412', '#e3a273'], [COL.def, '#2e1d14', '#efb68a']].map(([a, b, c]) => figure(a, b, c, '#e9edf7', 0.97)); [...this.figs, this.coach, ...this.kids].forEach((f) => { f.g.scale.setScalar(f.k); sc.add(f.g); });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 20), std('#ffffff', 0.35)); b.castShadow = true; this.ball.add(b);
    const ico = new THREE.IcosahedronGeometry(0.15, 0).getAttribute('position'), seen = new Set<string>(); for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i), k = v.toArray().map((x) => x.toFixed(2)).join(); if (seen.has(k)) continue; seen.add(k); const d = new THREE.Mesh(new THREE.CircleGeometry(0.052, 5), std('#1a1a22', 0.5)); d.position.copy(v).multiplyScalar(1.004); d.lookAt(v.clone().multiplyScalar(2)); this.ball.add(d); } sc.add(this.ball);
    // 光の扉：枠・左右の引き戸・中の光
    const mk = (w: number, h: number, c = '#fff') => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(c)); this.door.add(o); return o; };
    const tube = (l: number, x: number, y: number, rz = 0) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, l, 6, 12), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, toneMapped: false })); o.position.set(x, y, 0); o.rotation.z = rz; this.door.add(o); return o; };
    this.posts = [tube(DOOR.h, -DOOR.w / 2, DOOR.h / 2), tube(DOOR.h, DOOR.w / 2, DOOR.h / 2), tube(DOOR.w, 0, DOOR.h, Math.PI / 2)]; this.panels = [mk(1, DOOR.h), mk(1, DOOR.h)]; this.pane = mk(DOOR.w, DOOR.h); sc.add(this.door);
    const flat = (g: THREE.BufferGeometry) => { const o = new THREE.Mesh(g, glow('#fff')); o.rotation.x = -Math.PI / 2; o.position.y = 0.02; sc.add(o); return o; };
    this.way = flat(new THREE.PlaneGeometry(1, 1)); this.way.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 u; uniform float o, t; void main(){ float e = smoothstep(0.0,0.25,u.x)*smoothstep(1.0,0.75,u.x); float a = smoothstep(0.35,0.5,fract(u.y*6.0 - abs(u.x-0.5)*0.9 - t*1.6))*0.55+0.25; gl_FragColor = vec4(vec3(0.36,1.0,0.81)*e*a*o*(1.0-u.y*0.65),1.0); }' });
    this.shock = [0, 1].map(() => flat(new THREE.RingGeometry(0.88, 1, 64))); this.footG = flat(new THREE.CircleGeometry(0.42, 40)); this.lines = [-6, 6].map((z) => { const o = flat(new THREE.PlaneGeometry(8, 0.42)); o.position.z = z; return o; });
  }
  pose(f: Fig, o: { x: number; z: number; yaw: number; feet: { x: number; y: number; z: number }[]; hip: number; roll?: number; pitch?: number; twist?: number; face?: Face; head?: [number, number]; arms: [number, number][] }) {
    const k = f.k, loc = (p: { x: number; y: number; z: number }) => new THREE.Vector3((p.x - o.x) * Math.cos(o.yaw) - (p.z - o.z) * Math.sin(o.yaw), p.y, (p.x - o.x) * Math.sin(o.yaw) + (p.z - o.z) * Math.cos(o.yaw)).divideScalar(k);
    f.g.position.set(o.x, 0, o.z); f.g.rotation.y = o.yaw; const ft = o.feet.map(loc); const M = TH + SH - 0.012; let hip = o.hip;
    // 足が届く高さまで腰を落とす。それでも届かない足は、地面を引きずるように寄せる
    ft.forEach((p, i) => { const s = (i ? 1 : -1) * 0.105, d = Math.hypot(p.x - s, p.z); const mx = Math.sqrt(Math.max(0, M * M - 0.5 * 0.5)); if (d > mx) { p.x = s + (p.x - s) * mx / d; p.z *= mx / d; } const dd = Math.hypot(p.x - s, p.z); hip = Math.min(hip, Math.sqrt(Math.max(0.04, M * M - dd * dd)) + p.y + 0.085); });
    f.body.position.y = hip; f.body.rotation.set(o.pitch ?? 0, 0, o.roll ?? 0, 'YXZ');
    f.legs.forEach((l, i) => {
      const h = new THREE.Vector3((i ? 1 : -1) * 0.105, hip, 0), a = new THREE.Vector3(ft[i].x, ft[i].y + 0.085, ft[i].z), v = a.clone().sub(h), d = Math.min(M, v.length()); v.normalize(); const e = h.clone().addScaledVector(v, d);
      const c = clamp((TH * TH + d * d - SH * SH) / (2 * TH * d), -1, 1), fwd = new THREE.Vector3((i ? 1 : -1) * 0.22, 0.05, 1); fwd.addScaledVector(v, -fwd.dot(v)).normalize(); const kn = h.clone().addScaledVector(v, TH * c).addScaledVector(fwd, TH * Math.sqrt(1 - c * c));
      bone(l.th, h, kn); bone(l.sh, kn, e); l.ft.position.copy(e); l.ft.rotation.set(clamp(-ft[i].y * 0.6 + (ft[i].z < -0.15 ? ft[i].y * 4 : 0), -0.4, 1.0), (i ? 1 : -1) * 0.16, 0, 'YXZ');
    });
    f.arms.forEach((l, i) => l.rotation.set(o.arms[i][0], 0, (i ? 1 : -1) * o.arms[i][1])); f.head.rotation.set(o.head?.[0] ?? 0, o.head?.[1] ?? 0, -(o.roll ?? 0) * 0.7, 'YXZ');
    const F = o.face ?? {}; f.eyes.forEach((e) => { e.children[1].position.y = 0.034 * (F.look ?? 0); e.children[1].position.z = 0.02 - 0.006 * Math.abs(F.look ?? 0); }); f.mouth.scale.set(0.75 + 0.15 * (F.mouth ?? 0), 0.12 + 1.0 * (F.mouth ?? 0), 0.3); f.brows.forEach((b, i) => { b.position.y = 0.092 + 0.022 * (F.brow ?? 0); b.rotation.z = Math.PI / 2 + (i ? -1 : 1) * 0.16; });
  }
  draw(s: State) {
    const c = CLIPS[s.clip], t = s.ct;
    ([0, 1] as const).forEach((i) => {
      const f = this.figs[i], p = posAt(c, i, t), v = velAt(c, i, t), sp = Math.hypot(...v), yaw = !i && s.yawA !== undefined ? s.yawA : faceAt(c, i, t), feet = feetAt(s.clip, i, t), run = clamp((sp - 0.8) / 3);
      const lx = v[0] * Math.cos(yaw) - v[1] * Math.sin(yaw), fz = v[0] * Math.sin(yaw) + v[1] * Math.cos(yaw); const swing = ((feet[0].x - feet[1].x) * Math.sin(yaw) + (feet[0].z - feet[1].z) * Math.cos(yaw)) * 1.1;
      // 踏み出した瞬間は、体が踏み出した足のほうへ傾く
      let lean = 0; for (const [a, b, k, x] of i ? c.steps : []) lean += clamp((t - a) / (b - a)) * (1 - clamp((t - b - 0.18) / 0.3)) * (k ? -1 : 1) * 0.17 * clamp((Math.abs(x) - 0.3) * 2);
      const low = i ? 0.68 : 0.76; this.pose(f, { x: p[0], z: p[1], yaw, feet, hip: mix(low, 0.79, run) + 0.008 * Math.sin(s.now * 4 + i * 2), roll: lean - clamp(lx * 0.035, -0.16, 0.16) * (i ? 0.4 : 1), pitch: mix(i ? 0.24 : 0.16, 0.2 + 0.02 * fz, run),
        head: i ? [-0.14, 0] : [s.headA ?? 0.32, 0], face: i ? s.faceD ?? { look: -0.5 } : s.faceA ?? { look: -0.9 }, arms: [[swing * run - 0.2, mix(i ? 0.85 : 0.5, 0.22, run)], [-swing * run - 0.2, mix(i ? 0.85 : 0.5, 0.22, run)]] }); f.g.visible = !(i ? s.hideD : s.hideA);
    });
    const std2 = (x: number, z: number, k: number, yaw: number) => [-1, 1].map((q) => ({ x: x + Math.cos(yaw) * 0.14 * q * k, y: 0, z: z - Math.sin(yaw) * 0.14 * q * k })); const m = s.mega ?? 0;
    this.coach.g.visible = (s.coach ?? 1) > 0; this.pose(this.coach, { x: s.coachX ?? 0.95, z: -7.7, yaw: -0.2, feet: std2(s.coachX ?? 0.95, -7.7, 1.3, -0.2), hip: 0.79, pitch: 0.05 + 0.1 * m, face: { look: 0, mouth: Math.max(m, (s.coachTalk ?? 0) * 0.6) * (0.6 + 0.4 * Math.sin(s.now * 26)), brow: Math.max(m, s.coachTalk ?? 0) }, arms: [[mix(-0.1, -2.5, m), mix(0.2, -0.32, m)], [mix(-0.1, -2.5, m), mix(0.2, -0.32, m)]] });
    this.kids.forEach((f, i) => { const x = -3.3 - i * 0.85, z = -8.6 + i * 0.5, y = 0.35, u = s.kidsUp ?? 0, j = u * Math.abs(Math.sin(s.now * 9 + i)) * 0.16; this.pose(f, { x, z, yaw: y, feet: std2(x, z, 0.97, y).map((q) => ({ ...q, y: j })), hip: 0.78 + j + 0.008 * Math.sin(s.now * 3 + i * 2), arms: [[mix(-0.1, 0, u), mix(0.18, 2.6, u)], [mix(-0.1, 0, u), mix(0.18, 2.6, u)]], face: { look: -0.1, mouth: 0.8 * u } }); });
    const b = ballAt(c, t); this.ball.position.set(b[0], 0.15, b[1]); this.ball.rotation.set(b[1] / 0.15 + 0.4, 0, -b[0] / 0.15);
    U.uDark.value = s.dark; U.uGhost.value = s.ghost ?? 0.12; U.uS1.value.set(...(s.s1 ?? [0, 0, 0, 0.001])); U.uS2.value.set(...(s.s2 ?? [0, 0, 0, 0.001]));
    this.lamps.forEach((l) => { const m = l.material as any; if (m.uniforms) m.uniforms.o.value = 1 - s.dark; else m.opacity = 1 - 0.97 * s.dark; });
    // 扉
    const o = s.door ?? 0, op = clamp(s.open ?? 0), side = s.side ?? -1, [dx, dz] = doorAt(s.clip, side); this.door.visible = o > 0.001; this.door.position.set(dx, 0.02, dz); const col = new THREE.Color(COL.red).lerp(new THREE.Color(COL.mint), clamp(op * 1.6 - 0.2));
    this.posts.forEach((p) => { const m = p.material as THREE.MeshBasicMaterial; m.color.copy(col); m.opacity = o; }); const pw = (DOOR.w / 2) * (1 - op); this.panels.forEach((p, i) => { p.scale.x = Math.max(0.001, pw); p.position.set((i ? 1 : -1) * (DOOR.w / 2 - pw / 2), DOOR.h / 2, 0); const m = p.material as THREE.MeshBasicMaterial; m.color.copy(col); m.opacity = o * 0.5; });
    { const m = this.pane.material as THREE.MeshBasicMaterial; this.pane.position.set(0, DOOR.h / 2, 0); m.color.set(COL.mint); m.opacity = o * op * 0.13; }
    { const m = this.way.material as THREE.ShaderMaterial; m.uniforms.o.value = (s.path ?? 0); m.uniforms.t.value = s.now; const len = 6 + dz; this.way.visible = (s.path ?? 0) > 0.001; this.way.scale.set(DOOR.w * 0.8, len, 1); this.way.position.set(dx, 0.025, dz - len / 2); }
    const st = c.steps[c.steps.length - 1], q = s.shock ?? -1; this.shock.forEach((r, i) => { const u = clamp(q - i * 0.22); const m = r.material as THREE.MeshBasicMaterial; m.color.set(COL.mint); m.opacity = u > 0 && u < 1 ? (1 - u) * 0.9 : 0; r.visible = m.opacity > 0; r.scale.setScalar(0.2 + 1.5 * (1 - (1 - u) ** 2)); r.position.set(st[3], 0.03, posAt(c, 1, st[1])[1] + 0.1); });
    { const m = this.footG.material as THREE.MeshBasicMaterial; m.color.set(COL.mint); m.opacity = (s.foot ?? 0) * 0.55; const f = feetAt(s.clip, 1, t)[st[2]]; this.footG.visible = m.opacity > 0; this.footG.position.set(f.x, 0.022, f.z + 0.06); }
    [s.lineA, s.lineD].forEach((v, i) => { const m = this.lines[i].material as THREE.MeshBasicMaterial; m.color.set(i ? '#9A86FF' : COL.atk); m.opacity = v ?? 0; this.lines[i].visible = (v ?? 0) > 0; });
    this.r.render(this.sc, s.cam);
  }
}
