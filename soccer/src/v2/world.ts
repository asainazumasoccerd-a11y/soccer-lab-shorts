import * as THREE from 'three';
import { CLIPS, ClipId, ballAt, clamp, faceAt, mix, posAt, smooth, speedAt, travelled } from './motion';

// 3Dの世界（three.js）。「見えている範囲だけ明るい」表現は、全マテリアル共通の差し込みシェーダで行う：
// 見ている子の位置・向き・視野角・届く距離と、ほかの選手による遮りから、画素ごとに見える／見えないを決める
export const COL = { atk: '#FF5A2A', def: '#2A3FA8', white: '#FFF6E6', warm: '#FFC46B' };
const U = {
  uFog: { value: 0 }, uEye: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(0, 1) }, uHalf: { value: 0.6 }, uRange: { value: 2 },
  uOcc: { value: Array.from({ length: 5 }, () => new THREE.Vector2(99, 99)) }, uMem: { value: new THREE.Vector3(0, 0, 0) }, uGhost: { value: 0.12 },
};
const patch = <M extends THREE.Material>(m: M, extra?: (s: any) => void): M => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; uniform float uFog, uHalf, uRange, uGhost; uniform vec2 uEye, uDir; uniform vec2 uOcc[5]; uniform vec3 uMem;
      float seen(){
        vec2 d = vWp.xz - uEye; float l = length(d); vec2 n = d / max(l, 1e-3);
        float a = acos(clamp(dot(n, uDir), -1.0, 1.0));
        float v = (1.0 - smoothstep(uHalf * 0.86, uHalf, a)) * (1.0 - smoothstep(uRange * 0.72, uRange, l));
        for (int i = 0; i < 5; i++) { vec2 o = uOcc[i] - uEye; float t = dot(o, n); float p = abs(o.x * n.y - o.y * n.x);
          if (t > 0.0 && l > t + 0.45) v *= smoothstep(0.24, 0.36, p); }
        v = max(v, 1.0 - smoothstep(0.35, 0.75, l));
        v = max(v, uMem.z * (1.0 - smoothstep(0.7, 1.5, distance(vWp.xz, uMem.xy))));
        return v;
      }`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      { float v = seen(); float lu = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); vec3 dark = vec3(0.004, 0.007, 0.018) + vec3(0.35, 0.5, 1.0) * lu * uGhost;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(dark, gl_FragColor.rgb * 1.12, v), uFog); }`);
    extra?.(s);
  };
  m.customProgramCacheKey = () => (extra ? 'ground' : 'std');
  return m;
};
const std = (color: string, rough = 0.75) => patch(new THREE.MeshStandardMaterial({ color, roughness: rough }));

// 芝：縞・細かなムラ・白線をシェーダで描く（コート 15m×20m）
const ground = () => patch(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), (s) => {
  s.fragmentShader = s.fragmentShader.replace('float seen(){', `
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    float ln(float d){ float w = fwidth(d); return 1.0 - smoothstep(0.055, 0.055 + w * 1.2, abs(d)); }
    float seen(){`).replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 p = vWp.xz; bool inn = abs(p.x) < 7.5 && abs(p.y) < 10.0;
      float st = smoothstep(-0.05, 0.05, sin(p.y * 1.5708));
      vec3 g = mix(vec3(0.115, 0.29, 0.085), vec3(0.155, 0.36, 0.105), st);
      if (!inn) g = vec3(0.10, 0.235, 0.085);
      g *= 0.82 + 0.30 * vn(p * 1.3) * 0.6 + 0.26 * vn(p * 14.0) * 0.6 + 0.24 * h21(floor(p * 60.0)) * 0.6;
      vec2 q = abs(p); float bx = max(q.x - 7.5, q.y - 10.0); float line = ln(bx);
      if (inn) { line = max(line, ln(p.y)); line = max(line, ln(length(p) - 1.6)); }
      diffuseColor.rgb = mix(g, vec3(0.92, 0.90, 0.84), line * 0.9); }`);
});

type Fig = { g: THREE.Group; head: THREE.Group; body: THREE.Group; legs: THREE.Group[]; arms: THREE.Group[] };
const cap = (r: number, l: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m); o.castShadow = true; return o; };
const figure = (shirt: string, hair: string, skin: string, tall = 1): Fig => {
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const mS = std(shirt, 0.6), mH = std(hair, 0.9), mK = std(skin, 0.65), mP = std('#1b1d26', 0.8), mE = std('#14100e', 0.3), mW = std(COL.white, 0.6);
  const t = cap(0.2, 0.36, mS); t.position.y = 0.93; t.scale.set(1.08, 1, 0.82); body.add(t);
  const p = cap(0.19, 0.08, mP); p.position.y = 0.66; p.scale.set(1.05, 1, 0.85); body.add(p);
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.235, 28, 22), mK); s.castShadow = true; head.add(s);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.255, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), mH); h.rotation.x = -0.42; h.position.y = 0.012; h.castShadow = true; head.add(h);
  [-1, 1].forEach((k) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), mE); e.position.set(0.085 * k, 0.0, 0.218); e.scale.set(0.8, 1.25, 0.5); head.add(e);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mK); ear.position.set(0.232 * k, -0.02, 0); head.add(ear);
  });
  head.position.y = 1.47; body.add(head); g.add(body);
  const legs = [-1, 1].map((k) => {
    const l = new THREE.Group(); l.position.set(0.105 * k, 0.62, 0);
    const a = cap(0.082, 0.3, mK); a.position.y = -0.24; l.add(a); const sh = cap(0.112, 0.13, mP); sh.position.y = -0.1; l.add(sh); const so = cap(0.085, 0.14, mW); so.position.y = -0.4; l.add(so);
    const f = cap(0.075, 0.13, mP); f.rotation.x = Math.PI / 2; f.position.set(0, -0.545, 0.06); l.add(f); g.add(l); return l;
  });
  const arms = [-1, 1].map((k) => { const l = new THREE.Group(); l.position.set(0.245 * k, 1.14, 0); const a = cap(0.066, 0.12, mS); a.position.y = -0.07; l.add(a); const b = cap(0.052, 0.34, mK); b.position.y = -0.27; l.add(b); body.add(l); return l; });
  g.scale.setScalar(1.12 * tall);
  return { g, head, body, legs, arms };
};
export const EYE_Y = 1.47 * 1.12;

const goal = (z: number, dir: number) => {
  const g = new THREE.Group(), m = std('#f4efe4', 0.4), W = 2.6, H = 1.35, D = 0.9;
  const bar = (a: number[], b: number[]) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const o = cap(0.045, A.distanceTo(B), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.add(o); };
  const w = W / 2; bar([-w, 0, 0], [-w, H, 0]); bar([w, 0, 0], [w, H, 0]); bar([-w, H, 0], [w, H, 0]); bar([-w, H, 0], [-w, 0, D]); bar([w, H, 0], [w, 0, D]); bar([-w, 0, D], [w, 0, D]);
  const pts: number[] = []; for (let i = 0; i <= 16; i++) { const x = -w + (W * i) / 16; pts.push(x, H, 0, x, 0, D); } for (let j = 1; j < 9; j++) { const u = j / 9; pts.push(-w, H * (1 - u), D * u, w, H * (1 - u), D * u); }
  const net = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.35 })); g.add(net);
  g.position.z = z; if (dir < 0) g.rotation.y = Math.PI; return { g, net };
};

export type State = {
  clip: ClipId; ct: number; cam: THREE.PerspectiveCamera; fog: number; half: number; range: number;
  yaw?: number; pitch?: number; // A の顔の向き（体からの相対）と、うつむき
  mem?: number; hideA?: boolean; wave?: number; coach?: number; ring?: number; golden: number; now: number; ghost?: number; call?: { from: number; p: number; r: number }[]; lift?: number; key?: number;
};
export class World {
  r: THREE.WebGLRenderer; sc = new THREE.Scene(); figs: Fig[]; coach: Fig; ball: THREE.Group; sun: THREE.DirectionalLight; fill: THREE.DirectionalLight; hemi: THREE.HemisphereLight; sky: THREE.Mesh; ring: THREE.Mesh; rings: THREE.Mesh[]; nets: any[]; path: THREE.Mesh;
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); this.r.setSize(1080, 1920, false);
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15;
    const G = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), ground()); G.rotation.x = -Math.PI / 2; G.receiveShadow = true; this.sc.add(G);
    this.hemi = new THREE.HemisphereLight('#cfd6e6', '#5a4a2c', 0.9); this.sc.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffb766', 4.2); this.sun.position.set(-17, 9.5, -9); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.radius = 3; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02;
    Object.assign(this.sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 55 }); this.sc.add(this.sun);
    this.fill = new THREE.DirectionalLight('#ffe2c4', 1.1); this.fill.position.set(6, 6, 14); this.sc.add(this.fill);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(75, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uFog: U.uFog, uGold: { value: 1 } },
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 p; uniform float uFog, uGold; void main(){ float h = clamp(p.y, 0.0, 1.0); vec3 g = mix(vec3(1.0,0.42,0.14), vec3(0.16,0.22,0.50), smoothstep(0.0,0.5,h)); float s = max(dot(p, normalize(vec3(-17.0,5.5,-9.0))),0.0); g += vec3(1.0,0.62,0.25)*(pow(s,40.0)*0.8+pow(s,6.0)*0.25);
        vec3 d = mix(vec3(0.62,0.80,0.93), vec3(0.12,0.33,0.72), smoothstep(0.0,0.6,h)); gl_FragColor = vec4(mix(mix(d,g,uGold), vec3(0.002,0.004,0.012), uFog),1.0);
#include <colorspace_fragment>
 }` })); this.sc.add(this.sky);
    const tm = [std('#4d7a3a', 1), std('#64883c', 1), std('#3f6e42', 1)];
    for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2 + Math.sin(i * 7) * 0.05, R = 34 + 5 * Math.sin(i * 12.9), h = 3 + 2.4 * Math.abs(Math.sin(i * 4.7)); const o = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), tm[i % 3]); o.scale.set(h * 0.85, h, h * 0.85); o.position.set(Math.cos(a) * R, h * 0.62, Math.sin(a) * R); this.sc.add(o); }
    const cone = std('#ffd23a', 0.6); [[-7.5, -10], [7.5, -10], [-7.5, 10], [7.5, 10]].forEach(([x, z]) => { const o = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 18), cone); o.position.set(x, 0.21, z); o.castShadow = true; this.sc.add(o); });
    const g1 = goal(-10, -1), g2 = goal(10, 1); this.nets = [g1.net, g2.net]; this.sc.add(g1.g, g2.g);
    const hair = ['#2a1a12', '#15110f', '#4a2a16', '#1a1412', '#2e1d14', '#120f10'], skin = ['#f0b88c', '#e8ab7c', '#f4c49c', '#e3a273', '#efb68a', '#d99a6a'];
    this.figs = hair.map((h, i) => { const f = figure(i < 3 ? COL.atk : COL.def, h, skin[i]); this.sc.add(f.g); return f; });
    this.coach = figure('#f3efe6', '#2b2622', '#e6ac80', 1.32); this.sc.add(this.coach.g);
    this.ball = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 20), std('#ffffff', 0.35)); b.castShadow = true; this.ball.add(b);
    const ico = new THREE.IcosahedronGeometry(0.15, 0).getAttribute('position'), seen = new Set<string>(); for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i), k = v.toArray().map((x) => x.toFixed(2)).join(); if (seen.has(k)) continue; seen.add(k); const d = new THREE.Mesh(new THREE.CircleGeometry(0.05, 5), std('#1a1a22', 0.5)); d.position.copy(v).multiplyScalar(1.004); d.lookAt(v.clone().multiplyScalar(2)); this.ball.add(d); } this.sc.add(this.ball);
    const flat = (g: THREE.BufferGeometry, c: string) => { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); o.rotation.x = -Math.PI / 2; o.position.y = 0.02; this.sc.add(o); return o; };
    this.ring = flat(new THREE.RingGeometry(0.62, 0.74, 48), '#FFE9B0'); this.rings = [0, 1, 2, 3].map(() => flat(new THREE.RingGeometry(0.93, 1, 72), '#FFFFFF'));
    this.path = flat(new THREE.PlaneGeometry(1, 1), '#FFE9B0');
  }
  draw(s: State) {
    const c = CLIPS[s.clip], t = s.ct; const P = [0, 1, 2, 3, 4, 5].map((i) => posAt(c, i, t));
    this.figs.forEach((f, i) => {
      const sp = speedAt(c, i, t), ph = travelled(s.clip, i, t) * 4.1 + i, am = clamp(sp / 4.5) * 0.95; const yaw = faceAt(c, i, t);
      f.g.position.set(P[i][0], 0, P[i][1]); f.g.rotation.y = yaw; f.body.position.y = Math.abs(Math.sin(ph)) * 0.07 * clamp(sp / 3) + 0.012 * Math.sin(t * 3 + i); f.body.rotation.x = clamp(sp / 5) * 0.17;
      f.legs.forEach((l, k) => { l.rotation.x = Math.sin(ph + k * Math.PI) * am; }); f.arms.forEach((l, k) => { l.rotation.x = -Math.sin(ph + k * Math.PI) * am * 0.9 - 0.12; l.rotation.z = (k ? 1 : -1) * 0.2; });
      f.head.rotation.set(0.22, 0, 0, 'YXZ'); f.g.visible = !(i === 0 && s.hideA);
      if (i === 2 && s.wave) f.arms.forEach((l, k) => { l.rotation.x = mix(l.rotation.x, 0, s.wave!); l.rotation.z = mix(l.rotation.z, (k ? 1 : -1) * (2.65 + 0.28 * Math.sin(s.wave! * 40 + performanceFree(s) * 9)), s.wave!); });
    });
    const A = this.figs[0]; const by = faceAt(c, 0, t), hy = s.yaw ?? 0; A.head.rotation.set(s.pitch ?? 0.45, clamp(hy, -1.35, 1.35), 0, 'YXZ'); if (Math.abs(hy) > 1.35) A.body.rotation.y = hy - Math.sign(hy) * 1.35; else A.body.rotation.y = 0;
    const co = this.coach; co.g.visible = (s.coach ?? 0) > 0; co.g.position.set(2.75, 0, 12.0); co.g.rotation.y = Math.PI + 0.12; co.arms[1].rotation.set(0, 0, 0.18); co.arms[0].rotation.set(-1.9, 0, 0.35); co.head.rotation.set(-0.02, 0.1, 0, 'YXZ');
    const b = ballAt(c, t), q = ballAt(c, t - 0.02); this.ball.position.set(b.p[0], 0.15 + b.y, b.p[1]); let dist = 0; for (let k = 0; k < 40; k++) { const u = ballAt(c, t - k * 0.05).p, v = ballAt(c, t - (k + 1) * 0.05).p; dist += Math.hypot(u[0] - v[0], u[1] - v[1]); }
    const dx = b.p[0] - q.p[0], dz = b.p[1] - q.p[1], dl = Math.hypot(dx, dz) || 1; this.ball.quaternion.setFromAxisAngle(new THREE.Vector3(dz / dl, 0, -dx / dl), -dist / 0.15 * -1);
    const e = new THREE.Vector2(P[0][0], P[0][1]); U.uEye.value.copy(e); U.uDir.value.set(Math.sin(by + hy), Math.cos(by + hy)); U.uFog.value = s.fog; U.uHalf.value = s.half; U.uRange.value = s.range; U.uGhost.value = s.ghost ?? 0.12;
    [1, 2, 3, 4, 5].forEach((i, k) => U.uOcc.value[k].set(P[i][0], P[i][1])); U.uMem.value.set(P[2][0], P[2][1], s.mem ?? 0);
    const g = s.golden; this.sun.color.set('#fff4e0').lerp(new THREE.Color('#ffb060'), g); this.sun.intensity = mix(2.5, 4.4, g); this.sun.position.set(mix(-9, -17, g), mix(17, 8.5, g), -9); this.hemi.intensity = mix(0.75, 0.95, g); (this.sky.material as THREE.ShaderMaterial).uniforms.uGold.value = g;
    this.fill.intensity = mix(0.7, 1.0, g) + 0.9 * (s.key ?? 0); this.nets.forEach((n) => { n.material.opacity = 0.4 * (1 - 0.9 * s.fog); });
    (this.ring.material as THREE.MeshBasicMaterial).opacity = s.ring ?? 0; this.ring.position.set(P[2][0], 0.025, P[2][1]); const k = 1 + 0.08 * Math.sin(t * 9); this.ring.scale.set(k, k, 1);
    this.rings.forEach((o, i) => { const q = s.call?.[i]; o.visible = !!q; if (q) { const p = P[q.from]; o.position.set(p[0], 0.03 + i * 0.002, p[1]); o.scale.setScalar(Math.max(0.01, q.r)); (o.material as THREE.MeshBasicMaterial).opacity = q.p; } });
    const lp = s.lift ?? 0; const ax = P[0], cx = P[2], pl = Math.hypot(cx[0] - ax[0], cx[1] - ax[1]); (this.path.material as THREE.MeshBasicMaterial).opacity = lp * 0.55; this.path.scale.set(0.13, pl - 1.7, 1); this.path.position.set((ax[0] + cx[0]) / 2, 0.022, (ax[1] + cx[1]) / 2); this.path.rotation.set(-Math.PI / 2, 0, Math.atan2(cx[0] - ax[0], cx[1] - ax[1]));
    this.r.render(this.sc, s.cam);
  }
}
const performanceFree = (s: State) => s.now; // 動画の秒だけを使う（同じコマは必ず同じ絵になる）
export const smoothstep = smooth;
