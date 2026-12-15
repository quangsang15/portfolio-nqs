import {
  AdditiveBlending,
  DoubleSide,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { vertex } from "./optics";

// Two folded, translucent surfaces behind the witness catch the light that
// passes through the aperture. Their lower edges have real floor reflections.
export function recess(side: number) {
  const geo = new PlaneGeometry(1, 1, 64, 16);
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const radius = 1.1 + 4.5 * u * u;
    const turn = Math.sin(5 * u + v * 2.4) * v;
    position.setXYZ(
      i,
      side * (radius + 3.6 * v + turn * 2.4),
      v * (4 + 4 * u + 1.45 * turn),
      -15 + 9 * u - 3 * v,
    );
  }
  geo.computeVertexNormals();
  const material = new ShaderMaterial({
    vertexShader: vertex,
    uniforms: {
      energy: { value: 0 },
      glint: { value: 0 },
      side: { value: side },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
    blending: AdditiveBlending,
    fragmentShader: /* glsl */ `
 varying vec2 vUv;
 varying vec3 vWorld;
 varying vec3 vNormalW;
 uniform float energy,glint,side;
 void main(){
   float u=vUv.x,v=vUv.y;
   vec3 eye=normalize(cameraPosition-vWorld);
   float fresnel=pow(1.-abs(dot(eye,normalize(vNormalW))),2.);
   float light=exp(-abs(u-.41+.23*v-.17*side*glint)*12.);
   vec2 edge=min(1.-vUv,vUv)/max(fwidth(vUv),vec2(.00001));
   float rim=1.-smoothstep(.0,1.1,min(edge.x,edge.y));
   float reflection=exp(-v*13.)*(.09+light);
   vec3 tint=mix(vec3(.045,.22,1.),vec3(.68,.81,1.),light+.2);
   float power=.018+.055*light+fresnel*.045+rim*(.35+1.6*light)+reflection*.46;
   gl_FragColor=vec4(tint*power*energy,1.);
   #include <colorspace_fragment>
 }`,
  });
  const result = new Mesh(geo, material);
  result.renderOrder = -2;
  return result;
}
