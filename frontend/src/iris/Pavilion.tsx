import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  AdditiveBlending,
  Color,
  CustomBlending,
  DoubleSide,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  TextureLoader,
  Vector2,
  WebGLRenderTarget,
  type Texture,
  type Object3D,
} from "three";
import { recess } from "./recess";
import { modeFor, holdMs, ripple } from "./gestures";
import { prepareRibbon } from "./ribbon";
import { projectCards, projectGuides } from "./projectGuides";
import { vertex, pane, stone, flare, horizonSky } from "./optics";
import { chapters, peelOrder, opening, type Wing, type Stop } from "./journey";
import { useGlassInput, type Controls } from "./useGlassInput";

type Props = Stop & {
  page: number;
  select: (index: number) => void;
  controls: RefObject<Controls | null>;
  overlay: RefObject<HTMLDivElement | null>;
  details: RefObject<HTMLElement | null>;
  onPaint: () => void;
  onFail: () => void;
  open: (wing: Wing) => void;
};

// Follow the original camera's convergence point between Wave and Return.
function createLeaves(source: Object3D, lamp: Texture, cursor: Vector2) {
  lamp.flipY = false;
  lamp.anisotropy = 4;
  lamp.needsUpdate = true;
  return Array.from({ length: 24 }, (_, row) => {
    const sideB = row >= 15;
    const j = sideB ? row - 15 : row;
    const k = (j / (sideB ? 8 : 14)) ** 1.1;
    const name = (sideB ? "B" : "A") + String(j + 1).padStart(2, "0");
    const original = source.getObjectByName(name) as Mesh;
    if (!original.geometry.hasAttribute("normal"))
      original.geometry.computeVertexNormals();
    const material = new ShaderMaterial({
      uniforms: {
        lamp: { value: lamp },
        ribbon: { value: 0 },
        timeline: { value: 0 },
        row: { value: row },
        k: { value: k },
        sideB: { value: Number(sideB) },
        cursor: { value: cursor },
        focus: { value: 0 },
        hover: { value: 0 },
        sweep: { value: 0 },
        crest: { value: 0 },
        split: { value: 0 },
        wire: { value: 0 },
      },
      vertexShader: vertex,
      fragmentShader: pane,
      side: DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    const leaf = new Mesh(original.geometry.clone(), material);
    const shape = prepareRibbon(original.geometry, k, sideB);
    leaf.name = name;
    // Interleave the two banks so that every step lifts a group on both sides.
    const rank = peelOrder(row);
    return { leaf, k, sideB, rank, shape };
  });
}

function light(tint: number, width: number, height: number, energy: number) {
  const material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: flare,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      tint: { value: new Color(tint) },
      intensity: { value: energy },
    },
  });
  const result = new Mesh(new PlaneGeometry(width, height), material);
  result.renderOrder = 30;
  return result;
}
function Room({
  depth,
  page,
  select,
  wing,
  controls,
  overlay,
  details,
  onPaint,
  onFail,
  open,
}: Props) {
  const { scene: source } = useLoader(GLTFLoader, "/iris/iris-v02.glb");
  const lamp = useLoader(TextureLoader, "/iris/quartz.png");
  const { gl, invalidate } = useThree();
  const shown = useRef(false);
  const cameraState = useRef({
    weights: chapters.map((_, i) => Number(i === depth)),
    from: chapters.map((_, i) => Number(i === depth)),
    focal: [0, 0, 0],
    selected: 0,
    lens: 0,
    goal: depth,
    time: 1,
    age: 0,
    trail: 0,
    inspection: 0,
    split: 0.42,
    angle: wing === "return" ? 1 : 0,
    yaw: 0,
    pitch: 0,
    wavePull: 0,
    returnPull: 0,
  });
  const cursor = useMemo(() => new Vector2(), []);
  const leaves = useMemo(
    () => createLeaves(source, lamp, cursor),
    [source, lamp, cursor],
  );
  const meshes = useMemo(() => leaves.map((x) => x.leaf), [leaves]);
  const mode = modeFor(depth, page);
  const target = useGlassInput(meshes, controls, open, mode, select);
  const mirror = useMemo(() => new WebGLRenderTarget(1, 1), []);
  const virtual = useMemo(() => new PerspectiveCamera(), []);

  const stage = useMemo(() => {
    const floor = new Mesh(
      new PlaneGeometry(180, 180),
      new ShaderMaterial({
        uniforms: {
          reflection: { value: mirror.texture },
          texel: { value: new Vector2() },
          focus: { value: 0 },
          passage: { value: 0 },
          pulse: { value: 0 },
        },
        vertexShader: vertex,
        fragmentShader: stone,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    const witness = new Mesh(
      (source.getObjectByName("Witness") as Mesh).geometry,
      new MeshBasicMaterial({ color: 0x080c14 }),
    );
    const sky = new Mesh(
      new PlaneGeometry(40, 16),
      new ShaderMaterial({
        uniforms: { strength: { value: 0 } },
        vertexShader: vertex,
        fragmentShader: horizonSky,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    sky.position.set(4, 8, -16);
    sky.renderOrder = -2;
    const spark = light(0xe7ff28, 2.15, 2.15, 1.04);
    const halo = light(0xb4ceff, 8, 5, 0.34);
    halo.position.set(3.43, 0.3, -6.2);
    halo.renderOrder = -1;
    const feet = [0, 1, 2, 3].map((i) =>
      light(i % 2 === 0 ? 0xb7d5ff : 0x1e58ff, 2.8, 1.75, 0.54),
    );
    return {
      floor,
      sky,
      witness,
      spark,
      halo,
      feet,
      beacons: Array.from({ length: 4 }, () => light(0xeaff62, 2.7, 2.7, 0.77)),
      wings: [recess(-1), recess(1)],
    };
  }, [mirror, source]);

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFail);
    return () => {
      canvas.removeEventListener("webglcontextlost", onFail);
      mirror.dispose();
      stage.witness.material.dispose();
      for (const obj of [
        stage.floor,
        stage.sky,
        stage.halo,
        stage.spark,
        ...stage.feet,
        ...stage.beacons,
        ...stage.wings,
      ]) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
      meshes.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
    };
  }, [gl, mirror, stage, meshes, onFail]);
  useEffect(() => invalidate(), [depth, wing, page, invalidate]);

  useFrame(({ camera, scene, size }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { floor, spark, halo, feet } = stage;
    const aim = target.current;
    const view = cameraState.current;
    const dt = Math.min(0.05, delta);
    let moving = false;
    function ease(x: number, y: number, rate: number) {
      if (Math.abs(x - y) < 0.00025) return y;
      moving = true;
      return MathUtils.damp(x, y, rate, dt);
    }
    if (depth !== view.goal) {
      view.from = view.weights.slice();
      view.goal = depth;
      view.time = 0;
      view.age = 0;
      // Bring the camera back to the opening between the moving banks.
      aim.pose = { yaw: 0, pitch: 0 };
    }
    view.age += dt;
    view.time = Math.min(
      1,
      view.time +
        dt /
          (depth === 2 ||
          depth === 4 ||
          depth === 5 ||
          depth === 8 ||
          depth === 10
            ? 1.34
            : 1.12),
    );
    const phase = view.time;
    const rise = Math.sin(phase * Math.PI);
    if (phase < 1 || view.age < 3.4) moving = true;
    const hold = aim.holdStart
      ? Math.min(1, (performance.now() - aim.holdStart) / holdMs)
      : 0;
    if (hold > 0 || aim.holdStart) moving = true;
    view.inspection = ease(view.inspection, mode === "compare" ? 1 : hold, 10);
    view.split = mode === "compare" ? aim.mix : ease(view.split, hold, 20);
    view.trail = ease(view.trail, aim.joined ? 1 : aim.origin ? 0.48 : 0, 10);
    const travelTime = MathUtils.smootherstep(phase, 0, 1);
    for (let i = 0; i < view.weights.length; i++) {
      view.weights[i] = MathUtils.lerp(
        view.from[i],
        Number(i === depth),
        travelTime,
      );
    }
    if (mode === "pull" && phase === 1 && aim.split) {
      view.weights[1] = aim.split * 0.54;
      view.weights[0] = 1 - view.weights[1];
    }
    const selected =
      aim.step >= 0 ? aim.step : depth === 8 ? Math.max(page, 0) : page;
    view.lens = ease(
      view.lens,
      depth === 1 && page >= 0 ? (page ? 1 : -1) : 0,
      6,
    );
    view.selected = ease(
      view.selected,
      (depth === 5 || depth === 8) && selected >= 0 ? selected - 1.5 : 0,
      7,
    );
    view.focal.forEach((level, i) => {
      view.focal[i] = ease(level, depth === 3 && page === i ? 1 : 0, 6);
    });
    view.angle = ease(view.angle, Number(wing === "return"), 6);
    view.yaw = ease(view.yaw, aim.pose.yaw, 14);
    view.pitch = ease(view.pitch, aim.pose.pitch, 14);
    view.wavePull = ease(
      view.wavePull,
      aim.held?.name.startsWith("A") ? aim.pull : 0,
      9,
    );
    view.returnPull = ease(
      view.returnPull,
      aim.held?.name.startsWith("B") ? aim.pull : 0,
      9,
    );
    cursor.x = ease(cursor.x, aim.cursor.x, 8);
    cursor.y = ease(cursor.y, aim.cursor.y, 8);
    const [
      ,
      about,
      wave,
      topics,
      iris,
      making,
      contact,
      writing,
      personal,
      share,
      store,
    ] = view.weights;
    const study = iris + store;
    const track = making + personal;
    const gate = contact + writing + share;
    const ribbon = wave + track;
    const entry = about;
    const beat = rise;
    const sway =
      (1 - MathUtils.smoothstep(view.age, 0.4, 3.35)) *
      Math.sin(view.age * 2.3);
    const impulse = rise * rise * (wing === "wave" ? 1 : -1);
    const aspect = size.width / size.height;
    const portrait = aspect <= 1.1;
    const span = portrait
      ? Math.min(1.12, 0.62 / aspect)
      : Math.max(0.5625, 1 / aspect);
    const [high, mid, low] = view.focal;
    const focus = high + mid + low;
    const pan = high * 0.15 - mid * 0.105 + low * 0.19;
    const yaw =
      view.yaw * (1 - 0.54 * ribbon) +
      0.012 * cursor.x +
      about * (0.14 * view.angle - 0.03) +
      pan +
      0.119 * impulse -
      0.047 * view.trail +
      0.038 * view.selected +
      0.115 * view.lens +
      store * (0.21 * view.angle - 0.08) -
      0.042 * writing;
    const pitch =
      view.pitch * (1 - 0.6 * ribbon) +
      0.009 * cursor.y -
      0.018 * high +
      0.074 * low +
      0.073 * rise * rise +
      0.023 * gate;
    // Approach the light as the sheets turn edge-on. Decelerate as
    // the next silhouette resolves, in either direction.
    const z =
      16 -
      2.53 * about +
      3.45 * topics -
      1.18 * study -
      store * 0.46 -
      2.34 * gate -
      1.62 * writing -
      0.72 * Math.abs(view.lens) -
      3.22 * focus -
      3.16 * rise * rise -
      0.65 * view.trail -
      0.84 * hold;
    const x =
      (portrait ? 2.42 * (1 - ribbon) : 0) +
      (portrait
        ? 0.89 * about
        : 3.31 * about + 0.72 * topics + 1.34 * study + 1.62 * gate) +
      0.85 * rise * rise +
      0.81 * view.selected;
    const eyeHeight =
      1.57 +
      ribbon * 1.15 +
      about * 0.2 +
      1.68 * high -
      0.82 * low +
      0.24 * gate;
    camera.position.set(
      x + (z + 2) * Math.sin(yaw),
      Math.max(0.38, eyeHeight + (z + 2) * Math.sin(pitch)),
      (z + 2) * Math.cos(yaw) - 2,
    );
    camera.rotation.set(-pitch, yaw, 0, "YXZ");
    camera.fov = (2 * Math.atan(0.5 * span) * 180) / Math.PI;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const horizon = portrait
      ? 0.75 -
        0.355 * about -
        0.335 * topics -
        0.313 * study -
        0.338 * wave -
        0.407 * track -
        0.306 * gate
      : 0.59 +
        0.074 * about +
        0.029 * ribbon -
        0.001 * topics +
        0.016 * study +
        0.009 * gate;
    camera.projectionMatrix.elements[9] = 2 * horizon - 1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    for (const { leaf, k, sideB, rank, shape } of leaves) {
      const sign = sideB ? 1 : -1;
      const pull = sideB ? view.returnPull : view.wavePull;
      const peeled = opening(about + pull * 0.4, rank) * about;
      const lag = (rank / 23 - 0.5) * 0.29;
      const drift = MathUtils.smootherstep(phase + lag * rise, 0, 1);
      const w = MathUtils.lerp(view.from[2], Number(depth === 2), drift);
      const path = MathUtils.lerp(
        view.from[5] + view.from[8],
        Number(depth === 5 || depth === 8),
        drift,
      );
      shape(leaf, w, path);
      const crest = ripple(rank, phase, wing === "return");
      const travel = crest * (sideB ? 0.8 : 1);
      const breathing = sway * Math.sin(k * 4 + view.age * 1.5) * 0.067;
      const origin = aim.origin === (sideB ? "return" : "wave");
      const bridge = view.trail * (origin ? 1 : -0.5);
      const flex =
        (mode === "compare" ? view.inspection * (view.split - 0.42) : 0) *
        (sideB ? 1 : -1);
      const u = leaf.material.uniforms;
      const hover = ease(
        u.hover.value,
        aim.held === leaf ? 1.35 : aim.hovered === leaf ? 1 : 0,
        12,
      );
      u.hover.value = hover;
      u.focus.value = peeled + 0.25 * Math.max(0, sign * view.lens);
      u.ribbon.value = w + path;
      u.timeline.value = path;
      u.crest.value =
        crest +
        view.trail * (0.5 + 0.5 * Math.cos(k * 12 - view.trail * 7)) +
        0.4 * hold;
      u.wire.value = view.inspection;
      u.split.value = view.split;
      u.sweep.value =
        peeled * 0.12 +
        beat * 0.15 +
        0.037 * hover +
        0.16 * yaw * sign +
        0.19 * travel +
        0.1 * bridge +
        0.18 * hold +
        0.42 * breathing;
      // The outer leaves peel across the aperture while the camera advances.
      const split =
        entry * (portrait ? 1.15 : 2.42) +
        gate * (sideB ? 1.08 : 0.78) +
        study * 0.115 +
        0.49 * writing +
        view.lens * sign * (0.56 - 0.18 * k);

      leaf.rotation.y =
        -sign *
        (0.055 * entry +
          0.17 * peeled +
          0.04 * hover -
          0.035 * gate +
          0.08 * pull +
          travel * (0.19 - 0.12 * k) +
          0.085 * bridge +
          0.095 * hold +
          0.52 * breathing +
          0.138 * flex * (1 - k));
      leaf.rotation.z =
        sign *
        (0.052 * peeled +
          0.016 * beat +
          0.021 * gate +
          0.07 * travel +
          0.052 * bridge +
          0.045 * hold);
      leaf.position.set(
        sign *
          (split * (1 + 0.52 * k) +
            gate * k * (sideB ? 1.82 : 5.54) +
            peeled * (0.8 + 1.3 * k) +
            0.12 * hover +
            pull * (0.4 + 1.2 * k) +
            travel * (1.38 - 0.63 * k) +
            0.44 * bridge +
            0.85 * hold +
            breathing +
            flex * (1.12 - 1.42 * k)),
        peeled * (sideB ? -0.1 : 0.38) +
          0.08 * hover +
          gate * (sideB ? 0.0 : 0.13) +
          travel * (sideB ? -0.27 : 0.8) +
          breathing +
          0.52 * hold,
        peeled * (1.24 - 1.8 * k) +
          0.18 * hover +
          travel * (1.7 - 3 * k) +
          1.05 * bridge +
          hold * (1.5 - 3 * k),
      );
      // Lift the outer rim clear of the header in the three-point view.
      leaf.scale.y = 1 - topics * (sideB ? 0.025 : 0.172) * (0.52 + 0.48 * k);
      leaf.updateMatrixWorld();
      leaf.renderOrder = 25 - rank;
    }
    for (let i = 0; i < feet.length; i++) {
      const m = meshes[i < 2 ? 0 : 15];
      const foot = feet[i];
      foot.position
        .fromBufferAttribute(m.geometry.attributes.position, (i % 2) * 10)
        .applyMatrix4(m.matrixWorld);
      foot.visible = ribbon < 0.45;
      foot.quaternion.copy(camera.quaternion);
    }
    spark.position
      .fromBufferAttribute(
        meshes[0].geometry.attributes.position,
        meshes[0].geometry.attributes.position.count - 11,
      )
      .applyMatrix4(meshes[0].matrixWorld);
    spark.quaternion.copy(camera.quaternion);
    spark.material.uniforms.intensity.value =
      (1 - entry - ribbon) * (1.04 + rise * 0.8);
    if (gate > 0) spark.position.x += gate * 0.65;
    spark.visible = entry + ribbon < 0.99;
    stage.sky.visible = gate > 0.001;
    stage.sky.material.uniforms.strength.value = gate;
    const witness = stage.witness;
    witness.position
      .fromBufferAttribute(meshes[0].geometry.attributes.position, 39 * 11 + 5)
      .applyMatrix4(meshes[0].matrixWorld);
    witness.position.set(
      track * (witness.position.x - 3.3) + wave * 0.38 + gate * 0.2,
      track * witness.position.y,
      track * (witness.position.z + 4.67),
    );
    witness.scale.setScalar(1 - 0.31 * track);
    for (const [index, glow] of stage.beacons.entries()) {
      glow.visible = ribbon > 0.02;
      if (!glow.visible) continue;
      const x =
        (0.156 + index * 0.229) * track +
        [0.279, 0.64, 0.618, 0.83][index] * wave;
      const m = meshes[wave > track && index % 2 === 0 ? 15 : 0];
      const u = m === meshes[0] ? (x + 0.13) / 1.26 : 1 - (x + 0.13) / 1.26;
      glow.position
        .fromBufferAttribute(
          m.geometry.attributes.position,
          Math.round(u * 140) * 11 + 5,
        )
        .applyMatrix4(m.matrixWorld);
      glow.quaternion.copy(camera.quaternion);
      const on = selected === index && (depth === 5 || depth === 8);
      glow.scale.setScalar(1 + rise + Number(on) * 0.73);
      glow.material.uniforms.intensity.value =
        (0.23 * wave + 0.39 * making + personal * 0.39 + Number(on) * 0.38) *
        ribbon;
    }

    halo.position.set(3.43, 0.3 + gate * 0.6, -6.2);
    halo.quaternion.copy(camera.quaternion);
    for (const [index, panel] of stage.wings.entries()) {
      const sign = index ? 1 : -1;
      panel.visible = entry > 0.001;
      panel.position.set(
        3.36 + sign * (entry * 0.36 + 0.43 * hold + rise * 0.51),
        0,
        -0.5 + 0.55 * entry,
      );
      panel.rotation.y =
        sign *
        (0.42 * (1 - entry) + 0.105 * pan + 0.15 * view.trail + 0.065 * sway);
      panel.rotation.z = sign * (0.12 * rise + 0.05 * beat);
      panel.scale.set(1, entry * (0.69 + 0.07 * entry + 0.14 * rise), 1);
      panel.material.uniforms.energy.value =
        entry * (0.21 + 0.17 * rise + 0.14 * hold + 0.14 * view.trail);
      panel.material.uniforms.glint.value =
        beat + 0.55 * pan + view.trail + view.yaw * 2;
    }
    halo.scale.set(1 + entry * 1.18 + rise, 1 + entry * 0.55, 1);
    halo.material.uniforms.intensity.value =
      0.34 + 0.22 * entry + 0.54 * rise + 0.42 * view.trail + gate * 0.67;
    if (
      overlay.current &&
      overlay.current.dataset.mode === mode &&
      mode !== "orbit" &&
      mode !== "scrub" &&
      mode !== "replay"
    ) {
      projectGuides(
        overlay.current,
        camera,
        meshes,
        size,
        mode,
        spark.position,
        1 - view.weights[depth],
        hold,
        view.split,
        aim.origin,
        aim.held
          ? {
              x: ((1 + aim.cursor.x) * size.width) / 2,
              y: ((1 - aim.cursor.y) * size.height) / 2,
            }
          : null,
        aim.joined,
        aim.targets,
      );
    }
    if (!overlay.current) aim.targets.clear();
    // R3F and the page commit independently. During navigation the section
    // ref can already belong to a new chapter with a different set of pins.
    if (
      details.current &&
      details.current.parentElement?.dataset.chapter === chapters[depth]
    ) {
      if (depth === 2 || depth === 3 || depth === 5 || depth === 8)
        projectCards(
          details.current,
          camera,
          meshes,
          size.width,
          size.height,
          depth,
          selected,
        );
      const css = details.current.style;
      css.setProperty(
        "--reveal",
        String(MathUtils.smoothstep(phase, 0.32, 0.94)),
      );
      css.setProperty("--flight", (1 - phase) * 130 + "px");
      css.setProperty(
        "--shift",
        -size.width *
          (0.12 * view.yaw +
            0.046 * impulse +
            0.014 * cursor.x +
            0.012 * (view.angle - 0.5)) +
          "px",
      );
      css.setProperty(
        "--lift",
        size.height * (0.1 * view.pitch + 0.06 * rise + 0.009 * cursor.y) +
          "px",
      );
      css.setProperty(
        "--angle",
        -13 * view.yaw - 4 * pan + 9 * impulse + "deg",
      );
    }
    floor.material.uniforms.passage.value = phase;
    floor.material.uniforms.pulse.value = rise + view.trail;
    // Reflect the same moving leaves with a camera mirrored about y=0.
    const width = Math.max(2, Math.round(size.width * 0.56)),
      height = Math.max(2, Math.round(size.height * 0.56));
    mirror.setSize(width, height);
    virtual.copy(camera);
    virtual.position.y = -camera.position.y;
    virtual.rotation.set(pitch, yaw, 0, "YXZ");
    virtual.projectionMatrix.elements[9] *= -1;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    floor.visible = false;
    gl.setRenderTarget(mirror);
    gl.setClearColor(0x000000, 1);
    gl.render(scene, virtual);
    floor.visible = true;
    floor.material.uniforms.focus.value = entry + 0.54 * gate;
    floor.material.uniforms.texel.value.set(1 / width, 1 / height);
    gl.setRenderTarget(null);
    gl.setClearColor(0x090d14, 1);
    gl.render(scene, camera);
    if (!shown.current) {
      shown.current = true;
      onPaint();
    }
    if (moving) invalidate();
  }, 1);
  return (
    <>
      {meshes.map((m) => (
        <primitive key={m.name} object={m} />
      ))}
      <primitive object={stage.floor} />
      <primitive object={stage.sky} />
      <primitive object={stage.witness} />
      <primitive object={stage.spark} />
      <primitive object={stage.halo} />
      {[...stage.feet, ...stage.beacons, ...stage.wings].map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  );
}

export default function Pavilion(props: Props) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.6]}
      gl={{ antialias: true, alpha: false }}
      onCreated={({ gl }) => {
        gl.debug.onShaderError = props.onFail;
      }}
      camera={{ position: [0, 1.57, 16], near: 0.06, far: 140 }}
    >
      <Room {...props} />
    </Canvas>
  );
}
