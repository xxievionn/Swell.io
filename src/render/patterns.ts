// Patterns on a tank: stripes, camouflage, lava. The tank is put together in plain white and grey, with a number at every corner that says
// whose paint it is: 1 the hull's, 2 the turret's, 0 something else (tracks, lamps, guns). The colours come from the graphics card, worked
// out from the place on the tank. So one set of shapes and one program does for all patterns in all colours, and nothing is loaded.
import * as THREE from 'three';
import {GUNMETAL, type Look} from '../data/cosmetics';
import {lam} from './engine';

/** what the parts of a patterned tank are painted with while they are made. No real paint is as pure as these */
export const KEYS = ['#ff00ff', '#00ffff'] as const;
/** whose paint is this? 1 the hull's, 2 the turret's, 0 neither. A shade of the key colour counts as well */
const whose = (c: THREE.Color) =>
  c.g < c.r * 0.16 && Math.abs(c.r - c.b) < 0.01 && c.r > 0.2 ? 1 : c.r < c.g * 0.16 && Math.abs(c.g - c.b) < 0.01 && c.g > 0.2 ? 2 : 0;
const greys = new Map<string, THREE.Material>();
/** marks the painted parts of a model made with KEYS and turns their paint grey. Returns the shapes it made. `swap`: what they are drawn with from now on */
export function keyed(root: THREE.Object3D, swap?: THREE.Material): THREE.BufferGeometry[] {
  const made: THREE.BufferGeometry[] = [];
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert(),
    l: any[] = [];
  root.traverse((m: any) => m.isMesh && m.material.isMeshLambertMaterial && l.push(m));
  for (const m of l) {
    const c = m.material.color,
      w = whose(c);
    if (!w) continue;
    const g = m.geometry.clone(),
      n = g.attributes.position.count,
      v = Math.max(c.r, c.g) * (Math.min(c.r, c.g, c.b) > 0.05 ? 1.1 : 1);
    g.setAttribute('bone', new THREE.BufferAttribute(new Float32Array(n).fill(w), 1));
    if (swap) {
      // it stays in pieces: every corner has to know where on the tank it is
      g.applyMatrix4(m.matrixWorld).applyMatrix4(back);
      root.add(m);
      m.position.set(0, 0, 0);
      m.rotation.set(0, 0, 0);
      m.scale.set(1, 1, 1);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(v), 3));
      m.material = swap;
    } else {
      const k = v.toFixed(2);
      if (!greys.has(k)) greys.set(k, lam(new THREE.Color(v, v, v)));
      m.material = greys.get(k);
    }
    m.geometry = g;
    made.push(g);
  }
  return made;
}

/** seconds, for what moves in a pattern */
export const PT = {value: 0};
const GLSL = `
uniform int pId;uniform vec3 pBody,pTop;uniform float pT;varying vec3 vPat,vPatN;varying float vPart;
float pH(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float pN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(pH(i),pH(i+vec3(1,0,0)),f.x),mix(pH(i+vec3(0,1,0)),pH(i+vec3(1,1,0)),f.x),f.y),mix(mix(pH(i+vec3(0,0,1)),pH(i+vec3(1,0,1)),f.x),mix(pH(i+vec3(0,1,1)),pH(i+vec3(1,1,1)),f.x),f.y),f.z);}
float pF(vec3 p){return pN(p)*.55+pN(p*2.1+7.)*.3+pN(p*4.3+3.)*.15;}
// how far the nearest and the second nearest point of a loose grid are, and which one it is
vec3 pV(vec2 p){vec2 b=floor(p),f=p-b;float a=9.,c=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y);float h=pH(vec3(b+g,3.)),k=pH(vec3(b+g,8.));
 float d=length(g+vec2(h,k)*.86+.07-f);if(d<a){c=a;a=d;id=h;}else if(d<c)c=d;}return vec3(a,c,id);}
vec3 pTri(float v,float w,vec3 a,vec3 b,vec3 c,float s,float t){return mix(mix(a,b,smoothstep(s-w,s+w,v)),c,smoothstep(t-w,t+w,v));}
float pBand(float v,float a,float b,float w){return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}
vec3 patternOf(vec3 p,vec3 n,float part,out vec3 glow){
 glow=vec3(0.);
 bool tur=part>1.5;vec3 c=tur?pTop:pBody,an=abs(n);
 vec2 u=an.y>max(an.x,an.z)?p.xz:an.x>an.z?p.zy:p.xy;
 float w=min(.2,length(fwidth(p))*.75)+.002,lum=dot(c,vec3(.3,.59,.11));
 vec3 ink=lum>.52?vec3(.13,.14,.15):vec3(.95,.93,.86);
 if(pId==1){float a=abs(p.z),s=pBand(a,.08,.27,w)+pBand(a,.32,.355,w);return mix(c,ink,s*step(an.z,.75));}
 if(pId==2){vec2 g=u*3.1;float d=min(length(fract(g)-.5),length(fract(g+.5)-.5));return mix(ink,c,smoothstep(.215-w*3.,.215+w*3.,d));}
 if(pId==3){float s=abs(fract((u.x+u.y)*1.55)-.5);return mix(vec3(.1,.1,.09),vec3(.96,.72,.08),smoothstep(.25-w*1.6,.25+w*1.6,s));}
 if(pId<7){vec3 q=p*vec3(2.5,3.2,2.9)+(tur?9.:0.);float a=pN(q+1.7*pN(q*.8+4.)),b=pN(q*1.25+vec3(20.)+1.5*pN(q+9.));
  vec3 A=pId==4?vec3(.93,.95,.96):pId==5?vec3(.85,.71,.47):vec3(.38,.5,.21),B=pId==4?vec3(.66,.72,.76):pId==5?vec3(.68,.5,.29):vec3(.18,.28,.12),D=pId==4?vec3(.36,.42,.46):pId==5?vec3(.45,.33,.2):vec3(.38,.27,.15);
  A=mix(A,B,smoothstep(.5-w*2.,.5+w*2.,a));return mix(A,D,smoothstep(.62-w*2.,.62+w*2.,b));}
 if(pId==7){vec3 q=floor(p*8.5+.01)/8.5;float a=pN(q*2.6+(tur?5.:0.))*.75+pH(floor(p*8.5+.01))*.25;vec3 d=mix(c,vec3(.12,.14,.13),.62);
  return a<.36?mix(c,vec3(.9),.45):a<.53?c:a<.66?mix(c,d,.55):d;}
 if(pId==8){float s=sin(p.x*13.+5.*pN(p*1.5)+abs(p.z)*2.6+(tur?1.:0.));return mix(vec3(.95,.94,.9),vec3(.09,.09,.1),smoothstep(-w*9.,w*9.,s+.1));}
 if(pId==9){float s=sin(p.x*12.+4.*pN(p*2.2)+abs(p.z)*3.4),k=.42+.55*pN(p*3.1+5.);vec3 b=mix(vec3(.98,.8,.55),vec3(.95,.5,.1),smoothstep(.2,.62,tur?1.:p.y));
  return mix(b,vec3(.1,.07,.06),smoothstep(k-w*9.,k+w*9.,s));}
 if(pId==10){float a=pN(p*2.5+1.1*pN(p*2.8+2.)+(tur?3.6:1.3));return mix(vec3(.96,.95,.92),vec3(.11,.1,.1),smoothstep(.55-w,.55+w,a));}
 if(pId==11){vec3 v=pV(u*3.1+(tur?4.:0.));float e=v.y-v.x;return mix(vec3(.95,.86,.64),mix(vec3(.66,.38,.14),vec3(.5,.26,.09),v.z),smoothstep(.13-w*2.,.13+w*2.,e));}
 if(pId==12){float t=fract((p.x+p.y*.9+p.z*.55)*1.5);return mix(vec3(.97,.96,.93),vec3(.85,.1,.12),pBand(t,.04,.42,w*1.5)+pBand(t,.66,.72,w*1.5));}
 if(pId==13){vec2 t=fract(u*1.9+.1);float a=pBand(t.x,.1,.55,w*2.),b=pBand(t.y,.1,.55,w*2.);vec3 k=mix(c,vec3(.08,.1,.12),.18+.3*a+.3*b);
  k=mix(k,vec3(.93,.86,.6),.75*max(pBand(t.x,.78,.825,w*2.),pBand(t.y,.78,.825,w*2.)));return mix(k,vec3(.8,.14,.12),.7*max(pBand(t.x,.3,.345,w*2.),pBand(t.y,.3,.345,w*2.)));}
 if(pId==14){float a=an.z>.6?p.y*(tur?1.6:1.2)+.3:abs(p.z),x=tur?p.x*1.45:p.x;
  float g=.9*pow(abs(sin(a*7.5+.6)),.8)+.45*abs(sin(a*17.+1.))+.18*pN(p*6.),f=(x+.5)+(g-.62);vec3 k=mix(vec3(.93,.2,.05),vec3(1.,.62,.08),smoothstep(.1,.55,f));
  k=mix(k,vec3(1.,.93,.5),smoothstep(.95,2.1,f));float o=smoothstep(-w,w,f);glow=k*o*.12;return mix(mix(c,vec3(.08),pBand(f,-.05,.0,w)),k,o);}
 if(pId==15){float a=pF(p*vec3(2.6,1.7,2.6)+(tur?2.:0.)),b=pF(p*9.);vec3 r=mix(vec3(.32,.16,.09),vec3(.7,.36,.14),b);
  return mix(c*(.86+.2*b),r,smoothstep(.44,.5,a+.12*(b-.5)));}
 if(pId==16){if(tur&&n.y>.6){float r=length(p.xz);vec3 k=mix(vec3(.93,.22,.25),vec3(.96,.95,.84),smoothstep(.5,.56,r));k=mix(k,vec3(.2,.5,.16),smoothstep(.6,.63,r));
   float a=atan(p.z,p.x),q=fract(a*1.91);vec2 s=vec2((q-.5)*r*3.3,(r-.32-.1*step(.5,fract(floor(a*1.91)*.5)))*2.1);return mix(vec3(.1,.07,.06),k,smoothstep(.1,.1+w*3.,length(s)));}
  float v=an.y>.6?p.z:p.z*.0+p.y+.55,s=sin(v*15.+2.6*pN(vec3(p.x*5.,v*3.,1.))+1.2*sin(p.x*16.));return mix(vec3(.5,.72,.26),vec3(.1,.33,.12),smoothstep(-.12-w*6.,-.12+w*6.,s));}
 if(pId==17){vec3 v=pV(u*2.7+.35*vec2(pN(p*4.),pN(p*4.+9.)));float e=v.y-v.x,h=1.-smoothstep(.02,.2,e),q=.7+.3*sin(pT*1.6+v.z*9.+p.x*2.);
  glow=mix(vec3(.9,.16,.02),vec3(1.,.72,.2),smoothstep(.55,1.,h))*h*q*.95;return mix(vec3(.17,.13,.12)+.07*pN(p*9.),vec3(.5,.1,.02),h);}
 if(pId==18){float a=pF(p*1.7+vec3(pT*.03,0.,3.)),b=pF(p*2.3+vec3(9.,pT*.02,0.));vec3 k=mix(vec3(.05,.04,.16),vec3(.36,.12,.56),smoothstep(.36,.62,a));k=mix(k,vec3(.1,.45,.72),smoothstep(.5,.72,b)*.8);k=mix(k,vec3(.95,.45,.75),smoothstep(.6,.78,a)*.7);
  vec2 g=u*8.;vec2 i=floor(g);float h=pH(vec3(i,2.)),d=length(g-i-.5-(vec2(pH(vec3(i,5.)),pH(vec3(i,6.)))-.5)*.6),s=step(.55,h)*(1.-smoothstep(.04,.13+w*2.,d))*(.6+.4*sin(pT*2.5+h*40.));
  glow=k*.3+vec3(1.,.96,.85)*s*.9;return k;}
 if(pId==19){float t=clamp((.98-(tur?p.x*1.35:p.x))/1.96,0.,.999)*7.,i=floor(t);
  return i<1.?vec3(.9,.16,.15):i<2.?vec3(.97,.5,.1):i<3.?vec3(.98,.84,.16):i<4.?vec3(.24,.72,.28):i<5.?vec3(.16,.6,.85):i<6.?vec3(.26,.3,.8):vec3(.6,.24,.75);}
 if(pId==20){vec2 g=u*5.5,i=floor(g),f=fract(g)-.5;float h=pH(vec3(i,1.)),d=9.;
  if(h<.36)d=abs(f.y);else if(h<.72)d=abs(f.x);else if(h<.86)d=abs(length(f-vec2(.5))-.5);else d=min(abs(length(f)-.17),max(abs(f.y),f.x));
  float l=1.-smoothstep(.05,.05+w*6.+.02,d),q=.45+.55*pow(.5+.5*sin(pT*3.-(i.x+i.y)*.9+h*3.),4.);vec3 k=mix(c,vec3(.6,1.,.85),.35);glow=k*l*q*.85;return mix(vec3(.05,.17,.13),k,l*.7);}
 if(pId==22){vec2 g=u*3.4;vec2 i=floor(g);vec2 q=fract(g+vec2(.5*mod(i.y,2.),0.))-vec2(.5,.52);q*=1.55;q.x=abs(q.x);
  float h=length(q-vec2(.2,-.14))-.235;h=min(h,max(q.x*.76+q.y*.65-.34+.0*q.x,max(-q.y-.14,q.x*.8+q.y*.62-.23)));
  vec3 k=mix(vec3(.88,.13,.2),vec3(.97,.96,.94),smoothstep(-w*2.,w*2.,h));return k*(p.y>(tur?1.02:.68)&&n.y>.6?1.:.98);}
 if(pId==23){vec2 g=floor(u*3.6+.02);float a=mod(g.x+g.y,2.);return a<.5?c:ink;}
 if(pId==24){vec3 q=p*vec3(2.5,3.2,2.9)+(tur?4.:15.);float a=pN(q+1.7*pN(q*.8+4.)),b=pN(q*1.25+vec3(20.)+1.5*pN(q+9.));
  vec3 A=mix(vec3(.98,.56,.76),vec3(.86,.2,.52),smoothstep(.5-w*2.,.5+w*2.,a));return mix(A,vec3(.42,.12,.34),smoothstep(.62-w*2.,.62+w*2.,b));}
 if(pId==25){vec3 v=pV(u*4.6+(tur?3.:0.)+.25*vec2(pN(p*5.),pN(p*5.+9.)));float r=v.x+.13*(pN(p*13.)-.5),o=smoothstep(.2-w*4.,.2+w*4.,r)*(1.-smoothstep(.37-w*4.,.37+w*4.,r))*step(.36,pN(p*9.+v.z*40.));
  vec3 k=mix(vec3(.96,.74,.38),vec3(.9,.6,.25),pN(p*2.));k=mix(k,vec3(.72,.42,.14),(1.-smoothstep(.2-w*4.,.2+w*4.,r))*.85);return mix(k,vec3(.1,.07,.05),o);}
 if(pId==26){vec2 g=u*vec2(3.2,6.4);float y=floor(g.y);g.x+=.5*mod(y,2.);vec2 f=fract(g);float h=pH(vec3(floor(g.x),y,4.)),m=max(max(1.-smoothstep(.04,.06+w*3.,f.x),1.-smoothstep(.08,.12+w*6.,f.y)),0.);
  return mix(mix(vec3(.66,.25,.17),vec3(.8,.36,.23),h)*(.9+.2*pN(p*14.)),vec3(.8,.77,.7),m);}
 if(pId==27){float v=(an.y>.6?p.z:p.y*1.15)+.05*sin(p.x*9.)+.03*sin(p.x*21.+2.),t=fract(v*2.1+.3),e=.06*(pN(p*7.)-.5);
  vec3 k=mix(vec3(.72,.2,.13),vec3(.56,.11,.08),pN(p*vec3(3.,20.,20.)));k=mix(k,vec3(.98,.84,.68),pBand(t+e,.14,.3,w*3.)+pBand(t+e,.5,.58,w*3.)+pBand(t+e,.76,.9,w*3.));return mix(k,vec3(.3,.09,.05),pBand(t,.965,1.1,w*3.)+1.-smoothstep(.0,.03+w*3.,t));}
 if(pId==28){float x=(an.x>an.z?p.z:p.x)*4.2+(tur?1.7:0.),i=floor(x),h=pH(vec3(i,3.,tur?1.:2.)),f=abs(fract(x)-.5),l=(tur?.98:.66)-(.06+.34*h)-.03*sin(pT*1.3+h*30.),e=p.y-l+.12*f*f*4.;
  float s=smoothstep(-w*1.5,w*1.5,e);if(n.y>.55)s=1.;float b=pN(p*7.+vec3(0.,pT*.25,0.));vec3 k=mix(vec3(.24,.78,.08),vec3(.66,1.,.24),smoothstep(.35,.75,b));glow=k*s*(.26+.1*sin(pT*2.+p.x*4.));return mix(c*.8,k,s);}
 if(pId==29){float a=pF(p*3.2);vec3 k=mix(vec3(.98,.78,.3),vec3(.95,.6,.18),smoothstep(.45,.65,a));k=mix(k,vec3(.78,.18,.08),smoothstep(.56,.64,pN(p*4.3+7.))*.75);
  vec3 v=pV(u*2.1+(tur?2.:0.));k=mix(k,vec3(.48,.1,.07),smoothstep(.34+w*2.,.34-w*2.,v.x));k=mix(k,mix(vec3(.74,.2,.13),vec3(.86,.34,.22),pN(p*16.)),smoothstep(.3+w*2.,.3-w*2.,v.x));
  vec3 o=pV(u*4.3+9.);return mix(k,vec3(.2,.42,.14),smoothstep(.13+w*3.,.13-w*3.,o.x)*step(.62,o.z)*step(.36,v.x));}
 if(pId==30){float i=floor(p.x*2.6+p.y*.9),h=pH(vec3(i,tur?5.:2.,1.)),q=p.x*2.6+p.y*.9+(h-.5)*.8*p.z,f=fract(q),r=pN(vec3(q*2.,p.y*24.,p.z*24.));
  vec3 k=mix(vec3(.56,.58,.6),vec3(.75,.77,.79),r)*(.84+.24*pH(vec3(floor(q),7.,tur?1.:0.)));k=mix(k,vec3(.3,.31,.33),1.-smoothstep(.02,.05+w*2.,f));return mix(c,k,step(.2,pH(vec3(floor(q),2.,tur?3.:4.))));}
 if(pId==31){vec2 g=floor(u*30.);float t=floor(pT*14.),h=pH(vec3(g,mod(t,97.)+(tur?3.:0.))),b=smoothstep(.0,.12,abs(fract(p.y*.8-pT*.21)-.5)-.08);vec3 k=vec3(h*h*.95+.03)*mix(1.6,.85,b);glow=k*.42;return k;}
 if(pId==32){float a=pF(p*1.4+vec3(pT*.04,0.,pT*.02)),q=a*3.2+.8*dot(n,vec3(.5,.8,.3))+.5*pN(p*3.);vec3 k=.5+.5*cos(6.2832*(q+vec3(0.,.33,.67)));glow=k*.1;return mix(vec3(.05,.05,.08),k,.62);}
 // gold: bands of light, as if a room were mirrored in it
 float r=.5+.5*sin(n.x*3.4+n.y*4.6+n.z*2.7+p.x*2.1+p.z*1.3+vViewPosition.x*.35/max(1.,length(vViewPosition)*.12));vec3 k=mix(vec3(.62,.38,.08),vec3(1.,.8,.3),smoothstep(.12,.62,r));k=mix(k,vec3(1.,.97,.76),smoothstep(.8,.97,r));
 glow=k*.13;return k;
}`;
const tone = (c: string) => new THREE.Color(c);
/** paint with the pattern of this look. For everything that isn't marked it is ordinary paint */
export function patterned(look: Look, body: string): THREE.MeshLambertMaterial {
  const m = lam('#fff', {vertexColors: true}) as THREE.MeshLambertMaterial;
  if (!look.p) return m;
  const u = {
    pId: {value: look.p},
    pBody: {value: tone(body)},
    pTop: {value: tone(look.t || body)},
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, {pT: PT});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bone;varying vec3 vPat,vPatN;varying float vPart;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat=position;vPatN=normal;vPart=bone;');
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', () => GLSL + '\nvoid main() {')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nif(vPart>.5){vec3 pG;diffuseColor.rgb*=patternOf(vPat,normalize(vPatN),vPart,pG);totalEmissiveRadiance+=pG;}',
      );
  };
  m.customProgramCacheKey = () => 'pattern';
  return m;
}
/** for the preparation before a game: a program that is made while you play is a hitch */
export function patternSample(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(1, 1);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3));
  g.setAttribute('bone', new THREE.BufferAttribute(new Float32Array(4).fill(1), 1));
  return new THREE.Mesh(g, patterned({p: 1, t: ''} as Look, GUNMETAL));
}
