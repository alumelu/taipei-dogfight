// F-16 載入與塗裝：面板線、鉚釘、髒污、標誌都在載入時畫成投影貼圖，再由 shader 依法線方向混合
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const S0 = 8.2, LEN = 16.4, SMIN = -1;              // 投影範圍：s = -1 .. 15.4
const HX = 5.2, YMIN = -1.7, YMAX = 3.6;
const W = 4096, PX = W / LEN;
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function canvas(w, h, fill) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (fill) { g.fillStyle = fill; g.fillRect(0, 0, w, h); } return [c, g]; }
function tex(c, srgb) { const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }

// 通道：R=凹線、G=髒污、B=面板色差。背景 R=0 G=0 B=128
function detailMap(kind, rnd) {
  const H = Math.round((kind === 'top' ? HX : YMAX - YMIN) * PX), [c, g] = canvas(W, H, 'rgb(0,0,128)');
  const X = s => (s - SMIN) * PX, Y = v => kind === 'top' ? v * PX : (YMAX - v) * PX;
  g.globalCompositeOperation = 'lighter';
  // 面板色差
  for (let i = 0; i < 90; i++) { const a = rnd() * 14, b = kind === 'top' ? rnd() * 5 : -1.3 + rnd() * 4.4, w = .3 + rnd() * 1.1, h = .15 + rnd() * .5; g.fillStyle = `rgba(0,0,${20 + rnd() * 26 | 0},1)`; g.fillRect(X(a), Y(b), w * PX, h * PX); }
  // 煙燻與油漬：順氣流方向的長條
  for (let i = 0; i < 620; i++) {
    const a = rnd() * 14.5, b = kind === 'top' ? rnd() * 5 : -1.35 + rnd() * 4.6, l = .15 + rnd() * rnd() * 2.2, w = .006 + rnd() * .03, q = .10 + rnd() * .25;
    const gr = g.createLinearGradient(X(a), 0, X(a + l), 0); gr.addColorStop(0, `rgba(0,255,0,${q})`); gr.addColorStop(1, 'rgba(0,255,0,0)'); g.fillStyle = gr; g.fillRect(X(a), Y(b), l * PX, w * PX);
  }
  for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H, r = 20 + rnd() * 150, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,255,0,${.04 + rnd() * .1})`); gr.addColorStop(1, 'rgba(0,255,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.globalCompositeOperation = 'source-over';
  const line = (pts, w = 1.5, a = .8) => { g.strokeStyle = `rgba(255,60,110,${a})`; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([s, v], i) => i ? g.lineTo(X(s), Y(v)) : g.moveTo(X(s), Y(v))); g.stroke(); };
  const rivets = (a, b, st = .035) => { const n = Math.hypot(b[0] - a[0], b[1] - a[1]) / st | 0; g.fillStyle = 'rgba(190,40,120,.5)'; for (let i = 1; i < n; i++) { const t = i / n; g.beginPath(); g.arc(X(a[0] + (b[0] - a[0]) * t), Y(a[1] + (b[1] - a[1]) * t), 1.15, 0, 7); g.fill(); } };
  const seam = (a, b) => { line([a, b]); const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * .024, ny = (b[0] - a[0]) / d * .024; rivets([a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny]); rivets([a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny]); };
  const hatch = (s, v, w, h, r = .03) => { g.strokeStyle = 'rgba(255,60,120,.85)'; g.lineWidth = 1.4; g.beginPath(); g.roundRect(X(s), Y(v), w * PX, h * PX, r * PX); g.stroke(); const m = .02; for (const y of [m, h - m]) { const y0 = kind === 'top' ? v + y : v - y; rivets([s + m, y0], [s + w - m, y0], .04); } };
  if (kind === 'top') {
    // 機身環框
    for (const s of [2, 2.62, 5.95, 6.6, 7.35, 8.1, 8.9, 9.7, 10.5, 11.3, 12.1, 12.9, 13.6]) seam([s, 0], [s, s > 6.9 && s < 11.1 ? 1.15 : 1.0]);
    seam([6, .3], [13.8, .3]); seam([5.9, .92], [11.1, 1.02]); seam([3.6, .56], [6.9, 1.12]);
    // 機翼：翼梁沿展向、翼肋沿弦向
    const le = x => 7.065 + (x - 1.15) * .8392, ch = x => 4.035 - (x - 1.15) * .8392, at = (x, u) => [le(x) + ch(x) * u, x];
    for (const u of [.15, .30, .46, .62, .775]) seam(at(1.36, u), at(4.5, u));
    for (const x of [1.36, 1.83, 2.35, 3.05, 3.72, 3.95, 4.3]) seam(at(x, .15), at(x, x > 3.7 ? .97 : .775));
    for (let i = 0; i < 26; i++) { const x = 1.45 + rnd() * 2.7, u = .18 + rnd() * .5, p = at(x, u); hatch(p[0], p[1], .10 + rnd() * .2, .07 + rnd() * .12); }
    // 平尾
    const sl = x => 11.95 + (x - 1.14) * .836, sc = x => 2.33 - (x - 1.14) * .8545; const st = (x, u) => [sl(x) + sc(x) * u, x];
    for (const u of [.18, .5, .8]) seam(st(1.2, u), st(2.75, u)); for (const x of [1.45, 1.9, 2.35]) seam(st(x, .02), st(x, .98));
    for (let i = 0; i < 16; i++) hatch(6.2 + rnd() * 7, .05 + rnd() * .6, .18 + rnd() * .4, .1 + rnd() * .16);
    // 加油口
    hatch(7.0, .0, .5, .13, .02); hatch(7.62, .0, .34, .1, .02);
  } else {
    for (const s of [2, 2.62, 3.3, 4.1, 4.9, 5.6, 6.35, 7.1, 7.9, 8.7, 9.5, 10.3, 11.1, 11.9, 12.7, 13.4, 13.9]) seam([s, s < 2.7 ? .42 : 1.0], [s, -1.36]);
    seam([2, -.12], [13.9, -.02]); seam([2, .24], [6, .34]); seam([4.6, -.86], [12.6, -.62]); seam([5, .52], [13.8, .46]);
    for (const [s, v, w, h] of [[2.12, .20, .42, .28], [2.12, -.18, .42, .24], [2.7, -.18, .5, .3], [3.36, .16, .6, .24], [3.36, -.2, .62, .3], [4.18, -.18, .5, .28], [5.0, .44, .55, .2], [5.68, -.7, .5, .13], [6.45, -.72, .5, .2], [7.2, -.2, .5, .26], [7.96, -.62, .6, .2], [8.8, -.22, .5, .3], [9.6, -.2, .5, .24], [10.4, .38, .5, .26], [11.2, -.16, .55, .26], [12.0, .36, .5, .26], [12.8, -.1, .4, .2], [5.0, -.95, .7, .18], [6.4, -.92, .55, .2], [8.0, -.9, .6, .14]]) hatch(s, v, w, h);
    // 垂尾
    const L = z => 10.55 + (z - .7) * 1.0654, C = z => 3.4 - (z - .7) * .8346, f = (z, u) => [L(z) + C(z) * u, z];
    for (const u of [.12, .3, .5, .7]) seam(f(.75, u), f(3.25, u)); for (const z of [.98, 1.45, 1.95, 2.45, 2.95, 3.14]) seam(f(z, .02), f(z, .985));
    hatch(12.5, 1.8, .4, .22); hatch(12.95, 2.75, .28, .2);
    // 機砲口後方煙燻
    const gr = g.createLinearGradient(X(5.6), 0, X(7.4), 0); gr.addColorStop(0, 'rgba(0,210,128,.6)'); gr.addColorStop(1, 'rgba(0,210,128,0)'); g.fillStyle = gr; g.fillRect(X(5.6), Y(.44), 1.8 * PX, .22 * PX);
  }
  return tex(c);
}

function sun(g, x, y, r, disc, white) { // 青天白日徽：12 道光芒
  g.fillStyle = disc; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = white; g.beginPath();
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, b = Math.PI / 12, R = r * .88, q = r * .5; g.moveTo(x + R * Math.sin(a), y - R * Math.cos(a)); g.lineTo(x + q * Math.sin(a + b), y - q * Math.cos(a + b)); g.lineTo(x + q * Math.sin(a - b), y - q * Math.cos(a - b)); g.closePath(); }
  g.fill(); g.fillStyle = disc; g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.fill(); g.fillStyle = white; g.beginPath(); g.arc(x, y, r * .44, 0, 7); g.fill();
}
// 上半＝右側、下半＝左側（文字已各自轉正）
function markMap(serial) {
  const H = Math.round((YMAX - YMIN) * PX), [c, g] = canvas(W, H * 2); const DK = 'rgba(48,52,56,.92)';
  for (const side of [0, 1]) {
    const put = (s, v, fn) => { g.save(); g.translate((s - SMIN) * PX, side * H + (YMAX - v) * PX); if (side === 0) g.scale(-1, 1); fn(); g.restore(); };
    const text = (s, v, t, size, col = DK, font = 'bold') => put(s, v, () => { g.fillStyle = col; g.font = `${font} ${size * PX}px "Helvetica Neue",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); });
    text(13.05, 1.98, serial, .34); text(13.25, 1.62, 'ROCAF', .10);
    put(6.75, -.70, () => sun(g, 0, 0, .27 * PX, 'rgb(38,52,92)', 'rgb(214,218,222)'));
    text(3.05, .02, 'RESCUE', .055, 'rgba(150,120,40,.9)'); put(3.05, -.08, () => { g.fillStyle = 'rgba(160,125,35,.9)'; g.beginPath(); g.moveTo(-.09 * PX, -.035 * PX); g.lineTo(.09 * PX, 0); g.lineTo(-.09 * PX, .035 * PX); g.fill(); });
    text(5.25, -.98, 'DANGER', .07, 'rgba(160,40,36,.9)'); put(5.02, -.98, () => { g.strokeStyle = 'rgba(160,40,36,.9)'; g.lineWidth = .018 * PX; g.beginPath(); g.moveTo(0, .13 * PX); g.lineTo(-.12 * PX, -.08 * PX); g.lineTo(.12 * PX, -.08 * PX); g.closePath(); g.stroke(); });
    text(2.4, .30, serial, .10);
    for (let i = 0; i < 34; i++) { const s = 2.2 + (i * 1.618 % 1) * 11, v = -.6 + (i * .377 % 1) * 1.1; text(s, v, ['NO STEP', 'GND HERE', 'HYD', 'OXYGEN', 'J1', '28V DC'][i % 6], .022, 'rgba(50,54,58,.75)'); }
  }
  return tex(c, true);
}

export const shared = {};
function build(serial) {
  const rnd = mulberry(1970);
  return { uTop: { value: detailMap('top', rnd) }, uSide: { value: detailMap('side', rnd) }, uMark: { value: markMap(serial) } };
}

function skinMaterial(u, pivot, opt) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: opt.metal ?? .28, roughness: opt.rough ?? .5, vertexColors: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u, { uPivot: { value: pivot } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAP,vAN;uniform vec3 uPivot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAP=position+uPivot;vAN=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAP,vAN;uniform sampler2D uTop,uSide,uMark;float gLine,gDirt;
      vec2 sideUv(vec3 p){return vec2((p.z+${S0.toFixed(1)}-(${SMIN.toFixed(1)}))/${LEN.toFixed(1)},(${YMAX.toFixed(1)}-p.y)/${(YMAX - YMIN).toFixed(1)});}
      vec2 topUv(vec3 p){return vec2((p.z+${S0.toFixed(1)}-(${SMIN.toFixed(1)}))/${LEN.toFixed(1)},abs(p.x)/${HX.toFixed(1)});}
      float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `
      vec3 an=normalize(vAN);float kt=smoothstep(.45,.75,abs(an.y));
      vec3 dt=mix(texture2D(uSide,sideUv(vAP)).rgb,texture2D(uTop,topUv(vAP)).rgb,kt);
      gLine=dt.r;gDirt=dt.g;
      float s=vAP.z+${S0.toFixed(1)};
      // 兩段灰：上表面與脊背較深，邊界為噴塗柔邊
      float wob=(n3(vAP*1.7)-.5)*.35;
      float dark=smoothstep(.22,.50,vAP.y+wob+an.y*.22)*(1.-smoothstep(1.35,1.75,vAP.y))*smoothstep(3.2,4.6,s+wob);
      dark=max(dark*smoothstep(-.2,.5,an.y+.25),0.)*(1.-smoothstep(1.25,1.7,abs(vAP.x)+wob));
      vec3 lt=vec3(.200,.218,.232),dk=vec3(.072,.081,.089);
      vec3 col=mix(lt,dk,dark*.88)${opt.radome ? '*vec3(.62,.63,.64)' : ''};
      col*=.93+.14*n3(vAP*2.3)+(dt.b-.5)*.55;
      col*=.95+.10*n3(vAP*vec3(38.,38.,6.));
      col=mix(col,vec3(.075,.068,.060),clamp(gDirt*.62+smoothstep(12.6,14.2,s)*.32*n3(vAP*5.),0.,.75));
      col*=1.-gLine*.62;
      #ifndef NOMARK
      vec2 mu=sideUv(vAP);mu.y=clamp(mu.y,0.,1.)*.5+(vAP.x<0.?.5:0.);
      vec4 mk=texture2D(uMark,mu);col=mix(col,mk.rgb,mk.a*(1.-kt)*step(abs(vAP.x),1.2)*.92);
      #endif
      float ao=vColor.r;diffuseColor.rgb=col*mix(.42,1.,ao);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness+gDirt*.3-.07+.16*n3(vAP*7.)+gLine*.2,.2,1.);`)
      .replace('#include <normal_fragment_maps>', `
      { float px=length(fwidth(vAP)),bf=1.-smoothstep(.006,.03,px);float hh=-gLine*.0032*bf-bf*${(opt.wave ?? .0011).toFixed(4)}*n3(vAP*vec3(5.,5.,3.4));
        vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition),r1=cross(dpy,normal),r2=cross(normal,dpx);float det=dot(dpx,r1);
        vec3 gr=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize(abs(det)*normal-gr);}`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=vColor.r;reflectedLight.indirectSpecular*=vColor.r*vColor.r;`);
  };
  m.customProgramCacheKey = () => 'skin' + JSON.stringify(opt); return m;
}
const flat = (c, r, m, e) => { const x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, vertexColors: true }); x.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vColor.r;reflectedLight.indirectSpecular*=vColor.r*vColor.r;'); }; if (e) { x.emissive.set(e); x.emissiveIntensity = 1; } return x; };

export async function loadF16(variant = 'C', serial = variant === 'D' ? '6851' : '6871') {
  const g = (await new GLTFLoader().loadAsync(`assets/f16${variant.toLowerCase()}.glb`)).scene, u = build(serial);
  const mats = {
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9c8a5a, metalness: .0, roughness: .03, transparent: true, opacity: .26, envMapIntensity: 1.5, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: .02, side: THREE.DoubleSide, depthWrite: false }),
    nozzle: flat(0x57524c, .42, .85), nozzle_in: flat(0x6a5f52, .65, .4), dark: flat(0x111315, .8, .1), seat: flat(0x23261f, .85, 0), helmet: flat(0x8a8e8c, .35, 0), suit: flat(0x23281b, .92, 0),
    missile: flat(0x8d9294, .42, .1), rail: flat(0x4a4f53, .5, .4), screen: flat(0x061410, .2, 0, 0x0c3a2a), lens: flat(0x0a0c12, .06, .3), frame: flat(0x34393d, .5, .4),
    light_r: flat(0x400000, .3, 0, 0xff1808), light_g: flat(0x003010, .3, 0, 0x10ff50), light_w: flat(0x333333, .3, 0, 0xffffff),
  };
  for (const k of ['light_r', 'light_g', 'light_w']) mats[k].emissiveIntensity = 9;
  mats.nozzle_in.side = THREE.DoubleSide; mats.dark.side = THREE.DoubleSide;
  const parts = {};
  g.traverse(o => {
    if (!o.isMesh) return; const n = o.material.name, holder = o.parent !== g && o.parent.type === 'Group' ? o.parent : o;
    o.material = n === 'skin' ? skinMaterial(u, holder.position.clone(), {}) : n === 'radome' ? skinMaterial(u, holder.position.clone(), { radome: 1, metal: 0, rough: .62, wave: 0 }) : n === 'tank' ? skinMaterial(u, new THREE.Vector3(), { metal: .2, rough: .55 }) : mats[n];
    o.castShadow = n !== 'glass'; o.receiveShadow = true; if (n === 'glass') o.renderOrder = 5;
    const nm = holder.name; if (/^(flaperon|stab|rudder|lef)/.test(nm)) { parts[nm] = holder; if (holder.userData.axis) holder.userData.ax = new THREE.Vector3(...holder.userData.axis).normalize(); }
  });
  const root = new THREE.Group(); root.add(g); root.userData = { parts, mats };
  return root;
}
/** 舵面：roll、pitch、yaw 皆為 -1..1 */
export function setControls(ac, roll, pitch, yaw, flap = 0) {
  const p = ac.userData.parts, d = Math.PI / 180, rot = (n, a) => p[n] && p[n].userData.ax && p[n].quaternion.setFromAxisAngle(p[n].userData.ax, a * d);
  // R 的軸指向 +X、L 指向 -X
  rot('flaperon_R', -roll * 18 + flap * 18); rot('flaperon_L', -roll * 18 - flap * 18);
  rot('stab_R', -pitch * 11 - roll * 5); rot('stab_L', pitch * 11 - roll * 5); rot('rudder', yaw * 22);
}
