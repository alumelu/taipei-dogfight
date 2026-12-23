// 編隊飛行：敵機沿台北上空的航線穩定盤旋，不攻擊也不閃避
import * as THREE from 'three';
import { setEnemyControls } from './enemy.js';
import { heightAt } from './geo.js';
const V3 = THREE.Vector3, C = THREE.MathUtils.clamp, G = 9.81, SPEED = 212, WP = [[-6200, 600], [-5200, -5200], [3800, -5600], [5200, 400]];
/** 編隊位置：相對長機的右、上、前（公尺） */
export const SLOTS = [[0, 0, 0], [34, -4, -30], [-34, -4, -30]];
export class Lead {
  constructor() { this.p = new V3(); this.reset(new V3(), 0); }
  reset(p, h) { this.p.copy(p); this.h = h; this.bank = 0; this.vy = 0; this.i = 0; this.t = 0; this.alt = p.y; this.rate = 0; this.ab = 0; }
  step(dt) {
    this.t += dt; const w = WP[this.i], dx = w[0] - this.p.x, dz = w[1] - this.p.z; if (Math.hypot(dx, dz) < 2600) this.i = (this.i + 1) % WP.length;
    let e = Math.atan2(dx, -dz) - this.h; e = Math.atan2(Math.sin(e), Math.cos(e)); if (this.t < 9) e = 0;           // 開場先直飛，讓玩家跟上
    const b0 = this.bank, bt = C(e * 1.6, -.92, .92); this.bank += C((bt - this.bank) * 1.2, -.45, .45) * dt; this.rate = (this.bank - b0) / dt; this.h += G * Math.tan(this.bank) / SPEED * dt;
    const need = Math.max(760, heightAt(this.p.x + Math.sin(this.h) * 900, this.p.z - Math.cos(this.h) * 900) + 330), vt = C((need - this.p.y) * .12, -14, 26); this.vy += C(vt - this.vy, -6 * dt, 6 * dt);
    this.p.x += Math.sin(this.h) * SPEED * dt; this.p.z -= Math.cos(this.h) * SPEED * dt; this.p.y += this.vy * dt;
    const on = (this.t % 24) < 6 ? 1 : 0; this.ab += C(on - this.ab, -1.6 * dt, 1.6 * dt);                              // 每 24 秒開 6 秒後燃器
  }
  /** 把第 k 架放到定位，帶一點自然的浮動 */
  put(o, k) {
    const s = SLOTS[k % 3], t = this.t, f = new V3(Math.sin(this.h), 0, -Math.cos(this.h)), r = new V3(Math.cos(this.h), 0, Math.sin(this.h)), w = k ? 1 : .4, c = Math.cos(this.bank), n = Math.sin(this.bank);
    const x = s[0] + Math.sin(t * .53 + k * 2) * w, y = s[1] + Math.sin(t * .71 + k * 3) * .7 * w;
    o.position.copy(this.p).addScaledVector(r, x * c + y * n).addScaledVector(f, s[2] + Math.sin(t * .37 + k) * 1.6 * w); o.position.y += y * c - x * n;
    const load = 1 / Math.max(.5, c), roll = this.bank + Math.sin(t * .9 + k * 1.7) * .012 * w; o.quaternion.setFromEuler(new THREE.Euler(this.vy / SPEED + .02 + .022 * load, -this.h, -roll, 'YXZ'));
    setEnemyControls(o, C(this.rate * 1.8 + Math.sin(t * 2.3 + k) * .05, -1, 1), C((load - 1) * .5 + Math.sin(t * 1.9 + k) * .04, -1, 1), 0); o.updateMatrixWorld();
  }
}
