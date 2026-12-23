// 建物：OSM 輪廓擠出，立面由 shader 產生窗格、玻璃反射與入夜燈光，屋頂直接用空拍圖
import * as THREE from 'three';
import { heightAt, aerial, AERIAL_GLSL } from './geo.js';
export const env = { uNight: { value: 0 }, uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uBoom: { value: new THREE.Vector4() }, uScorch: { value: new THREE.Vector4(0, -9999, 0, 1) } };
const SH = `uniform vec4 uBoom,uScorch;float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 q=i.xy+i.z*vec2(37.,17.);
#define HB(o) fract(sin(dot(q+o,vec2(12.9898,78.233)))*43758.5453)
 return mix(mix(mix(HB(vec2(0,0)),HB(vec2(1,0)),f.x),mix(HB(vec2(0,1)),HB(vec2(1,1)),f.x),f.y),mix(mix(HB(vec2(37,17)),HB(vec2(38,17)),f.x),mix(HB(vec2(37,18)),HB(vec2(38,18)),f.x),f.y),f.z);}
uniform sampler2D uShadow;uniform mat4 uShadowM;
float sunVis(vec3 p,vec3 n){vec4 q=uShadowM*vec4(p+n*1.6,1.);vec3 u=q.xyz*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.||u.z>1.)return 1.;
 float s=0.;for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*.9/4096.;s+=step(u.z-.0007,texture2D(uShadow,u.xy+o).r);}
 vec2 e=smoothstep(0.,.05,u.xy)*smoothstep(0.,.05,1.-u.xy);return mix(1.,s/9.,e.x*e.y);}`;
const SHADE = `#include <lights_fragment_end>\n float sv=sunVis(vWP,normalize(vWN));reflectedLight.directDiffuse*=sv;reflectedLight.directSpecular*=sv;`;
const VC = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;attribute vec2 aF;attribute vec4 aI;varying vec2 vF;varying vec4 vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;vWN=mat3(modelMatrix)*normal;vF=aF;vI=aI;');

export function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .93, metalness: 0 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, aerial, env);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=position;vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN;uniform float uNight;${AERIAL_GLSL}${SH}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb=aerialCol(vWP.xz);float lm=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.075,.035),smoothstep(.22,.42,lm)*smoothstep(120.,220.,vWP.y));')
      .replace('#include <emissivemap_fragment>', `{ // 詳細建物範圍外，以光點模擬遠方城市燈火
 vec2 o=max(vec2(-2480.,-2385.)-vWP.xz,vWP.xz-vec2(2570.,2070.));float out1=step(0.,max(o.x,o.y));vec2 q=vWP.xz/17.,id=floor(q),f=fract(q)-.5;float fw=max(fwidth(q.x),fwidth(q.y));
 float r=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5),b=dot(aerialCol(vWP.xz),vec3(.4,.5,.1));float dens=smoothstep(.06,.20,b)*smoothstep(45.,18.,vWP.y)*out1;
 float pt=mix(step(.78,r)*smoothstep(.3,.08,length(f))*3.,.05*(.4+1.2*fract(sin(dot(floor(vWP.xz/140.),vec2(7.1,31.7)))*917.3)),smoothstep(.4,1.2,fw));totalEmissiveRadiance+=mix(vec3(1.,.60,.28),vec3(1.,.85,.65),fract(r*37.))*pt*dens*uNight*uNight*.30;}{vec3 sd=vWP-uScorch.xyz;float sn=bn(vWP*.45)*.6+bn(vWP*1.6)*.4,sr=length(sd)/uScorch.w,k=smoothstep(1.,.35,sr+(sn-.5)*.9);diffuseColor.rgb*=1.-.93*k;totalEmissiveRadiance*=1.-k;totalEmissiveRadiance+=vec3(1.,.22,.03)*k*smoothstep(.62,.8,sn)*smoothstep(.75,.2,sr)*1.6;
 vec3 bd=uBoom.xyz-vWP;float b2=dot(bd,bd);totalEmissiveRadiance+=(diffuseColor.rgb+.015)*vec3(1.,.48,.17)*uBoom.w*2600./(b2+160.)*(.25+.75*max(0.,dot(normalize(bd),normalize(vWN))));}`)
      .replace('#include <lights_fragment_end>', SHADE); }; return m;
}
export function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, aerial, env); s.vertexShader = VC(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP,vWN;varying vec2 vF;varying vec4 vI;uniform float uNight;${AERIAL_GLSL}${SH}
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float box(float x,float a,float b,float w){w=max(w,1e-4);vec2 q=vec2(x-w*.5,x+w*.5);vec2 f=floor(q)*(b-a)+clamp(fract(q)-a,0.,b-a);return (f.y-f.x)/w;}
float gG,gLit;vec3 gEm;`)
    .replace('#include <color_fragment>', `
 float seed=vI.x,st=vI.y,H=vI.z,roof=vI.w;vec3 c;gG=0.;gEm=vec3(0.);
 if(roof>.5){c=st>2.5?vec3(.10,.13,.12):aerialCol(vWP.xz);}
 else{
  float fh=st<.5?3.25:(st<1.5?3.7:4.1),ww=st<.5?3.1+seed*1.6:(st<1.5?(seed>.5?1.6:4.2):1.5);
  if(st>2.5){fh=4.2;ww=1.6;}
  vec2 g=vec2(vF.x/ww,vF.y/fh),fw=max(fwidth(g),vec2(1e-4)),id=floor(g);
  float a=st<.5?.20+seed*.08:(st<1.5?(seed>.5?.10:.03):.05),lo=st<.5?.30:(st<1.5?.32:.10),hi=st<.5?.80:(st<1.5?.86:.985);
  float win=box(g.x,a,1.-a,fw.x)*box(g.y,lo,hi,fw.y);
  float edge=step(vF.y,H-1.2);win*=edge;if(vF.y<4.2&&st<1.5)win=mix(win,.55,.5);
  float r1=hh(vec2(seed*71.3,seed*13.7)),r2=hh(vec2(seed*9.1,seed*47.));
  vec3 wall=st<.5?mix(mix(vec3(.40,.37,.33),vec3(.50,.48,.45),r1),mix(vec3(.30,.20,.15),vec3(.42,.40,.36),r2),step(.72,r2)):mix(vec3(.30,.31,.32),vec3(.46,.44,.41),r1);
  if(st>1.5)wall=mix(vec3(.20,.23,.25),vec3(.38,.38,.37),r1);if(st>2.5)wall=vec3(.115,.165,.150);
  // 磁磚接縫、雨痕、陽台陰影
  float near=smoothstep(.35,.05,max(fw.x,fw.y));
  wall*=1.-.10*near*box(g.y,.0,.05,fw.y);wall*=.86+.14*hh(vec2(floor(vF.x*1.7),seed*99.));wall*=.80+.20*smoothstep(0.,9.,vF.y);
  if(st<.5){float bal=step(.5,hh(vec2(id.x,seed*31.)));wall*=1.-.42*bal*box(g.y,.80,.99,fw.y);win*=1.-.35*bal;wall=mix(wall,wall*.55,near*box(g.x,.86,.97,fw.x)*box(g.y,.35,.6,fw.y)*step(.45,hh(id+seed*17.)));}
  vec3 glass=st>2.5?vec3(.030,.062,.055):(st>1.5?mix(vec3(.018,.032,.042),vec3(.04,.05,.052),r2):vec3(.022,.027,.032));
  float rnd=hh(id+seed*131.),avgF=smoothstep(.5,1.6,max(fw.x,fw.y));
  glass=mix(glass,glass+vec3(.10,.095,.085)*step(.6,rnd),(1.-avgF)*step(st,1.5));
  c=mix(wall,glass,win);gG=win;
  float p=st<.5?.30:(st<1.5?.34:.25),fl=step(.42,hh(vec2(id.y,seed*57.)));p*=st<.5?1.:(.35+1.1*fl);
  float lit=mix(step(1.-p*uNight,rnd),p*uNight,avgF);
  vec3 lc=st<.5?mix(vec3(1.,.58,.26),vec3(.88,.92,.95),step(.70,hh(id.yx+seed*7.))):mix(vec3(1.,.72,.42),vec3(.90,.93,.92),r1*r1);
  gEm=lc*lit*win*(.25+.75*hh(id+3.7))*mix(.42,.8,uNight)*(st>.5?.62:1.);
 }
 diffuseColor.rgb=c;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.86,.09,gG);')
    .replace('#include <normal_fragment_maps>', `if(vI.w<.5&&gG>.01){vec2 pid=floor(vec2(vF.x/1.6,vF.y/4.));vec3 jt=vec3(hh(pid+vI.x*7.)-.5,hh(pid+vI.x*3.+9.)-.5,hh(pid+5.)-.5);normal=normalize(normal+jt*.022*gG);}`)
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gG*(vI.y>1.5?.55:.18);if(metalnessFactor>.0)diffuseColor.rgb=mix(diffuseColor.rgb,vI.y>2.5?vec3(.17,.33,.29):(vI.y>1.5?vec3(.28,.34,.38):vec3(.2)),gG*(vI.y>1.5?.55:.18));')
    .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=gEm;{vec3 sd=vWP-uScorch.xyz;float sn=bn(vWP*.45)*.6+bn(vWP*1.6)*.4,sr=length(sd)/uScorch.w,k=smoothstep(1.,.35,sr+(sn-.5)*.9);diffuseColor.rgb*=1.-.93*k;totalEmissiveRadiance*=1.-k;totalEmissiveRadiance+=vec3(1.,.22,.03)*k*smoothstep(.62,.8,sn)*smoothstep(.75,.2,sr)*1.6;
 vec3 bd=uBoom.xyz-vWP;float b2=dot(bd,bd);totalEmissiveRadiance+=(diffuseColor.rgb+.015)*vec3(1.,.48,.17)*uBoom.w*2600./(b2+160.)*(.25+.75*max(0.,dot(normalize(bd),normalize(vWN))));}`)
    .replace('#include <lights_fragment_end>', SHADE); };
  return m;
}
class Builder {
  constructor() { this.p = []; this.n = []; this.f = []; this.i = []; this.ix = []; }
  v(x, y, z, nx, ny, nz, u, w, info) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.f.push(u, w); this.i.push(...info); return this.p.length / 3 - 1; }
  quadStrip(A, ya, B, yb, base, info, u0 = 0) { // 上下兩圈多邊形之間的牆
    let u = u0; const n = A.length;
    for (let k = 0; k < n; k++) { const a = A[k], b = A[(k + 1) % n], c = B[k], d = B[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || .01;
      const e1 = [b[0] - a[0], 0, b[1] - a[1]], e2 = [c[0] - a[0], yb - ya, c[1] - a[1]]; let nx = e2[1] * e1[2] - e2[2] * e1[1], ny = e2[2] * e1[0] - e2[0] * e1[2], nz = e2[0] * e1[1] - e2[1] * e1[0]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const q = this.v(a[0], ya, a[1], nx, ny, nz, u, ya - base, info); this.v(b[0], ya, b[1], nx, ny, nz, u + L, ya - base, info); this.v(d[0], yb, d[1], nx, ny, nz, u + L, yb - base, info); this.v(c[0], yb, c[1], nx, ny, nz, u, yb - base, info);
      this.ix.push(q, q + 2, q + 1, q, q + 3, q + 2); u += L; } }
  cap(P, y, info, up = 1) { const t = THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(q[0], q[1])), []), s = this.p.length / 3; for (const q of P) this.v(q[0], y, q[1], 0, up, 0, 0, 0, info); for (const [a, b, c] of t) up > 0 ? this.ix.push(s + a, s + c, s + b) : this.ix.push(s + a, s + b, s + c); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(this.f, 2)); g.setAttribute('aI', new THREE.Float32BufferAttribute(this.i, 4)); g.setIndex(this.ix); g.computeBoundingSphere(); return g; }
}
const cells = new Map(), CS = 400, key = (x, z) => Math.floor(x / CS) + ',' + Math.floor(z / CS);
export function hitBuilding(x, y, z) { for (const b of cells.get(key(x, z)) || []) if (y < b.t && y > b.b && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) { let c = false; const P = b.P; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; if (c) return true; } return false; }

export async function buildCity(scene) {
  const d = await (await fetch('data/xinyi_city.json')).json(), chunks = new Map(), mat = facadeMaterial(), group = new THREE.Group();
  const reg = (P, b, t) => { const xs = P.map(q => q[0]), zs = P.map(q => q[1]), o = { P, b, t, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; for (let i = Math.floor(o.x0 / CS); i <= Math.floor(o.x1 / CS); i++) for (let j = Math.floor(o.z0 / CS); j <= Math.floor(o.z1 / CS); j++) { const k = i + ',' + j; (cells.get(k) || cells.set(k, []).get(k)).push(o); } };
  d.b.forEach((r, id) => {
    const P = []; for (let i = 3; i < r.length; i += 2) P.push([r[i], r[i + 1]]); const [st, h, mn] = r; let g = 1e9; for (const q of P) g = Math.min(g, heightAt(q[0], q[1]));
    const k = key(P[0][0], P[0][1]), B = chunks.get(k) || chunks.set(k, new Builder()).get(k), seed = (id * .61803) % 1, y0 = mn > 0 ? g + mn : g - 4, y1 = g + h;
    B.quadStrip(P, y0, P, y1, g, [seed, st, h, 0]); B.cap(P, y1 - (h > 8 ? .9 : 0), [seed, st, h, 1]); if (mn > 0) B.cap(P, y0, [seed, 0, h, 1], -1); reg(P, y0, y1);
    // 高樓屋突：機房與水塔
    if (h > 24 && !mn) { let cx = 0, cz = 0; for (const q of P) { cx += q[0] / P.length; cz += q[1] / P.length; } const s = .34, Q = P.map(q => [cx + (q[0] - cx) * s, cz + (q[1] - cz) * s]); B.quadStrip(Q, y1 - 1, Q, y1 + 3.6 + seed * 3, y1 + 30, [seed, 0, 0, 0]); B.cap(Q, y1 + 3.6 + seed * 3, [seed, 0, 0, 1]); }
  });
  build101(chunks.set('101', new Builder()).get('101'), d.tower, reg);
  for (const [, B] of chunks) if (B.p.length) group.add(new THREE.Mesh(B.geo(), mat));
  scene.add(group); return { group, lamps: lamps(d.lamps, scene), roads: d.roads, tower: d.tower };
}
function build101(B, t, reg) {
  const [cx, cz] = t.c, g = heightAt(cx, cz), c = Math.cos(t.rot), s = Math.sin(t.rot);
  // 方形平面、每角兩道內縮（101 的「雙折角」）
  const sq = (w, k = .11) => { const a = w, b = w * (1 - k), e = w * (1 - 2 * k); return [[-e, -a], [e, -a], [e, -b], [b, -b], [b, -e], [a, -e], [a, e], [b, e], [b, b], [e, b], [e, a], [-e, a], [-e, b], [-b, b], [-b, e], [-a, e], [-a, -e], [-b, -e], [-b, -b], [-e, -b]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]); };
  const cir = (r, n = 20, ox = 0, oz = 0) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n, x = ox + r * Math.cos(a), z = oz + r * Math.sin(a); return [cx + x * c - z * s, cz + x * s + z * c]; });
  const G = h => [.37, 3, h, 0], M = [.2, 3, 0, 1], seg = (w0, y0, w1, y1, k) => { B.quadStrip(sq(w0, k), g + y0, sq(w1, k), g + y1, g, G(1e4)); }, slab = (w, y0, y1) => { B.quadStrip(sq(w), g + y0, sq(w), g + y1, g, M); B.cap(sq(w), g + y1, M); B.cap(sq(w), g + y0, M, -1); };
  seg(31.5, -4, 23.0, 107); slab(24.2, 107, 109.5); seg(22.2, 109.5, 22.2, 114); let y = 114;
  for (let i = 0; i < 8; i++) { seg(22.0, y, 26.3, y + 31.2); slab(27.6, y + 31.2, y + 33); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = 3.2, o = 26.2, P = [[-w, -1.2], [w, -1.2], [w, 1.2], [-w, 1.2]].map(([a, b]) => { const X = x ? x * o + b : a, Z = z ? z * o + b : a; return [cx + X * c - Z * s, cz + X * s + Z * c]; }); const area = P.reduce((q, p, i) => q + p[0] * P[(i + 1) % 4][1] - P[(i + 1) % 4][0] * p[1], 0); if (area < 0) P.reverse(); B.quadStrip(P, g + y + 26, P, g + y + 33.6, g, M); B.cap(P, g + y + 33.6, M); } y += 33.55; }
  seg(21, y, 20, y + 9); slab(21.5, y + 9, y + 10.5); y += 10.5; seg(15.5, y, 14.5, y + 17); slab(16, y + 17, y + 18); y += 18; seg(11, y, 9.5, y + 13); slab(11, y + 13, y + 14); y += 14; seg(6.5, y, 5.5, 438); slab(7, 438, 439.5);
  let py = 439.5, pr = 3.4; for (const [yy, r] of [[448, 3.1], [448.5, 2.3], [470, 1.9], [470.5, 1.4], [492, 1.0], [508, .18]]) { B.quadStrip(cir(pr), g + py, cir(r), g + yy, g, M); py = yy; pr = r; }
  // 古錢幣裝飾（四面）
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), ring = r => Array.from({ length: 24 }, (_, i) => { const t = 2 * Math.PI * i / 24; return [r * Math.cos(t), r * Math.sin(t)]; }), at = (u, v, o) => { const X = ca * o - sa * u, Z = sa * o + ca * u; return [cx + X * c - Z * s, g + 111.5 + v, cz + X * s + Z * c]; };
    const nrm = [ca * c - sa * s, 0, ca * s + sa * c], O = ring(6.5), base = B.p.length / 3; for (const [u, v] of O) B.v(...at(u, v, 24.8), ...nrm, 0, 0, M); for (let i = 1; i < 23; i++) B.ix.push(base, base + i, base + i + 1, base, base + i + 1, base + i); }
  reg(sq(27), g - 4, g + 440); reg(sq(4), g, g + 508);
}
function lamps(L, scene) {
  const n = L.length / 2, p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = L[i * 2]; p[i * 3 + 2] = L[i * 2 + 1]; p[i * 3 + 1] = heightAt(L[i * 2], L[i * 2 + 1]) + 8; k[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: env.uNight, uPx: { value: 900 } }, vertexShader: 'attribute float k;varying float vK,vA;uniform float uPx;void main(){vK=k;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float s=uPx*5./-v.z;vA=min(1.,s*s/4.);gl_PointSize=clamp(s,2.,26.);}', fragmentShader: 'varying float vK,vA;uniform float uNight;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*5.)*smoothstep(1.,.7,d);gl_FragColor=vec4(mix(vec3(1.,.55,.2),vec3(1.,.86,.66),vK)*a*vA*uNight*uNight*2.6,1.);}' });
  const o = new THREE.Points(g, m); o.renderOrder = 2; scene.add(o); return o;
}
/** 太陽靜態陰影圖：太陽位置改變時才重畫一次 */
export function bakeShadow(renderer, meshes, sunDir) {
  const S = 2700, cam = new THREE.OrthographicCamera(-S, S, S, -S, 10, 12000); cam.position.copy(sunDir).multiplyScalar(6000).add(new THREE.Vector3(0, 100, 0)); cam.lookAt(0, 100, 0); cam.updateMatrixWorld();
  const rt = env._rt || (env._rt = new THREE.WebGLRenderTarget(4096, 4096, { depthTexture: new THREE.DepthTexture(4096, 4096, THREE.UnsignedIntType) })), sc = new THREE.Scene(), par = meshes.map(m => m.parent); meshes.forEach(m => sc.add(m)); sc.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); meshes.forEach((m, i) => par[i].add(m));
  env.uShadow.value = rt.depthTexture; env.uShadowM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
}
