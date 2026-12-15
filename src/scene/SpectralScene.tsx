import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { cameraPose, revealAmount, type PointerPose } from "../lib/reveal";
import {
  CLOSED_BAND,
  OPEN_BAND,
  bandEdge,
  buildBand,
  morphPositions,
  nodePosition,
} from "../lib/spectral";
import { WORK_NODE_COUNT, workStudyIdForIndex } from "../lib/siteNavigation";

export interface ExperienceState {
  progress: number;
  pointer: PointerPose;
}

/**
 * Procedural studio reflections (three's RoomEnvironment through PMREM).
 * Without an environment map, a metal band only shows the three direct
 * lights and reads flat; this gives it a believable silver response without
 * fetching an HDR asset. Disposed together with the render target.
 */
function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.85;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      room.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      });
    };
  }, [gl, scene]);
  return null;
}

function CameraRig({ state }: { state: RefObject<ExperienceState> }) {
  const target = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }, delta) => {
    const current = state.current;
    if (!current) return;
    const pose = cameraPose(current.progress, current.pointer);
    const k = 1 - Math.exp(-delta * 3.2);
    desired.set(pose.position[0], pose.position[1], pose.position[2]);
    camera.position.lerp(desired, k);
    desiredTarget.set(pose.target[0], pose.target[1], pose.target[2]);
    target.lerp(desiredTarget, k);
    camera.lookAt(target);
  });
  return null;
}

/**
 * One continuous half-twisted band. The closed and open vertex states are
 * built once and aligned, then the reveal drives a single morph target —
 * the form itself untwists and opens rather than several bands drifting
 * apart. Its one continuous edge is drawn as a thin glint that follows the
 * same morph.
 */
function Continuum({
  state,
  onSelectTarget,
}: {
  state: RefObject<ExperienceState>;
  onSelectTarget: (id: string) => void;
}) {
  const form = useRef<THREE.Group>(null);
  const bandMesh = useRef<THREE.Mesh>(null);
  const nodes = useRef<Array<THREE.Mesh | null>>([]);
  const hovered = useRef(-1);
  const elapsed = useRef(0);
  const lastMorph = useRef(-1);

  const { geometry, edge } = useMemo(() => {
    const closed = buildBand(CLOSED_BAND);
    const open = buildBand(OPEN_BAND);

    const band = new THREE.BufferGeometry();
    band.setAttribute(
      "position",
      new THREE.BufferAttribute(closed.positions.slice(), 3),
    );
    band.setIndex(new THREE.BufferAttribute(closed.indices, 1));
    band.computeVertexNormals();

    // Normals for the open state, so shading stays sane through the morph.
    const openShape = new THREE.BufferGeometry();
    openShape.setAttribute(
      "position",
      new THREE.BufferAttribute(open.positions.slice(), 3),
    );
    openShape.setIndex(new THREE.BufferAttribute(open.indices, 1));
    openShape.computeVertexNormals();
    band.morphAttributes.position = [
      new THREE.BufferAttribute(open.positions.slice(), 3),
    ];
    band.morphAttributes.normal = [
      new THREE.BufferAttribute(
        (
          openShape.getAttribute("normal") as THREE.BufferAttribute
        ).array.slice() as Float32Array,
        3,
      ),
    ];
    openShape.dispose();

    const closedEdge = bandEdge(CLOSED_BAND);
    const openEdge = bandEdge(OPEN_BAND);
    const edgeGeometry = new THREE.BufferGeometry().setFromPoints(
      closedEdge.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    edgeGeometry.userData.closed = Float32Array.from(closedEdge.flat());
    edgeGeometry.userData.open = Float32Array.from(openEdge.flat());

    const line = new THREE.Line(
      edgeGeometry,
      new THREE.LineBasicMaterial({
        color: "#e6eeff",
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    line.rotation.z = Math.PI * 0.5;

    return { geometry: band, edge: line };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      edge.geometry.dispose();
      (edge.material as THREE.Material).dispose();
      document.body.style.cursor = "auto";
    },
    [geometry, edge],
  );

  // Register the open vertex state once; per-frame code only moves the
  // influence value.
  useEffect(() => {
    bandMesh.current?.updateMorphTargets();
  }, [geometry]);

  useFrame((_, delta) => {
    const current = state.current;
    if (!current) return;
    elapsed.current += delta;
    const r = revealAmount(current.progress);

    if (form.current) {
      const k = 1 - Math.exp(-delta * 2.5);
      form.current.rotation.y +=
        (current.pointer.x * 0.14 + r * 0.42 - form.current.rotation.y) * k;
      form.current.rotation.x +=
        (-current.pointer.y * 0.08 - form.current.rotation.x) * k;
    }

    const mesh = bandMesh.current;
    if (mesh) {
      if (Math.abs(lastMorph.current - r) > 0.0015) {
        lastMorph.current = r;
        if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[0] = r;
        const attribute = edge.geometry.getAttribute(
          "position",
        ) as THREE.BufferAttribute;
        const closed = edge.geometry.userData.closed as Float32Array;
        const open = edge.geometry.userData.open as Float32Array;
        const morphed = morphPositions(closed, open, r);
        attribute.array.set(morphed);
        attribute.needsUpdate = true;
      }
    }

    const edgeMaterial = edge.material as THREE.LineBasicMaterial;
    edgeMaterial.opacity = 0.22 + r * 0.55;

    nodes.current.forEach((node, i) => {
      if (node) {
        const pulse = hovered.current === i ? 1.35 : 1;
        node.scale.setScalar((0.001 + r) * pulse);
        node.rotation.z = elapsed.current * 0.12;
      }
    });
  });

  return (
    <group ref={form} rotation-z={-0.3}>
      <mesh ref={bandMesh} geometry={geometry} rotation-z={Math.PI * 0.5}>
        <meshPhysicalMaterial
          color="#9fb2c8"
          metalness={0.92}
          roughness={0.26}
          clearcoat={1}
          clearcoatRoughness={0.22}
          iridescence={0.55}
          iridescenceIOR={1.6}
          iridescenceThicknessRange={[140, 520]}
          envMapIntensity={1.5}
          side={THREE.DoubleSide}
        />
      </mesh>
      <primitive object={edge} />
      {Array.from({ length: WORK_NODE_COUNT }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            nodes.current[i] = el;
          }}
          position={nodePosition(i, WORK_NODE_COUNT)}
          onPointerOver={(e) => {
            e.stopPropagation();
            hovered.current = i;
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            hovered.current = -1;
            document.body.style.cursor = "auto";
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelectTarget(workStudyIdForIndex(i) ?? "work");
          }}
        >
          <octahedronGeometry args={[0.13, 0]} />
          <meshStandardMaterial
            color="#d9f45b"
            emissive="#8aab17"
            emissiveIntensity={0.45}
          />
        </mesh>
      ))}
    </group>
  );
}

export function SpectralScene({
  state,
  onSelectTarget,
}: {
  state: RefObject<ExperienceState>;
  onSelectTarget: (id: string) => void;
}) {
  return (
    <>
      <StudioEnvironment />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 6]} intensity={3.2} color="#eaf1ff" />
      <directionalLight
        position={[-6, 2, -4]}
        intensity={2.2}
        color="#3b63d8"
      />
      <directionalLight position={[0, -4, 3]} intensity={0.9} color="#9fb2c8" />
      <pointLight
        position={[2.1, 0.4, 3]}
        intensity={9}
        distance={9}
        color="#cfe0ff"
      />
      <CameraRig state={state} />
      <group position={[2.1, 0, 0]}>
        <Continuum state={state} onSelectTarget={onSelectTarget} />
      </group>
    </>
  );
}
