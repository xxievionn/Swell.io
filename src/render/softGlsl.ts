// The last step of render/soft.ts, inside the drone filter. (In a file of its own: the filter is put together before anything else is loaded)
/** what the filter does with them */
export const SOFT_IN = 'uniform float soft;uniform sampler2D shade,glow;',
  SOFT_DO = `if(soft>0.){
  float sh=texture2D(shade,uv).r;
  // (cool, never black: the sky still reaches into a corner)
  c*=mix(vec3(.26,.27,.38),vec3(1.),sh);
  c+=texture2D(glow,uv).rgb*.3;
 }`;
