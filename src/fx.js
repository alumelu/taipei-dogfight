// 特效：公告板粒子（火、煙、水氣共用）、機翼水氣、後燃器火光、撞擊爆炸
import * as THREE from 'three';
const V3 = THREE.Vector3, rnd = (a = 0, b = 1) => a + Math.random() * (b - a), sm = THREE.MathUtils.smoothstep, frac = x => x - Math.floor(x), hsh = i => frac(Math.sin(i * 127.1 + 3.7) * 43758.5453);
const MAX = 1400;
export class Sprites {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); for (const a of [this.A, this.B]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.A); g.setAttribute('iB', this.B);
    this.u = { uSun: { value: new V3() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      vertexShader: 'attribute vec4 iP,iB;varying vec2 vU;varying vec4 vB;varying float vR;void main(){vU=position.xy;vB=iB;vR=iB.z*6.283;vec4 v=viewMatrix*vec4(iP.xyz,1.);v.xy+=position.xy*iP.w;vB.y*=smoothstep(.8,4.,-v.z);vB.x*=smoothstep(.8,4.,-v.z);gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec2 vU;varying vec4 vB;varying float vR;uniform vec3 uSun,uSunC,uAmb;
float h(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*3.7);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(vU);if(r>1.)discard;float c=cos(vR),s=sin(vR);vec2 p=mat2(c,-s,s,c)*vU,o=vec2(vB.z*91.,vB.z*37.);
 float k=n(p*2.1+o)*.55+n(p*4.7+o*1.7)*.30+n(p*10.+o*2.3)*.15;float a=smoothstep(.95,.15,r+(k-.5)*1.15)*smoothstep(1.,.75,r);
 vec3 N=normalize(vec3(vU+(k-.5)*.9,sqrt(max(0.,1.-r*r))+.15));vec3 L=normalize(mat3(viewMatrix)*uSun);float nl=dot(N,L)*.5+.5,fw=pow(max(-L.z,0.),4.);
 vec3 lit=vB.w*(uSunC*(nl*nl*2.4+fw*1.2*vB.w)+uAmb*(.7+.3*N.y));if(vB.w>.9)lit=mix(lit,vec3(dot(lit,vec3(.4,.5,.1)))*vec3(1.05,1.,.97),.7)*1.75;float al=clamp(vB.y*a,0.,1.);
 float t=vB.x*a*(.10+pow(k*1.62,4.)*1.5);vec3 fire=vec3(1.,.36,.075)*t+vec3(1.,.72,.38)*max(0.,t-1.2)*1.3;
 gl_FragColor=vec4(lit*al*(1.-min(.8,vB.x*.4))+fire,al);}` }));
    this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m); this.l = [];
  }
  /** heat：火光亮度；a：煙的不透明度；tone：煙的明暗 */
  add(x, y, z, size, heat, a, seed, tone) { if (this.l.length < MAX) this.l.push([x, y, z, size, heat, a, seed, tone, 0]); }
  flush(cam) { const l = this.l, c = cam.position; for (const p of l) p[8] = (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2 + (p[2] - c.z) ** 2; l.sort((a, b) => b[8] - a[8]); l.forEach((p, i) => { this.A.setXYZW(i, p[0], p[1], p[2], p[3]); this.B.setXYZW(i, p[4], p[5], p[6], p[7]); }); this.m.geometry.instanceCount = l.length; this.m.visible = l.length > 0; this.A.needsUpdate = this.B.needsUpdate = true; this.l = []; }
}
const T = new V3();
/** 機翼上表面水氣、邊條渦流、音障水氣錐、後燃器火光。座標為機體座標 */
export function jetFx(sp, rig, fl, t, wet = 0) {
  const put = (x, y, z, s, h, a, sd, tone) => { T.set(x, y, z).applyMatrix4(rig.matrixWorld); sp.add(T.x, T.y, T.z, s, h, a, sd, tone); };
  const g = Math.max(sm(fl.g, 3.6, 7.6), .35 * wet);
  if (g > .01) for (let i = 0; i < 230; i++) { const r = hsh(i), side = i & 1 ? 1 : -1, ph = frac(t * (5.2 + 2 * hsh(i + 500)) + r), lerx = i % 4 === 0, q = hsh(i + Math.floor(t * 5.2 + r) * 31);
    const x = lerx ? .95 + .35 * ph + .12 * q : 1.35 + 3.0 * q ** 1.35, z0 = lerx ? -3.6 : -.95 + (x - 1.35) * .839, run = lerx ? 6.5 : 4.4 - x * .55;
    put(side * x, .26 + (lerx ? .22 : .10) + .42 * ph * (1.1 - .15 * x), z0 + run * ph, (lerx ? .30 : .38) + .62 * ph, 0, g * .30 * Math.sin(Math.PI * Math.min(1, ph * 1.15)) , r, 1); }
  const c = Math.exp(-(((fl.mach - .985) / .022) ** 2)); if (c > .03) for (let i = 0; i < 260; i++) { const r = hsh(i + 900), a = 6.283 * hsh(i + 77), ph = frac(t * 4 + r), R = 1.5 + 3.4 * ph; put(Math.cos(a) * R * 1.15, .1 + Math.sin(a) * R * .8, .2 + ph * 2.7, .75 + ph * .5, 0, c * .20 * Math.sin(Math.PI * ph), r, 1); }
  const ab = fl.ab; if (ab > .02) for (let i = 0; i < 26; i++) { const u = i / 25, f = .82 + .18 * Math.sin(t * 83 + i * 2.1) * Math.cos(t * 57 + i); put(rnd(-.03, .03), rnd(-.03, .03), 6.7 + u * 8.6 * (.6 + .4 * ab), (.50 + .26 * u) * f, ab * f * (1.5 * Math.exp(-u * 2.3) + .10), 0, frac(i * .37 + t * 7), 0); }
  else { const m = fl.spool ** 3; for (let i = 0; i < 12; i++) { const ph = frac(t * 3 + i / 12); put(0, 0, 6.8 + ph * 9, .4 + ph * .8, 0, .035 * m * (1 - ph), frac(i * .37), .35); } }
}

/** 敵機後燃器的火光粒子 */
export function burnerFx(sp, obj, nozzles, r, ab, t) { if (ab < .02) return; for (const n of nozzles) for (let i = 0; i < 18; i++) { const u = i / 17, f = .82 + .18 * Math.sin(t * 83 + i * 2.1 + n[0] * 9) * Math.cos(t * 57 + i); T.set(n[0] + rnd(-.03, .03), n[1] + rnd(-.03, .03), n[2] + .15 + u * 8.2 * (.6 + .4 * ab)).applyMatrix4(obj.matrixWorld); sp.add(T.x, T.y, T.z, (r * 1.08 + .24 * u) * f, ab * f * (1.4 * Math.exp(-u * 2.3) + .09), 0, frac(i * .37 + t * 7), 0); } }

export class Boom {
  constructor(scene, sp) {
    this.sp = sp; this.p = []; this.d = []; this.t = -1; this.pos = new V3(); this.glow = 0;
    this.deb = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: .6, metalness: .6, flatShading: true }), 34); this.deb.frustumCulled = false; this.deb.visible = false; scene.add(this.deb);
    this.wave = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec3 n,v;void main(){n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,v;uniform float a;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(1.,.86,.7)*pow(f,5.)*a,1.);}' })); this.wave.visible = false; this.wave.renderOrder = 6; scene.add(this.wave);
  }
  emit(o) { if (this.p.length < 1050) this.p.push({ age: 0, seed: Math.random(), drag: 1.5, up: 0, h: 0, a: .7, tone: .05, ...o }); }
  start(pos, vel, ground, solid) {
    this.reset(); this.t = 0; this.pos.copy(pos); this.solid = solid; this.ground = ground; const dir = vel.clone().normalize(), back = dir.clone().multiplyScalar(-1); if (ground) back.set(-dir.x * .3, 1, -dir.z * .3).normalize(); this.back = back;
    const v = (s, bias) => new V3().randomDirection().multiplyScalar(s * rnd(.3, 1)).addScaledVector(back, s * bias), at = r => new V3().randomDirection().multiplyScalar(rnd(0, r)).addScaledVector(back, r * .6).add(pos);
    for (let i = 0; i < 90; i++) this.emit({ p: at(5), v: v(46, .55), life: rnd(1.4, 3), s0: rnd(3, 6), s1: rnd(12, 21), h: rnd(3.5, 6.5), a: .9, tone: .04, drag: 2.4, up: 9 });
    for (let i = 0; i < 70; i++) this.emit({ p: at(8), v: v(24, .5), life: rnd(7, 14), s0: rnd(5, 9), s1: rnd(22, 40), h: rnd(.8, 2.4), a: .95, tone: rnd(.02, .055), drag: 1.3, up: 6.5, wait: rnd(.05, .5) });
    for (let i = 0; i < 150; i++) this.emit({ p: at(2), v: v(130, .5), life: rnd(.6, 1.9), s0: rnd(.14, .36), s1: .08, h: rnd(6, 11), a: 0, drag: .9, up: -9.8, spark: 1 });
    for (let i = 0; i < (ground ? 90 : 45); i++) { const a = rnd(0, 6.283), s = rnd(18, 60), q = ground ? new V3(Math.cos(a) * s, rnd(2, 16), Math.sin(a) * s) : v(34, .3); this.emit({ p: at(4), v: q, life: rnd(3, 7), s0: rnd(3, 6), s1: rnd(13, 24), a: .5, tone: ground ? .26 : .34, drag: 1.7, up: -.5 }); }
    for (let i = 0; i < 34; i++) this.d.push({ p: at(2), v: v(70, .55).addScaledVector(dir, ground ? 45 : 4).add(new V3(0, rnd(4, 26), 0)), r: new THREE.Euler(rnd(0, 6), rnd(0, 6), 0), w: rnd(4, 14), s: new V3(rnd(.25, 1.5), rnd(.06, .3), rnd(.25, 1.3)), fire: i < 15 ? rnd(2, 5) : 0, on: true });
    this.deb.visible = this.wave.visible = true;
  }
  reset() { this.p = []; this.d = []; this.t = -1; this.glow = 0; this.deb.visible = this.wave.visible = false; }
  update(dt, height) {
    if (this.t < 0) return; this.t += dt; const t = this.t, m = new THREE.Matrix4(), q = new THREE.Quaternion();
    this.glow = (t < .12 ? 1.6 : Math.exp(-(t - .12) * 1.5) * 1.3) + (.16 + .05 * Math.sin(t * 17) + .04 * Math.sin(t * 29)) * sm(t, .1, 1);
    this.wave.position.copy(this.pos); this.wave.scale.setScalar(4 + 230 * (1 - Math.exp(-t * 2.2))); this.wave.material.uniforms.a.value = Math.max(0, 1 - t / .75) ** 2 * 1.4; if (t > .8) this.wave.visible = false;
    if (dt) { // 撞擊點持續燃燒
      this.e = (this.e || 0) + dt * 15; while (this.e > 1) { this.e--; const p = this.pos.clone().addScaledVector(this.back, 2.5).add(new V3(rnd(-4, 4), rnd(-3, 4), rnd(-4, 4))); this.emit({ p, v: new V3(rnd(-1, 1) + 2, rnd(3, 7), rnd(-1, 1)), life: rnd(.7, 1.4), s0: rnd(2, 3.4), s1: rnd(1, 2), h: rnd(5, 9), a: .3, up: 5, drag: .8 }); if (Math.random() < .5) this.emit({ p: p.clone(), v: new V3(3, rnd(6, 10), 1), life: rnd(9, 15), s0: 3.5, s1: rnd(18, 30), a: .85, h: .6, tone: rnd(.02, .05), up: 3.2, drag: .45 }); } }
    this.d.forEach((o, i) => { if (o.on) { o.v.y -= 9.8 * dt; o.v.multiplyScalar(1 - .22 * dt); o.p.addScaledVector(o.v, dt); o.r.x += o.w * dt; o.r.z += o.w * .7 * dt; const gy = height(o.p.x, o.p.z) + .3; if (o.p.y < gy) { o.p.y = gy; o.v.multiplyScalar(.32); o.v.y = Math.abs(o.v.y) * .5; o.w *= .4; if (o.v.length() < 2) o.on = false; } }
      if (dt && o.fire > 0 && t < o.fire + 2) { this.emit({ p: o.p.clone(), v: new V3(rnd(-1, 1), 1, rnd(-1, 1)), life: rnd(.7, 1.6), s0: .7, s1: rnd(2.2, 4), h: Math.max(0, 2.6 * (1 - t / (o.fire + 1.5))), a: .42, tone: .05, up: 2, drag: 1 }); }
      this.deb.setMatrixAt(i, m.compose(o.p, q.setFromEuler(o.r), o.s)); }); this.deb.count = this.d.length; this.deb.instanceMatrix.needsUpdate = true;
    this.p = this.p.filter(o => { if (o.wait > 0) { o.wait -= dt; return true; } o.age += dt; if (o.age > o.life) return false; const u = o.age / o.life; o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.v.y += o.up * dt; o.p.addScaledVector(o.v, dt);
      const s = o.spark ? o.s0 * (1 - u) + .06 : o.s0 + (o.s1 - o.s0) * (1 - (1 - u) ** 2.2), heat = o.h * (o.spark ? 1 - u : Math.exp(-o.age * 2.1) * (1 - u)); this.sp.add(o.p.x, o.p.y, o.p.z, s, heat, o.a * (1 - u) * sm(u, 0, .06), o.seed, o.tone); return true; });
  }
}
