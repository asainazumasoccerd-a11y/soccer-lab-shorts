// アニメーションの土台：キー（溜め・抜き・行き過ぎ）＋バネ（後追い・揺り戻し）＋自動の足運び
export const D2R = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
export const EASE = {
  s: (u) => u * u * (3 - 2 * u), l: (u) => u, h: () => 0, o: (u) => 1 - (1 - u) ** 3, i: (u) => u ** 3,
  b: (u) => 1 + 2.9 * (u - 1) ** 3 + 1.9 * (u - 1) ** 2, // 行き過ぎて戻る
  a: (u) => 2.7 * u ** 3 - 1.7 * u ** 2, // 逆へ溜めてから出る
};
export function trk(keys, t, def) { // keys: [t, 値(数/配列/文字/null), その点に着くまでの緩急]
  if (!keys || !keys.length) return def; if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const [t0, a] = keys[i - 1], [t1, b, e = 's'] = keys[i]; const u = EASE[e]((t - t0) / (t1 - t0));
    if (typeof a === 'number' && typeof b === 'number') return mix(a, b, u); if (Array.isArray(a) && Array.isArray(b)) return a.map((v, k) => mix(v, b[k], u)); return a;
  }
  return keys[keys.length - 1][1];
}
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const H = 1 / 120, CH = { // [既定値, 固さHz, 減衰]：部位ごとに固さを変え、動き出しと止まりをずらす
  yaw: [0, 5, .8], crouch: [0, 5, .55], lean: [0, 4, .55], side: [0, 3.6, .5], twist: [0, 4.2, .5], sq: [1, 6, .42],
  headYaw: [0, 6.5, .62], headPitch: [0, 5, .55], headRoll: [0, 4, .5], lift: [0, 7, .8],
};
const fr = [Math.sin, Math.cos], loc = (yaw, x, z) => [x * fr[1](yaw) + z * fr[0](yaw), -x * fr[0](yaw) + z * fr[1](yaw)];
// 1カット分を前もって計算し、時刻から姿勢を引けるようにする
export function simulate(c, d, t0, t1) {
  const R = rng((d.seed || 1) * 977 + Math.round(t0 * 100)), n = Math.ceil((t1 - t0) / H) + 2, out = [], S = {}, V = {}, pos = (t) => trk(c.pos, t, [0, 0]);
  const spr = (k, x, f, z) => { if (S[k] === undefined) { S[k] = x; V[k] = 0; } const w = 6.283 * f; V[k] += (w * w * (x - S[k]) - 2 * z * w * V[k]) * H; S[k] += V[k] * H; return S[k]; };
  const hw = d.hip, F = [1, -1].map((s) => { const y = trk(c.yaw, t0, 0) * D2R, p = pos(t0), l = loc(y, s * hw * 1.25, s * .03); return { s, x: p[0] + l[0], z: p[1] + l[1], y: 0, yaw: y + s * .16, pitch: 0, sw: null }; });
  let last = R() > .5 ? 0 : 1, vx = 0, vz = 0, pvx = 0, pvz = 0; const steps = [];
  for (let i = 0; i < n; i++) {
    const t = t0 + i * H, o = { t }; let p = pos(t);
    const px = spr('px', p[0], 5, .9), pz = spr('pz', p[1], 5, .9); vx = V.px; vz = V.pz; const sp = Math.hypot(vx, vz);
    const ax = spr('ax', (vx - pvx) / H, 4, .8), az = spr('az', (vz - pvz) / H, 4, .8); pvx = vx; pvz = vz;
    for (const k in CH) { const [def, f, z] = CH[k]; let v = trk(c[k], t, def); if (k === 'yaw' || k.startsWith('head')) v *= D2R; o[k] = spr(k, v, f * (d.snap || 1), z); }
    const yaw = o.yaw, sn = Math.sin(yaw), cs = Math.cos(yaw), fv = vx * sn + vz * cs, fa = ax * sn + az * cs, sv = vx * cs - vz * sn;
    o.lean += spr('al', clamp(fv * .075 + fa * .012, -.45, .6), 4, .6); o.side += clamp(sv * .05, -.3, .3);
    const look = (tt, s) => { const q = pos(tt), l = loc(yaw, s * hw * (sp > 1.5 ? .6 : 1.2), 0); return [q[0] + l[0], q[1] + l[1]]; };
    let bob = 0;
    F.forEach((f, k) => {
      const ov = trk(c[f.s > 0 ? 'fL' : 'fR'], t, null), key = 'ov' + k; const w = spr(key, ov ? 1 : 0, 9, 1); if (ov) f.ov = ov;
      if (ov && f.ov) { const l = loc(yaw, ov[0], ov[2]); f.tx = px + l[0]; f.tz = pz + l[1]; f.ty = ov[1]; f.sw = null; const m = clamp(w * 1.05); f.x = mix(f.x, f.tx, Math.max(m, .12)); f.z = mix(f.z, f.tz, Math.max(m, .12)); f.y = mix(f.y, f.ty, Math.max(m, .12)); f.pitch = mix(f.pitch, ov[3] || 0, .2); f.yaw = yaw + f.s * .1; return; }
      if (f.sw) {
        const w = f.sw, u = clamp((t - w.t0) / w.d), e = EASE.s(u); f.x = mix(w.x, w.tx, e); f.z = mix(w.z, w.tz, e); f.y = w.h * Math.sin(Math.PI * u ** .85) ; f.yaw = mix(w.yaw, yaw + f.s * .14, e); f.pitch = u < .55 ? w.k * Math.sin(Math.PI * u / .55) : -.35 * Math.min(1, w.k) * Math.sin(Math.PI * (u - .55) / .45);
        bob += Math.sin(Math.PI * u) * w.b; if (u >= 1) { f.sw = null; f.y = 0; f.pitch = 0; steps.push([t, sp, f.x, f.z]); }
      } else { f.y *= .8; f.pitch *= .8; }
    });
    const other = (k) => F[1 - k], free = (k) => !F[k].sw && !trk(c[k ? 'fR' : 'fL'], t, null);
    const err = F.map((f) => { const h = look(t + .12, f.s); return Math.hypot(h[0] - f.x, h[1] - f.z) + Math.abs(Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw))) * .1; });
    let k = 1 - last; if (!free(k) || (sp < .5 && err[k] < err[1 - k])) k = err[0] > err[1] ? 0 : 1;
    if (free(k) && err[k] > (sp > .4 ? .06 : .16) && (!other(k).sw || (sp > 2.6 && t - other(k).sw.t0 > other(k).sw.d * .86))) {
      const dd = clamp(.33 - .045 * sp, .16, .33) * (1 + (R() - .5) * .16), q = look(t + dd * 1.5, F[k].s); // 歩ごとに長さをばらつかせる
      F[k].sw = { t0: t, d: dd, x: F[k].x, z: F[k].z, tx: q[0] + (R() - .5) * .05, tz: q[1] + (R() - .5) * .05, h: .05 + .045 * Math.min(sp, 4), k: clamp(.3 + sp * .22, 0, 1.2), b: .02 + .012 * Math.min(sp, 4), yaw: F[k].yaw }; last = k;
    }
    o.bob = spr('bob', bob, 9, .7) - Math.min(sp, 4) * .012; o.x = px; o.z = pz;
    o.feet = F.map((f) => [f.x, f.y, f.z, f.yaw, f.pitch]);
    // 腕は反対の足に合わせて振る。手先は遅れてついてくる
    const fz = F.map((f) => (f.x - px) * sn + (f.z - pz) * cs), run = clamp(sp / 2.5);
    o.hands = F.map((f, j) => { const s = f.s, sw = clamp((fz[1 - j] - fz[j]) * .55, -.3, .3) * (.35 + .65 * run); let h = trk(c[s > 0 ? 'hL' : 'hR'], t, null) || [s * mix(.075, .06, run), mix(-.285, -.17, run), mix(.05, .1, run) + sw]; const u = 'h' + j; const st = d.arm / .3; if (!trk(c[s > 0 ? 'hL' : 'hR'], t, null)) h = h.map((v) => v * st); return h.map((v, m) => spr(u + m, v, d.armHz || 4.2, .5)); });
    o.hair = [spr('hx', -V.headYaw * .05 - sv * .06, 3, .3), spr('hy', -fv * .09 - V.headPitch * .05 , 3, .3), spr('hv', -(V.bob || 0) * .5 - (V.crouch || 0) * -.25, 3.4, .3)];
    o.hem = [spr('mx', clamp(-V.yaw * .008 - sv * .02, -.06, .06), 2.8, .35), spr('mz', clamp(-fv * .024, -.07, .07), 2.8, .35)]; o.vHead = V.headYaw; o.sp = sp; out.push(o);
  }
  return { t0, out, steps, at: (t) => out[clamp(Math.round((t - t0) / H), 0, out.length - 1)] };
}
