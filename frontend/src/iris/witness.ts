import {
  DoubleSide,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  ShaderMaterial,
  type PerspectiveCamera,
  type SkinnedMesh,
  Vector3,
  type BufferGeometry,
} from "three";
import { rigSang } from "./sang";
import { createPassage } from "./passage";
import type { Guide } from "./guide";
import type { TrailRun } from "./run";

const foot = new Vector3(3.295, 0, -4.545);
const smooth = MathUtils.smoothstep;
type Step = ReturnType<TrailRun["sample"]>;

// Iris v02's Witness is unrigged. Its eight connected components are ordered
// torso, head, then arm / leg / shoe on each side. Pose a private copy around
// shoulder, elbow, hip and knee pivots without touching the loader's geometry.
export function rigWitness(
  source: BufferGeometry,
  portraitSource?: SkinnedMesh,
) {
  const geometry = source.clone().translate(-foot.x, 0, -foot.z);
  const attr = geometry.attributes.position;
  const rest = attr.array.slice();
  const plain = new MeshBasicMaterial({
    color: 0x070b16,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
  });
  // A soft grazing light separates the near silhouette from the dark aperture.
  const detail = new ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: DoubleSide,
    forceSinglePass: true,
    vertexShader: `varying vec3 N; varying vec3 V;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal; V=-p.xyz; gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `varying vec3 N; varying vec3 V;
      void main(){
        vec3 n=normalize(N);
        float edge=pow(1.-abs(dot(n,normalize(V))),1.86);
        float side=clamp(.5+.5*n.x,0.,1.);
        vec3 key=mix(vec3(.37,.55,.87),vec3(.88,.99,.64),side);
        vec3 body=vec3(.026,.047,.092)+vec3(.08,.12,.18)*max(dot(n,normalize(vec3(-.8,.62,.07))),0.);
        gl_FragColor=vec4(body+edge*key*.94,1.);
      }`,
  });
  const figure = new Mesh<BufferGeometry, MeshBasicMaterial | ShaderMaterial>(
    geometry,
    plain,
  );
  // The file ends in a blunt wrist. Extend it with a palm, folded thumb
  // and index finger, all parented to the same posed mesh.
  const joint = new SphereGeometry(1, 12, 8);
  const palm = new Mesh(joint, plain);
  const thumb = new Mesh(joint, plain);
  const finger = new Mesh(joint, plain);
  for (const part of [palm, thumb, finger]) {
    part.renderOrder = 35;
    figure.add(part);
  }
  const passage = createPassage(figure);
  const avatar = portraitSource ? rigSang(portraitSource) : undefined;
  if (avatar) {
    plain.visible = detail.visible = false;
    figure.add(avatar.skin, avatar.glass);
  }
  figure.renderOrder = 34;
  figure.frustumCulled = false;
  function pose(
    stride: number,
    run: number,
    fast: boolean,
    charge: number,
    skate: number,
    turn: number,
  ) {
    // Rotation about the local x axis. Forward is -Z. The bent knee swings
    // back while the opposite elbow folds forward.
    attr.array.set(rest);
    const lean = -0.25 * run - 0.54 * charge - 0.46 * skate;
    const hip = 0.33;
    const lower = 0.108 * charge + 0.027 * run;
    let floor = Infinity;
    function bend(
      start: number,
      end: number,
      pivot: number,
      angle: number,
      joint = 0,
      flex = 0,
    ) {
      const a = Math.cos(angle),
        b = Math.sin(angle),
        c = Math.cos(flex),
        d = Math.sin(flex);
      const shift = pivot - hip;
      const offset = hip + shift * Math.cos(lean) - lower;
      const depth = shift * Math.sin(lean);
      for (let i = start; i < end; i++) {
        const j = i * 3;
        let y = rest[j + 1],
          z = rest[j + 2];
        if (joint && y < joint) {
          const dy = y - joint;
          y = joint + dy * c - z * d;
          z = dy * d + z * c;
        }
        const h = offset + (y - pivot) * a - z * b;
        attr.setY(i, h);
        attr.setZ(i, depth + (y - pivot) * b + z * a);
        floor = Math.min(floor, h);
      }
    }
    bend(0, 234, hip, lean);
    for (const side of [-1, 1]) {
      const start = side < 0 ? 234 : 468;
      const swing = side * Math.sin(stride);
      const lift = Math.max(0, side * Math.cos(stride));
      const knee =
        (0.36 + lift * 0.94) * run +
        charge * 1.3 +
        skate * (0.61 + 0.29 * side);
      const thigh =
        (0.28 + swing * (fast ? 0.96 : 0.76)) * run +
        0.65 * charge +
        skate * (0.16 + 0.49 * side);
      bend(start + 90, start + 234, hip, thigh, 0.182, -knee);
      const arm =
        run * (-0.53 - 0.88 * swing) -
        charge * 0.96 +
        skate * (side === 1 ? 0.2 : -1.08);
      bend(
        start,
        start + 90,
        0.515,
        arm,
        0.403,
        run * 1.14 + charge * 0.56 + skate * 0.42,
      );
    }
    // Plant the lower shoe on the floor or current rail vertex.
    const rise = run * 0.038 * Math.sin(stride) ** 2 - floor;
    for (let i = 0; i < attr.count; i++) attr.setY(i, attr.getY(i) + rise);
    attr.needsUpdate = true;
    figure.rotation.set(0, -turn * 1.34, 0);
  }

  // Bend consecutive rings around the elbow, keeping their cross section
  // perpendicular to the bone. During the jump the arms counterbalance
  // the tucked legs, with one hand trailing towards the released board.
  function brace(guide: Guide, weight: number) {
    const grip = guide.grip * weight,
      air = guide.air * weight;
    const compress = guide.settle * weight * (1 - grip);
    if (!grip && !air && !compress) return;
    const { lerp, clamp } = MathUtils;
    for (const side of [-1, 1]) {
      const start = side < 0 ? 234 : 468;
      const upper = side < 0 ? -0.66 : 1.17;
      const lower = side < 0 ? -2.13 : 0.47;
      for (let i = start; i < start + 90; i++) {
        const j = i * 3;
        const y = rest[j + 1];
        const p = clamp((0.515 - y) / 0.098, 0, 1);
        const q = clamp((0.417 - y) / 0.124, 0, 1);
        const radius =
          rest[j] -
          side *
            (y < 0.32
              ? 0.078
              : y < 0.375
                ? 0.081
                : y < 0.47
                  ? 0.086
                  : y < 0.52
                    ? side < 0
                      ? 0.069
                      : 0.081
                    : side < 0
                      ? 0.047
                      : 0.058);
        const a = lerp(upper, lower, smooth(0.417 - y, -0.06, 0.06));
        const x =
          side * 0.069 +
          0.098 * p * Math.sin(upper) +
          0.124 * q * Math.sin(lower) +
          radius * Math.cos(a);
        const h =
          0.515 -
          0.098 * p * Math.cos(upper) -
          0.124 * q * Math.cos(lower) +
          radius * Math.sin(a);
        const lift = air * (1 - smooth(y, 0.49, 0.548));
        const hold = side < 0 ? grip : 0;
        const forearm = smooth(0.417 - y, -0.06, 0.06);
        const across = 0.44 + forearm * 0.96;
        // The supporting shoulder rolls across the chest, the wrist
        // vanishes behind the glass just where the fingertips emerge.
        const hx = -0.023 + 0.063 * p + 0.143 * q + radius * Math.cos(across);
        const hy =
          Math.min(y, 0.535) - 0.05 * p + 0.094 * q + radius * Math.sin(across);
        attr.setXYZ(
          i,
          lerp(lerp(attr.getX(i), x, lift), hx, hold),
          lerp(lerp(attr.getY(i), h, lift), hy, hold),
          lerp(attr.getZ(i), 0.085 * p + 0.78 * rest[j + 2], hold),
        );
      }
      const lead = side > 0;
      for (let i = start + 90; i < start + 234; i++) {
        const j = i * 3;
        const y = rest[j + 1];
        const shin = 1 - smooth(y, 0.059, 0.189);
        const knee = 1 - smooth(y, 0.189, 0.315);
        const braceX = lead
          ? 0.057 * knee + 0.064 * shin
          : -0.007 * knee - 0.067 * shin;
        const braceY = lead ? 0.067 * knee + 0.054 * shin : 0.031 * shin;
        const swingX = lead
          ? 0.02 * knee + 0.056 * shin
          : -0.09 * knee + 0.066 * shin;
        const swingY = lead ? 0.041 * shin : 0.039 * knee + 0.047 * shin;
        // The knees open under load while both shoes stay planted.
        attr.setX(
          i,
          attr.getX(i) +
            grip * braceX +
            air * swingX +
            side * compress * 0.049 * knee * (1 - shin),
        );
        attr.setY(i, attr.getY(i) + grip * braceY + air * swingY);
      }
    }
    for (let i = 0; i < 234; i++) {
      const y = rest[i * 3 + 1];
      attr.setX(
        i,
        attr.getX(i) +
          smooth(y, 0.34, 0.62) *
            (0.028 * grip - 0.04 * air - 0.026 * compress),
      );
    }
  }

  // Rotate the original upper arm around its shoulder. Solve the forearm
  // separately, so the line from elbow through fingertip meets the control.
  function point(guide: Guide, weight: number) {
    const reach = weight * guide.reach;
    if (reach < 0.001) return;
    const sign = guide.targetX >= guide.x ? 1 : -1;
    const px = guide.size / 0.67;
    const sx = sign * 0.069,
      sy = 0.515;
    const dx = (guide.targetX - guide.x) / px - sx;
    const dy = (guide.y - guide.targetY) / px - sy;
    const aim = Math.atan2(dx, -dy);
    // Keep the elbow below the shoulder. Fold the forearm back towards
    // the face for the upper link, open it out towards the lower link.
    const upper = Math.max(0.22, aim - (1.04 + 0.54 * guide.grip)) * reach;
    const ex = 0.098 * Math.sin(upper),
      ey = -0.098 * Math.cos(upper);
    const lower =
      Math.atan2(dx - ex, ey - dy) * reach +
      sign * 0.54 * Math.sin(reach * Math.PI);
    const base = sign > 0 ? 468 : 234;
    // Foreshorten a forearm pointing across the edge of the glass.
    const projection = Math.min(
      1,
      (0.273 * 0.67 - sx - ex - 0.004) /
        (0.164 * Math.max(0.01, Math.sin(lower))),
    );
    const foreshorten = MathUtils.lerp(
      1,
      Math.max(0.48, projection),
      guide.grip,
    );
    function hand(
      part: Mesh,
      d: number,
      shift: number,
      a: number,
      b: number,
      angle: number,
    ) {
      d *= foreshorten;
      b *= foreshorten;
      part.position.set(
        sx + ex + d * Math.sin(lower) + sign * shift * Math.cos(lower),
        sy + ey - d * Math.cos(lower) + sign * shift * Math.sin(lower),
        0,
      );
      part.rotation.z = lower + sign * angle;
      part.scale.set(a, b, a).multiplyScalar(smooth(reach, 0.38, 0.71));
      part.visible = reach > 0.38;
    }
    hand(palm, 0.112, 0, 0.014, 0.024, 0);
    hand(finger, 0.14, 0.007, 0.0047, 0.024, 0);
    hand(thumb, 0.118, 0.012, 0.0057, 0.014, 0.39);
    for (let i = base; i < base + 90; i++) {
      const j = i * 3;
      const y = rest[j + 1],
        x = rest[j];
      // The upper shoulder cap stays joined to the chest. Preserve each
      // cross-section's original thickness as it rotates around the elbow.
      const forearm = y < 0.416;
      const angle = forearm ? lower : upper;
      const centre =
        sign *
        (y < 0.32
          ? 0.078
          : y < 0.375
            ? 0.081
            : y < 0.47
              ? 0.086
              : sign > 0
                ? 0.082
                : 0.069);
      const narrow = y < 0.32 ? 1.18 : 0.91;
      const radius = (x - centre) * narrow;
      const length =
        ((forearm ? 0.417 : sy) - y - (y < 0.32 ? 0.018 : 0)) *
        (forearm ? foreshorten : 1);
      const tx =
        sx +
        (forearm ? ex : 0) +
        length * Math.sin(angle) +
        radius * Math.cos(angle);
      const ty =
        sy +
        (forearm ? ey : 0) -
        length * Math.cos(angle) +
        radius * Math.sin(angle);
      const mix = (1 - smooth(y, 0.49, 0.55)) * smooth(reach, 0, 0.47);
      attr.setXYZ(
        i,
        MathUtils.lerp(x, tx, mix),
        MathUtils.lerp(y, ty, mix),
        rest[j + 2] * (1 - mix * 0.54),
      );
    }
    // Shift the weight onto the leading foot and turn the head.
    for (let i = 0; i < 234; i++) {
      const y = rest[i * 3 + 1];
      attr.setX(
        i,
        rest[i * 3] +
          sign *
            reach *
            (0.007 * smooth(y, 0.35, 0.58) + 0.006 * smooth(y, 0.57, 0.66)),
      );
    }
    const leading = base + 90;
    for (let i = leading; i < leading + 144; i++) {
      const y = rest[i * 3 + 1];
      attr.setX(
        i,
        rest[i * 3] +
          sign * reach * (1 - guide.grip) * 0.04 * (1 - smooth(y, 0, 0.31)),
      );
    }
    const other = sign > 0 ? 234 : 468;
    for (let i = other; i < other + 90; i++) {
      attr.setX(
        i,
        rest[i * 3] -
          sign * 0.033 * reach * (1 - smooth(rest[i * 3 + 1], 0.3, 0.51)),
      );
    }
    attr.needsUpdate = true;
  }

  const goal = new Vector3();
  const lightPool = new Mesh(
    new PlaneGeometry(0.85, 0.15),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { opacity: { value: 0 } },
      vertexShader: `varying vec2 tex;
      void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 tex;
      uniform float opacity;
      void main(){
        vec2 p=tex-.5;
        float d=dot(p,p);
        float edge=.22*exp(-abs(d-.071)*92.);
        gl_FragColor=vec4(mix(vec3(.012,.021,.053),vec3(.64,.8,1.),edge*3.),opacity*(.86*exp(-d*21.)+edge));
      }`,
    }),
  );
  lightPool.renderOrder = 32;

  function place(
    rail: Vector3,
    step: Step,
    time: number,
    home: number,
    about: number,
    track: number,
    personal: number,
    wave: number,
    gate: number,
    portrait: boolean,
    guide: Guide | undefined,
    weight: number,
    camera: PerspectiveCamera,
    width: number,
    height: number,
    depth: number,
    progress: number,
  ) {
    const journey = personal * step.effort;
    const ground = home * home + about * about;
    const beat = time % 10.6;
    const outward = beat < 5.3;
    const t = beat % 5.3;
    const sign = outward ? 1 : -1;
    const turn = smooth(t, 0.3, 0.98) * (1 - smooth(t, 3.27, 4.15));
    const push = smooth(t, 0.72, 1.18) * (1 - smooth(t, 1.18, 1.64));
    const brake = smooth(t, 2.59, 3.03) * (1 - smooth(t, 3.03, 3.56));
    const skate = smooth(t, 1.07, 1.78) * (1 - smooth(t, 2.52, 3.06));
    const stride =
      smooth(t, 0.98, 1.36) * (1 - smooth(t, 1.52, 2.14)) +
      smooth(t, 2.29, 2.68) * (1 - smooth(t, 2.74, 3.29));
    const u = smooth(t, 1.09, 3.13);
    // Both endpoints are on the floor. Cover more depth than width, with
    // one push, a tucked glide and a short braking step.
    goal.copy(foot);
    goal.x +=
      home * (portrait ? 1.32 : 1.86) + about * (portrait ? 1.09 : 1.57);
    goal.z += home * 4.46 + about * 2.08;
    figure.position.copy(foot).lerp(goal, outward ? u : 1 - u);
    figure.position.x +=
      wave * 0.38 + gate * 0.2 - sign * 0.091 * push * ground;
    figure.position.lerp(rail, track);
    figure.scale.setScalar(
      1 -
        0.31 * track +
        personal * (portrait ? 0.34 : 0.23) +
        home * (portrait ? 0.27 : 0.12),
    );
    const drive = guide ? guide.drive * weight : 0;
    const settle = guide ? guide.settle * weight : 0;
    const gallery = depth === 2;
    const passing = passage.active && !passage.aperture;
    const crossing = passing
      ? smooth(progress, 0, 0.22) * (1 - smooth(progress, 0.61, 0.91))
      : 0;
    const run = MathUtils.lerp(
      journey + drive + 0.68 * ground * stride,
      passage.board ? 0.24 : 0.83,
      crossing,
    );
    const phase =
      crossing > 0
        ? time * 12.7
        : personal > 0
          ? step.stride
          : guide
            ? guide.stride
            : time * 11.1;
    const facing = gallery
      ? (portrait ? 1 : -1) * 0.67 + 0.16 * Math.sin(time * 0.76)
      : personal * step.facing +
        ground * turn * (outward ? 1.71 : -0.43) -
        drive * 2.15;
    const charge =
      ground * (push * 0.79 + brake * 0.62 + 0.23 * skate) + settle * 0.68;
    if (avatar) {
      const yaw = gallery
        ? -facing
        : (guide?.yaw ?? (depth === 6 ? 0.92 : -0.98) * (guide?.air ?? 0)) *
            weight +
          personal * step.facing * 1.34 +
          ground * turn * (outward ? 0.46 : -2.62);
      figure.rotation.set(
        0,
        MathUtils.lerp(yaw, passage.direction * 1.12, crossing),
        0,
      );
      avatar.animate(
        phase,
        run,
        step.fast && personal > 0,
        charge,
        skate * ground,
        guide,
        weight,
        width,
        height,
        depth,
        passing ? smooth(progress, 0, 0.29) : 1,
      );
    } else
      pose(
        phase,
        run,
        step.fast && personal > 0,
        charge,
        skate * ground,
        MathUtils.lerp(
          facing,
          passage.direction * (passage.board ? 0.36 : 1),
          crossing,
        ),
      );
    palm.visible = finger.visible = thumb.visible = false;
    if (guide && weight > 0) {
      // Same mesh size throughout the approach. Move the actual camera-space
      // depth and unproject a footfall in the gap beside the live controls.
      const lens = camera.projectionMatrix.elements;
      const distance =
        (0.67 * height * lens[5]) / (2 * Math.max(guide.size, 1));
      goal
        .set(
          (((2 * guide.x) / width - 1 + lens[8]) * distance) / lens[0],
          ((1 - (2 * guide.y) / height + lens[9]) * distance) / lens[5],
          -distance,
        )
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      figure.position.lerp(goal, weight);
      if (weight > 0.99) figure.quaternion.premultiply(camera.quaternion);
      if (!avatar) {
        point(guide, weight);
        brace(guide, weight);
      }
    }
    if (gallery) passage.gallery(camera, portrait, time);
    passage.carry(camera, progress);
    figure.visible =
      passage.active || !guide || weight < 0.99 || guide.size > 4;
    figure.material =
      weight > 0.45 || gallery || passage.active ? detail : plain;
    if (!avatar && figure.material === detail) geometry.computeVertexNormals();
    lightPool.visible = figure.visible && ground + weight + wave > 0.005;
    lightPool.position.copy(figure.position);
    lightPool.quaternion.copy(camera.quaternion);
    lightPool.material.uniforms.opacity.value =
      (0.84 * ground + 0.94 * weight * (guide?.shadow ?? 0) + wave) *
      (1 - crossing);
    return ground;
  }
  function dispose() {
    avatar?.dispose();
    geometry.dispose();
    joint.dispose();
    plain.dispose();
    detail.dispose();
  }
  return { figure, lightPool, place, dispose, passage, avatar };
}
