// F-16 飛行模型：升力、誘導阻力、失速、推力與線傳飛控的 G／攻角限制
import * as THREE from 'three';
const G = 9.81, S = 27.87, M = 12800, V3 = THREE.Vector3, D = Math.PI / 180, cl = THREE.MathUtils.clamp;
export class Flight {
  constructor() { this.rebound = .5; this.pos = new V3(); this.vel = new V3(); this.q = new THREE.Quaternion(); this.w = new V3(); this.reset(); }
  reset() { this.pos.set(2100, 620, 800); this.q.setFromEuler(new THREE.Euler(0, 83 * D, 0, 'YXZ')); this.vel.set(0, 0, -215).applyQuaternion(this.q); this.w.set(0, 0, 0); this.wa = new V3(); this.along = 0; this.buffet = 0; this.thr = 1; this.g = 1; this.aoa = 0; this.ab = 1; this.spool = 1; this.dead = false; this.brake = 0; this.mach = .64; }
  rho() { return 1.225 * Math.exp(-this.pos.y / 8800); }
  step(dt, c) {
    const F = new V3(0, 0, -1).applyQuaternion(this.q), U = new V3(0, 1, 0).applyQuaternion(this.q), Rr = new V3(1, 0, 0).applyQuaternion(this.q), V = Math.max(this.vel.length(), 20), vd = this.vel.clone().divideScalar(V);
    const a = Math.atan2(-vd.dot(U), vd.dot(F)), b = Math.asin(cl(vd.dot(Rr), -1, 1)), qS = .5 * this.rho() * V * V * S;
    const CL = x => { const s = Math.abs(x), k = s < 24 * D ? 4.0 * s : 4.0 * 24 * D * Math.max(.45, 1 - (s - 24 * D) * 2.2); return .06 + Math.sign(x) * k; };
    const L = cl(qS * CL(a), -4 * M * G, 10 * M * G), Cl = L / qS, mach = V / 335, wave = .035 * THREE.MathUtils.smoothstep(mach, .9, 1.15);
    const Dg = qS * (.026 + wave + .150 * Cl * Cl + .095 * this.brake + 1.2 * Math.max(0, Math.abs(a) - 24 * D));
    this.spool += cl(this.thr - this.spool, -.9 * dt, .8 * dt); this.ab = cl((this.spool - .9) / .1, 0, 1); const T = (this.rho() / 1.225) ** .7 * (this.spool * 84e3 + this.ab * 47e3);
    const ld = new V3().crossVectors(Rr, vd).normalize(), acc = new V3().addScaledVector(ld, L / M).addScaledVector(vd, -Dg / M).addScaledVector(F, T / M).addScaledVector(Rr, -b * qS * 1.1 / M);
    this.g = acc.dot(U) / G; this.aoa = a / D; this.mach = mach; acc.y -= G; this.along = acc.dot(vd); this.vel.addScaledVector(acc, dt); this.pos.addScaledVector(this.vel, dt);
    // 飛控：桿量 → 目標 G → 目標攻角
    const lvl = cl(new V3(0, 1, 0).dot(U), -1, 1), nz = c.pitch >= 0 ? lvl + c.pitch * (9 - lvl) : lvl + c.pitch * (lvl + 3), at = cl((nz * M * G / qS - .06) / 4.0, -10 * D, 23 * D), slow = cl(qS / (M * G * 3.2), .3, 1), stiff = 1 - .38 * THREE.MathUtils.smoothstep(mach, .8, 1.15), auth = cl(qS / (M * G * 1.6), .12, 1) * stiff;
    this.buffet = Math.max(THREE.MathUtils.smoothstep(Math.abs(a) / D, 13, 24), .5 * THREE.MathUtils.smoothstep(mach, .88, 1.0) * (1 - THREE.MathUtils.smoothstep(mach, 1.04, 1.12)), .8 * this.brake * THREE.MathUtils.smoothstep(V, 120, 230) * .5);
    const path = (L / M - G * new V3(0, 1, 0).dot(ld)) / V, wp = path + cl((at - a) * 3.6, -1.1, 1.1) * auth, wr = -c.roll * 4.4 * auth * (1 - .5 * Math.abs(at) / (23 * D)), wy = -b * 2.2 * auth - c.yaw * .32 * auth - G * new V3(0, 1, 0).dot(Rr) / V * .9;
    // 角速度用二階彈簧阻尼：阻尼比越低，放開操作後的過衝與回彈越明顯
    const spr = (k, t, f, z) => { f *= .55 + .45 * slow; this.wa[k] += ((t - this.w[k]) * f * f - 2 * z * f * this.wa[k]) * dt; this.w[k] += this.wa[k] * dt; }; spr('x', wp, 9.5, Math.max(.36, this.rebound)); spr('z', wr, 12, this.rebound); spr('y', wy, 6, Math.max(.5, this.rebound));
    const n = this.w.length(); if (n > 1e-6) this.q.multiply(new THREE.Quaternion().setFromAxisAngle(this.w.clone().divideScalar(n), n * dt)).normalize();
  }
}
