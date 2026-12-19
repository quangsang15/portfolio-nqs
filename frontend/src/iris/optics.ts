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
 uniform float ribbon, timeline, vault, accent, under;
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
     float project=ribbon-timeline;
     float rim=1.-smoothstep(.0,.13,min(v,1.-v));
     float mist= lobe(v-.72+.48*sin(12.*s+2.*k+2.*sweep),.43);
     vec3 sheet=ice*(.009+.023*mist+.025*edge+.014*rim)+blue*mist*.039;
     sheet+=front*ice*(.12*rim+.39*edge+.34*flash+.06*side);
     sheet+=blue*(.038+.25*rim)*lobe(glint-.63,.105);
     silk=mix(silk,sheet,project);
     // Let the moving, deeper sheets pass behind the luminous route.
     silk*=mix(vec3(1.),vec3(.30,.40,.72),under);
     silk+=front*timeline*(1.-sideB)*vec3(.82,1.,.37)*lobe(v-.5,.029)*.93;
     light=mix(light,silk+light*(.32*hover+.35*crest),ribbon);
   }
   if(vault>.001){
     // The long edges of the original sheets catch the light as they turn.
     // Keep the rear coil cool and the opening clear for the type.
     float rear=step(.68,k);
     float fleck=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
     float inner=mix(v,1.-v,sideB);
     float arc=u-.18*v-.26+.19*k+.12*sideB+.10*sweep+.05*cursor.x;
     float beam=lobe(arc,.065)+.42*lobe(arc-.44,.027);
     float core=lobe(arc-.064,.009)+.55*lobe(arc-.47,.016);
     float rim=lobe(1.-inner,.076);
     float seam=lobe(1.-inner,.008);
     float band=lobe(u-.14-.28*sideB+.11*k,.167);
     vec3 tint=mix(blue,lime,sideB);
     float contrast=.66+.34*cos(k*24.+u*7.);
     vec3 glass=ice*(.002+.016*grazing+.015*rim)+base*.075;
     glass+=ice*(beam*(.035+.53*rim)+.059*core+.35*core*rim);
     glass+=ice*edge*(.095+.78*front+1.32*beam+.53*core)*contrast;
     glass+=tint*band*(.32*rim+.58*seam+.086*beam+.92*edge)*(.48+.52*front);
     glass+=blue*(.02+.37*edge)*lobe(arc+.23,.12);
     float trace=lobe(u-1.+.98*vault+.08*k,.044);
     glass+=(ice+blue*.45)*trace*(.58*edge+.067*rim);
     float slash=lobe(u-.23-.076*v+.135*k-.16*sweep,.004);
     float streak=lobe(u-.23-.076*v+.135*k-.16*sweep,.027);
     glass+=mix(ice,tint,.57)*(.34*slash+.122*streak)*(1.-k)*(.43+rim);
     glass*=.995+.17*fleck;
     float shaft=lobe(u-.44,.023)+lobe(u-.62,.034)+.35*lobe(u-.78,.07);
     vec3 lantern=ice*(.049+.25*shaft+edge*(.19+1.2*shaft))+
       blue*(.014+.042*shaft);
     if(k>.999) lantern=ice*(.094+.75*shaft+.52*edge+.65*lobe(v,.23))+
       blue*(.04+.12*shaft);
     glass=mix(glass,lantern,rear);
     glass+=accent*(.011+edge*.65+beam*.092)*mix(ice,tint,.55)*(1.-k);
     glass+=hover*(ice*.057+tint*edge*.65);
     light=mix(light,glass,vault);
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
 uniform float focus, passage, pulse, vestibule,gallery;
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
   float pathEnergy=max(0.,focus-vestibule)*exp(-abs(delta.y)*.155)*(.19+.57*caustic+pulse*.22);
   floorLight+=vec3(.34,.55,1.)*pathEnergy*(hair*.66+band*.105)*(.78+noise*.3);
   floorLight+=vec3(.73,1.,.08)*pathEnergy*caustic*hair*pulse;
   float line=delta.x-1.5*sin(delta.y*.63)*smoothstep(0.,4.,abs(delta.y));
   float width=max(.003,fwidth(line));
   float fine=1.-smoothstep(.003,width+.012,abs(line));
   float poolLight=exp(-abs(line)*6.)*.16+exp(-abs(line)*1.8)*.065;
   float runner=exp(-abs(delta.y-11.+passage*11.)*1.6);
   float road=vestibule*(1.15+runner)*exp(-abs(delta.y-4.)*.091)*smoothstep(-4.,1.,delta.y);
   floorLight+=vec3(.55,.65,1.)*vestibule*(pool(delta-vec2(0.,-4.),vec2(1.7,1.3))*.71+.035*pool(delta,vec2(4.,6.)));
   floorLight+=mix(vec3(.51,.66,1.),vec3(.8,1.,.16),runner)*(fine+poolLight)*road;
   if(gallery>.001){
     float arc=length((vWorld.xz-vec2(8.,3.))*vec2(.71,1.))-6.6;
     float rim=1.-smoothstep(.0,.01+fwidth(arc),abs(arc));
     vec3 ink=mix(vec3(.09,.21,1.),vec3(.7,.82,1.),smoothstep(.04,.8,passage));
     float glow=exp(-abs(arc)*3.);
     floorLight+=gallery*(ink*(rim*.64+glow*.07)+vec3(.005,.01,.023))*(1.+noise*.28);
   }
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
  float light=exp(-abs(p.x-.5)*5.-max(0.,p.y-.05)*10.)*smoothstep(0.,.05,p.y);
  vec3 mist=mix(vec3(.10,.24,.58),vec3(.74,.71,.52),exp(-p.y*12.));
  gl_FragColor=vec4(mist*light*(.05+.38*sky)*strength,1.);
  #include <colorspace_fragment>
 }`;
