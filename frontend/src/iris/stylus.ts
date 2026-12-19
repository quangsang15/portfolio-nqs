import {
  AdditiveBlending,
  DoubleSide,
  LatheGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import type { PenPose } from "./writing";

// The barrel, ferrules, clip ring and warm nib share one revolved profile.
// In this close-up its projection uses the same camera plane as the hands.
export function createStylus() {
  const tip = { value: new Vector3() };
  const tilt = { value: 0 },
    length = { value: 0 };
  const barrel = new Mesh(
    new LatheGeometry(
      [
        [0.001, 0],
        [0.026, 0.088],
        [0.032, 0.094],
        [0.032, 0.106],
        [0.026, 0.114],
        [0.034, 0.216],
        [0.036, 0.221],
        [0.036, 0.24],
        [0.033, 0.245],
        [0.038, 0.46],
        [0.038, 0.854],
        [0.041, 0.858],
        [0.041, 0.881],
        [0.036, 0.89],
        [0.035, 0.962],
        [0.03, 0.982],
        [0.015, 0.997],
        [0, 1],
      ].map(([x, y]) => new Vector2(x, y)),
      18,
    ),
    new ShaderMaterial({
      transparent: true,
      uniforms: { tip, tilt, lengthScale: length },
      vertexShader: `
        uniform vec3 tip;
        uniform float tilt,lengthScale;
        varying vec3 N; varying float v;
        void main(){
          float c=cos(tilt),s=sin(tilt);
          mat2 turn=mat2(s,c,-c,s);
          N=vec3(turn*normal.xy,normal.z); v=position.y;
          vec4 mv=modelViewMatrix*vec4(tip+lengthScale*vec3(turn*position.xy,position.z),1.);
          gl_Position=projectionMatrix*mv;
          vec4 anchor=projectionMatrix*vec4(mv.xy,modelViewMatrix[3].z,1.);
          gl_Position.xy=anchor.xy*gl_Position.w/anchor.w;
        }`,
      fragmentShader: `
        varying vec3 N; varying float v;
        void main(){
          vec3 n=normalize(N);
          vec3 color=mix(vec3(.042,.104,.225),vec3(.26,.48,.87),v);
          if(v<.24 || (v>.858 && v<.89))color=vec3(.82,.63,.4);
          if(v<.086 || v>.89)color=vec3(1.,.52,.19);
          float spec=pow(max(0.,dot(n,normalize(vec3(-.4,-.32,.86)))),24.);
          color=color*(.39+.73*max(0.,n.z))+vec3(.78,.86,1.)*spec;
          if(v<.086)color+=vec3(.86,.41,.09);
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  barrel.name = "Sang • fountain pen";
  barrel.renderOrder = 35;
  barrel.frustumCulled = false;
  barrel.visible = false;
  const origin = { value: new Vector2() },
    screen = { value: new Vector2() };
  const intensity = { value: 0 };
  const trace = Array.from({ length: 18 }, () => new Vector2());
  const ink = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      forceSinglePass: true,
      uniforms: { origin, screen, intensity, trace: { value: trace } },
      vertexShader: `
        uniform vec2 origin,screen;
        varying vec2 pixel;
        void main(){
          pixel=origin+position.xy*vec2(132.,88.);
          gl_Position=vec4((pixel/screen*2.-1.)*vec2(1.,-1.),0.,1.);
        }`,
      fragmentShader: `
        uniform vec2 origin,trace[18];
        uniform float intensity;
        varying vec2 pixel;
        void main(){
          float r=length(pixel-origin);
          vec3 light=(.24+.76*intensity)*vec3(1.,.55,.17)*
            (1.3*exp(-r*r*.072)+.38*exp(-r*r*.0055));
          float line=0.;
          for(int i=1;i<18;i++){
            vec2 ray=trace[i]-trace[i-1],p=pixel-trace[i-1];
            float d=length(p-ray*clamp(dot(p,ray)/max(dot(ray,ray),.001),0.,1.));
            float age=float(i)/18.;
            line=max(line,(1.-age)*(.94*exp(-d*d*.8)+.27*exp(-d*d*.042)));
            vec2 mote=p+vec2(sin(float(i)*2.62),cos(float(i)*2.82))*age*14.;
            light+=vec3(.54,.75,1.)*exp(-dot(mote,mote)*1.6)*(1.-age)*intensity;
          }
          light+=mix(vec3(1.,.76,.38),vec3(.29,.66,1.),smoothstep(2.,18.,r))*line*intensity;
          gl_FragColor=vec4(light,1.);
        }`,
    }),
  );
  ink.name = "Sang • stroke";
  ink.frustumCulled = false;
  ink.renderOrder = 36;
  ink.visible = false;
  let last = 0;
  function place(
    pen: PenPose | undefined,
    x: number,
    y: number,
    size: number,
    width: number,
    height: number,
    hold: number,
  ) {
    barrel.visible = !!pen && hold > 0.02;
    ink.visible = barrel.visible && hold > 0.99;
    if (!pen || !barrel.visible) {
      last = 0;
      return;
    }
    const scale = 0.67 / size;
    tip.value.set((pen.x - x) * scale, (y - pen.y) * scale, 0.67 * 0.224);
    tilt.value = pen.angle;
    length.value = scale * pen.length * hold;
    intensity.value = pen.down;
    origin.value.set(pen.x, pen.y);
    screen.value.set(width, height);
    const now = performance.now();
    if (
      !last ||
      !pen.down ||
      now - last > 125 ||
      trace[0].distanceTo(origin.value) > 48
    ) {
      for (const p of trace) p.copy(origin.value);
      last = now;
    } else if (now - last >= 13) {
      for (let i = trace.length - 1; i > 0; i--) trace[i].copy(trace[i - 1]);
      last = now;
    }
    trace[0].copy(origin.value);
  }
  function dispose() {
    for (const mesh of [ink, barrel]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  return { barrel, ink, place, dispose };
}
