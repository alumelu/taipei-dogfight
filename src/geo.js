// 地形高程與空拍圖。座標：x 東、z 南、y 海拔（公尺），原點台北 101
import * as THREE from 'three';
export const LAT0 = 25.03361, LON0 = 121.56450, R = 6378137, K = Math.cos(LAT0 * Math.PI / 180);
const MY0 = Math.log(Math.tan(Math.PI / 4 + LAT0 * Math.PI / 360)), C = 2 * Math.PI * R * K;
const U0 = LON0 / 360 + .5, V0 = .5 - MY0 / (2 * Math.PI);          // 全球 0..1 座標
const DZ = 12, TX = [3429, 3432], TY = [1752, 1754], N = 2 ** DZ;
let hm, HW, HH; const x0 = (TX[0] / N - U0) * C, z0 = (TY[0] / N - V0) * C, step = C / N / 256;
export async function loadTerrain() {
  HW = (TX[1] - TX[0] + 1) * 256; HH = (TY[1] - TY[0] + 1) * 256; const raw = new Float32Array(HW * HH);
  await Promise.all([...Array(4 * 3).keys()].map(async i => {
    const tx = TX[0] + i % 4, ty = TY[0] + (i / 4 | 0), b = await createImageBitmap(await (await fetch(`data/raw/dem_${DZ}_${tx}_${ty}.png`)).blob(), { colorSpaceConversion: 'none' });
    const c = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true }); c.drawImage(b, 0, 0); const d = c.getImageData(0, 0, 256, 256).data;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * 4; raw[((i / 4 | 0) * 256 + y) * HW + i % 4 * 256 + x] = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768; }
  }));
  // 平地的高程資料含建物雜訊，低窪處平滑化
  hm = new Float32Array(raw); let a = raw, tmp = new Float32Array(raw.length);
  for (let it = 0; it < 6; it++) { for (let y = 1; y < HH - 1; y++) for (let x = 1; x < HW - 1; x++) { const k = y * HW + x; tmp[k] = (a[k] * 4 + a[k - 1] + a[k + 1] + a[k - HW] + a[k + HW]) / 8; } [a, tmp] = [tmp, a]; if (!it) tmp = new Float32Array(raw.length); }
  for (let k = 0; k < hm.length; k++) { const t = Math.min(1, Math.max(0, (a[k] - 18) / 25)); hm[k] = Math.max(0, (Math.min(a[k], 12) * .4 + 3) * (1 - t) + raw[k] * t); if (a[k] < 1) hm[k] = Math.max(0, a[k]); }
}
export function heightAt(x, z) {
  const u = (x - x0) / step - .5, v = (z - z0) / step - .5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= HW - 1 || j >= HH - 1) return 0;
  const f = u - i, g = v - j, k = j * HW + i; return (hm[k] * (1 - f) + hm[k + 1] * f) * (1 - g) + (hm[k + HW] * (1 - f) + hm[k + HW + 1] * f) * g;
}
const LV = [[18, 12], [16, 12], [13, 10]];
export const aerial = { uA0: { value: null }, uA1: { value: null }, uA2: { value: null }, uAR: { value: [] } };
export function loadAerial(renderer, onProgress) {
  let done = 0; const total = LV.reduce((s, l) => s + l[1] * l[1], 0), jobs = [];
  LV.forEach(([z, n], i) => {
    const M = 2 ** z, cx = Math.round(U0 * M) - n / 2, cy = Math.round(V0 * M) - n / 2, cv = document.createElement('canvas'); cv.width = cv.height = n * 256; const g = cv.getContext('2d'); g.fillStyle = '#4a5648'; g.fillRect(0, 0, cv.width, cv.height);
    const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.minFilter = THREE.LinearMipmapLinearFilter; aerial['uA' + i].value = t;
    aerial.uAR.value[i] = new THREE.Vector4((cx / M - U0) * C, (cy / M - V0) * C, M / C / n, 0);
    for (let k = 0; k < n * n; k++) jobs.push({ z, x: cx + k % n, y: cy + (k / n | 0), px: k % n * 256, py: (k / n | 0) * 256, g, t, i });
  });
  jobs.sort((a, b) => a.i === 2 ? -1 : b.i === 2 ? 1 : 0); let q = 0, fail = 0; const left = LV.map(l => l[1] * l[1]);
  const work = async () => { while (q < jobs.length) { const j = jobs[q++];
    try { const r = await fetch(`https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/${j.z}/${j.y}/${j.x}`); if (!r.ok) throw 0; j.g.drawImage(await createImageBitmap(await r.blob()), j.px, j.py); } catch { fail++; }
    if (!--left[j.i]) j.t.needsUpdate = true; onProgress?.(++done / total, fail); } };
  return Promise.all(Array.from({ length: 10 }, work)).then(() => fail);
}
export const AERIAL_GLSL = `uniform sampler2D uA0,uA1,uA2;uniform vec4 uAR[3];
float inb(vec2 u){vec2 a=smoothstep(0.,.03,u)*smoothstep(0.,.03,1.-u);return a.x*a.y;}
vec3 aerialCol(vec2 p){vec2 a=(p-uAR[0].xy)*uAR[0].z,b=(p-uAR[1].xy)*uAR[1].z,c=(p-uAR[2].xy)*uAR[2].z;
 vec3 k0=texture2D(uA0,a).rgb,k1=texture2D(uA1,b).rgb,k2=texture2D(uA2,c).rgb;vec3 r=mix(vec3(.035,.055,.05),k2,inb(c));r=mix(r,k1,inb(b));r=mix(r,k0,inb(a));
 float l=dot(r,vec3(.3,.6,.1));return mix(vec3(l),r,1.04)*.95;}`;
export function terrainMesh(mat) {
  const s = 2, w = Math.floor((HW - 2) / s), h = Math.floor((HH - 2) / s), p = new Float32Array(w * h * 3), ix = new Uint32Array((w - 1) * (h - 1) * 6);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 3) { const x = x0 + (i * s + 1.5) * step, z = z0 + (j * s + 1.5) * step; p[k] = x; p[k + 1] = (i && j && i < w - 1 && j < h - 1) ? heightAt(x, z) : -60; p[k + 2] = z; }
  for (let j = 0, k = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.set([a, a + w, a + 1, a + 1, a + w, a + w + 1], k); k += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
