// 大氣散射天空（單次散射＋多重散射近似）、高度霧、立體雲
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const LUTDIR = `vec2 dir2uv(vec3 d){float e=asin(clamp(d.y,-1.,1.))/1.5707963;return vec2(atan(d.z,d.x)/6.2831853+.5,.5+.5*sign(e)*sqrt(abs(e)));}`;
const SCAT = `const float RE=6371e3,RA=6471e3;const vec3 BR=vec3(5.8e-6,12.6e-6,31.5e-6),OZ=vec3(.65e-6,1.88e-6,.085e-6);uniform float uMie;uniform vec3 uSun;
vec2 rs(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 od(vec3 p,vec3 d,float L,int n){vec3 s=vec3(0.);float ds=L/float(n);for(int i=0;i<16;i++){if(i>=n)break;float h=max(0.,length(p+d*(float(i)+.5)*ds)-RE);s+=vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.))*ds;}return s;}
vec3 ext(vec3 o){return exp(-(BR*o.x+vec3(uMie)*1.1*o.y+OZ*o.z));}
vec3 scatter(vec3 d){vec3 o=vec3(0.,RE+500.,0.);float t=rs(o,d,RA).y;vec2 g=rs(o,d,RE-200.);if(g.x>0.)t=min(t,g.x);
 float ds=t/32.,mu=dot(d,uSun);vec3 R=vec3(0.),M=vec3(0.),ac=vec3(0.),MS=vec3(0.);
 for(int i=0;i<32;i++){vec3 p=o+d*(float(i)+.5)*ds;float h=max(0.,length(p)-RE);vec3 dn=vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.))*ds;ac+=dn;
  vec2 pg=rs(p,uSun,RE-200.);float sh=pg.x>0.?0.:1.;vec3 a=ext(ac+od(p,uSun,rs(p,uSun,RA).y,8));R+=a*dn.x*sh;M+=a*dn.y*sh;MS+=ext(ac)*dn.x*exp(-BR*od(p,vec3(0.,1.,0.),rs(p,vec3(0,1,0),RA).y,4).x);}
 float g1=.78,pr=.0596831*(1.+mu*mu),pm=.1193662*((1.-g1*g1)*(1.+mu*mu))/((2.+g1*g1)*pow(1.+g1*g1-2.*g1*mu,1.5));
 return 20.*(R*BR*pr+M*uMie*pm+MS*BR*.022*smoothstep(-.12,.35,uSun.y));}`;

function noise3D(n = 64) { // R：Perlin-Worley 塊狀、G：細節 Worley
  const d = new Uint8Array(n * n * n * 2), rng = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(42);
  const wl = f => { const P = new Float32Array(f ** 3 * 3).map(() => rng()); return (x, y, z) => { x *= f; y *= f; z *= f; const i = x | 0, j = y | 0, k = z | 0; let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = (((k + c + f) % f) * f * f + ((j + b + f) % f) * f + (i + a + f) % f) * 3, X = i + a + P[q] - x, Y = j + b + P[q + 1] - y, Z = k + c + P[q + 2] - z, D = X * X + Y * Y + Z * Z; if (D < m) m = D; } return 1 - Math.min(1, Math.sqrt(m)); }; };
  const vn = f => { const P = new Float32Array(f ** 3).map(() => rng()), s = t => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t; return (x, y, z) => { x *= f; y *= f; z *= f; const i = x | 0, j = y | 0, k = z | 0, u = s(x - i), v = s(y - j), w = s(z - k), g = (a, b, c) => P[((k + c) % f) * f * f + ((j + b) % f) * f + (i + a) % f]; return l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), v), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), v), w); }; };
  const a = wl(4), b = wl(8), c = wl(14), e = wl(20), p = vn(4), q = vn(8), r = vn(16);
  for (let k = 0, o = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, z = k / n, W = a(x, y, z) * .6 + b(x, y, z) * .4, F = p(x, y, z) * .55 + q(x, y, z) * .3 + r(x, y, z) * .15; d[o++] = 255 * Math.min(1, Math.max(0, W * .6 + F * .55 - .08)); d[o++] = 255 * (c(x, y, z) * .6 + e(x, y, z) * .4); }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Atmosphere {
  constructor(r) {
    this.r = r; this.sun = new THREE.Vector3(0, 1, 0); this.sunColor = new THREE.Color();
    this.lut = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, depthBuffer: false });
    this.lutMat = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uSun: { value: this.sun }, uMie: { value: 9e-6 }, uNightK: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform float uNightK;${SCAT}void main(){float v=vUv.y*2.-1.,e=sign(v)*v*v*1.5707963,a=(vUv.x-.5)*6.2831853;vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));vec3 c=scatter(d);c+=uNightK*(vec3(.010,.014,.026)*(1.-.5*max(d.y,0.))+vec3(.055,.030,.014)*exp(-abs(d.y)*9.));float w=smoothstep(.12,.5,uSun.y)*exp(-abs(d.y)*4.5);c=mix(c,dot(c,vec3(.25,.65,.1))*vec3(.90,1.,1.12),w*.8);c.g*=1.-.07*(1.-smoothstep(.12,.5,uSun.y));gl_FragColor=vec4(c,1.);}` });
    this.q = new FullScreenQuad();
    this.envScene = new THREE.Scene(); this.dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uL: { value: this.lut.texture }, uG: { value: new THREE.Color() } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform sampler2D uL;uniform vec3 uG;${LUTDIR}void main(){vec3 n=normalize(d);vec3 c=min(texture2D(uL,dir2uv(vec3(n.x,max(n.y,.01),n.z))).rgb,vec3(14.));gl_FragColor=vec4(mix(c,uG+c*.12,smoothstep(.0,-.12,n.y)),1.);}` })); this.envScene.add(this.dome);
    this.pm = new THREE.PMREMGenerator(r); this.noise = noise3D();
  }
  set(elev, azim, mie = 9e-6) { // 度；方位角從北順時針
    const e = elev * Math.PI / 180, a = azim * Math.PI / 180; this.sun.set(Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a));
    this.night = THREE.MathUtils.smoothstep(-elev, -9, 5); this.lutMat.uniforms.uMie.value = mie; this.lutMat.uniforms.uNightK.value = THREE.MathUtils.smoothstep(-elev, -3, 9);
    // 太陽光穿透率（與 shader 同一組係數）
    const RE = 6371e3, y = RE + 800, sy = Math.sin(e), b = y * sy, L = -b + Math.sqrt(b * b - (y * y - 6471e3 ** 2)), S = [0, 0, 0], n = 200; for (let i = 0; i < n; i++) { const t = (i + .5) * L / n, h = Math.max(0, Math.sqrt(y * y + t * t + 2 * y * t * sy) - RE); S[0] += Math.exp(-h / 8000) * L / n; S[1] += Math.exp(-h / 1200) * L / n; S[2] += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * L / n; }
    const T = [[5.8e-6, .65e-6], [13.5e-6, 1.88e-6], [33.1e-6, .085e-6]].map(([r, o]) => Math.exp(-(r * S[0] + mie * 1.1 * S[1] + o * S[2])) * THREE.MathUtils.smoothstep(elev, -1, 1.5)); this.sunColor.setRGB(...T);
    this.moon = elev < -4;
    const r = this.r, old = r.getRenderTarget(); this.q.material = this.lutMat; r.setRenderTarget(this.lut); this.q.render(r); r.setRenderTarget(old);
    this.dome.material.uniforms.uG.value.copy(this.sunColor).multiplyScalar(.10 * Math.max(.05, sy)).addScalar(.004); this.env?.dispose(); this.env = this.pm.fromScene(this.envScene, 0, .1, 100); return this.env.texture;
  }
}

const COMMON = `varying vec2 vUv;uniform sampler2D tDepth,uL;uniform mat4 uIP,uCW;uniform vec3 uCam,uSunD,uSunC;uniform vec2 uNF;uniform float uTime,uNight;${LUTDIR}
float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
vec3 ray(vec2 u,out float k){vec4 v=uIP*vec4(u*2.-1.,1.,1.);v.xyz/=v.w;k=length(v.xyz)/-v.z;return normalize(mat3(uCW)*v.xyz);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float fogOD(float y,float dy,float t){float H=1500.,b=2.6e-5*(1.-.45*smoothstep(.2,.7,uSunD.y)),a=dy*t/H;return b*exp(-y/H)*t*(abs(a)<1e-3?1.:(1.-exp(-a))/a)+t*2.5e-6;}
vec3 fogCol(vec3 d){vec3 f=texture2D(uL,dir2uv(normalize(vec3(d.x,max(d.y,.015)+.02,d.z)))).rgb;return min(f,vec3(6.));}`;
export const cloudShader = () => ({ depthTest: false, vertexShader: VS, fragmentShader: `precision highp sampler3D;${COMMON}
uniform sampler3D uN;uniform float uCover;uniform vec4 uP[4];uniform vec2 uPk[4];uniform int uSteps;const float B=1250.,T=2700.;
float dens(vec3 p,bool hi){float h=(p.y-B)/(T-B);if(h<0.||h>1.)return 0.;p.x+=uTime*9.;
 float w=texture(uN,vec3(p.x/21000.,.37,p.z/21000.)).r*.6+texture(uN,vec3(p.z/9000.,.71,p.x/9000.)).r*.4;float cov=clamp((w-(1.-uCover))*4.2,0.,1.);if(cov<=0.)return 0.;
 float n=texture(uN,p/3600.).r*.72+texture(uN,p/1350.).r*.28;float prof=smoothstep(0.,.07,h)*(1.-smoothstep(.25+.7*cov,.35+.7*cov,h));
 float d=n*prof-(1.-cov*.62);if(d<=0.)return 0.;if(hi){d-=(1.-texture(uN,p/420.+vec3(0.,-uTime*.004,0.)).g)*.16*(1.-d);}return clamp(d*3.4,0.,1.);}
float hg(float m,float g){return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
float puff(vec3 p,int i){vec3 q=(p-uP[i].xyz)/uP[i].w;q.y*=2.3;float r=length(q);if(r>1.)return 0.;vec3 s=p+uPk[i].y*3000.;float n=texture(uN,s/900.).r*.65+texture(uN,s/310.).r*.35;float d=n*1.25-.28-r*r*.72;if(d<=0.)return 0.;d-=(1.-texture(uN,s/130.).g)*.13;return clamp(d*3.2,0.,1.)*uPk[i].x;}
void puffs(vec3 d,float mx,float mu,inout vec3 C,inout float A){float ph=mix(hg(mu,.72),hg(mu,-.18),.45)+.02;vec3 amb=texture2D(uL,vec2(.25,.97)).rgb*1.9+uNight*vec3(.012,.012,.014),low=texture2D(uL,dir2uv(vec3(uSunD.x,.12,uSunD.z))).rgb*.22;
 for(int i=0;i<4;i++){if(uPk[i].x<=0.)continue;vec3 e=vec3(1.,2.3,1.)/uP[i].w,o=(uCam-uP[i].xyz)*e,v=d*e;float a=dot(v,v),b=dot(o,v),h=b*b-a*(dot(o,o)-1.);if(h<=0.)continue;h=sqrt(h);float t0=max(0.,(-b-h)/a),t1=min(mx,(-b+h)/a);if(t1<=t0)continue;
  float ds=(t1-t0)/20.,t=t0+ds*ign(gl_FragCoord.xy+float(i)*7.);for(int j=0;j<20;j++){if(A<.02)break;vec3 p=uCam+d*t;float q=puff(p,i);if(q>.001){float s=puff(p+uSunD*45.,i)*60.+puff(p+uSunD*130.,i)*110.;float hg1=clamp((p.y-uP[i].y)/uP[i].w*2.3*.5+.5,0.,1.);
    vec3 li=uSunC*(exp(-s*.020)*.7+exp(-s*.004)*.3)*ph*(17.+26.*smoothstep(.2,.7,uSunD.y))+amb*(.45+.65*hg1)+low*(.3+hg1);float st=exp(-q*.034*ds);float f=1.-exp(-fogOD(uCam.y,d.y,t));C+=A*(1.-st)*mix(li,fogCol(d),f);A*=st;}t+=ds;}}}
void main(){float k;vec3 d=ray(vUv,k);vec3 pC=vec3(0.);float pA=1.;float z=lin(texture2D(tDepth,vUv).r)*k;float mx=min(z,42000.);
 float a=(B-uCam.y)/d.y,b=(T-uCam.y)/d.y,t0=min(a,b),t1=max(a,b);if(uCam.y>B&&uCam.y<T)t0=0.;t0=max(t0,0.);t1=min(min(t1,mx),t0+16000.);
 puffs(d,z,dot(d,uSunD),pC,pA);gl_FragColor=vec4(pC,pA);if(pA<.02||t1<=t0||abs(d.y)<1e-4&&(uCam.y<B||uCam.y>T))return;
 float mu=dot(d,uSunD),ph=mix(hg(mu,.72),hg(mu,-.18),.45)+.02,ds=(t1-t0)/float(uSteps),t=t0+ds*ign(gl_FragCoord.xy),tr=1.;vec3 L=vec3(0.);
 vec3 amb=texture2D(uL,vec2(.25,.97)).rgb*2.1+uNight*vec3(.016,.012,.010),low=texture2D(uL,dir2uv(vec3(uSunD.x,.12,uSunD.z))).rgb*.22;float fd=0.,fw=0.;
 for(int i=0;i<96;i++){if(i>=uSteps||tr<.02)break;vec3 p=uCam+d*t;float q=dens(p,t<14000.);
  if(q>.001){float s=0.;for(int j=1;j<6;j++){float o=float(j*j)*26.;s+=dens(p+uSunD*o,false)*float(2*j-1)*26.;}
   float hgt=(p.y-B)/(T-B),be=exp(-s*.022)*.75+exp(-s*.0045)*.25;vec3 li=uSunC*be*(1.-.55*exp(-q*7.))*ph*(17.+26.*smoothstep(.2,.7,uSunD.y))+amb*(.35+.75*hgt)+low*(.3+hgt);float e=q*.030,st=exp(-e*ds);L+=tr*(1.-st)*li;fd+=t*tr*(1.-st);fw+=tr*(1.-st);tr*=st;}
  t+=ds;}
 if(fw>0.){float f=1.-exp(-fogOD(uCam.y,d.y,fd/fw)*1.25);L=mix(L,fogCol(d)*(1.-tr),f);float far=smoothstep(26000.,42000.,fd/fw);L*=1.-far;tr=mix(tr,1.,far);}
 gl_FragColor=vec4(pC+L*pA,tr*pA);}` });
/** 畫在主場景裡的天空球，機身邊緣才能正確反鋸齒 */
export function skyDome(atm, U) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uL: U.uL, uSunD: U.uSunD, uSunC: U.uSunC, uStar: U.uStar }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*100.,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform sampler2D uL;uniform vec3 uSunD,uSunC;uniform float uStar;${LUTDIR}
float h2(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){vec3 n=normalize(d);vec3 s=texture2D(uL,dir2uv(normalize(vec3(n.x,max(n.y,-.02),n.z)))).rgb;float mu=dot(n,uSunD);s+=uSunC*(smoothstep(.999955,.999972,mu)*90.+.35*pow(max(mu,0.),900.));
 vec3 q=n*620.,g=floor(q);float st=step(.9985,h2(g));s+=uStar*st*pow(h2(g+7.),3.)*.30*smoothstep(.5,.1,length(fract(q)-.5))*smoothstep(.02,.3,n.y);gl_FragColor=vec4(s,1.);}` }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}
export const compShader = () => ({ depthTest: false, vertexShader: VS, fragmentShader: `${COMMON}
uniform sampler2D tC,tCl;uniform vec2 uPx;uniform vec4 uHeat;uniform float uStar,uIn,uFlash,uRush;
float vh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 u=vUv;
 if(uHeat.w>0.){vec2 q=(u-uHeat.xy)*vec2(uPx.y/uPx.x,1.)/uHeat.z;float m=exp(-dot(q,q)*1.6)*uHeat.w*step(70.,lin(texture2D(tDepth,u).r));u+=m*min(uHeat.z*.02,.0012)*vec2(sin(u.y*310.+uTime*31.)+sin(u.x*230.-uTime*43.),cos(u.x*290.+uTime*37.));}
 float k,dp=texture2D(tDepth,u).r;vec3 d=ray(u,k),c=texture2D(tC,u).rgb;if(uRush>.01){vec2 rv=u-.5;float e=smoothstep(.26,.75,length(rv))*uRush*.055;vec3 s=c;for(int i=1;i<7;i++)s+=min(texture2D(tC,u-rv*e*(float(i)+ign(gl_FragCoord.xy)-.5)/6.).rgb,vec3(20.));c=mix(c,s/7.,smoothstep(0.,.01,e));}
 if(dp<1.){float t=lin(dp)*k,f=1.-exp(-fogOD(uCam.y,d.y,t));vec3 bl=mix(vec3(.82,1.,1.28),vec3(.92,1.,1.12),smoothstep(.2,.7,uSunD.y));vec3 fv=1.-exp(-fogOD(uCam.y,d.y,t)*bl);c=c*(1.-fv)+fogCol(d)*fv;}
 vec2 o=uPx*1.5;vec4 cl=(texture2D(tCl,u+o*vec2(1.,.5))+texture2D(tCl,u+o*vec2(-.5,1.))+texture2D(tCl,u+o*vec2(-1.,-.5))+texture2D(tCl,u+o*vec2(.5,-1.)))*.25;
 c=c*cl.a+cl.rgb;if(uIn>.003){vec2 q=(vUv-.5)*vec2(uPx.y/uPx.x,1.);float r=length(q)+.02,an=atan(q.y,q.x)*3.;float w=vno(vec2(an*2.,3./r+uTime*9.))*vno(vec2(an*5.+9.,1.6/r+uTime*14.))+.5*vno(q*3.+uTime);vec3 wc=fogCol(vec3(d.x,.3,d.z))*.8+uSunC*.12;c=mix(c,wc,clamp(uIn*(.12+.75*w*smoothstep(.05,.6,r)),0.,.85));}c+=uFlash*vec3(1.,.8,.55);float lu=dot(c,vec3(.25,.65,.1));c=max(mix(vec3(lu),c,1.14),0.);c=.42*pow(c/.42,vec3(1.13));gl_FragColor=vec4(min(c,vec3(60.)),1.);}` });
