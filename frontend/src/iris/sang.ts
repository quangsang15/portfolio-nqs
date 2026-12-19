import {
  Bone,
  Euler,
  MathUtils,
  Matrix4,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from "three";
import { portraitPaint } from "./portraitPaint";
import { createStylus } from "./stylus";
import type { Guide } from "./guide";

const { clamp, lerp } = MathUtils;
const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);
const Y = new Vector3(0, 1, 0);
const vector = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const rotate = (axis: Vector3, angle: number) =>
  new Quaternion().setFromAxisAngle(axis, angle);
const height = 0.67;
const at = (x: number, y: number, z: number) =>
  vector(x, y, z).multiplyScalar(height);

export function rigSang(source: SkinnedMesh) {
  const paint = portraitPaint(source);
  const skin = new SkinnedMesh(source.geometry, paint.material);
  const smile = source.morphTargetDictionary?.Smile;
  const pen = smile === undefined ? undefined : createStylus();
  if (pen) skin.add(pen.barrel, pen.ink);
  skin.frustumCulled = false;
  skin.renderOrder = 34;
  // Pose in the avatar's coordinate system. Keep the Blender hierarchy in
  // the file and a private flat set of joints for the two-point solves.
  const joints = source.skeleton.bones.map((b, i) => {
    const bone = new Bone();
    bone.name = b.name;
    const rest = source.skeleton.boneInverses[i].clone().invert();
    rest.decompose(bone.position, bone.quaternion, bone.scale);
    skin.add(bone);
    return {
      bone,
      origin: bone.position.clone(),
      basis: bone.quaternion.clone(),
      previous: bone.position.clone(),
      rotation: bone.quaternion.clone(),
      scale: 1,
    };
  });
  skin.bind(
    new Skeleton(
      joints.map((j) => j.bone),
      source.skeleton.boneInverses,
    ),
    new Matrix4(),
  );
  const names = Object.fromEntries(joints.map((j) => [j.bone.name, j]));
  const origin = (id: string) => names[id].origin;
  function place(id: string, start: Vector3, turn: Quaternion, length = 1) {
    const { bone, basis } = names[id];
    bone.position.copy(start);
    bone.quaternion.copy(turn).multiply(basis);
    bone.scale.y = length;
  }
  function end(id: string, next: string, turn: Quaternion, start: Vector3) {
    return origin(next)
      .clone()
      .sub(origin(id))
      .applyQuaternion(turn)
      .add(start);
  }
  function span(id: string, next: string, start: Vector3, stop: Vector3) {
    const rest = origin(next).clone().sub(origin(id));
    const aim = stop.clone().sub(start);
    const amount = aim.length() / rest.length();
    const q = new Quaternion().setFromUnitVectors(
      rest.normalize(),
      aim.normalize(),
    );
    place(id, start, q, amount);
  }
  function plantLeg(guide: Guide, side: number, shift: Vector3) {
    const stance = guide.stance!;
    const key = side < 0 ? "R" : "L";
    const shoe = side < 0 ? stance.right : stance.left;
    const hip = origin("Thigh" + key)
      .clone()
      .add(shift);
    const ankle = at(
      (shoe.x - guide.x) / guide.size,
      0.0652 + (guide.y - shoe.y) / guide.size,
      0,
    );
    const axis = ankle.clone().sub(hip);
    const d = axis.length();
    axis.normalize();
    const a = origin("Thigh" + key).distanceTo(origin("Shin" + key));
    const b = origin("Shin" + key).distanceTo(origin("Shoe" + key));
    const length = (a * a - b * b + d * d) / (2 * d);
    // The pole points forward as the supporting hip rotates towards
    // the field. Only a shoe in swing is allowed to roll off the floor.
    const pole = vector(0.52 * stance.turn + 0.14 * side, 0, 1);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const knee = hip
      .clone()
      .addScaledVector(axis, length)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - length * length)));
    span("Thigh" + key, "Shin" + key, hip, knee);
    span("Shin" + key, "Shoe" + key, knee, ankle);
    const pivot =
      side < 0
        ? 0.22 * shoe.roll
        : MathUtils.smoothstep(stance.turn, 0.07, 0.94) + 0.25 * shoe.roll;
    place(
      "Shoe" + key,
      ankle,
      rotate(Y, (0.42 + 0.14 * side) * pivot).multiply(
        rotate(X, -0.15 * shoe.roll),
      ),
    );
  }
  let oldGrip = 0,
    oldFlat = 0;
  function begin() {
    oldGrip = paint.grip.value;
    oldFlat = paint.flat.value;
    for (const j of joints) {
      j.previous.copy(j.bone.position);
      j.rotation.copy(j.bone.quaternion);
      j.scale = j.bone.scale.y;
    }
  }

  function animate(
    stride: number,
    run: number,
    fast: boolean,
    charge: number,
    skate: number,
    guide: Guide | undefined,
    weight: number,
    width: number,
    screenHeight: number,
    depth: number,
    blend: number,
  ) {
    const grip = weight * (guide?.grip ?? 0),
      air = weight * (guide?.air ?? 0);
    const settle = weight * (guide?.settle ?? 0);
    const reach = weight * (guide?.reach ?? 0);
    const writing = guide?.pen;
    const hold = (writing?.hold ?? 0) * weight;
    const stance = guide?.stance;
    const turn = (stance?.turn ?? 0) * weight;
    const counter = (stance?.counter ?? 0) * weight;
    const unclasp = (1 - (stance?.fingers ?? 1)) * grip;
    paint.onFloor.value = stance ? 1 : 0;
    const articulated = guide?.breath !== undefined && weight > 0;
    const supportHand = (guide?.support ?? writing?.hold ?? 0) * weight;
    const drawing = (guide?.writingArm ?? writing?.hold ?? 0) * weight;
    const breath = (guide?.breath ?? 0) * (grip + supportHand + turn);
    const pressure = (writing?.down ?? 0) * drawing;
    // The wrist tracks fast strokes. Only the slower shift in pressure
    // reaches the shoulder and chest.
    const load = articulated ? settle : 0;
    const tuck = articulated ? air : 0;
    const bank = articulated ? (guide?.yaw ?? 0) * weight : 0;
    if (smile !== undefined && skin.morphTargetInfluences)
      skin.morphTargetInfluences[smile] = (guide?.smile ?? 0) * weight;
    paint.writing.value = Math.max(drawing, supportHand);
    let nib = writing;

    const pointing =
      reach * (1 - grip) * (1 - drawing) * (articulated && guide?.pen ? 0 : 1);
    const support = guide?.panel;
    paint.glass.visible = (depth === 6 || depth === 7) && !!support;
    if (!paint.glass.visible) paint.panel.value.set(0, 0, 0, 0);
    else if (support) {
      paint.screen.value.set(width, screenHeight);
      paint.panel.value.set(
        support.left,
        support.top,
        support.width,
        support.height,
      );
    }
    paint.grip.value = lerp(oldGrip, grip, blend);
    paint.flat.value = lerp(oldFlat, weight, blend);
    const tilt =
      0.24 * run +
      0.4 * charge +
      0.42 * skate +
      0.2 * grip +
      0.18 * air +
      (articulated
        ? 0.072 * supportHand +
          0.048 * pressure +
          0.106 * turn +
          0.066 * Math.abs(counter) +
          0.052 * load +
          0.315 * tuck +
          0.02 * reach * grip
        : 0.15 * hold);
    const torso = rotate(
      Z,
      articulated
        ? 0.057 * grip -
            0.071 * grip * reach +
            0.407 * supportHand -
            0.112 * turn -
            0.029 * counter -
            0.023 * pressure +
            0.011 * breath -
            0.06 * bank
        : 0.09 * grip - 0.05 * pointing + 0.59 * hold,
    ).multiply(rotate(X, tilt));
    if (articulated)
      torso.multiply(
        rotate(
          new Vector3(0, 1, 0),
          0.17 * supportHand -
            0.12 * grip * reach -
            0.21 * bank +
            0.712 * turn -
            0.33 * counter,
        ),
      );
    const hips = origin("Hips").clone();
    // Find the lowest shoe before positioning the spine and the shoulders.
    let floor = Infinity;
    for (const side of [-1, 1]) {
      const key = side < 0 ? "R" : "L";
      const swing = side * Math.sin(stride),
        lift = Math.max(0, side * Math.cos(stride));
      const thigh =
        run * (0.28 + swing * (fast ? 0.96 : 0.76)) +
        0.65 * charge +
        skate * (0.16 + 0.49 * side) +
        air *
          (articulated
            ? 0.72 + (0.46 * side * bank) / 0.84
            : 0.56 + 0.62 * side) +
        0.097 * load;
      const knee =
        (0.36 + lift * 0.94) * run +
        charge * 1.3 +
        skate * (0.61 + 0.29 * side) +
        air *
          (articulated
            ? 1.48 + (0.15 * side * bank) / 0.84
            : 1.45 + 0.3 * side) +
        0.195 * load;
      const leg = rotate(
        Z,
        side *
          (0.085 * pointing +
            0.05 * air +
            (articulated ? 0.022 : 0.13) * settle),
      );
      const up = leg.clone().multiply(rotate(X, -thigh)),
        down = leg.clone().multiply(rotate(X, knee - thigh));
      const hip = origin("Thigh" + key),
        mid = end("Thigh" + key, "Shin" + key, up, hip);
      const ankle = end("Shin" + key, "Shoe" + key, down, mid);
      place("Thigh" + key, hip, up);
      place("Shin" + key, mid, down);
      place("Shoe" + key, ankle, rotate(X, 0.43 * air + 0.32 * lift * run));
      floor = Math.min(floor, ankle.y - origin("Shoe" + key).y);
    }
    const rise = stance
      ? -height * (0.012 * Math.abs(counter) + 0.017 * load + 0.009 * turn)
      : 0.026 * run * Math.sin(stride) ** 2 -
        floor * (1 - 0.8 * air) -
        0.022 * air;
    hips.y += rise;
    hips.x +=
      height * (0.014 * grip * reach - 0.018 * supportHand + 0.012 * bank);
    for (const id of ["ThighR", "ThighL", "ShinR", "ShinL", "ShoeR", "ShoeL"])
      names[id].bone.position.y += rise;
    if (articulated)
      for (const key of ["L", "R"]) {
        names["Thigh" + key].bone.position.x += hips.x;
        names["Shin" + key].bone.position.x += hips.x * 0.48;
      }
    if (guide && stance) {
      const shift = hips.clone().sub(origin("Hips"));
      for (const side of [-1, 1]) plantLeg(guide, side, shift);
    }
    place(
      "Hips",
      hips,
      rotate(Z, 0.042 * bank + 0.013 * load - 0.035 * counter).multiply(
        rotate(Y, 0.31 * turn + 0.17 * counter),
      ),
    );
    const waist = origin("Chest").clone();
    waist.y += rise + height * (0.0038 * breath - 0.004 * pressure);
    waist.x +=
      hips.x +
      height *
        (0.009 * grip * reach -
          0.021 * supportHand +
          0.009 * pressure +
          0.013 * turn);
    place("Chest", waist, torso);
    const neck = end("Chest", "Head", torso, waist);
    const gaze = guide
      ? clamp((guide.targetY - guide.y) / guide.size + 0.78, 0, 0.6)
      : 0;
    const look = new Quaternion().setFromEuler(
      new Euler(
        0.12 * tilt + 0.19 * grip + reach * (0.1 + 0.54 * gaze),
        0.045 + 0.41 * pointing + 0.08 * grip * reach,
        0.15 * grip - 0.07 * pointing,
        "YXZ",
      ),
    );
    if (articulated) {
      look.setFromEuler(
        new Euler(
          0.042 +
            0.056 * grip +
            grip * reach * (0.082 + 0.32 * gaze) +
            0.27 * tuck +
            0.132 * load +
            0.153 * supportHand +
            0.275 * turn +
            0.115 * Math.abs(counter) +
            0.234 * pressure +
            0.013 * breath,
          0.045 +
            0.12 * grip * reach +
            0.222 * supportHand +
            0.696 * turn -
            0.35 * counter +
            0.085 * pressure -
            0.22 * bank,
          0.023 * grip -
            0.05 * grip * reach +
            0.105 * supportHand -
            0.061 * turn -
            0.036 * pressure +
            0.05 * bank +
            0.008 * breath,
          "YXZ",
        ),
      );
    } else if (writing)
      look.slerp(
        new Quaternion().setFromEuler(
          new Euler(
            0.346 + 0.215 * writing.down,
            0.298 + 0.086 * writing.down,
            0.325 - 0.062 * writing.down,
            "YXZ",
          ),
        ),
        hold,
      );
    place("Head", neck, look);
    for (const side of [-1, 1]) {
      const key = side < 0 ? "R" : "L",
        upper = "Upper" + key,
        fore = "Fore" + key,
        hand = "Hand" + key;
      const shoulder = end("Chest", upper, torso, waist);
      const swing = side * Math.sin(stride);
      const angle =
        run * (0.53 + 0.88 * swing) +
        charge * 0.8 +
        skate * (side > 0 ? -0.2 : 1.08);
      const raised = rotate(
        Z,
        side *
          (air * (articulated ? 0.51 : 0.71 + 0.22 * side) + 0.19 * pointing),
      );
      if (articulated) {
        raised.multiply(
          rotate(X, bank * side * 1.04 + 0.018 * air + side * 0.42 * counter),
        );
      }
      const elbow = end(
        upper,
        fore,
        raised.clone().multiply(rotate(X, angle)),
        shoulder,
      );
      const lower = raised
        .clone()
        .multiply(
          rotate(
            X,
            angle -
              run * 1.14 -
              charge * 0.56 -
              skate * 0.42 -
              (articulated ? 1.12 : 0.92) * air,
          ),
        );
      const wrist = end(fore, hand, lower, elbow);
      // The viewer's left hand comes over the top rail, fingers curled
      // down on its front. The opposite elbow stays outboard of the text.
      let curl = 0;
      if (guide) {
        const tx = (guide.targetX - guide.x) / guide.size;
        const ty = (guide.y - guide.targetY) / guide.size;
        if (side < 0) {
          if (articulated) {
            elbow.lerp(
              at(-0.171, 0.743 + 0.016 * reach - 0.016 * load, 0.089),
              grip,
            );
          } else elbow.lerp(at(-0.162, 0.733, 0.113), grip);
          wrist.lerp(at(-0.183, 0.744, 0.233), grip);
          lower.slerp(rotate(X, -0.25).multiply(rotate(Z, -0.13)), grip);
          curl = grip * 1.29;
        } else {
          const px = clamp(tx, -0.033, 0.214),
            py = clamp(ty, 0.365, 0.704);
          const destX = lerp(0.132, px, reach),
            destY = lerp(0.684, py, reach);
          const ex = clamp(Math.max(destX + 0.103, 0.206), 0.206, 0.245);
          const ey = clamp(destY + 0.148, 0.601, 0.774);
          const aim = Math.atan2(destX - ex, ey - destY);
          const a = rotate(Z, aim);
          const index = at(-0.013, -0.072, 0).applyQuaternion(a);
          if (articulated) {
            elbow.lerp(
              at(
                ex - 0.01 + 0.008 * reach,
                ey - 0.018 * load + 0.004 * breath,
                0.091 + 0.017 * reach,
              ),
              grip,
            );
          } else elbow.lerp(at(ex, ey, 0.126), grip);
          wrist.lerp(at(destX, destY, 0.2).sub(index), grip);
          lower.slerp(a, grip);
          curl = grip * (0.63 + 1.34 * reach);
          // Point from the landing spot beside the field, never cover input.
          const fieldAngle = Math.atan2(
            clamp(tx, 0.15, 0.46) - 0.193,
            0.692 - clamp(ty, 0.16, 0.95),
          );
          const q = rotate(Z, fieldAngle);
          elbow.lerp(at(0.193, 0.692, 0.054), pointing);
          wrist.lerp(
            at(0.193, 0.692, 0.054).add(
              at(0, -0.157, 0.036).applyQuaternion(q),
            ),
            pointing,
          );
          lower.slerp(q, pointing);
          curl += pointing * 1.94;
        }
      }
      if (stance) {
        // Unfurl on the edge, clear the lip, then let the elbows swing.
        curl *= stance.fingers;
        wrist.y +=
          height * (0.054 * unclasp + 0.066 * Math.sin(Math.PI * grip));
        elbow.y += height * 0.018 * unclasp;
        const free = (1 - grip) * weight;
        elbow.x +=
          height * free * (side * 0.035 * Math.abs(counter) - 0.038 * counter);
        wrist.x +=
          height * free * (side * 0.058 * Math.abs(counter) - 0.074 * counter);
        lower.premultiply(rotate(Z, -0.33 * counter));
        curl += free * 0.43;
        if (side > 0) {
          // The non-writing hand rests by the hip, clear of the panel.
          elbow.lerp(at(0.068, 0.629, -0.116), turn);
          wrist.lerp(at(0.101, 0.511, -0.018), turn);
          lower.slerp(rotate(Z, -0.135).multiply(rotate(X, -0.29)), turn);
        }
      }
      if (articulated && side > 0 && supportHand) {
        // Plant the supporting wrist over the lip. The elbow absorbs the
        // landing and shifts with the torso while the contact stays put.
        elbow.lerp(
          at(
            0.078 + 0.009 * pressure,
            0.825 + 0.008 * breath - 0.024 * load,
            0.058,
          ),
          supportHand,
        );
        const railGrip = MathUtils.smoothstep(supportHand, 0, 0.805);
        wrist.lerp(at(0.035, 0.824, 0.181), railGrip);
        lower.slerp(rotate(Z, -0.23).multiply(rotate(X, -0.28)), supportHand);
        curl = lerp(curl, 1.42, supportHand);
      }
      if (guide && writing && (!articulated || side < 0)) {
        // The planted hand curls over the rail. Guide the other wrist from
        // the nib backwards through the pen shaft and the thumb web.
        if (side > 0) {
          elbow.lerp(at(0.132, 0.83, 0.074), hold);
          wrist.lerp(at(0.045, 0.813, 0.201), hold);
          lower.slerp(rotate(Z, -0.31).multiply(rotate(X, -0.28)), hold);
          curl = lerp(curl, 1.13, hold);
        } else {
          const x = (writing.x - guide.x) / guide.size;
          const y = (guide.y - writing.y) / guide.size;
          const gripAt = (0.278 * writing.length) / guide.size;
          const angle = writing.angle;
          const ax = x - Math.cos(angle) * gripAt;
          const ay = y + Math.sin(angle) * gripAt;
          const turn = rotate(
            Z,
            articulated
              ? 0.84 + 0.54 * (0.91 - angle)
              : 1.18 + 0.18 * (angle - 0.83),
          );
          if (articulated) turn.multiply(rotate(new Vector3(0, 1, 0), -0.57));
          const base = at(ax, ay, articulated ? 0.231 : 0.214).sub(
            at(
              articulated ? 0.007 : 0.003,
              articulated ? -0.036 : -0.044,
              0,
            ).applyQuaternion(turn),
          );
          if (stance) {
            const stroke = clamp((ax - 0.185) / 0.125, 0, 1);
            elbow.lerp(
              at(
                0.005 + 0.072 * stroke,
                0.588 + 0.34 * (ay - 0.54) - 0.012 * stroke,
                0.175 + 0.024 * stroke,
              ),
              drawing,
            );
          } else if (articulated) {
            const reachX = clamp((ax + 0.096) * 6, 0, 1);
            elbow.lerp(
              at(
                -0.232 + 0.042 * reachX,
                0.605 + 0.31 * (ay - 0.54) - 0.025 * load + 0.012 * pressure,
                0.125 + 0.038 * reachX,
              ),
              drawing,
            );
          } else elbow.lerp(at(-0.211 + 0.24 * ax, ay + 0.089, 0.118), hold);
          wrist.lerp(base, drawing);
          lower.slerp(turn, drawing);
          curl = lerp(curl, articulated ? 1.46 : 1.62, drawing);
          if (articulated && hold > 0 && hold < 1) {
            // Keep the instrument between the fingers as the nib lifts.
            const pin = at(0.007, -0.036, 0).applyQuaternion(lower).add(wrist);
            nib = {
              ...writing,
              x:
                guide.x +
                guide.size * (pin.x / height + gripAt * hold * Math.cos(angle)),
              y:
                guide.y -
                guide.size * (pin.y / height - gripAt * hold * Math.sin(angle)),
            };
          }
        }
      }
      curl += 0.52 * tuck;
      span(upper, fore, shoulder, elbow);
      span(fore, hand, elbow, wrist);
      place(hand, wrist, lower);
      for (const kind of ["Index", "Curl"]) {
        const id = kind + key;
        const fold =
          kind === "Index"
            ? side > 0
              ? supportHand * 1.13
              : lerp(curl, articulated ? 1.32 : 0.93, drawing)
            : curl;
        place(
          id,
          end(hand, id, lower, wrist),
          lower.clone().multiply(rotate(X, fold)),
        );
      }
    }
    pen?.place(
      nib,
      guide?.x ?? 0,
      guide?.y ?? 0,
      guide?.size ?? 1,
      width,
      screenHeight,
      hold,
    );
    if (blend < 1)
      for (const j of joints) {
        j.bone.position.lerp(j.previous, 1 - blend);
        j.bone.quaternion.slerp(j.rotation, 1 - blend);
        j.bone.scale.y = lerp(j.scale, j.bone.scale.y, blend);
      }
  }
  function dispose() {
    pen?.dispose();
    skin.skeleton.dispose();
    paint.glass.geometry.dispose();
    paint.glass.material.dispose();
    paint.material.dispose();
  }
  return { skin, glass: paint.glass, animate, begin, dispose };
}
