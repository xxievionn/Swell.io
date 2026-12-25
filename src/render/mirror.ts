// Water that mirrors what stands around it, with extra detail only. Nothing is drawn twice for it: the water looks things up in the picture
// before this one (its colours and how far away everything was, both kept by render/soft.ts) by following the mirrored line of sight until it
// runs into something. What the last picture didn't show can't be found there; the plain colours of the sky take its place.
import * as THREE from 'three';

/** shared by all water: the same objects, not copies */
export const MIR = {
  mir: {value: 0},
  mirC: {value: null as THREE.Texture | null},
  mirD: {value: null as THREE.Texture | null},
  mirM: {value: new THREE.Matrix4()},
  mirS: {value: new THREE.Vector2(1, 1)},
  /** towards the sun on the map, and how much of a sunset there is */
  mirR: {value: new THREE.Vector3(1, 0, 0)},
};
/** vec4 mirror(where, which way): the colour, and how sure it is */
export const MIRROR =
  `uniform float mir;uniform sampler2D mirC;uniform sampler2D mirD;uniform mat4 mirM;uniform vec2 mirS;uniform vec3 mirR;
float mirFar(vec2 u){vec4 c=texelFetch(mirD,ivec2(u*mirS),0);return (c.y*255.+c.z)*10.196;}
vec4 mirror(vec3 p,vec3 r){
 if(mir<.5)return vec4(0.);
 vec4 h=vec4(0.);float t=14.,b=0.,d=0.,w0=(mirM*vec4(p,1.)).w-30.;vec2 u=vec2(-1.);bool got=false;
 for(int i=0;i<18;i++){
  h=mirM*vec4(p+r*t,1.);
  if(h.w<1.)return vec4(0.);
  u=h.xy/h.w*.5+.5;
  if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);
  d=mirFar(u);
  // (something that stands before the water is not in it)
  if(d>w0&&d<h.w-1.&&h.w-d<t*.4+25.){
   // closer in
   float lo=b,hi=t;
   for(int k=0;k<5;k++){float m=(lo+hi)*.5;h=mirM*vec4(p+r*m,1.);vec2 w=h.xy/h.w*.5+.5;if(mirFar(w)<h.w-1.){hi=m;u=w;}else lo=m;}
   got=true;break;
  }
  b=t;t*=1.34;
 }
 // at the end of its way: what is still further off is as good as the sky. Behind something thick nobody knows
 if(!got&&d<min(2560.,h.w-1.))return vec4(0.);
 vec2 e=smoothstep(vec2(0.),vec2(.1,.04),u)*smoothstep(vec2(1.),vec2(.9,.9),u);
 return vec4(texture2D(mirC,u).rgb,e.x*e.y);
}
/** c: the water itself, wave: how it is ruffled */
vec3 mirrored(vec3 c,vec3 at,vec2 wave,vec3 low,vec3 top,float most){
 vec3 v=normalize(cameraPosition-at);
 float far=distance(cameraPosition,at);
 vec3 r=reflect(-v,normalize(vec3(wave.x,1.,wave.y)*vec3(.34/(1.+far*.0012),1.,.34/(1.+far*.0012))));
 r.y=abs(r.y)+.015;r=normalize(r);
 vec4 m=mirror(at,r);
 vec3 s=mix(low,top,smoothstep(0.,.62,pow(r.y,.72)));
 // (the same sunset as in render/sky.ts)
 if(mirR.z>.01){
  float w0=dot(normalize(r.xz+1e-4),mirR.xy)*.5+.5,h=r.y;
  s=mix(s,mix(vec3(.62,.42,.72),vec3(1.,.56,.42),w0),smoothstep(.015,.1,h)*(1.-smoothstep(.12,.55,h))*mirR.z*.62);
  s=mix(s,vec3(1.,.66,.28),smoothstep(.01,.05,h)*(1.-smoothstep(.05,.3,h))*w0*w0*w0*mirR.z*.7);
 }
 float f=1.-clamp(v.y,0.,1.);
 return mix(c,mix(s,m.rgb,m.a),most*(.12+.88*f*f*f));
}
`.replace('/** c: the water itself, wave: how it is ruffled */\n', '');
