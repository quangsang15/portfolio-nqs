import {
  DoubleSide,
  PlaneGeometry,
  Mesh,
  ShaderMaterial,
  Vector2,
  Vector4,
  type SkinnedMesh,
} from "three";

// Keep the links, focus and hit testing in the real HTML panel. Paint the
// glass between the shoulder and the hands within the existing WebGL pass.
export function portraitPaint(source: SkinnedMesh) {
  const screen = { value: new Vector2() };
  const panel = { value: new Vector4() };
  const grip = { value: 0 };
  const flat = { value: 0 };
  const writing = { value: 0 };
  const onFloor = { value: 0 };
  const glass = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
      uniforms: { screen, panel },
      vertexShader: `
      uniform vec2 screen;
      uniform vec4 panel;
      varying vec2 pos;
      void main(){
        pos=position.xy*.5*panel.zw;
        vec2 xy=(pos+panel.xy+.5*panel.zw)/screen;
        gl_Position=vec4((2.*xy-1.)*vec2(1.,-1.),0.,1.);
      }`,
      fragmentShader: `
      uniform vec4 panel;
      varying vec2 pos;
      void main(){
        vec2 q=abs(pos)-.5*panel.zw+11.;
        float d=length(max(q,0.))+min(0.,max(q.x,q.y))-11.;
        if(d>0.)discard;
        float v=.5+dot(pos/panel.zw,vec2(.22,.76));
        vec3 tint=mix(vec3(.042,.075,.128),vec3(.151,.188,.271),v);
        gl_FragColor=vec4(tint+.155*smoothstep(-1.6,-.3,d),.952);
      }`,
    }),
  );
  glass.renderOrder = 33;
  glass.frustumCulled = false;
  glass.visible = false;
  const bones = source.skeleton.bones;
  const fore = bones.findIndex((b) => b.name === "ForeL");
  const gripHand = bones.findIndex((b) => b.name === "HandR");
  const arm = bones.findIndex((b) => b.name === "UpperL");
  const penArm = bones.findIndex((b) => b.name === "UpperR");
  const railHand = bones.findIndex((b) => b.name === "HandL");
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: true,
    depthTest: true,
    vertexColors: true,
    forceSinglePass: true,
    side: DoubleSide,
    uniforms: { grip, writing, onFloor, flatten: flat, screen, panel },
    vertexShader: `
      #include <common>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      uniform float writing, onFloor;
      uniform vec2 screen;
      varying vec2 pixel;
      uniform float flatten;
      varying vec3 N;
      varying vec3 albedo;
      varying float front;
      varying float elevation;
      void main(){
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        // Extend the skin of the open neckline under the chin. Otherwise
        // the shirt's closed top cap draws a white seam when the neck turns.
        if(skinIndex.x==1. && abs(position.y/.67-.82555)<.0005
           && color.b<.25 && color.r>.5 && position.z>0.){
          transformed.y+=.007;
          transformed.z+=.0008;
        }
        #include <skinning_vertex>
        // The shirt is tucked. Blend its hem with the pelvis during
        // the turn so that it follows the waistband under the bent torso.
        if(onFloor>.5 && skinIndex.x==1. && position.y<.67*.70){
          float tuck=1.-smoothstep(.59,.70,position.y/.67);
          vec4 waist=bindMatrixInverse*getBoneMatrix(0.)*bindMatrix*vec4(position,1.);
          transformed=mix(transformed,waist.xyz,tuck);
        }
        N=normalMatrix*objectNormal;
        albedo=color.rgb;
        // Separate fingers hook over the lip. Only the pointing arm and
        // gripping hand break the occlusion of the board.
        float joint=skinIndex.x;
        front=float(joint==${arm}. || (joint>=${fore}. && joint<=${fore + 3}.) || (joint>=${gripHand}. && joint<=${gripHand + 2}.));
        if(writing>.01)front=float((joint>=${penArm}. && joint<=${gripHand + 2}.) || (joint>=${railHand}. && joint<=${railHand + 2}.));
        elevation=transformed.y/.67;
        vec4 mv=modelViewMatrix*vec4(transformed,1.);
        gl_Position=projectionMatrix*mv;
        // Correct perspective parallax when reaching for a 2D control.
        vec4 anchored=projectionMatrix*vec4(mv.xy,modelViewMatrix[3].z,1.);
        gl_Position.xy=mix(gl_Position.xy,anchored.xy*gl_Position.w/anchored.w,flatten);
        pixel=screen*(.5+.5*vec2(1.,-1.)*gl_Position.xy/gl_Position.w);
      }`,
    fragmentShader: `
      uniform float grip,writing,onFloor;
      uniform vec4 panel;
      varying vec2 pixel;
      varying vec3 N;
      varying vec3 albedo;
      varying float front;
      varying float elevation;
      void main(){
        vec2 local=pixel-panel.xy;
        bool behind=local.x>0. && local.x<panel.z && local.y>0. && local.y<panel.w;
        float attached=max(grip,writing);
        // Behind the board the feet must not peek below its bottom edge.
        // At the outside edge they are visible for the leap and recovery.
        if(panel.z>0. && local.x>0. && local.x<panel.z && local.y>=panel.w && elevation<.45)discard;
        if(behind && (attached<.86 || front<.5))discard;
        if(onFloor<.5 && attached>.93 && front<.5 && elevation < mix(-.05,writing>.01?.581:.717,smoothstep(.93,1.,attached))) discard;
        vec3 n=normalize(N);
        if(!gl_FrontFacing)n=-n;
        float key=dot(n,normalize(vec3(-.48,.64,.71)));
        float rim=pow(1.-abs(n.z),3.2);
        vec3 lit=albedo*(vec3(.46,.5,.61)+vec3(.64,.60,.54)*smoothstep(-.42,.89,key));
        lit+=vec3(.065,.21,.36)*rim*(.38+.55*max(0.,n.x));
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }`,
  });
  return { material, glass, screen, panel, grip, flat, writing, onFloor };
}
