// 敵機載入與塗裝：上、下、側三張投影貼圖，三級精細度（近 15 萬面、中 3 萬、遠數千）
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const V3 = THREE.Vector3, mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 16; t.minFilter = THREE.LinearMipmapLinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const W = 4096;

/** 畫圖工具：座標為公尺 (s, v)。通道 R=凹線 G=髒污 B=明暗（128 為不變） */
function sheet(cfg, kind, rnd) {
  const [lo, hi] = kind === 'side' ? [cfg.y0, cfg.y1] : [0, cfg.hx], PX = W / cfg.len, H = Math.round((hi - lo) * PX), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const X = s => (s + 1) * PX, Y = v => kind === 'side' ? (hi - v) * PX : v * PX; g.fillStyle = 'rgb(0,0,128)'; g.fillRect(0, 0, W, H);
  const path = pts => { g.beginPath(); pts.forEach(([s, v], i) => i ? g.lineTo(X(s), Y(v)) : g.moveTo(X(s), Y(v))); };
  const k = {
    g, X, Y, PX,
    fill(pts, b) { path(pts); g.fillStyle = `rgb(0,0,${b})`; g.fill(); },
    line(pts, a = .8, w = 1.5) { g.strokeStyle = `rgba(255,60,104,${a})`; g.lineWidth = w; g.lineJoin = 'round'; path(pts); g.stroke(); },
    rivets(a, b, st = .05) { const n = Math.hypot(b[0] - a[0], b[1] - a[1]) / st | 0; g.fillStyle = 'rgba(170,40,116,.42)'; for (let i = 1; i < n; i++) { g.beginPath(); g.arc(X(a[0] + (b[0] - a[0]) * i / n), Y(a[1] + (b[1] - a[1]) * i / n), .95, 0, 7); g.fill(); } },
    seam(a, b, al) { k.line([a, b], al); const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * .035, ny = (b[0] - a[0]) / d * .035; k.rivets([a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny]); k.rivets([a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny]); },
    /** 鋸齒接縫：a→b 方向，齒高 h、齒數 n */
    saw(a, b, h, n) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d * h, ny = (b[0] - a[0]) / d * h, p = [a]; for (let i = 0; i < n; i++) { const m = (i + .5) / n, e = (i + 1) / n; p.push([a[0] + (b[0] - a[0]) * m + nx, a[1] + (b[1] - a[1]) * m + ny], [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]); } return p; },
    /** 前後緣鋸齒的艙門；half=true 時內側邊貼中線 */
    door(s0, s1, v0, v1, h = .16, n = 2, a = .95) { const f = k.saw([s0, v0], [s0, v1], h, n), r = k.saw([s1, v1], [s1, v0], h, n), p = [...f, ...r, f[0]]; path(p); g.fillStyle = `rgba(0,0,${118 + rnd() * 20 | 0},.9)`; g.fill(); k.line(p, a, 1.8); const m = .05; k.rivets([s0 + h, v0 + m], [s1 - h, v0 + m]); k.rivets([s0 + h, v1 - m], [s1 - h, v1 - m]); },
    hatch(s, v, w, h) { g.strokeStyle = 'rgba(255,60,110,.7)'; g.lineWidth = 1.4; g.beginPath(); const x = X(s), y = Y(v), a = w * PX, b = h * PX, t = Math.min(a, b) * .28; g.moveTo(x, y + b / 2); g.lineTo(x + t, y); g.lineTo(x + a - t, y); g.lineTo(x + a, y + b / 2); g.lineTo(x + a - t, y + b); g.lineTo(x + t, y + b); g.closePath(); g.stroke(); },
    tones(n, amp) { for (let i = 0; i < n; i++) { const a = rnd() * cfg.len - 1, b = lo + rnd() * (hi - lo), w = .3 + rnd() * 1.5, h = .15 + rnd() * .7, q = rnd() < .5 ? 0 : 255; g.fillStyle = `rgba(0,0,${q},${rnd() * amp})`; g.fillRect(X(a), Y(b), w * PX, h * PX); } },
    dirt(n, amp = 1) { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const a = rnd() * cfg.len - 1, b = lo + rnd() * (hi - lo), l = .2 + rnd() * rnd() * 2.4, w = .006 + rnd() * .03, gr = g.createLinearGradient(X(a), 0, X(a + l), 0); gr.addColorStop(0, `rgba(0,255,0,${(.06 + rnd() * .2) * amp})`); gr.addColorStop(1, 'rgba(0,255,0,0)'); g.fillStyle = gr; g.fillRect(X(a), Y(b), l * PX, w * PX); }
      for (let i = 0; i < n / 3; i++) { const x = rnd() * W, y = rnd() * H, r = 20 + rnd() * 140, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,255,0,${(.03 + rnd() * .09) * amp})`); gr.addColorStop(1, 'rgba(0,255,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.globalCompositeOperation = 'source-over'; },
    /** 低可視軍徽（只用明暗表現） */
    star(s, v, r, b = 176) { g.save(); g.translate(X(s), Y(v)); g.rotate(Math.PI / 2); badge(g, r * PX, `rgb(0,20,${b})`); g.restore(); },
    tex: () => tex(c)
  }; return k;
}
/** 軍徽外框：五角星加左右橫條 */
function badge(g, r, col, txt) {
  g.strokeStyle = g.fillStyle = col; g.lineWidth = r * .085; g.lineJoin = 'miter'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .40 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.stroke();
  for (const k of [1, -1]) for (const y of [-.24, .02, .28]) { g.beginPath(); g.moveTo(k * r * (y < 0 ? .98 : .74), y * r); g.lineTo(k * r * 1.75, y * r); g.stroke(); } for (const k of [1, -1]) { g.beginPath(); g.moveTo(k * r * 1.72, -.28 * r); g.lineTo(k * r * 1.72, .32 * r); g.stroke(); }
  if (txt) { g.font = `700 ${r * .42}px "PingFang SC","Noto Sans CJK SC",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('八一', 0, r * .06); }
}
function marks(cfg) {
  const PX = W / cfg.len, H = Math.round((cfg.y1 - cfg.y0) * PX), c = document.createElement('canvas'); c.width = W; c.height = H * 2; const g = c.getContext('2d');
  for (const side of [0, 1]) { const put = (s, v, fn, rot = 0) => { g.save(); g.translate((s + 1) * PX, side * H + (cfg.y1 - v) * PX); if (side === 0) g.scale(-1, 1); g.rotate(rot * (side ? 1 : -1)); fn(PX); g.restore(); };
    cfg.marks({ badge: (s, v, r, col) => put(s, v, p => badge(g, r * p, col, true)), text: (s, v, t, size, col, rot) => put(s, v, p => { g.fillStyle = col; g.font = `700 ${size * p}px "Helvetica Neue",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); }, rot), tri: (s, v, r, col) => put(s, v, p => { g.strokeStyle = col; g.lineWidth = r * p * .16; g.beginPath(); g.moveTo(0, -r * p); g.lineTo(r * p, r * .8 * p); g.lineTo(-r * p, r * .8 * p); g.closePath(); g.stroke(); }) }); }
  return tex(c, true);
}

const LOW = 'rgba(150,158,164,.85)', J20_LE = x => 10.8 + (x - 1.5) * 1.1, J20_TE = x => 18.49 - (x - 1.5) * .178;
const CFG = {
  j20: {
    file: 'j20', name: '殲 20', s0: 12, len: 22.6, hx: 6.7, y0: -1.5, y1: 3.0, span: 6.5, tip: [6.45, .2, 5.2], nz: [[-.575, 0, 9.0], [.575, 0, 9.0]], nr: .42, base: [.062, .069, .076], radome: [.90, .92, .94], sheen: .42, metal: .22, box: [21.2, 13, 4.7],
    top(k) {
      k.tones(150, .10);
      // 前緣與後緣的吸波材料帶
      const le = J20_LE, te = J20_TE; k.fill([[le(2.75), 2.75], [le(6.5), 6.5], [le(6.5) + .16, 6.5], [le(2.75) + .55, 2.75]], 150); k.fill([[te(2.0) - .16, 2.0], [te(6.5) - .10, 6.5], [te(6.5) + .1, 6.5], [te(2.0) + .1, 2.0]], 104);
      k.fill([[10.4, 1.7], [12.3, 2.9], [12.6, 2.9], [11.0, 1.85]], 150);
      const at = (x, u) => [le(x) + (te(x) - le(x)) * u, x];
      k.line(k.saw(at(2.9, .135), at(6.35, .135), .10, 16)); for (const u of [.30, .47, .64]) k.seam(at(2.25, u), at(6.2, u), .55); k.line([at(2.44, .853), at(5.75, .853)], 1, 2.4); k.line(k.saw(at(2.44, .80), at(5.75, .80), -.09, 14), .6);
      for (const x of [2.9, 3.6, 4.3, 5.0, 5.75]) k.seam(at(x, .14), at(x, .85), .5); for (let i = 0; i < 16; i++) { const x = 2.4 + k.r() * 3.2, p = at(x, .2 + k.r() * .5); k.hatch(p[0], p[1], .16 + k.r() * .26, .10 + k.r() * .14); }
      // 機背：鋸齒橫縫、維修艙門
      for (const [s, w, n] of [[7.6, 1.0, 5], [9.3, 1.4, 6], [11.2, 1.9, 8], [13.2, 1.9, 8], [15.2, 1.85, 8], [17.0, 1.6, 7]]) k.line(k.saw([s, 0], [s, w], .13, n), .85, 1.8); k.seam([7.6, .42], [18.6, .42], .6); k.seam([9.3, 1.05], [18.4, .95], .6); k.seam([8.2, 1.62], [16.6, 1.62], .5);
      k.door(8.0, 8.75, 0, .22, .09, 1); k.door(11.6, 12.7, .5, .98, .12, 2); k.door(13.7, 14.8, .5, .98, .12, 2); k.door(15.6, 16.6, .12, .40, .1, 1); for (let i = 0; i < 20; i++) k.hatch(8.2 + k.r() * 9, .08 + k.r() * 1.4, .16 + k.r() * .3, .10 + k.r() * .16);
      for (const s of [3.9 - 1.25, 19.1]) k.line(k.saw([s, 0], [s, 1.3], .14, 5), 1, 2);
      // 前翼
      const cl = x => 7.95 + (x - 2.09) * 1.172, ct = x => 10.65 + (x - 2.09) * .012; k.fill([[cl(2.09), 2.09], [cl(3.78), 3.78], [cl(3.78) + .12, 3.78], [cl(2.09) + .24, 2.09]], 152); k.line(k.saw([cl(2.15) + .3, 2.15], [cl(3.7) + .12, 3.7], .06, 9), .7); k.seam([9.0, 2.3], [10.3, 3.5], .35); k.line([[ct(2.1) - .2, 2.1], [ct(3.7) - .1, 3.7]], .5);
      k.star(14.7, 4.25, .40); k.dirt(420, .9);
    },
    bottom(k) {
      k.tones(150, .10); const le = J20_LE, te = J20_TE, at = (x, u) => [le(x) + (te(x) - le(x)) * u, x]; k.fill([[le(2.75), 2.75], [le(6.5), 6.5], [le(6.5) + .16, 6.5], [le(2.75) + .55, 2.75]], 150);
      // 主彈艙（左右兩扇）、起落架艙
      k.door(8.6, 13.1, .02, .62, .26, 1); k.door(8.6, 13.1, .64, 1.24, .26, 1); k.door(4.3, 6.3, 0, .33, .16, 1); k.door(13.6, 15.7, .72, 1.40, .2, 2); k.seam([13.4, .3], [18.8, .3], .6); for (const [s, w, n] of [[7.4, 1.2, 5], [16.3, 1.7, 7], [17.8, 1.5, 6]]) k.line(k.saw([s, 0], [s, w], .13, n), .85, 1.8);
      for (const u of [.135, .3, .5, .7]) k.seam(at(2.4, u), at(6.2, u), .5); k.line([at(2.44, .853), at(5.75, .853)], 1, 2.4); for (const x of [2.9, 3.9, 4.9, 5.75]) k.seam(at(x, .14), at(x, .85), .45); for (let i = 0; i < 26; i++) k.hatch(5 + k.r() * 13, .08 + k.r() * 1.3, .16 + k.r() * .3, .10 + k.r() * .16);
      k.line(k.saw([2.65, 0], [2.65, 1.2], .14, 5), 1, 2); k.star(14.7, 4.25, .40); k.dirt(620, 1.2);
    },
    side(k) {
      k.tones(130, .10); k.line(k.saw([2.65, -.9], [2.65, .9], -.14, 6), 1, 2);
      for (const [s, a, b, n] of [[7.4, -1.1, 1.1, 8], [9.3, -1.1, 1.1, 8], [11.2, -1.1, 1.0, 7], [13.2, -1.05, .95, 7], [15.2, -1, .9, 7], [17.2, -.9, .8, 6]]) k.line(k.saw([s, a], [s, b], .12, n), .85, 1.8);
      k.seam([3.4, -.32], [7.4, -.40], .7); k.seam([7.4, -.45], [18.8, -.30], .7);
      // 側彈艙
      k.door(9.75, 12.95, -.86, -.12, .24, 1); k.door(7.75, 8.7, -.82, -.2, .14, 2); k.hatch(3.6, .02, .5, .3);  for (let i = 0; i < 18; i++) k.hatch(7.8 + k.r() * 10, -.7 + k.r() * 1.2, .16 + k.r() * .3, .10 + k.r() * .14);
      // 垂尾、腹鰭
      const L = z => 16.3 + (z - .36) * 1.009, T = z => 19.25 + (z - .36) * .177; k.fill([[L(.36), .36], [L(2.56), 2.56], [L(2.56) + .14, 2.56], [L(.36) + .3, .36]], 152); k.fill([[T(.36) - .2, .36], [T(2.56) - .12, 2.56], [T(2.56) + .1, 2.56], [T(.36) + .1, .36]], 106); k.line(k.saw([L(.5) + .34, .5], [L(2.45) + .16, 2.45], .06, 10), .7); for (const u of [.36, .62]) k.seam([L(.5) + (T(.5) - L(.5)) * u, .5], [L(2.4) + (T(2.4) - L(2.4)) * u, 2.4], .5); k.line(k.saw([L(2.18), 2.18], [T(2.18), 2.18], .05, 7), .8);
      k.dirt(420, 1);
    },
    marks(m) { m.badge(18.55, 1.42, .30, LOW); m.text(4.75, -.17, '90520', .27, LOW); m.text(18.62, 2.30, '520', .15, LOW); m.tri(5.75, -.18, .08, 'rgba(150,70,60,.8)'); m.text(7.95, -.62, 'DANGER', .07, 'rgba(150,70,60,.8)'); }
  }
};
CFG.j20.radomeS = 2.55;

function skin(cfg, u, pivot, opt) {
  const m = new THREE.MeshStandardMaterial({ metalness: opt.radome ? .02 : cfg.metal, roughness: opt.radome ? .55 : cfg.sheen, vertexColors: true }), f = x => x.toFixed(3);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u, { uPivot: { value: pivot } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAP,vAN;uniform vec3 uPivot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAP=position+uPivot;vAN=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAP,vAN;uniform sampler2D uTop,uBot,uSide,uMark;float gLine,gDirt;
      float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `
      vec3 an=normalize(vAN);float kt=smoothstep(.52,.70,abs(an.y)),s=vAP.z+${f(cfg.s0)};
      vec2 su=vec2((s+1.)/${f(cfg.len)},(${f(cfg.y1)}-vAP.y)/${f(cfg.y1 - cfg.y0)}),tu=vec2(su.x,abs(vAP.x)/${f(cfg.hx)});
      vec3 tp=texture2D(uTop,tu).rgb,bt=texture2D(uBot,tu).rgb,sd=texture2D(uSide,su).rgb;
      vec3 dt=mix(sd,an.y>0.?tp:bt,kt);gLine=dt.r;gDirt=dt.g;
      vec3 col=vec3(${cfg.base.map(f)})${opt.radome ? `*vec3(${cfg.radome.map(f)})` : ''};
      col*=1.+(dt.b-.502)*1.5;col*=.94+.12*n3(vAP*1.9);col*=.96+.08*n3(vAP*vec3(34.,34.,6.));
      col=mix(col,vec3(.040,.038,.036),clamp(gDirt*.55+smoothstep(${f(cfg.len - 5.2)},${f(cfg.len - 2.4)},s)*.35*n3(vAP*4.),0.,.7));
      col*=1.-gLine*.60;
      vec2 mu=su;mu.y=clamp(mu.y,0.,1.)*.5+(vAP.x<0.?.5:0.);vec4 mk=texture2D(uMark,mu);float outer=step(0.,an.x*vAP.x);col=mix(col,mk.rgb,mk.a*(1.-kt)*outer*.8);
      diffuseColor.rgb=col*mix(.40,1.,vColor.r);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+gDirt*.3-.05+.14*n3(vAP*5.)+gLine*.2,.2,1.);')
      .replace('#include <normal_fragment_maps>', `
      { float px=length(fwidth(vAP)),bf=1.-smoothstep(.006,.03,px);float hh=-gLine*.0030*bf-bf*.0007*n3(vAP*vec3(4.,4.,2.6));
        vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition),r1=cross(dpy,normal),r2=cross(normal,dpx);float det=dot(dpx,r1);
        vec3 gr=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize(abs(det)*normal-gr);}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vColor.r;reflectedLight.indirectSpecular*=vColor.r*vColor.r;');
  }; m.customProgramCacheKey = () => 'enemy' + cfg.file + !!opt.radome; return m;
}
const flat = (c, r, m, e) => { const x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, vertexColors: true }); x.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vColor.r;reflectedLight.indirectSpecular*=vColor.r*vColor.r;'); }; if (e) { x.emissive.set(e); x.emissiveIntensity = 9; } return x; };
const MV = /^(flaperon|canard|fin_|stab|rudder|lef)/;

/** 載入敵機；回傳 Object3D（LOD），userData 內有 cfg 與可動舵面 */
export async function loadEnemy(id, levels = [0, 1, 2]) {
  const cfg = CFG[id], files = await Promise.all(levels.map(i => new GLTFLoader().loadAsync(`assets/${cfg.file}${i ? '_' + i : ''}.glb`)));
  const mk = kind => { const k = sheet(cfg, kind, mulberry(20)); k.r = mulberry(77); cfg[kind](k); return { value: k.tex() }; }, u = { uTop: mk('top'), uBot: mk('bottom'), uSide: mk('side'), uMark: { value: marks(cfg) } };
  const mats = {
    glass: new THREE.MeshPhysicalMaterial({ color: 0x8a6a34, metalness: .35, roughness: .04, transparent: true, opacity: .42, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: .02, side: THREE.DoubleSide, depthWrite: false }),
    nozzle: flat(0x4b4844, .40, .85), nozzle_in: flat(0x5d5347, .65, .4), dark: flat(0x0d0f11, .85, .1), seat: flat(0x23261f, .85, 0), helmet: flat(0x9a9e9c, .35, 0), suit: flat(0x262d22, .92, 0), missile: flat(0x9a9fa2, .42, .1), rail: flat(0x3c4145, .5, .4), screen: flat(0x061410, .2, 0, 0x0c3a2a), lens: flat(0x0b0a10, .05, .4), frame: flat(0x2b3034, .5, .35), light_r: flat(0x400000, .3, 0, 0xff1808), light_g: flat(0x003010, .3, 0, 0x10ff50), light_w: flat(0x333333, .3, 0, 0xffffff)
  }; mats.screen.emissiveIntensity = 1; mats.nozzle_in.side = mats.dark.side = THREE.DoubleSide;
  const lod = new THREE.LOD(), parts = [], skins = {};
  files.forEach((f, i) => {
    const g = f.scene; g.traverse(o => {
      if (!o.isMesh) return; const n = o.material.name, holder = o.parent !== g && o.parent.type === 'Group' ? o.parent : o, key = n + holder.position.toArray().map(v => v.toFixed(2));
      o.material = n === 'skin' || n === 'radome' ? skins[key] ||= skin(cfg, u, holder.position.clone(), { radome: n === 'radome' }) : mats[n]; o.castShadow = n !== 'glass'; o.receiveShadow = true; if (n === 'glass') o.renderOrder = 5;
      if (MV.test(holder.name) && holder.userData.axis) parts.push({ n: holder.name, o: holder, ax: new V3(...holder.userData.axis).normalize() });
    }); lod.addLevel(g, [0, 90, 420][levels[i]] * (levels.length > 1 ? 1 : 0));
  }); lod.userData = { cfg, parts, mats }; return lod;
}
/** 舵面：roll、pitch、yaw 為 -1..1；R 的軸朝 +X、L 朝 -X */
export function setEnemyControls(ac, roll, pitch, yaw) {
  const D = Math.PI / 180; for (const p of ac.userData.parts) { const R = p.n.endsWith('_R'), s = R ? 1 : -1, k = p.n.split('_')[0]; let a = 0;
    if (k === 'canard') a = pitch * 16 * s; else if (k === 'flaperon') a = -roll * 16 - pitch * 9 * s; else if (k === 'fin') a = yaw * 14; else if (k === 'rudder') a = yaw * 20; else if (k === 'stab') a = -pitch * 12 * s - roll * 6; p.o.quaternion.setFromAxisAngle(p.ax, a * D); }
}
