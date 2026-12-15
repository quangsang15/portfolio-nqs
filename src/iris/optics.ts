// Linear light maps encoded as sqrt(radiance / 4) in Blender.
// UVs stay attached to the curved mesh as each piece rotates.
export const vertex = /* glsl */ `
 varying vec2 vUv;
 varying vec3 vWorld;
 varying vec3 vNormalW;
 varying vec4 vClip;
 void main(){
   vUv = uv;
   vWorld = (modelMatrix*vec4(position,1.)).xyz;
   vNormalW = normalize(mat3(modelMatrix)*normal);
   vClip = projectionMatrix*viewMatrix*vec4(vWorld,1.);
   gl_Position = vClip;
 }
`;

export const pane = /* glsl */ `
 varying vec2 vUv;
 varying vec3 vWorld;
 varying vec3 vNormalW;
 uniform sampler2D lamp;
 uniform float focus;
 uniform float index;
 uniform vec2 cursor;
 float lobe(float v,float k){return exp(-k*v*v);}
 void main(){
   vec3 view = normalize(cameraPosition-vWorld);
   float fresnel = pow(1.-abs(dot(view,normalize(vNormalW))),3.);
   vec3 map = texture2D(lamp,vUv).rgb;
   vec3 radiance = 3.76*map*map;
   vec2 d=min(vUv,1.-vUv)/max(fwidth(vUv),vec2(.00001));
   float edge = 1.-smoothstep(.0,1.38,min(d.x,d.y));
   float slide = vUv.x - (.23+.09*index + .36*focus+.13*cursor.x) + vUv.y*(.13+cursor.y*.08);
   float flash = lobe(slide,480.)+.16*lobe(slide,43.);
   vec3 platinum = vec3(.71,.81,1.);
   vec3 cobalt = vec3(.025,.135,1.);
   vec3 tint = mix(platinum,cobalt,.13+focus*.62);
   float key = .22+abs(cursor.x)*.37+focus*.77;
   vec3 light = radiance*(.89+fresnel*.22+flash*key)
              + tint*flash*(.019+.065*key+edge*.74)*(.18+.82*vUv.y)
              + platinum*(fresnel*.028+edge*(.052+.15*fresnel));
   if(index<.5){
     float ion = lobe(1.-vUv.x,74.)*lobe(vUv.y,2200.);
     light+=vec3(.58,.84,.017)*ion*(.47+focus);
   }
   if(index>4.5)light*=.135;
   if(index<.5 || (index>1.5 && index<2.5)){
     float caustic = index<.5 ? lobe(1.-vUv.x,630.)*lobe(1.-vUv.y,29.) : lobe(vUv.x-.494,1320.)*lobe(1.-vUv.y,28.);
     light+=caustic*cobalt*(.6+focus);
   }
   // Return pre-exposed energy, with a shoulder to retain colour at glints.
   gl_FragColor=vec4(1.-exp(-1.16*light),.43);
   #include <colorspace_fragment>
 }
`;

export const stone = /* glsl */ `
 varying vec4 vClip;
 varying vec3 vWorld;
 uniform sampler2D reflection;
 uniform float focus;
 uniform vec2 texel;
 float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))))-.5;}
 void main(){
   vec2 st=.5+.5*vClip.xy/vClip.w;
   vec2 uv=vec2(st.x,1.-st.y);
   float noise=grain(floor(vWorld.xz*vec2(94.,346.)));
   float depth=max(cameraPosition.z-vWorld.z,.4);
   float blur=clamp(1.-depth/16.,0.,1.);
   uv+=vec2(.0018,.0044)*noise*(.32+blur);
   vec3 r=vec3(0.);
   for(int i=-3;i<=3;i++){
     float k=float(i)/3.;
     vec2 delta = vec2(k*.0044, k*.034)*(.24+blur);
     r+=texture2D(reflection,clamp(uv+delta,texel,1.-texel)).rgb*(1.-.48*abs(k));
   }
   r=r/5.08;
   vec3 slate=vec3(.0030,.004,.0065);
   float dist=length((vWorld.xz-vec2(.5,-1.2))*vec2(.106,.68));
   float strip=.024*exp(-dist*dist)*(.61+noise*.26);
   float contact=.078*exp(-length((vWorld.xz-vec2(-2.02,1.26))*vec2(.89,4.6)));
   float horizon=smoothstep(0.,.1,1./depth);
   vec3 floorLight=(r*(.48+.13*noise+focus*.13)+vec3(.64,.754,1.)*(strip+contact))*horizon;
   gl_FragColor=vec4(slate+floorLight,1.);
   #include <colorspace_fragment>
 }
`;
