import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  Mesh,
  TextureLoader,
  DoubleSide,
  CustomBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector2,
  MathUtils,
  WebGLRenderTarget,
  PerspectiveCamera,
} from "three";
import { vertex, pane, stone } from "./optics";
import type { Pose } from "./journey";

type Props = { pose: RefObject<Pose>; onPaint: () => void; onFail: () => void };
const rails = ["Sweep", "Crest", "Blade", "Fold", "Veil", "Horizon"];
const textures = rails.map((name) => "/iris/" + name + ".png");

// Local motion is independent at the rails. The floor reflects those same meshes.
const moves = [
  [-0.29, 0, 0.38, -0.28],
  [-0.48, 0.27, -0.21, 0.17],
  [0.51, 0.52, 0.59, 0.22],
  [0.51, 0.035, -1.03, 0.42],
  [-2.42, 0, 0.09, 0.07],
  [0, 0, 0, 0],
];

function Room({ pose, onPaint, onFail }: Props) {
  const gltf = useLoader(GLTFLoader, "/iris/iris.glb");
  const lights = useLoader(TextureLoader, textures);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const cursor = useMemo(() => new Vector2(), []);
  const mirror = useMemo(
    () => new WebGLRenderTarget(1, 1, { depthBuffer: false }),
    [],
  );
  const virtual = useMemo(() => new PerspectiveCamera(), []);
  const floor = useRef<Mesh>(null);
  const shown = useRef(false);
  const current = useRef(-1);
  const planes = useMemo(
    () =>
      rails.map((name, index) => {
        const mesh = gltf.scene.getObjectByName(name) as Mesh;
        const lamp = lights[index];
        lamp.flipY = false;
        lamp.anisotropy = 4;
        lamp.needsUpdate = true;
        const surface = new ShaderMaterial({
          uniforms: {
            lamp: { value: lamp },
            index: { value: index },
            cursor: { value: cursor },
            focus: { value: 0 },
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
        const obj = new Mesh(mesh.geometry, surface);
        obj.renderOrder = [5, 4, 6, 3, 2, 1][index];
        obj.name = name;
        return obj;
      }),
    [gltf, lights, cursor],
  );
  const slate = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          reflection: { value: mirror.texture },
          focus: { value: 0 },
          texel: { value: new Vector2() },
        },
        vertexShader: vertex,
        fragmentShader: stone,
      }),
    [mirror],
  );

  useEffect(() => {
    const canvas = gl.domElement;
    const redraw = () => invalidate();
    canvas.addEventListener("webglcontextlost", onFail);
    const events = ["pointermove", "scroll", "resize", "pointerout"];
    events.forEach((ev) =>
      window.addEventListener(ev, redraw, { passive: true }),
    );
    redraw();
    return () => {
      canvas.removeEventListener("webglcontextlost", onFail);
      events.forEach((ev) => window.removeEventListener(ev, redraw));
      mirror.dispose();
      slate.dispose();
      planes.forEach((m) => m.material.dispose());
    };
  }, [gl, invalidate, mirror, onFail, planes, slate]);

  useFrame(({ camera, scene, size }, delta) => {
    if (!floor.current || !(camera instanceof PerspectiveCamera)) return;
    const dest = pose.current;
    const dt = Math.min(0.06, delta);
    current.current =
      current.current < 0
        ? dest.progress
        : MathUtils.damp(current.current, dest.progress, 13, dt);
    cursor.x = MathUtils.damp(cursor.x, dest.x, 6, dt);
    cursor.y = MathUtils.damp(cursor.y, dest.y, 6, dt);
    const t = current.current;
    const k = t * t * (3 - 2 * t);
    const lift = Math.sin(Math.PI * k);
    const aspect = size.width / size.height;
    const vertical = aspect <= 1.2;
    const span = vertical ? 1.033 : Math.max(0.6328125, 0.96 / aspect);
    // R3F initially aims a positioned camera at the world origin.
    // Keep the Blender lens horizontal so the reflection shares the same horizon.
    camera.quaternion.identity();
    camera.fov = (2 * Math.atan(0.5 * span) * 180) / Math.PI;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // Blender's film shift is vertical in sensor-width units.
    camera.projectionMatrix.elements[9] = vertical
      ? 0.525 - 0.775 * k
      : 0.16 - 0.12 * k;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const offset = vertical ? 0.61 + 0.48 * k : 0.025 + 3.19 * k;
    camera.position.set(
      offset + 0.19 * cursor.x,
      1.6 + 0.11 * cursor.y + 0.16 * lift,
      10 - 2.18 * k - 1.17 * lift,
    );
    for (let i = 0; i < planes.length; i++) {
      const [x, y, z, turn] = moves[i];
      const obj = planes[i];
      obj.rotation.y = turn * k;
      obj.position.set(x * k, y * k, z * k);
      obj.material.uniforms.focus.value = k + 0.3 * lift;
    }
    // Planar mirror from below the floor. Render on demand at half resolution.
    const width = Math.max(2, Math.round(size.width * 0.58)),
      height = Math.max(2, Math.round(size.height * 0.58));
    mirror.setSize(width, height);
    virtual.copy(camera);
    virtual.position.y = -camera.position.y - 0.01;
    virtual.projectionMatrix.elements[9] *= -1;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    floor.current.visible = false;
    gl.setRenderTarget(mirror);
    gl.setClearColor(0x000000, 1);
    gl.render(scene, virtual);
    floor.current.visible = true;
    slate.uniforms.focus.value = k;
    slate.uniforms.texel.value.set(1 / width, 1 / height);
    gl.setRenderTarget(null);
    gl.setClearColor(0x0a0d13, 1);
    gl.render(scene, camera);
    if (!shown.current) {
      shown.current = true;
      onPaint();
    }
    if (
      Math.abs(dest.x - cursor.x) +
        Math.abs(dest.y - cursor.y) +
        Math.abs(t - dest.progress) >
      0.0004
    )
      invalidate();
  }, 1);

  const base = gltf.scene.getObjectByName("Slate") as Mesh;
  return (
    <>
      {planes.map((obj) => (
        <primitive object={obj} key={obj.name} />
      ))}
      <mesh
        ref={floor}
        geometry={base.geometry}
        position={base.position}
        material={slate}
        dispose={null}
      />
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
      camera={{ position: [0, 1.6, 10], near: 0.06, far: 120 }}
    >
      <Room {...props} />
    </Canvas>
  );
}
