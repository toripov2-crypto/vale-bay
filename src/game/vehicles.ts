import * as THREE from 'three';
import type { MaterialLibrary } from './materials';
import type { VehicleKind } from './types';

export interface VehicleSpec {
  kind: VehicleKind;
  displayName: string;
  tagline: string;
  price: number;
  length: number;
  width: number;
  height: number;
  wheelRadius: number;
  wheelBase: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  grip: number;
  mass: number;
  isBoat?: boolean;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  taxi: {
    kind: 'taxi',
    displayName: 'Liberty Cab',
    tagline: 'Reliable city cruiser with reinforced suspension',
    price: 4500,
    length: 4.68,
    width: 1.94,
    height: 1.42,
    wheelRadius: 0.35,
    wheelBase: 1.42,
    maxSpeed: 27,
    accel: 14,
    turnSpeed: 2.2,
    grip: 6.5,
    mass: 1.55,
  },
  sedan: {
    kind: 'sedan',
    displayName: 'Sultan RS',
    tagline: 'Twin-turbo AWD street tuner with rally handling',
    price: 7800,
    length: 4.64,
    width: 1.96,
    height: 1.38,
    wheelRadius: 0.35,
    wheelBase: 1.42,
    maxSpeed: 32,
    accel: 18,
    turnSpeed: 2.65,
    grip: 8.2,
    mass: 1.42,
  },
  suv: {
    kind: 'suv',
    displayName: 'Cavalcade XL',
    tagline: 'Heavyweight armored SUV built to ram roadblocks',
    price: 9500,
    length: 4.88,
    width: 2.1,
    height: 1.74,
    wheelRadius: 0.42,
    wheelBase: 1.52,
    maxSpeed: 29,
    accel: 15,
    turnSpeed: 2.05,
    grip: 6.4,
    mass: 2.4,
  },
  muscle: {
    kind: 'muscle',
    displayName: 'Vigero V8',
    tagline: 'Supercharged V8 muscle coupe built for smoky drifts',
    price: 12500,
    length: 4.78,
    width: 2.02,
    height: 1.35,
    wheelRadius: 0.37,
    wheelBase: 1.47,
    maxSpeed: 34,
    accel: 19,
    turnSpeed: 2.3,
    grip: 5.8,
    mass: 1.65,
  },
  coupe: {
    kind: 'coupe',
    displayName: 'Comet RS',
    tagline: 'Precision rear-engine track coupe with razor steering',
    price: 15800,
    length: 4.46,
    width: 1.96,
    height: 1.27,
    wheelRadius: 0.35,
    wheelBase: 1.36,
    maxSpeed: 37,
    accel: 21,
    turnSpeed: 2.7,
    grip: 8.0,
    mass: 1.32,
  },
  sports: {
    kind: 'sports',
    displayName: 'Banshee GT',
    tagline: 'Iconic widebody V10 roadster with blistering acceleration',
    price: 19500,
    length: 4.55,
    width: 1.98,
    height: 1.24,
    wheelRadius: 0.35,
    wheelBase: 1.4,
    maxSpeed: 39,
    accel: 22,
    turnSpeed: 2.55,
    grip: 7.5,
    mass: 1.3,
  },
  police: {
    kind: 'police',
    displayName: 'LCPD Interceptor',
    tagline: 'Pursuit-tuned cruiser with functional siren lightbar',
    price: 22500,
    length: 4.82,
    width: 1.98,
    height: 1.4,
    wheelRadius: 0.36,
    wheelBase: 1.46,
    maxSpeed: 35,
    accel: 20,
    turnSpeed: 2.45,
    grip: 7.0,
    mass: 1.75,
  },
  supercar: {
    kind: 'supercar',
    displayName: 'Infernus V12',
    tagline: 'Mid-engine Italian hypercar — fastest machine in Vale Bay',
    price: 28000,
    length: 4.58,
    width: 2.04,
    height: 1.18,
    wheelRadius: 0.35,
    wheelBase: 1.42,
    maxSpeed: 43,
    accel: 25,
    turnSpeed: 2.75,
    grip: 8.4,
    mass: 1.24,
  },
  speedboat: {
    kind: 'speedboat',
    displayName: 'Jetmax Offshore',
    tagline: 'Twin-outboard ocean racing boat built for bay runs',
    price: 14000,
    length: 7.4,
    width: 2.55,
    height: 1.45,
    wheelRadius: 0.25,
    wheelBase: 3.1,
    maxSpeed: 34,
    accel: 17,
    turnSpeed: 1.95,
    grip: 3.4,
    mass: 1.85,
    isBoat: true,
  },
  patrolboat: {
    kind: 'patrolboat',
    displayName: 'LCPD Coast Guard',
    tagline: 'Harbor patrol cutter with marine siren & pursuit engines',
    price: 21000,
    length: 8.4,
    width: 2.85,
    height: 2.25,
    wheelRadius: 0.28,
    wheelBase: 3.6,
    maxSpeed: 32,
    accel: 16,
    turnSpeed: 1.75,
    grip: 3.8,
    mass: 2.4,
    isBoat: true,
  },
  yacht: {
    kind: 'yacht',
    displayName: 'Marquis Cruiser',
    tagline: 'Luxury twin-deck cabin yacht for deep ocean voyages',
    price: 26000,
    length: 10.6,
    width: 3.35,
    height: 2.85,
    wheelRadius: 0.3,
    wheelBase: 4.5,
    maxSpeed: 26,
    accel: 12,
    turnSpeed: 1.45,
    grip: 4.0,
    mass: 3.2,
    isBoat: true,
  },
};

export interface VehicleInstance {
  id: number;
  spec: VehicleSpec;
  group: THREE.Group;
  bodyGroup: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheels: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  sirenActive: boolean;
  x: number;
  y: number;
  z: number;
  vy: number;
  vx: number;
  vz: number;
  yaw: number;
  steerAngle: number;
  hp: number;
  destroyed: boolean;
  isPlayer: boolean;
  isOwnedByPlayer: boolean;
  isMissionTarget: boolean;
  hasDriver: boolean;
  isTraffic: boolean;
  isPolice: boolean;
  copDeployed?: boolean;
  aiAxis: 'x' | 'z';
  aiDir: 1 | -1;
  aiSpeed: number;
  aiWaitTimer: number;
  dispose: () => void;
}

function buildLowerBodyProfile(spec: VehicleSpec): THREE.Shape {
  const hl = spec.length * 0.5;
  const baseH = spec.wheelRadius * 0.62;
  const beltH =
    spec.kind === 'suv'
      ? baseH + 0.78
      : spec.kind === 'supercar'
        ? baseH + 0.48
        : baseH + 0.58;
  const s = new THREE.Shape();

  s.moveTo(-hl, baseH + 0.08);
  s.lineTo(hl - 0.08, baseH);
  s.lineTo(hl, baseH + (spec.kind === 'supercar' ? 0.2 : 0.28));
  s.lineTo(hl - 0.14, beltH - 0.05);
  s.lineTo(hl - (spec.kind === 'supercar' ? 1.05 : 1.25), beltH);
  s.lineTo(-hl + 0.25, beltH + 0.06);
  s.lineTo(-hl, beltH - 0.04);
  s.closePath();
  return s;
}

function buildCabinProfile(spec: VehicleSpec): THREE.Shape {
  const hl = spec.length * 0.5;
  const baseH = spec.wheelRadius * 0.62;
  const beltH =
    spec.kind === 'suv'
      ? baseH + 0.74
      : spec.kind === 'supercar'
        ? baseH + 0.44
        : baseH + 0.54;
  const s = new THREE.Shape();

  if (spec.kind === 'suv') {
    s.moveTo(-hl + 0.16, beltH);
    s.lineTo(hl - 1.12, beltH);
    s.lineTo(hl - 1.56, spec.height - 0.02);
    s.lineTo(-hl + 0.34, spec.height - 0.02);
    s.closePath();
  } else if (spec.kind === 'supercar' || spec.kind === 'sports' || spec.kind === 'coupe') {
    s.moveTo(-hl + 0.48, beltH);
    s.lineTo(hl - 1.18, beltH);
    s.lineTo(hl - 1.85, spec.height - 0.02);
    s.lineTo(-hl + 1.12, spec.height - 0.02);
    s.closePath();
  } else {
    s.moveTo(-hl + 0.44, beltH);
    s.lineTo(hl - 1.24, beltH);
    s.lineTo(hl - 1.76, spec.height - 0.02);
    s.lineTo(-hl + 0.94, spec.height - 0.02);
    s.closePath();
  }
  return s;
}

export function createVehicle(
  id: number,
  kind: VehicleKind,
  paintHex: number,
  mats: MaterialLibrary,
): VehicleInstance {
  const spec = VEHICLE_SPECS[kind];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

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

  if (spec.isBoat) {
    const paintMat =
      kind === 'patrolboat'
        ? trackM(mats.createCarPaint(0x16243d))
        : kind === 'yacht'
          ? trackM(mats.createCarPaint(0xf3f4f6))
          : trackM(mats.createCarPaint(paintHex));

    const deckWoodMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.72, metalness: 0.06 }),
    );
    const whiteTrimMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.36, metalness: 0.14 }),
    );
    const cushionMat = trackM(
      new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.65, metalness: 0.04 }),
    );

    // Sculpted V-hull profile extruded vertically along X
    const hl = spec.length * 0.5;
    const hw = spec.width * 0.5;
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-hw * 0.88, -hl);
    hullShape.lineTo(hw * 0.88, -hl);
    hullShape.lineTo(hw, -hl * 0.25);
    hullShape.lineTo(hw * 0.86, hl * 0.45);
    hullShape.lineTo(0, hl);
    hullShape.lineTo(-hw * 0.86, hl * 0.45);
    hullShape.lineTo(-hw, -hl * 0.25);
    hullShape.closePath();

    const hullH = kind === 'yacht' ? 1.25 : 0.92;
    const hullGeo = trackG(
      new THREE.ExtrudeGeometry(hullShape, {
        depth: hullH,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.12,
        bevelSegments: 2,
      }),
    );
    hullGeo.rotateX(Math.PI / 2);
    hullGeo.translate(0, hullH * 0.78, 0);
    const hullMesh = new THREE.Mesh(hullGeo, paintMat);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    bodyGroup.add(hullMesh);

    // Lower keel / waterline stripe
    const keelMesh = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(spec.width * 0.84, 0.38, spec.length * 0.78)),
      mats.darkTrim,
    );
    keelMesh.position.set(0, 0.08, -0.2);
    bodyGroup.add(keelMesh);

    // Inner deck inlay
    const deckInlay = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(spec.width * 0.74, 0.12, spec.length * 0.68)),
      kind === 'patrolboat' ? whiteTrimMat : deckWoodMat,
    );
    deckInlay.position.set(0, hullH * 0.82, -0.3);
    bodyGroup.add(deckInlay);

    // Bow sunpad / patrol fender collar
    if (kind === 'patrolboat') {
      const collarMat = trackM(
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.62, metalness: 0.1 }),
      );
      [-hw * 0.96, hw * 0.96].forEach((cx) => {
        const tube = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(0.18, 0.18, spec.length * 0.72, 10).rotateX(Math.PI / 2)),
          collarMat,
        );
        tube.position.set(cx, hullH * 0.72, -0.2);
        bodyGroup.add(tube);
      });
    } else {
      const sunpad = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(spec.width * 0.62, 0.14, spec.length * 0.25)),
        cushionMat,
      );
      sunpad.position.set(0, hullH * 0.88, hl * 0.34);
      bodyGroup.add(sunpad);
    }

    // Wrap-around windshield & Cabin/Helm
    const windshield = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(spec.width * 0.72, 0.52, 1.35)),
      mats.carGlass,
    );
    windshield.position.set(0, hullH + 0.12, 0.45);
    windshield.rotation.x = -0.35;
    bodyGroup.add(windshield);

    if (kind === 'patrolboat' || kind === 'yacht') {
      const cabin = new THREE.Mesh(
        trackG(
          new THREE.BoxGeometry(
            spec.width * 0.72,
            kind === 'yacht' ? 1.05 : 0.9,
            spec.length * (kind === 'yacht' ? 0.44 : 0.32),
          ),
        ),
        whiteTrimMat,
      );
      cabin.position.set(0, hullH + (kind === 'yacht' ? 0.46 : 0.4), -0.35);
      cabin.castShadow = true;
      bodyGroup.add(cabin);

      const cabinGlass = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(spec.width * 0.74, 0.42, spec.length * 0.28)),
        mats.carGlass,
      );
      cabinGlass.position.set(0, hullH + 0.52, -0.15);
      bodyGroup.add(cabinGlass);

      if (kind === 'yacht') {
        const flyDeck = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(spec.width * 0.62, 0.18, spec.length * 0.32)),
          whiteTrimMat,
        );
        flyDeck.position.set(0, hullH + 1.04, -0.45);
        const flySeat = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(spec.width * 0.48, 0.28, 0.7)),
          cushionMat,
        );
        flySeat.position.set(0, hullH + 1.2, -0.55);
        bodyGroup.add(flyDeck, flySeat);
      }
    } else {
      // Speedboat dual bucket cockpit seats
      [-0.45, 0.45].forEach((sx) => {
        const seat = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.55, 0.48, 0.58)), cushionMat);
        seat.position.set(sx, hullH + 0.08, -0.75);
        bodyGroup.add(seat);
      });
    }

    // Chrome bow rails
    [-hw * 0.62, hw * 0.62].forEach((rx) => {
      const rail = new THREE.Mesh(
        trackG(new THREE.CylinderGeometry(0.03, 0.03, spec.length * 0.42, 6).rotateX(Math.PI / 2)),
        mats.chrome,
      );
      rail.position.set(rx, hullH + 0.14, hl * 0.38);
      bodyGroup.add(rail);
    });

    // Twin Outboard Motors + Spinning Propellers (stored in wheels array)
    const propWheels: THREE.Group[] = [];
    const propHubGeo = trackG(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 8).rotateX(Math.PI / 2));
    const propBladeGeo = trackG(new THREE.BoxGeometry(0.38, 0.08, 0.03));
    [-0.55, 0.55].forEach((mx) => {
      const motor = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.36, 0.72, 0.48)), mats.darkTrim);
      motor.position.set(mx, hullH * 0.62, -hl - 0.14);
      bodyGroup.add(motor);

      const propGroup = new THREE.Group();
      propGroup.position.set(mx, 0.12, -hl - 0.36);
      const hub = new THREE.Mesh(propHubGeo, mats.chrome);
      const b1 = new THREE.Mesh(propBladeGeo, mats.chrome);
      const b2 = new THREE.Mesh(propBladeGeo, mats.chrome);
      b2.rotation.z = Math.PI / 2;
      propGroup.add(hub, b1, b2);
      bodyGroup.add(propGroup);
      propWheels.push(propGroup);
    });

    // Bow Spotlight / Headlight & Stern Light
    const headlightMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xfff1d4),
        emissiveIntensity: 0.7,
        roughness: 0.1,
      }),
    );
    const bowLight = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 0.14, 0.12)), headlightMat);
    bowLight.position.set(0, hullH * 0.92, hl - 0.22);
    bodyGroup.add(bowLight);

    const taillightMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xcc1414,
        emissive: new THREE.Color(0xff1e1e),
        emissiveIntensity: 0.55,
      }),
    );
    const sternLight = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.36, 0.12, 0.08)), taillightMat);
    sternLight.position.set(0, hullH + 0.18, -hl + 0.06);
    bodyGroup.add(sternLight);

    let sirenRedMat: THREE.MeshStandardMaterial | undefined;
    let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
    if (kind === 'patrolboat') {
      sirenRedMat = trackM(
        new THREE.MeshStandardMaterial({
          color: 0xff2222,
          emissive: new THREE.Color(0xff1a1a),
          emissiveIntensity: 0.2,
        }),
      );
      sirenBlueMat = trackM(
        new THREE.MeshStandardMaterial({
          color: 0x2277ff,
          emissive: new THREE.Color(0x1a88ff),
          emissiveIntensity: 0.2,
        }),
      );
      const barBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.18, 0.09, 0.26)), mats.darkTrim);
      barBase.position.set(0, hullH + 0.92, -0.35);
      const barRed = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.48, 0.12, 0.24)), sirenRedMat);
      barRed.position.set(-0.34, hullH + 0.94, -0.35);
      const barBlue = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.48, 0.12, 0.24)), sirenBlueMat);
      barBlue.position.set(0.34, hullH + 0.94, -0.35);
      bodyGroup.add(barBase, barRed, barBlue);
    }

    const dummyPivot = new THREE.Group();
    const dummyPivot2 = new THREE.Group();
    return {
      id,
      spec,
      group,
      bodyGroup,
      frontLeftPivot: dummyPivot,
      frontRightPivot: dummyPivot2,
      wheels: propWheels,
      headlightMat,
      taillightMat,
      sirenRedMat,
      sirenBlueMat,
      sirenActive: false,
      x: 0,
      y: -0.65,
      z: 0,
      vy: 0,
      vx: 0,
      vz: 0,
      yaw: 0,
      steerAngle: 0,
      hp: 100,
      destroyed: false,
      isPlayer: false,
      isOwnedByPlayer: false,
      isMissionTarget: false,
      hasDriver: false,
      isTraffic: false,
      isPolice: kind === 'patrolboat',
      copDeployed: false,
      aiAxis: 'z',
      aiDir: 1,
      aiSpeed: 12,
      aiWaitTimer: 0,
      dispose() {
        geos.forEach((g) => g.dispose());
        localMats.forEach((m) => m.dispose());
      },
    };
  }

  // Contact shadow
  const shadowPlane = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(spec.width * 1.42, spec.length * 1.24).rotateX(-Math.PI / 2)),
    mats.contactShadow,
  );
  shadowPlane.position.y = 0.028;
  group.add(shadowPlane);

  const paintMat =
    kind === 'police'
      ? mats.createCarPaint(0x13161b)
      : kind === 'taxi'
        ? mats.createCarPaint(0xdca018)
        : mats.createCarPaint(paintHex);
  localMats.push(paintMat);

  // 1. Sculpted Lower Body Shell
  const lowerW = spec.width - 0.14;
  const lowerGeo = trackG(
    new THREE.ExtrudeGeometry(buildLowerBodyProfile(spec), {
      depth: lowerW,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.06,
      bevelSegments: 2,
    }),
  );
  lowerGeo.translate(0, 0, -lowerW / 2);
  lowerGeo.rotateY(-Math.PI / 2);
  const lowerMesh = new THREE.Mesh(lowerGeo, paintMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  bodyGroup.add(lowerMesh);

  // 2. Sculpted Sloped Glass Cabin Greenhouse
  const cabinW = spec.width * 0.78;
  const cabinGeo = trackG(
    new THREE.ExtrudeGeometry(buildCabinProfile(spec), {
      depth: cabinW,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  cabinGeo.translate(0, 0, -cabinW / 2);
  cabinGeo.rotateY(-Math.PI / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, mats.carGlass);
  cabinMesh.castShadow = true;
  bodyGroup.add(cabinMesh);

  // Painted Roof Panel Cap over greenhouse
  const roofLen = spec.kind === 'suv' ? spec.length * 0.44 : spec.length * 0.28;
  const roofCap = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(cabinW * 0.94, 0.07, roofLen)),
    kind === 'police' ? trackM(mats.createCarPaint(0xeef2f6)) : paintMat,
  );
  roofCap.position.set(
    0,
    spec.height + 0.01,
    spec.kind === 'sports' || spec.kind === 'supercar' ? -0.25 : -0.18,
  );
  bodyGroup.add(roofCap);

  // Police white doors
  if (kind === 'police') {
    const whiteMat = trackM(mats.createCarPaint(0xedf2f7));
    const doorPanel = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(spec.width + 0.02, 0.52, spec.length * 0.4)),
      whiteMat,
    );
    doorPanel.position.set(0, spec.wheelRadius + 0.24, -0.05);
    bodyGroup.add(doorPanel);
  }

  // Dark Recessed Wheel Arch Liners & Side Skirts
  const archGeo = trackG(
    new THREE.CylinderGeometry(spec.wheelRadius + 0.09, spec.wheelRadius + 0.09, 0.36, 14).rotateZ(
      Math.PI / 2,
    ),
  );
  const trackHalfW = spec.width * 0.5 - 0.14;
  [
    [-trackHalfW + 0.05, spec.wheelBase],
    [trackHalfW - 0.05, spec.wheelBase],
    [-trackHalfW + 0.05, -spec.wheelBase],
    [trackHalfW - 0.05, -spec.wheelBase],
  ].forEach(([ax, az]) => {
    const liner = new THREE.Mesh(archGeo, mats.darkTrim);
    liner.position.set(ax, spec.wheelRadius + 0.02, az);
    bodyGroup.add(liner);
  });

  const chassis = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(spec.width * 0.9, 0.14, spec.length * 0.92)),
    mats.darkTrim,
  );
  chassis.position.set(0, spec.wheelRadius * 0.58, 0);
  bodyGroup.add(chassis);

  // Front Grille, Lower Air Intake & Bumpers
  const grille = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(spec.width * 0.52, 0.18, 0.1)),
    mats.darkTrim,
  );
  grille.position.set(0, spec.wheelRadius + 0.12, spec.length * 0.5 + 0.04);
  bodyGroup.add(grille);

  const grilleFrame = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(spec.width * 0.56, 0.03, 0.11)),
    mats.chrome,
  );
  grilleFrame.position.set(0, spec.wheelRadius + 0.22, spec.length * 0.5 + 0.04);
  bodyGroup.add(grilleFrame);

  const frontBumper = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(spec.width * 0.96, 0.14, 0.14)),
    mats.darkTrim,
  );
  frontBumper.position.set(0, spec.wheelRadius * 0.74, spec.length * 0.5 + 0.04);
  bodyGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(spec.width * 0.96, 0.16, 0.14)),
    mats.darkTrim,
  );
  rearBumper.position.set(0, spec.wheelRadius * 0.78, -spec.length * 0.5 - 0.04);
  bodyGroup.add(rearBumper);

  // License Plate (Rear)
  const plateMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xebeff5, roughness: 0.4 }),
  );
  const plate = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 0.16, 0.04)), plateMat);
  plate.position.set(0, spec.wheelRadius + 0.08, -spec.length * 0.5 - 0.05);
  bodyGroup.add(plate);

  // Dual Chrome Exhausts
  const exGeo = trackG(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10).rotateX(Math.PI / 2));
  [-0.54, 0.54].forEach((ex) => {
    const tip = new THREE.Mesh(exGeo, mats.chrome);
    tip.position.set(ex, spec.wheelRadius * 0.62, -spec.length * 0.5 - 0.09);
    bodyGroup.add(tip);
  });

  // Side Mirrors
  const mirrorGeo = trackG(new THREE.BoxGeometry(0.18, 0.1, 0.12));
  [-1, 1].forEach((side) => {
    const m = new THREE.Mesh(mirrorGeo, paintMat);
    m.position.set(side * (spec.width * 0.48 + 0.05), spec.wheelRadius + 0.52, 0.56);
    bodyGroup.add(m);
  });

  // Headlights & Taillights
  const headlightMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff1d4),
      emissiveIntensity: 0.5,
      roughness: 0.1,
    }),
  );
  const hlGeo = trackG(new THREE.BoxGeometry(0.32, 0.12, 0.08));
  [-spec.width * 0.34, spec.width * 0.34].forEach((hx) => {
    const hl = new THREE.Mesh(hlGeo, headlightMat);
    hl.position.set(hx, spec.wheelRadius + 0.18, spec.length * 0.5 + 0.04);
    bodyGroup.add(hl);
  });

  const taillightMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xcc1414,
      emissive: new THREE.Color(0xff1e1e),
      emissiveIntensity: 0.45,
      roughness: 0.15,
    }),
  );
  const tlGeo = trackG(new THREE.BoxGeometry(0.42, 0.12, 0.08));
  [-spec.width * 0.33, spec.width * 0.33].forEach((tx) => {
    const tl = new THREE.Mesh(tlGeo, taillightMat);
    tl.position.set(tx, spec.wheelRadius + 0.28, -spec.length * 0.5 - 0.04);
    bodyGroup.add(tl);
  });

  // Archetype Accents
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;

  if (kind === 'sports' || kind === 'supercar' || kind === 'coupe' || kind === 'sedan') {
    const wingY = kind === 'supercar' ? spec.wheelRadius + 0.65 : spec.wheelRadius + 0.68;
    const wing = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(spec.width * 0.88, 0.05, 0.24)),
      mats.darkTrim,
    );
    wing.position.set(0, wingY, -spec.length * 0.46);
    bodyGroup.add(wing);
    [-0.55, 0.55].forEach((sx) => {
      const strut = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.06, 0.18, 0.14)), mats.darkTrim);
      strut.position.set(sx, wingY - 0.1, -spec.length * 0.46);
      bodyGroup.add(strut);
    });
    if (kind === 'supercar') {
      const diffuser = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(spec.width * 0.72, 0.12, 0.22)),
        mats.darkTrim,
      );
      diffuser.position.set(0, spec.wheelRadius * 0.62, -spec.length * 0.5 - 0.05);
      bodyGroup.add(diffuser);
    }
  } else if (kind === 'muscle') {
    const scoop = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.52, 0.12, 0.68)), mats.darkTrim);
    scoop.position.set(0, spec.wheelRadius + 0.58, 1.05);
    bodyGroup.add(scoop);
  } else if (kind === 'police') {
    sirenRedMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xff2222,
        emissive: new THREE.Color(0xff1a1a),
        emissiveIntensity: 0.2,
      }),
    );
    sirenBlueMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0x2277ff,
        emissive: new THREE.Color(0x1a88ff),
        emissiveIntensity: 0.2,
      }),
    );
    const barBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.18, 0.09, 0.26)), mats.darkTrim);
    barBase.position.set(0, spec.height + 0.08, -0.15);
    const barRed = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.48, 0.11, 0.24)), sirenRedMat);
    barRed.position.set(-0.34, spec.height + 0.09, -0.15);
    const barBlue = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.48, 0.11, 0.24)), sirenBlueMat);
    barBlue.position.set(0.34, spec.height + 0.09, -0.15);
    bodyGroup.add(barBase, barRed, barBlue);
  } else if (kind === 'taxi') {
    const signMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xffe066,
        emissive: new THREE.Color(0xffc933),
        emissiveIntensity: 0.7,
      }),
    );
    const taxiSign = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.56, 0.16, 0.24)), signMat);
    taxiSign.position.set(0, spec.height + 0.1, -0.12);
    bodyGroup.add(taxiSign);
  }

  // 4 Detailed 3D Multi-Spoke Wheel Assemblies + Brake Rotors & Calipers
  const tireGeo = trackG(
    new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.28, 22).rotateZ(Math.PI / 2),
  );
  const rimBarrelGeo = trackG(
    new THREE.TorusGeometry(spec.wheelRadius * 0.62, 0.032, 8, 18).rotateY(Math.PI / 2),
  );
  const spokeGeo = trackG(new THREE.BoxGeometry(0.04, spec.wheelRadius * 1.15, 0.055));
  const rotorGeo = trackG(
    new THREE.CylinderGeometry(spec.wheelRadius * 0.52, spec.wheelRadius * 0.52, 0.06, 16).rotateZ(
      Math.PI / 2,
    ),
  );
  const hubGeo = trackG(
    new THREE.CylinderGeometry(spec.wheelRadius * 0.18, spec.wheelRadius * 0.18, 0.3, 10).rotateZ(
      Math.PI / 2,
    ),
  );

  const makeWheel = (side: -1 | 1): THREE.Group => {
    const w = new THREE.Group();
    const tireM = new THREE.Mesh(tireGeo, mats.tire);
    tireM.castShadow = true;
    const rotorM = new THREE.Mesh(rotorGeo, mats.brakeDisc);
    const rimOuter = new THREE.Mesh(rimBarrelGeo, mats.alloyRim);
    rimOuter.position.x = side * 0.12;
    const hubM = new THREE.Mesh(hubGeo, mats.darkTrim);

    w.add(tireM, rotorM, rimOuter, hubM);

    // 5-Spoke Alloy Star
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, mats.alloyRim);
      spoke.position.x = side * 0.115;
      spoke.rotation.x = (s / 5) * Math.PI;
      w.add(spoke);
    }
    return w;
  };

  const wheelSideX = spec.width * 0.5 - 0.08;
  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-wheelSideX, spec.wheelRadius, spec.wheelBase);
  const flWheel = makeWheel(-1);
  frontLeftPivot.add(flWheel);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(wheelSideX, spec.wheelRadius, spec.wheelBase);
  const frWheel = makeWheel(1);
  frontRightPivot.add(frWheel);

  const rlWheel = makeWheel(-1);
  rlWheel.position.set(-wheelSideX, spec.wheelRadius, -spec.wheelBase);

  const rrWheel = makeWheel(1);
  rrWheel.position.set(wheelSideX, spec.wheelRadius, -spec.wheelBase);

  group.add(frontLeftPivot, frontRightPivot, rlWheel, rrWheel);

  return {
    id,
    spec,
    group,
    bodyGroup,
    frontLeftPivot,
    frontRightPivot,
    wheels: [flWheel, frWheel, rlWheel, rrWheel],
    headlightMat,
    taillightMat,
    sirenRedMat,
    sirenBlueMat,
    sirenActive: false,
    x: 0,
    y: 0.02,
    z: 0,
    vy: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    steerAngle: 0,
    hp: 100,
    destroyed: false,
    isPlayer: false,
    isOwnedByPlayer: false,
    isMissionTarget: false,
    hasDriver: false,
    isTraffic: false,
    isPolice: kind === 'police',
    copDeployed: false,
    aiAxis: 'z',
    aiDir: 1,
    aiSpeed: 14,
    aiWaitTimer: 0,
    dispose() {
      geos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
    },
  };
}
