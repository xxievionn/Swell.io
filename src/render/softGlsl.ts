// The last step of render/soft.ts, inside the drone filter. (In a file of its own: the filter is put together before anything else is loaded)
/** what the filter does with them */
export const SOFT_IN = `uniform float soft;uniform sampler2D shade,glow;uniform highp sampler2D dep;
uniform vec4 cam;uniform vec3 sunV,haze,hazeK;`,
  SOFT_DO = `if(soft>0.){
  float sh=texture2D(shade,uv).r;
  // (cool, never black: the sky still reaches into a corner)
  c*=mix(vec3(.26,.27,.38),vec3(1.),sh);
  // the air glows towards the sun, more the further you look
  float zd=texture2D(dep,uv).r,fd=cam.x*cam.y/(cam.y-zd*(cam.y-cam.x));
  float su=max(dot(normalize(vec3((uv*2.-1.)*cam.zw,-1.)),sunV),0.);
  c=mix(c,haze,smoothstep(hazeK.x,hazeK.y,fd)*hazeK.z*su*su*su);
  c+=texture2D(glow,uv).rgb*.3;
 }`;
