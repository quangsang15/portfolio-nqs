// Iris v02 uses square-root radiance in a padded, linear atlas, one row per leaf.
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
 varying vec4 vClip;
 uniform float ribbon, timeline;
 uniform float row, k, sideB, focus, hover, sweep, crest, split, wire;
 uniform vec2 cursor;
 float lobe(float v,float width){return exp(-v*v/(width*width));}
 void main(){
   float u=vUv.x, v=vUv.y;
   vec2 st=vec2(u,(row+(4.5+v*127.)/136.)/24.);
   vec3 map=texture2D(lamp,st).rgb;
   vec3 view=normalize(cameraPosition-vWorld);
   float grazing=pow(clamp(1.-abs(dot(view,normalize(vNormalW))),0.,1.),3.);
   vec2 d=min(vUv,1.-vUv)/max(fwidth(vUv),vec2(.00001));
   float front=1.-step(.001,k);
   float edge=1.-smoothstep(.0,.85+.58*front,min(d.x,d.y));
   float line=u+.252*v-(.548-.18*k+sideB*.148+cursor.x*.065+cursor.y*.028+sweep);
   float key=(lobe(line,.006)*.65+lobe(line,.021)*.14+lobe(line,.068)*.038)*(1.-k);
   vec3 ice=vec3(.68,.79,1.);
   vec3 blue=vec3(.023,.116,1.);
   vec3 lime=vec3(.72,1.,.014);
   vec3 base=map*map*vec3(2.08,2.28,2.68);
   vec3 light=base*(.88+grazing*.29+hover*.42+focus*.15);
   light+=ice*key*(.24+.76*front+.51*hover);
   float facet=lobe(u-.335,.173)*lobe(v,.014);
   float cobalt=lobe(u-.245,.19)*lobe(1.-v,.017);
   light+=ice*(.009*grazing+edge*(.16+.49*front+.82*facet+.18*grazing));
   light+=front*blue*.19*lobe(u-.16,.13)*lobe(v-.935,.07);
   light+=front*ice*(.85*lobe(u,.093)*lobe(v,.078)+.33*lobe(u,.018)*lobe(v,.26));
   light+=blue*cobalt*(.32+edge)*(.48+front);
   light+=lime*lobe(u-1.,.045)*(1.-k)*(.035+edge*.52)*(1.-.94*focus);
   light*=vec3(1.)-vec3(.71,.71,.2)*lobe(u-1.,.11)*focus;
   light+=hover*(mix(blue,ice,.35)*(.053+edge*.77)+lime*edge*lobe(u-.69,.137));
   // A narrow caustic travels to the tip of each leaf in sequence.
   light+=crest*(ice*.22+blue*.7)*(.64*edge+lobe(line,.04)*.4);
   light+=lime*crest*edge*lobe(u-.96,.085)*.54;
   if (ribbon>.001) {
     float s=mix(u,1.-u,sideB);
     float glint=s+.085*k+.032*v-.035*cursor.x-.17*sweep;
     float flash=lobe(glint-.46,.015)+.74*lobe(glint-.77,.018)+.42*lobe(glint-.185,.023);
     float amber=lobe(glint-.349,.044)+lobe(glint-.682,.057);
     float side=lobe(1.-v,.16);
     vec3 silk=(.32+.28*grazing)*base+ice*(.006+.014*side+edge*(.167+.105*front));
     silk+=ice*(.46*flash+.10*amber)*(.12+.9*edge+side*.27);
     silk+=blue*(.18+.43*edge)*(.13+flash*.68)*(.48+.38*cos(s*20.+k*8.));
     silk+=lime*amber*(.023+edge*.35+side*.062)*(.5+.5*cos(k*6.3));
     silk+=front*timeline*(1.-sideB)*vec3(.82,1.,.37)*lobe(v-.5,.029)*.93;
     light=mix(light,silk+light*(.32*hover+.35*crest),ribbon);
   }
   vec2 cell=vUv*vec2(140.,10.);
   vec2 grid=abs(fract(cell-.5)-.5)/max(fwidth(cell),vec2(.0001));
   float mesh=1.-smoothstep(.25,.97,min(grid.x,grid.y));
   float x=.5+.5*vClip.x/vClip.w;
   float inspect=wire*(1.-smoothstep(split-.002,split+.002,x));
   float seam=wire*lobe(x-split,.0011)*step(.005,split)*step(split,.995);
   vec3 tracing=vec3(.002,.005,.015)+mix(blue,ice,.43)*(.24*mesh+.67*edge)*(.26+.74*front);
   light=mix(light,tracing,inspect)+lime*.36*seam;
   gl_FragColor=vec4(1.-exp(-light),mix(.6-.06*front-.194*ribbon,.41+.18*mesh,inspect));
   #include <colorspace_fragment>
 }
`;

export const stone = /* glsl */ `
 varying vec4 vClip;
 varying vec3 vWorld;
 uniform sampler2D reflection;
 uniform float focus, passage, pulse;
 uniform vec2 texel;
 float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))))-.5;}
 float pool(vec2 p,vec2 scale){vec2 q=p/scale;return exp(-dot(q,q));}
 void main(){
   vec2 st=.5+.5*vClip.xy/vClip.w;
   vec2 uv=vec2(st.x,1.-st.y);
   float noise=grain(floor(vWorld.xz*vec2(105.,425.)));
   float depth=length(cameraPosition-vWorld);
   float blur=clamp(1.-depth/21.,0.,1.);
   uv+=vec2(.0016,.005)*noise*(.32+blur);
   vec3 r=vec3(0.);
   for(int i=-3;i<=3;i++){
     float k=float(i)/3.;
     vec2 delta=vec2(k*.002,k*.023)*(.21+blur);
     r+=texture2D(reflection,clamp(uv+delta,texel,1.-texel)).rgb*(1.-.48*abs(k));
   }
   r=r/5.08;
   vec2 delta=vWorld.xz-vec2(3.30,-4.54);
   float apron=.19*pool(delta,vec2(1.45,2.5))+.048*pool(delta,vec2(3.4,6.));
   vec3 floorLight=(r*(.55+.18*noise)+vec3(.64,.754,1.)*apron*(.8+noise*.32)*(1.-.4*focus));
   // A shallow S cut into the floor leads through the two banks to Witness.
   float lane=delta.x - 2.1*sin(delta.y*.41)-.07*delta.y;
   float band=exp(-abs(lane)*2.1);
   float hair=1.-smoothstep(.01,.012+fwidth(lane),abs(lane));
   float caustic=exp(-abs(delta.y-4.+passage*10.)*1.8);
   float pathEnergy=focus*exp(-abs(delta.y)*.155)*(.19+.57*caustic+pulse*.22);
   floorLight+=vec3(.34,.55,1.)*pathEnergy*(hair*.66+band*.105)*(.78+noise*.3);
   floorLight+=vec3(.73,1.,.08)*pathEnergy*caustic*hair*pulse;
   gl_FragColor=vec4(vec3(.003,.004,.0065)+floorLight*smoothstep(0.,.048,1./depth),1.);
   #include <colorspace_fragment>
 }
`;

export const flare = /* glsl */ `
 varying vec2 vUv;
 uniform vec3 tint;
 uniform float intensity;
 void main(){
   vec2 d=vUv-.5;
   float r=dot(d,d);
   float energy=.095*exp(-r*19.)+.26*exp(-r*161.)+.98*exp(-r*2600.);
   gl_FragColor=vec4(tint*intensity*energy,1.);
   #include <colorspace_fragment>
 }
`;
// A horizon beyond the last aperture, seen by both the eye and the mirror.
export const horizonSky = /* glsl */ `
 varying vec2 vUv;
 uniform float strength;
 void main(){
  vec2 p=vUv;
  float ridge=.037+.012*sin(19.*p.x)+.005*cos(29.*p.x)+.002*sin(112.*p.x);
  float sky=smoothstep(ridge,ridge+.001,p.y);
  float light=exp(-abs(p.x-.5)*5.-max(0.,p.y-.05)*10.);
  vec3 mist=mix(vec3(.10,.24,.58),vec3(.74,.71,.52),exp(-p.y*12.));
  gl_FragColor=vec4(mist*light*(.05+.38*sky)*strength,1.);
  #include <colorspace_fragment>
 }`;
