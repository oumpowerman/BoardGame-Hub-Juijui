import * as THREE from 'three';
import { HeroTabletop3DWorld } from './heroTabletopModels';

export const HERO_MORPH_CYCLE_SEC = 9.2;

export interface HeroTimelineFrameResult {
  phoneFocusFactor: number;
}

// Pre-allocated zero-GC math scratch buffers
const _targetPos = new THREE.Vector3();
const _diff = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _relVel = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _posAttrVec = new THREE.Vector3();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function getPropBottomExtent(id: string, collisionRadius: number): number {
  if (id.startsWith('box-')) return 0.14;
  if (id.startsWith('pawn-')) return 0.02;
  if (id.startsWith('hourglass-')) return 0.28;
  return collisionRadius;
}

/**
 * Applies a realistic physical burst/pop impulse to all props (used on scatter & tap).
 */
export function applyTabletopPhysicsImpulse(
  world: HeroTabletop3DWorld,
  radialSpeed: number,
  upwardSpeed: number
): void {
  for (let i = 0; i < world.props.length; i++) {
    const p = world.props[i];
    const angle = p.orbitAngle + i * 0.41;
    p.vel.x += Math.cos(angle) * radialSpeed;
    p.vel.z += Math.sin(angle) * radialSpeed;
    p.vel.y += upwardSpeed + (i % 3) * 0.45;
    if (p.motionMode === 'free') {
      p.angVel.x += ((i % 2 === 0 ? 1 : -1) * 3.2);
      p.angVel.y += 2.6;
      p.angVel.z += ((i % 3 === 0 ? 1 : -1) * 2.4);
    } else {
      p.angVel.y += ((i % 2 === 0 ? 1 : -1) * 1.4);
    }
  }
}

/**
 * Runs sub-stepped 3D rigid-body collision + spring orbit + upright cover guard
 * alongside the seamless 9.2s morph loop.
 */
export function updateHeroTabletopTimeline(
  world: HeroTabletop3DWorld,
  cycleTime: number,
  prevCycleTime: number,
  elapsedTotal: number,
  dt: number
): HeroTimelineFrameResult {
  const t =
    ((cycleTime % HERO_MORPH_CYCLE_SEC) + HERO_MORPH_CYCLE_SEC) %
    HERO_MORPH_CYCLE_SEC;

  // Trigger an energetic physical scatter burst right as the phone disperses back to props
  if (prevCycleTime < 7.8 && t >= 7.8) {
    for (let i = 0; i < world.props.length; i++) {
      const p = world.props[i];
      p.pos.set(
        Math.cos(p.orbitAngle) * 0.22,
        0.15 + (i % 4) * 0.08,
        Math.sin(p.orbitAngle) * 0.22
      );
      p.vel.set(
        Math.cos(p.orbitAngle + 0.3) * (3.6 + (i % 3) * 0.7),
        1.9 + (i % 4) * 0.55,
        Math.sin(p.orbitAngle + 0.3) * (3.6 + (i % 3) * 0.7)
      );
      p.angVel.set(
        p.motionMode === 'free' ? (i % 2 === 0 ? 4.2 : -3.8) : 0,
        (i % 2 === 0 ? 1 : -1) * 3.5,
        p.motionMode === 'free' ? 2.6 : 0
      );
    }
  }

  // 1. Continuous collapse envelope [0 = spread on playmat, 1 = merged at center]
  let collapse = 0;
  let swirlOffset = 0;

  if (t < 2.65) {
    collapse = 0;
    swirlOffset = 0;
  } else if (t < 4.35) {
    const u = clamp01((t - 2.65) / 1.7);
    collapse = easeInOutCubic(u);
    swirlOffset = collapse * Math.PI * 2;
  } else if (t < 7.8) {
    collapse = 1;
    swirlOffset = Math.PI * 2;
  } else {
    const u = clamp01((t - 7.8) / 1.4);
    const e = easeInOutCubic(u);
    collapse = 1 - e;
    swirlOffset = Math.PI * 2 + e * Math.PI * 2;
  }

  // 2. Playmat scale & clean tuck away during phone reveal
  const matScale = clamp01(1 - collapse * 1.18);
  if (matScale <= 0.015) {
    world.playmat.visible = false;
  } else {
    world.playmat.visible = true;
    world.playmat.scale.setScalar(matScale);
    world.playmat.rotation.y = elapsedTotal * 0.24 + swirlOffset * 0.5;
    world.playmat.position.y = THREE.MathUtils.lerp(-0.88, -0.22, collapse);
  }

  // 3. Sub-stepped Rigid-Body Physics Solver (safe up to 80ms software WebGL dt)
  const substeps = Math.max(1, Math.min(4, Math.ceil(dt / 0.02)));
  const subDt = Math.min(0.025, dt / substeps);
  const props = world.props;
  const count = props.length;

  for (let step = 0; step < substeps; step++) {
    // 3A. Spring force toward target orbital slot + velocity integration
    const springK = collapse > 0.1 ? 34 : 18;
    const damping = collapse > 0.1 ? 6.8 : 4.2;

    for (let i = 0; i < count; i++) {
      const p = props[i];
      const propScale = clamp01(1 - collapse * 1.08);
      p.currentScale = propScale;

      if (propScale <= 0.015) {
        p.pos.set(0, 0, 0);
        p.vel.set(0, 0, 0);
        continue;
      }

      const theta =
        p.orbitAngle +
        elapsedTotal * 0.34 * p.orbitSign +
        swirlOffset * p.orbitSign;

      // Gentle breathing drift so neighboring props occasionally bump cleanly
      const radialDrift =
        collapse < 0.15 ? Math.sin(elapsedTotal * 1.3 + i * 1.7) * 0.12 : 0;
      const radius = (p.orbitRadius + radialDrift) * (1 - collapse * 0.96);
      const arcLift = Math.sin(collapse * Math.PI) * (0.4 + (i % 3) * 0.13);
      const bobY =
        Math.sin(elapsedTotal * 1.65 + i * 0.95) * 0.065 * (1 - collapse);

      _targetPos.set(
        Math.cos(theta) * radius,
        THREE.MathUtils.lerp(p.hoverY, 0.02, collapse) + bobY + arcLift,
        Math.sin(theta) * radius
      );

      // Spring-damper acceleration
      p.vel.x += ((_targetPos.x - p.pos.x) * springK - p.vel.x * damping) * subDt;
      p.vel.y += ((_targetPos.y - p.pos.y) * springK - p.vel.y * damping) * subDt;
      p.vel.z += ((_targetPos.z - p.pos.z) * springK - p.vel.z * damping) * subDt;

      p.pos.addScaledVector(p.vel, subDt);

      // Rotational integration + angular impulse decay
      const spinDecay = Math.exp(-3.4 * subDt);
      p.angVel.multiplyScalar(spinDecay);

      if (p.motionMode === 'upright' && collapse < 0.55) {
        // Keep game boxes, pawns, and hourglass upright so covers always face viewer
        const wobbleX = Math.sin(elapsedTotal * 1.4 + i) * 0.04;
        const wobbleZ = Math.cos(elapsedTotal * 1.2 + i) * 0.04;
        const targetRotX = p.baseTilt.x + wobbleX;
        const targetRotZ = p.baseTilt.z + wobbleZ;

        p.rot.x += (targetRotX - p.rot.x) * Math.min(1, 8 * subDt);
        p.rot.z += (targetRotZ - p.rot.z) * Math.min(1, 8 * subDt);
        p.rot.x = THREE.MathUtils.clamp(
          p.rot.x,
          p.baseTilt.x - 0.16,
          p.baseTilt.x + 0.16
        );
        p.rot.z = THREE.MathUtils.clamp(
          p.rot.z,
          p.baseTilt.z - 0.16,
          p.baseTilt.z + 0.16
        );
        p.rot.y += (p.spinSpeed.y * 0.65 + p.angVel.y) * subDt;
      } else {
        p.rot.x += (p.spinSpeed.x * 0.55 + p.angVel.x + collapse * 2.1) * subDt;
        p.rot.y += (p.spinSpeed.y * 0.65 + p.angVel.y + collapse * 2.4) * subDt;
        p.rot.z += (p.spinSpeed.z * 0.5 + p.angVel.z) * subDt;
      }
    }

    // 3B. Pairwise 3D Sphere Rigid-Body Collision Resolution (ZERO overlap!)
    if (collapse < 0.72) {
      const restitution = 0.72;
      for (let i = 0; i < count; i++) {
        const a = props[i];
        if (a.currentScale <= 0.05) continue;
        for (let j = i + 1; j < count; j++) {
          const b = props[j];
          if (b.currentScale <= 0.05) continue;

          _diff.subVectors(b.pos, a.pos);
          const minDist =
            (a.collisionRadius * a.currentScale +
              b.collisionRadius * b.currentScale) *
              1.02 +
            0.015;
          const distSq = _diff.lengthSq();

          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              _normal.copy(_diff).divideScalar(dist);
            } else {
              _normal.set(0, 1, 0);
            }

            const penetration = minDist - dist;
            const invMassA = 1 / a.mass;
            const invMassB = 1 / b.mass;
            const invMassSum = invMassA + invMassB;

            // Positional separation along contact normal
            const shareA = invMassA / invMassSum;
            const shareB = invMassB / invMassSum;
            a.pos.addScaledVector(_normal, -penetration * shareA);
            b.pos.addScaledVector(_normal, penetration * shareB);

            // Elastic impulse bounce if approaching
            _relVel.subVectors(b.vel, a.vel);
            const velAlongNormal = _relVel.dot(_normal);
            if (velAlongNormal < 0) {
              const jImpulse =
                (-(1 + restitution) * velAlongNormal) / invMassSum;
              a.vel.addScaledVector(_normal, -jImpulse * invMassA);
              b.vel.addScaledVector(_normal, jImpulse * invMassB);

              // Tangential torque kick so cards/dice spin visibly on bump
              _tangent
                .copy(_relVel)
                .addScaledVector(_normal, -velAlongNormal);
              const tangSpeed = _tangent.length();
              if (tangSpeed > 0.04) {
                const spinKick = Math.min(2.4, tangSpeed * 0.75);
                if (a.motionMode === 'free') {
                  a.angVel.x += _normal.z * spinKick;
                  a.angVel.z -= _normal.x * spinKick;
                } else {
                  a.angVel.y += (_normal.x - _normal.z) * spinKick * 0.5;
                }
                if (b.motionMode === 'free') {
                  b.angVel.x -= _normal.z * spinKick;
                  b.angVel.z += _normal.x * spinKick;
                } else {
                  b.angVel.y -= (_normal.x - _normal.z) * spinKick * 0.5;
                }
              }
            }
          }
        }
      }
    }

    // 3C. Hard Playmat Tabletop Floor Barrier (ZERO penetration below playmatTopY!)
    if (collapse < 0.78) {
      const airGap = 0.14;
      for (let i = 0; i < count; i++) {
        const p = props[i];
        if (p.currentScale <= 0.05) continue;
        const bottomExt = getPropBottomExtent(p.id, p.collisionRadius);
        const minCenterY = world.playmatTopY + bottomExt * p.currentScale + airGap;
        if (p.pos.y < minCenterY) {
          p.pos.y = minCenterY;
          if (p.vel.y < 0) {
            p.vel.y = -p.vel.y * 0.52;
          }
        }
      }
    }
  }

  // Sync physics transforms to Three.js meshes
  for (let i = 0; i < count; i++) {
    const p = props[i];
    if (p.currentScale <= 0.015) {
      p.group.visible = false;
    } else {
      p.group.visible = true;
      p.group.position.copy(p.pos);
      p.group.rotation.set(p.rot.x, p.rot.y, p.rot.z);
      p.group.scale.setScalar(p.currentScale);
    }
  }

  // 4. Continuous Phone Reveal Envelope ("Boardgame ฮับ")
  let phoneScale = 0;
  let phoneSpinY = 0;
  let phoneFocusFactor = 0;

  if (t >= 3.95 && t <= 8.1) {
    if (t < 4.75) {
      const u = clamp01((t - 3.95) / 0.8);
      phoneScale = easeOutBack(u);
      phoneSpinY = (1 - easeOutCubic(u)) * -Math.PI * 0.85;
      phoneFocusFactor = easeOutCubic(u);
    } else if (t < 7.5) {
      const u = (t - 4.75) / 2.75;
      phoneScale = 1;
      phoneSpinY = Math.sin(u * Math.PI * 2) * 0.24;
      phoneFocusFactor = 1;
    } else {
      const u = clamp01((t - 7.5) / 0.6);
      phoneScale = 1 - easeInCubic(u);
      phoneSpinY = easeInCubic(u) * Math.PI * 0.9;
      phoneFocusFactor = 1 - easeInCubic(u);
    }
  }

  if (phoneScale <= 0.015) {
    world.phoneGroup.visible = false;
  } else {
    world.phoneGroup.visible = true;
    const scaledPhone = Math.max(0.01, phoneScale * 1.15);
    world.phoneGroup.scale.setScalar(scaledPhone);
    world.phoneGroup.position.set(
      0,
      Math.sin(elapsedTotal * 2.1) * 0.045 * clamp01(phoneScale),
      0.04
    );
    world.phoneGroup.rotation.set(
      -0.06 + Math.sin(elapsedTotal * 1.4) * 0.035,
      phoneSpinY,
      Math.cos(elapsedTotal * 1.3) * 0.025
    );
  }

  // 5. Golden Fusion Flash & Orbital Ring
  const mergeFlash =
    t >= 3.6 && t <= 4.65
      ? Math.sin(clamp01((t - 3.6) / 1.05) * Math.PI)
      : 0;
  const disperseFlash =
    t >= 7.5 && t <= 8.3
      ? Math.sin(clamp01((t - 7.5) / 0.8) * Math.PI)
      : 0;
  const flashPeak = Math.max(mergeFlash, disperseFlash);

  const haloMat = world.fusionHalo.material as THREE.MeshBasicMaterial;
  if (flashPeak <= 0.02) {
    world.fusionHalo.visible = false;
  } else {
    world.fusionHalo.visible = true;
    haloMat.opacity = flashPeak * 0.44;
    world.fusionHalo.scale.setScalar(0.55 + flashPeak * 1.18);
  }

  const ringPresence =
    t >= 4.05 && t <= 8.0
      ? Math.min(
          clamp01((t - 4.05) / 0.55),
          clamp01((8.0 - t) / 0.55)
        )
      : 0;
  const ringMat = world.fusionRing.material as THREE.MeshStandardMaterial;
  if (ringPresence <= 0.02) {
    world.fusionRing.visible = false;
  } else {
    world.fusionRing.visible = true;
    ringMat.opacity = ringPresence * 0.52;
    world.fusionRing.scale.setScalar(0.84 + easeOutCubic(ringPresence) * 0.28);
    world.fusionRing.rotation.set(
      1.22 + Math.sin(elapsedTotal * 0.9) * 0.12,
      elapsedTotal * 0.55,
      0.34
    );
  }

  // 6. Golden Dust Sparks
  const sparkAlpha = Math.max(
    0.16 + 0.08 * Math.sin(elapsedTotal * 2.2),
    flashPeak * 0.92
  );
  const posAttr = world.sparkPoints.geometry.getAttribute(
    'position'
  ) as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const base = world.sparkBasePositions;
  const sparkMat = world.sparkPoints.material as THREE.PointsMaterial;
  sparkMat.opacity = clamp01(sparkAlpha);

  for (let i = 0; i < posAttr.count; i++) {
    const ix = i * 3;
    const bx = base[ix];
    const by = base[ix + 1];
    const bz = base[ix + 2];

    const spin = elapsedTotal * 1.35 + swirlOffset * 0.6 + i * 0.14;
    const radialScale = THREE.MathUtils.lerp(1.08, 0.72, collapse * 0.6);
    _posAttrVec.set(
      (bx * Math.cos(spin) - bz * Math.sin(spin)) * radialScale,
      by + Math.sin(elapsedTotal * 2.3 + i) * 0.12,
      (bx * Math.sin(spin) + bz * Math.cos(spin)) * radialScale
    );

    arr[ix] = _posAttrVec.x;
    arr[ix + 1] = _posAttrVec.y;
    arr[ix + 2] = _posAttrVec.z;
  }
  posAttr.needsUpdate = true;

  return { phoneFocusFactor };
}
