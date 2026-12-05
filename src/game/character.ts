import * as THREE from 'three';
import type { MaterialLibrary } from './materials';
import type { WeaponKind } from './types';

export interface HumanoidRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  headGroup: THREE.Group;
  shadowPlane: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  pistolMesh: THREE.Group;
  smgMesh: THREE.Group;
  shotgunMesh: THREE.Group;
  rifleMesh: THREE.Group;
  muzzlePoint: THREE.Object3D;
  dispose: () => void;
}

export interface RagdollState {
  vx: number;
  vy: number;
  vz: number;
  bodyY: number;
  fallPitch: number;
  targetPitch: number;
  pitchVel: number;
  fallRoll: number;
  targetRoll: number;
  rollVel: number;
  spinYawVel: number;
  lArmX: number;
  lArmZ: number;
  rArmX: number;
  rArmZ: number;
  lLegX: number;
  lLegZ: number;
  rLegX: number;
  rLegZ: number;
  headX: number;
  bounces: number;
  settled: boolean;
}

export function createHumanoidRig(
  mats: MaterialLibrary,
  options: {
    jacketColor: number;
    pantsColor: number;
    skinColor: number;
    hairColor: number;
    isPolice?: boolean;
    isHostile?: boolean;
  },
): HumanoidRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const jacketMat = trackM(
    new THREE.MeshStandardMaterial({ color: options.jacketColor, roughness: 0.68, metalness: 0.08 }),
  );
  const shirtMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 }),
  );
  const pantsMat = trackM(
    new THREE.MeshStandardMaterial({ color: options.pantsColor, roughness: 0.84, metalness: 0.04 }),
  );
  const skinMat = trackM(
    new THREE.MeshStandardMaterial({ color: options.skinColor, roughness: 0.62, metalness: 0.02 }),
  );
  const hairMat = trackM(
    new THREE.MeshStandardMaterial({ color: options.hairColor, roughness: 0.86 }),
  );
  const shoeMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.5, metalness: 0.15 }),
  );

  // Ground contact shadow stays flat on ground even when bodyRoot ragdolls
  const shadowPlane = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(1.05, 1.05).rotateX(-Math.PI / 2)),
    mats.contactShadow,
  );
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  // Articulated body root pivoted around pelvis center-of-mass (y = 0.88)
  const bodyRoot = new THREE.Group();
  bodyRoot.position.set(0, 0.88, 0);
  group.add(bodyRoot);

  // Pelvis / Waist (rounded capsule)
  const pelvis = new THREE.Mesh(trackG(new THREE.CapsuleGeometry(0.16, 0.14, 4, 10)), pantsMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.position.y = 0;
  pelvis.castShadow = true;
  bodyRoot.add(pelvis);

  // Sculpted Torso Jacket
  const torso = new THREE.Mesh(trackG(new THREE.CapsuleGeometry(0.19, 0.34, 6, 12)), jacketMat);
  torso.scale.set(1.22, 1.0, 0.72);
  torso.position.y = 0.34;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Inner shirt / V-collar detail
  const innerShirt = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.09, 0.07, 0.36, 8)),
    options.isPolice ? mats.chrome : shirtMat,
  );
  innerShirt.position.set(0, 0.4, 0.09);
  bodyRoot.add(innerShirt);

  // Neck + Head Group pivoted at neck base (y = 0.62 relative to bodyRoot => 1.50 world)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0);
  bodyRoot.add(headGroup);

  const neck = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10)), skinMat);
  neck.position.set(0, 0.04, 0);
  headGroup.add(neck);

  const head = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.125, 14, 12)), skinMat);
  head.scale.set(0.92, 1.12, 0.98);
  head.position.set(0, 0.18, 0.01);
  head.castShadow = true;
  headGroup.add(head);

  if (options.isPolice) {
    const capBrim = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.13, 0.14, 0.025, 12)), jacketMat);
    capBrim.position.set(0, 0.27, 0.04);
    const capTop = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12)), jacketMat);
    capTop.position.set(0, 0.31, 0);
    headGroup.add(capBrim, capTop);
  } else {
    const hair = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(0.128, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat,
    );
    hair.scale.set(0.94, 1.08, 1.02);
    hair.position.set(0, 0.19, -0.005);
    headGroup.add(hair);
  }

  const shades = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 0.042, 0.04)), mats.darkTrim);
  shades.position.set(0, 0.2, 0.115);
  headGroup.add(shades);

  // Tapered Capsule Arms pivoted at shoulders (y = 0.56 relative to bodyRoot => 1.44 world)
  const shoulderGeo = trackG(new THREE.SphereGeometry(0.08, 8, 8));
  const armSegGeo = trackG(new THREE.CapsuleGeometry(0.058, 0.34, 4, 8));
  const handGeo = trackG(new THREE.SphereGeometry(0.052, 8, 8));

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.27, 0.56, 0);
  const lShoulder = new THREE.Mesh(shoulderGeo, jacketMat);
  const lArmMesh = new THREE.Mesh(armSegGeo, jacketMat);
  lArmMesh.position.y = -0.22;
  lArmMesh.castShadow = true;
  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.y = -0.45;
  leftArm.add(lShoulder, lArmMesh, lHand);
  bodyRoot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.27, 0.56, 0);
  const rShoulder = new THREE.Mesh(shoulderGeo, jacketMat);
  const rArmMesh = new THREE.Mesh(armSegGeo, jacketMat);
  rArmMesh.position.y = -0.22;
  rArmMesh.castShadow = true;
  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.y = -0.45;
  rightArm.add(rShoulder, rArmMesh, rHand);

  // Weapons
  const gunMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.32, metalness: 0.85 }),
  );
  const woodStockMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x5c3620, roughness: 0.72, metalness: 0.05 }),
  );

  const pistolMesh = new THREE.Group();
  pistolMesh.position.set(0, -0.47, 0.12);
  const pSlide = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.045, 0.065, 0.22)), gunMat);
  const pGrip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.04, 0.1, 0.055)), mats.darkTrim);
  pGrip.position.set(0, -0.055, -0.055);
  pistolMesh.add(pSlide, pGrip);
  pistolMesh.visible = false;
  rightArm.add(pistolMesh);

  const smgMesh = new THREE.Group();
  smgMesh.position.set(0, -0.46, 0.16);
  const smgBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.05, 0.075, 0.34)), gunMat);
  const smgMag = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.034, 0.17, 0.048)), mats.darkTrim);
  smgMag.position.set(0, -0.1, 0.03);
  const smgSupp = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8).rotateX(Math.PI / 2)),
    mats.darkTrim,
  );
  smgSupp.position.set(0, 0.01, 0.22);
  smgMesh.add(smgBody, smgMag, smgSupp);
  smgMesh.visible = false;
  rightArm.add(smgMesh);

  const shotgunMesh = new THREE.Group();
  shotgunMesh.position.set(0, -0.46, 0.22);
  const sgStock = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.05, 0.09, 0.22)), woodStockMat);
  sgStock.position.set(0, -0.02, -0.14);
  const sgBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.055, 0.075, 0.3)), gunMat);
  const sgBarrel = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8).rotateX(Math.PI / 2)),
    mats.chrome,
  );
  sgBarrel.position.set(0, 0.02, 0.34);
  const sgPump = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.052, 0.055, 0.18)), woodStockMat);
  sgPump.position.set(0, -0.015, 0.28);
  shotgunMesh.add(sgStock, sgBody, sgBarrel, sgPump);
  shotgunMesh.visible = false;
  rightArm.add(shotgunMesh);

  const rifleMesh = new THREE.Group();
  rifleMesh.position.set(0, -0.46, 0.24);
  const rBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.055, 0.085, 0.54)), gunMat);
  const rBarrel = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 8).rotateX(Math.PI / 2)),
    mats.chrome,
  );
  rBarrel.position.set(0, 0.01, 0.38);
  const rMag = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.042, 0.15, 0.065)), mats.darkTrim);
  rMag.position.set(0, -0.09, 0.06);
  rifleMesh.add(rBody, rBarrel, rMag);
  rifleMesh.visible = false;
  rightArm.add(rifleMesh);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, -0.45, 0.56);
  rightArm.add(muzzlePoint);

  bodyRoot.add(rightArm);

  // Tapered Capsule Legs & Sculpted Boots pivoted at hips (y = -0.06 relative to bodyRoot => 0.82 world)
  const legGeo = trackG(new THREE.CapsuleGeometry(0.082, 0.52, 4, 10));
  const bootGeo = trackG(new THREE.CapsuleGeometry(0.075, 0.11, 4, 8));

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.115, -0.06, 0);
  const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
  lLegMesh.position.y = -0.34;
  lLegMesh.castShadow = true;
  const lBoot = new THREE.Mesh(bootGeo, shoeMat);
  lBoot.rotation.x = Math.PI / 2;
  lBoot.position.set(0, -0.74, 0.04);
  leftLeg.add(lLegMesh, lBoot);
  bodyRoot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.115, -0.06, 0);
  const rLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rLegMesh.position.y = -0.34;
  rLegMesh.castShadow = true;
  const rBoot = new THREE.Mesh(bootGeo, shoeMat);
  rBoot.rotation.x = Math.PI / 2;
  rBoot.position.set(0, -0.74, 0.04);
  rightLeg.add(rLegMesh, rBoot);
  bodyRoot.add(rightLeg);

  return {
    group,
    bodyRoot,
    headGroup,
    shadowPlane,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    pistolMesh,
    smgMesh,
    shotgunMesh,
    rifleMesh,
    muzzlePoint,
    dispose() {
      geos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
    },
  };
}

export function resetHumanoidPose(rig: HumanoidRig) {
  rig.bodyRoot.position.set(0, 0.88, 0);
  rig.bodyRoot.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.shadowPlane.scale.set(1, 1, 1);
}

export function animateHumanoid(
  rig: HumanoidRig,
  walkPhase: number,
  speedNorm: number,
  weapon: WeaponKind,
  aiming: boolean,
) {
  rig.bodyRoot.position.set(0, 0.88, 0);
  rig.bodyRoot.rotation.set(0, 0, 0);
  rig.shadowPlane.visible = true;

  const swing = Math.sin(walkPhase) * Math.min(1, speedNorm) * 0.72;
  rig.leftLeg.rotation.x = swing;
  rig.leftLeg.rotation.z = 0;
  rig.rightLeg.rotation.x = -swing;
  rig.rightLeg.rotation.z = 0;
  rig.leftArm.rotation.x = -swing * 0.65;
  rig.leftArm.rotation.z = 0;
  rig.rightArm.rotation.z = 0;
  rig.headGroup.rotation.set(0, 0, 0);

  rig.pistolMesh.visible = weapon === 'pistol';
  rig.smgMesh.visible = weapon === 'smg';
  rig.shotgunMesh.visible = weapon === 'shotgun';
  rig.rifleMesh.visible = weapon === 'rifle';

  if (aiming && weapon !== 'unarmed') {
    rig.rightArm.rotation.x = -Math.PI * 0.48;
  } else if (weapon !== 'unarmed') {
    rig.rightArm.rotation.x = -0.25 + swing * 0.35;
  } else {
    rig.rightArm.rotation.x = swing * 0.65;
  }
}

export function animateSwimming(
  rig: HumanoidRig,
  swimPhase: number,
  speedNorm: number,
) {
  rig.pistolMesh.visible = false;
  rig.smgMesh.visible = false;
  rig.shotgunMesh.visible = false;
  rig.rifleMesh.visible = false;
  rig.shadowPlane.visible = false;

  const moving = Math.min(1, speedNorm);
  // Forward lean into freestyle swim when moving, upright treading when idle
  rig.bodyRoot.position.set(0, 0.88 + Math.sin(swimPhase * 0.6) * 0.04, 0);
  rig.bodyRoot.rotation.set(moving * 1.14 + 0.12, 0, Math.sin(swimPhase) * moving * 0.14);
  rig.headGroup.rotation.set(-moving * 0.72, 0, 0);

  if (moving > 0.08) {
    // Alternating freestyle crawl arm stroke & flutter kick
    rig.leftArm.rotation.x = -Math.PI * 0.5 + Math.cos(swimPhase) * 1.15;
    rig.leftArm.rotation.z = -0.28;
    rig.rightArm.rotation.x = -Math.PI * 0.5 - Math.cos(swimPhase) * 1.15;
    rig.rightArm.rotation.z = 0.28;

    rig.leftLeg.rotation.x = Math.sin(swimPhase * 2.1) * 0.45;
    rig.leftLeg.rotation.z = 0;
    rig.rightLeg.rotation.x = -Math.sin(swimPhase * 2.1) * 0.45;
    rig.rightLeg.rotation.z = 0;
  } else {
    // Treading water gently
    rig.leftArm.rotation.x = -0.45 + Math.sin(swimPhase * 0.7) * 0.25;
    rig.leftArm.rotation.z = -0.55 - Math.cos(swimPhase * 0.7) * 0.22;
    rig.rightArm.rotation.x = -0.45 - Math.sin(swimPhase * 0.7) * 0.25;
    rig.rightArm.rotation.z = 0.55 + Math.cos(swimPhase * 0.7) * 0.22;

    rig.leftLeg.rotation.x = Math.sin(swimPhase * 0.8) * 0.3;
    rig.leftLeg.rotation.z = -0.1;
    rig.rightLeg.rotation.x = -Math.sin(swimPhase * 0.8) * 0.3;
    rig.rightLeg.rotation.z = 0.1;
  }
}

export interface PedNpc {
  id: number;
  rig: HumanoidRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkPhase: number;
  isPolice: boolean;
  isHostile: boolean;
  isMissionTarget?: boolean;
  weapon?: WeaponKind;
  hp: number;
  alive: boolean;
  fleeing: boolean;
  respawnTimer: number;
  shootCooldown: number;
  targetYaw: number;
  turnTimer: number;
  ragdoll: RagdollState | null;
}
