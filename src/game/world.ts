import * as THREE from 'three';
import type { MaterialLibrary } from './materials';
import type { BuildingFootprint, WorldBoxCollider } from './types';

export const ROAD_COORDS = [-240, -160, -80, 0, 80, 160, 240] as const;
export const ROAD_WIDTH = 16;
export const WORLD_MIN = -680;
export const WORLD_MAX = 680;
export const WATER_LEVEL = -0.65;

export interface OceanIsland {
  id: string;
  name: string;
  cx: number;
  cz: number;
  flatRadius: number;
  beachRadius: number;
}

export interface OceanPier {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
}

export const OCEAN_ISLANDS: OceanIsland[] = [
  {
    id: 'pelican_island',
    name: 'Pelican Lighthouse Island',
    cx: -495,
    cz: -80,
    flatRadius: 42,
    beachRadius: 62,
  },
  {
    id: 'smugglers_atoll',
    name: "Smuggler's Atoll",
    cx: -430,
    cz: 265,
    flatRadius: 34,
    beachRadius: 54,
  },
  {
    id: 'resort_island',
    name: 'Algonquin North Island',
    cx: 120,
    cz: -435,
    flatRadius: 38,
    beachRadius: 58,
  },
  {
    id: 'south_sandbar',
    name: 'South Channel Sandbar',
    cx: 390,
    cz: 295,
    flatRadius: 30,
    beachRadius: 50,
  },
];

export const OCEAN_PIERS: OceanPier[] = [
  // West Harbor Pier
  { minX: -344, maxX: -252, minZ: -7, maxZ: 7, y: 1.45 },
  // South Bay Marina Jetty
  { minX: -87, maxX: -73, minZ: 252, maxZ: 340, y: 1.45 },
  // East Hook Industrial Pier
  { minX: 252, maxX: 340, minZ: 73, maxZ: 87, y: 1.45 },
  // Pelican Lighthouse Island Dock
  { minX: -456, maxX: -414, minZ: -46, maxZ: -34, y: 1.25 },
  // Smuggler's Atoll Dock
  { minX: -398, maxX: -358, minZ: 259, maxZ: 271, y: 1.25 },
  // Algonquin North Island Yacht Pier
  { minX: 114, maxX: 126, minZ: -400, maxZ: -362, y: 1.25 },
  // South Channel Sandbar Dock
  { minX: 332, maxX: 364, minZ: 289, maxZ: 301, y: 1.25 },
];

export function getWaterHeight(x: number, z: number, timeSec: number): number {
  const py = -z;
  const w1 = Math.sin(x * 0.08 + timeSec * 1.3) * Math.cos(py * 0.06 + timeSec * 0.9);
  const w2 = Math.sin((x + py) * 0.14 - timeSec * 1.8) * 0.5;
  return WATER_LEVEL + (w1 + w2) * 0.32;
}

export interface TrafficLightNode {
  x: number;
  z: number;
  nsGreenMat: THREE.MeshStandardMaterial;
  nsRedMat: THREE.MeshStandardMaterial;
  ewGreenMat: THREE.MeshStandardMaterial;
  ewRedMat: THREE.MeshStandardMaterial;
}

export interface GunStoreNode {
  id: string;
  name: string;
  x: number;
  z: number;
}

export interface GasStationNode {
  id: string;
  name: string;
  registerX: number;
  registerZ: number;
  repairX: number;
  repairZ: number;
  cooldown: number;
  ringMesh: THREE.Mesh;
}

export interface DealershipNode {
  id: string;
  name: string;
  deskX: number;
  deskZ: number;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
}

export interface FuelPumpNode {
  id: number;
  x: number;
  z: number;
  hp: number;
  exploded: boolean;
  mesh: THREE.Group;
  respawnTimer: number;
}

export interface CityWorld {
  group: THREE.Group;
  colliders: WorldBoxCollider[];
  buildings: BuildingFootprint[];
  trafficLights: TrafficLightNode[];
  gunStores: GunStoreNode[];
  gasStations: GasStationNode[];
  dealerships: DealershipNode[];
  fuelPumps: FuelPumpNode[];
  chopperGroup: THREE.Group;
  chopperRotor: THREE.Mesh;
  lighthouseBeacon: THREE.Group;
  streetLampMat: THREE.MeshStandardMaterial;
  streetLights: THREE.PointLight[];
  getGroundHeight: (x: number, z: number, currentY?: number) => number;
  getTerrainHeight: (x: number, z: number) => number;
  isWaterAt: (x: number, z: number, currentY?: number) => boolean;
  getDistrictName: (x: number, z: number) => string;
  updateTrafficSignals: (timeSec: number) => 'ns' | 'ew';
  dispose: () => void;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 91.3458) * 47453.5453;
  return x - Math.floor(x);
}

export function buildCityWorld(mats: MaterialLibrary, isSoftwareGl: boolean): CityWorld {
  const group = new THREE.Group();
  const colliders: WorldBoxCollider[] = [];
  const buildings: BuildingFootprint[] = [];
  const gunStores: GunStoreNode[] = [];
  const gasStations: GasStationNode[] = [];
  const dealerships: DealershipNode[] = [];
  const fuelPumps: FuelPumpNode[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMaterials.push(m);
    return m;
  };

  // Mainland Island Base ([-252, +252] so surrounding water is completely unobstructed)
  const groundGeo = trackGeo(new THREE.PlaneGeometry(504, 504));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.95, metalness: 0.02 }),
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = -0.04;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Vast Navigable Ocean Plane extending out past all horizons
  const oceanGeo = trackGeo(
    new THREE.PlaneGeometry(3200, 3200, isSoftwareGl ? 48 : 96, isSoftwareGl ? 48 : 96),
  );
  const oceanMesh = new THREE.Mesh(oceanGeo, mats.ocean);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, WATER_LEVEL, 0);
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // Sloped Sandy Beaches wrapping all four coastlines of Mainland Vale Bay
  const buildCoastBeach = (
    x: number,
    z: number,
    w: number,
    d: number,
    rotY: number,
  ) => {
    const segGeo = trackGeo(new THREE.PlaneGeometry(w, d, 1, 1));
    segGeo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(segGeo, mats.sand);
    mesh.position.set(x, -1.04, z);
    mesh.rotation.y = rotY;
    mesh.rotation.x = 0.056;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  // North, South, East, West sloped shorelines (44m wide from 252 out to 296)
  buildCoastBeach(0, 273, 560, 44, 0);
  buildCoastBeach(0, -273, 560, 44, Math.PI);
  buildCoastBeach(273, 0, 560, 44, Math.PI / 2);
  buildCoastBeach(-273, 0, 560, 44, -Math.PI / 2);

  // Harbor & Island Wooden Piers
  const boardwalkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5e4632, roughness: 0.9, metalness: 0.02 }),
  );
  const pilingGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.35, 4.4, 8));

  for (const pier of OCEAN_PIERS) {
    const pw = pier.maxX - pier.minX;
    const pd = pier.maxZ - pier.minZ;
    const cx = (pier.minX + pier.maxX) * 0.5;
    const cz = (pier.minZ + pier.maxZ) * 0.5;

    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pw, 0.45, pd)), boardwalkMat);
    deck.position.set(cx, pier.y - 0.22, cz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Timber pilings along pier edges
    if (pw >= pd) {
      for (let px = pier.minX + 6; px <= pier.maxX - 4; px += 14) {
        [pier.minZ + 1, pier.maxZ - 1].forEach((pz) => {
          const p = new THREE.Mesh(pilingGeo, mats.darkTrim);
          p.position.set(px, pier.y - 1.9, pz);
          group.add(p);
        });
      }
    } else {
      for (let pz = pier.minZ + 6; pz <= pier.maxZ - 4; pz += 14) {
        [pier.minX + 1, pier.maxX - 1].forEach((px) => {
          const p = new THREE.Mesh(pilingGeo, mats.darkTrim);
          p.position.set(px, pier.y - 1.9, pz);
          group.add(p);
        });
      }
    }
  }

  // Iconic Liberty Suspension Bridge spanning West Channel to Pelican Lighthouse Island (z = -80)
  const bridgeGroup = new THREE.Group();
  const mainDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(135, 1.4, 16)),
    mats.steelBridge,
  );
  mainDeck.position.set(-347.5, 12.5, -80);
  mainDeck.castShadow = true;
  mainDeck.receiveShadow = true;
  bridgeGroup.add(mainDeck);

  // East & West bridge approach ramps
  const eastApproach = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36, 1.2, 16)),
    mats.steelBridge,
  );
  eastApproach.position.set(-264, 6.26, -80);
  eastApproach.rotation.z = -0.37;
  bridgeGroup.add(eastApproach);

  const westApproach = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36, 1.2, 16)),
    mats.steelBridge,
  );
  westApproach.position.set(-431, 6.26, -80);
  westApproach.rotation.z = 0.37;
  bridgeGroup.add(westApproach);

  [-305, -390].forEach((tx) => {
    [-7.6, 7.6].forEach((tz) => {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 48, 2.8)), mats.steelBridge);
      leg.position.set(tx, 21, -80 + tz);
      leg.castShadow = true;
      bridgeGroup.add(leg);
    });
    const crossTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 3.2, 18)), mats.steelBridge);
    crossTop.position.set(tx, 41, -80);
    const crossMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.6, 17.5)), mats.steelBridge);
    crossMid.position.set(tx, 28, -80);
    bridgeGroup.add(crossTop, crossMid);
  });

  [-7.6, 7.6].forEach((tz) => {
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-254, 6, -80 + tz),
      new THREE.Vector3(-305, 42, -80 + tz),
      new THREE.Vector3(-347.5, 18, -80 + tz),
      new THREE.Vector3(-390, 42, -80 + tz),
      new THREE.Vector3(-442, 6, -80 + tz),
    ]);
    const cableMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(cableCurve, 36, 0.28, 6, false)),
      mats.steelBridge,
    );
    bridgeGroup.add(cableMesh);
  });
  group.add(bridgeGroup);

  // Distant Mountain Range beyond the outer ocean horizon for visual depth
  const hillMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x263230, roughness: 0.96, metalness: 0.0 }),
  );
  const hillPositions: [number, number, number, number, number][] = [
    [680, -320, 320, 68, 280],
    [720, 280, 340, 76, 300],
    [-180, -760, 460, 64, 240],
    [320, -740, 380, 58, 240],
    [220, 760, 440, 62, 260],
  ];
  hillPositions.forEach(([hx, hz, hw, hh, hd], idx) => {
    const hGeo = trackGeo(new THREE.ConeGeometry(hw * 0.55, hh, 8));
    const hMesh = new THREE.Mesh(hGeo, hillMat);
    hMesh.position.set(hx, hh * 0.35 - 4, hz);
    hMesh.scale.set(1.2, 1, hd / hw);
    hMesh.rotation.y = idx * 0.7;
    group.add(hMesh);
  });

  // Ambient Police/News Helicopter patrolling Vale Bay
  const chopperGroup = new THREE.Group();
  const chopBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.6, 5.2)), mats.darkTrim);
  const chopGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 1.0, 2.0)), mats.carGlass);
  chopGlass.position.set(0, 0.2, 2.2);
  const chopTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.55, 4.6)), mats.darkTrim);
  chopTail.position.set(0, 0.2, -4.4);
  const chopRotor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 0.08, 0.35)), mats.chrome);
  chopRotor.position.set(0, 1.25, 0);
  const chopBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 8, 8)), mats.neonRed);
  chopBeacon.position.set(0, -0.85, 0);
  chopperGroup.add(chopBody, chopGlass, chopTail, chopRotor, chopBeacon);
  chopperGroup.position.set(0, 88, 0);
  group.add(chopperGroup);

  // Expanded 7x7 Road Network ([-240, -160, -80, 0, 80, 160, 240])
  const roadSegLen = 64;
  const nRoadGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, roadSegLen));
  nRoadGeo.rotateX(-Math.PI / 2);

  const eRoadGeoRotated = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, roadSegLen));
  eRoadGeoRotated.rotateX(-Math.PI / 2);
  eRoadGeoRotated.rotateY(Math.PI / 2);

  const intGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH));
  intGeo.rotateX(-Math.PI / 2);

  const blockCenters = [-200, -120, -40, 40, 120, 200];

  for (const rx of ROAD_COORDS) {
    for (const bz of blockCenters) {
      const seg = new THREE.Mesh(nRoadGeo, mats.roadStripe);
      seg.position.set(rx, 0.02, bz);
      seg.receiveShadow = true;
      group.add(seg);
    }
  }

  for (const rz of ROAD_COORDS) {
    for (const bx of blockCenters) {
      const seg = new THREE.Mesh(eRoadGeoRotated, mats.roadStripe);
      seg.position.set(bx, 0.02, rz);
      seg.receiveShadow = true;
      group.add(seg);
    }
  }

  for (const rx of ROAD_COORDS) {
    for (const rz of ROAD_COORDS) {
      const intMesh = new THREE.Mesh(intGeo, mats.intersection);
      intMesh.position.set(rx, 0.025, rz);
      intMesh.receiveShadow = true;
      group.add(intMesh);
    }
  }

  // City Blocks & Architecture Materials
  const sidewalkGeo = trackGeo(new THREE.BoxGeometry(64, 0.24, 64));
  const lotAsphaltGeo = trackGeo(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2));
  const roofTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x353940, roughness: 0.76, metalness: 0.32 }),
  );
  const stoneLedgeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x868178, roughness: 0.88, metalness: 0.05 }),
  );
  const woodBarrelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x614835, roughness: 0.9 }),
  );
  const acUnitMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x767d85, roughness: 0.55, metalness: 0.45 }),
  );
  const pumpRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.3 }),
  );
  const awningColors = [0x822424, 0x1b4560, 0x264e36, 0x3c2e24];

  const cityTreePositions: { x: number; y: number; z: number; scale: number; rot: number; isAutumn: boolean }[] = [];
  const lampPositions: { x: number; z: number; rotY: number }[] = [];
  const hydrantPositions: { x: number; z: number }[] = [];

  let billboardIdx = 0;

  const makeZoneMarker = (x: number, z: number, colorHex: number, radius = 2.0) => {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(radius - 0.25, radius, 26).rotateX(-Math.PI / 2)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: colorHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
        }),
      ),
    );
    ring.position.set(x, 0.16, z);
    group.add(ring);
    return ring;
  };

  const addWaterTower = (wx: number, wy: number, wz: number) => {
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 5));
    [
      [-0.75, -0.75],
      [0.75, -0.75],
      [-0.75, 0.75],
      [0.75, 0.75],
    ].forEach(([ox, oz]) => {
      const leg = new THREE.Mesh(legGeo, mats.darkTrim);
      leg.position.set(wx + ox, wy + 1.1, wz + oz);
      group.add(leg);
    });
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 2.4, 12)),
      woodBarrelMat,
    );
    barrel.position.set(wx, wy + 3.2, wz);
    barrel.castShadow = true;
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.3, 1.0, 12)), roofTrimMat);
    cap.position.set(wx, wy + 4.9, wz);
    group.add(barrel, cap);
  };

  const addBuilding = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    style: 'glass' | 'concrete' | 'brick' | 'warehouse',
    setback = false,
    addBillboard = false,
  ) => {
    const mat =
      style === 'glass'
        ? mats.glassTower
        : style === 'concrete'
          ? mats.concreteBuilding
          : style === 'brick'
            ? mats.brickBuilding
            : mats.warehouse;

    const baseH = style === 'warehouse' ? 0 : 4.2;
    if (baseH > 0) {
      const plinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.15, baseH, d + 0.15)),
        style === 'glass' ? roofTrimMat : stoneLedgeMat,
      );
      plinth.position.set(cx, 0.12 + baseH / 2, cz);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      group.add(plinth);

      const shopWinNS = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w * 0.78, 2.7, d + 0.24)),
        mats.storefrontGlass,
      );
      shopWinNS.position.set(cx, 1.75, cz);
      const shopWinEW = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.24, 2.7, d * 0.78)),
        mats.storefrontGlass,
      );
      shopWinEW.position.set(cx, 1.75, cz);
      group.add(shopWinNS, shopWinEW);

      const cornice = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.55, 0.45, d + 0.55)),
        stoneLedgeMat,
      );
      cornice.position.set(cx, 0.12 + baseH, cz);
      group.add(cornice);

      if (style === 'brick' || style === 'concrete') {
        const awMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: awningColors[Math.floor(Math.abs(cx + cz)) % awningColors.length],
            roughness: 0.82,
          }),
        );
        const awning = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(w * 0.65, 0.28, 1.9)),
          awMat,
        );
        awning.position.set(cx, 3.65, cz + d / 2 + 0.85);
        awning.rotation.x = 0.22;
        group.add(awning);
      }
    }

    const shaftH = Math.max(6, h - baseH);
    const shaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, shaftH, d)), mat);
    shaft.position.set(cx, 0.12 + baseH + shaftH / 2, cz);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    const cap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.55, 0.75, d + 0.55)),
      roofTrimMat,
    );
    cap.position.set(cx, 0.12 + h + 0.35, cz);
    cap.castShadow = true;
    group.add(cap);

    if (addBillboard && mats.billboards.length > 0) {
      const bMat = mats.billboards[billboardIdx % mats.billboards.length];
      billboardIdx++;
      const bbW = Math.min(w * 0.86, 15);
      const bbH = bbW * 0.5;
      const bb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bbW, bbH, 0.35)), bMat);
      bb.position.set(cx, 8.8, cz + d / 2 + 0.35);
      group.add(bb);
    }

    if (setback && h > 26) {
      const upperH = h * 0.44;
      const upper = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w * 0.66, upperH, d * 0.66)),
        mat,
      );
      upper.position.set(cx, 0.12 + h + upperH / 2, cz);
      upper.castShadow = true;
      upper.receiveShadow = true;
      group.add(upper);

      const crownH = 5.5;
      const crown = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w * 0.38, crownH, d * 0.38)),
        stoneLedgeMat,
      );
      crown.position.set(cx, 0.12 + h + upperH + crownH / 2, cz);
      group.add(crown);

      const spire = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.42, 11, 8)),
        mats.chrome,
      );
      spire.position.set(cx, 0.12 + h + upperH + crownH + 5.5, cz);
      group.add(spire);
    } else if (style === 'brick' || style === 'concrete') {
      addWaterTower(cx - w * 0.2, 0.12 + h + 0.7, cz - d * 0.18);
      const hvac = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(Math.min(3.6, w * 0.22), 1.3, Math.min(3.2, d * 0.22))),
        acUnitMat,
      );
      hvac.position.set(cx + w * 0.18, 0.12 + h + 1.3, cz + d * 0.14);
      group.add(hvac);
    }

    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      height: h,
      kind: 'building',
    });
    buildings.push({ x: cx, z: cz, w, d, h });
  };

  // Builder: 3D Gun Store (Liberty Arms)
  const buildGunStoreBlock = (
    id: string,
    name: string,
    bx: number,
    bz: number,
    enterSide: 'west' | 'east',
  ) => {
    const storeX = bx;
    const storeZ = bz - 14;
    const w = 30;
    const d = 18;
    const h = 7.4;

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mats.concreteBuilding);
    body.position.set(storeX, 0.12 + h / 2, storeZ);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.8, 0.65, d + 0.8)), roofTrimMat);
    roof.position.set(storeX, 0.12 + h + 0.32, storeZ);
    group.add(roof);

    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 1.0, 0.28, d + 1.0)),
      mats.neonRed,
    );
    strip.position.set(storeX, 0.12 + h - 0.1, storeZ);
    group.add(strip);

    const sign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(15, 4.2, 0.4)),
      mats.gunStoreSign,
    );
    sign.position.set(storeX, 5.8, storeZ + d / 2 + 0.25);
    group.add(sign);

    const sideSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.4, 3.8, 12)),
      mats.gunStoreSign,
    );
    sideSign.position.set(
      enterSide === 'west' ? storeX - w / 2 - 0.25 : storeX + w / 2 + 0.25,
      5.8,
      storeZ,
    );
    group.add(sideSign);

    colliders.push({
      minX: storeX - w / 2,
      maxX: storeX + w / 2,
      minZ: storeZ - d / 2,
      maxZ: storeZ + d / 2,
      height: h,
      kind: 'building',
    });
    buildings.push({ x: storeX, z: storeZ, w, d, h });

    const entX = enterSide === 'west' ? storeX - w / 2 - 4.2 : storeX + w / 2 + 4.2;
    const entZ = storeZ;
    makeZoneMarker(entX, entZ, 0xef4444, 2.2);
    gunStores.push({ id, name, x: entX, z: entZ });

    addBuilding(bx - 12, bz + 15, 22, 22, 16, 'brick');
    addBuilding(bx + 14, bz + 15, 22, 22, 19, 'concrete');
  };

  // Builder: 3D Gas Station (Globe Oil 24/7 + Pay 'n' Spray + Explodable Fuel Pumps)
  const buildGasStationBlock = (id: string, name: string, bx: number, bz: number) => {
    const lot = new THREE.Mesh(lotAsphaltGeo, mats.asphalt);
    lot.position.set(bx, 0.14, bz);
    lot.receiveShadow = true;
    group.add(lot);

    const canopyX = bx - 5;
    const canopyZ = bz - 4;
    const canopyW = 24;
    const canopyD = 14;
    const canopyRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(canopyW, 0.9, canopyD)),
      roofTrimMat,
    );
    canopyRoof.position.set(canopyX, 5.4, canopyZ);
    canopyRoof.castShadow = true;
    group.add(canopyRoof);

    const canopyTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(canopyW + 0.3, 0.28, canopyD + 0.3)),
      mats.neonAmber,
    );
    canopyTrim.position.set(canopyX, 5.1, canopyZ);
    group.add(canopyTrim);

    const canopySign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(11, 2.8, 0.35)),
      mats.gasStationSign,
    );
    canopySign.position.set(canopyX, 6.9, canopyZ + canopyD / 2 - 0.1);
    group.add(canopySign);

    const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 5.1, 10));
    [
      [canopyX - 9.5, canopyZ - 5],
      [canopyX + 9.5, canopyZ - 5],
      [canopyX - 9.5, canopyZ + 5],
      [canopyX + 9.5, canopyZ + 5],
    ].forEach(([px, pz]) => {
      const pil = new THREE.Mesh(pillarGeo, mats.chrome);
      pil.position.set(px, 2.65, pz);
      pil.castShadow = true;
      group.add(pil);
    });

    [-11, -3, 5].forEach((ox) => {
      const px = bx + ox;
      const pz = canopyZ;
      const pumpGrp = new THREE.Group();
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.3, 2.4)), stoneLedgeMat);
      base.position.y = 0.25;
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 1.9, 0.75)), pumpRedMat);
      body.position.y = 1.25;
      body.castShadow = true;
      const screen = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.6, 0.55, 0.8)),
        mats.storefrontGlass,
      );
      screen.position.y = 1.55;
      const nozzle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.22, 0.4)), mats.darkTrim);
      nozzle.position.y = 2.15;
      pumpGrp.add(base, body, screen, nozzle);
      pumpGrp.position.set(px, 0.12, pz);
      group.add(pumpGrp);

      fuelPumps.push({
        id: fuelPumps.length + 1,
        x: px,
        z: pz,
        hp: 40,
        exploded: false,
        mesh: pumpGrp,
        respawnTimer: 0,
      });
    });

    const shopX = bx + 18;
    const shopZ = bz - 16;
    const shopW = 18;
    const shopD = 14;
    const shopH = 5.4;
    const shopBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(shopW, shopH, shopD)),
      mats.concreteBuilding,
    );
    shopBody.position.set(shopX, 0.12 + shopH / 2, shopZ);
    shopBody.castShadow = true;
    shopBody.receiveShadow = true;
    const shopGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(shopW * 0.75, 2.8, 0.25)),
      mats.storefrontGlass,
    );
    shopGlass.position.set(shopX, 1.8, shopZ + shopD / 2 + 0.08);
    const shopSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(10, 2.4, 0.3)),
      mats.gasStationSign,
    );
    shopSign.position.set(shopX, shopH + 1.1, shopZ + shopD / 2 + 0.1);
    group.add(shopBody, shopGlass, shopSign);

    colliders.push({
      minX: shopX - shopW / 2,
      maxX: shopX + shopW / 2,
      minZ: shopZ - shopD / 2,
      maxZ: shopZ + shopD / 2,
      height: shopH,
      kind: 'building',
    });
    buildings.push({ x: shopX, z: shopZ, w: shopW, d: shopD, h: shopH });

    const regX = shopX;
    const regZ = shopZ + shopD / 2 + 3.2;
    const ringMesh = makeZoneMarker(regX, regZ, 0xf97316, 2.1);

    const bayX = bx + 16;
    const bayZ = bz + 16;
    const bayBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12, 4.6, 0.8)),
      mats.concreteBuilding,
    );
    bayBack.position.set(bayX, 2.4, bayZ + 6.6);
    const baySide1 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.8, 4.6, 13)),
      mats.concreteBuilding,
    );
    baySide1.position.set(bayX - 5.6, 2.4, bayZ);
    const baySide2 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.8, 4.6, 13)),
      mats.concreteBuilding,
    );
    baySide2.position.set(bayX + 5.6, 2.4, bayZ);
    const bayRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.6, 0.7, 14)), roofTrimMat);
    bayRoof.position.set(bayX, 4.9, bayZ);
    const baySign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 2.2, 0.35)), mats.garageBaySign);
    baySign.position.set(bayX, 5.9, bayZ - 7.1);
    group.add(bayBack, baySide1, baySide2, bayRoof, baySign);

    const repairX = bayX;
    const repairZ = bayZ - 2.5;
    makeZoneMarker(repairX, repairZ, 0x10b981, 3.2);

    gasStations.push({
      id,
      name,
      registerX: regX,
      registerZ: regZ,
      repairX,
      repairZ,
      cooldown: 0,
      ringMesh,
    });
  };

  // Builder: 3D Luxury Car & Marine Dealership
  const buildDealershipBlock = (id: string, name: string, bx: number, bz: number) => {
    const lot = new THREE.Mesh(lotAsphaltGeo, mats.asphalt);
    lot.position.set(bx, 0.14, bz);
    lot.receiveShadow = true;
    group.add(lot);

    const showX = bx;
    const showZ = bz - 16;
    const showW = 36;
    const showD = 16;
    const showH = 7.6;

    const showBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(showW, showH, showD)),
      mats.glassTower,
    );
    showBody.position.set(showX, 0.12 + showH / 2, showZ);
    showBody.castShadow = true;
    showBody.receiveShadow = true;

    const showRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(showW + 1, 0.7, showD + 1)),
      roofTrimMat,
    );
    showRoof.position.set(showX, 0.12 + showH + 0.35, showZ);

    const showTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(showW + 0.8, 0.25, showD + 0.8)),
      mats.neonCyan,
    );
    showTrim.position.set(showX, showH - 0.4, showZ);

    const showSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(16, 4.4, 0.45)),
      mats.dealershipSign,
    );
    showSign.position.set(showX, showH + 2.6, showZ + showD / 2 + 0.3);

    group.add(showBody, showRoof, showTrim, showSign);

    colliders.push({
      minX: showX - showW / 2,
      maxX: showX + showW / 2,
      minZ: showZ - showD / 2,
      maxZ: showZ + showD / 2,
      height: showH,
      kind: 'building',
    });
    buildings.push({ x: showX, z: showZ, w: showW, d: showD, h: showH });

    [-16, 16].forEach((ox) => {
      const plinth = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(4.2, 4.5, 0.36, 20)),
        roofTrimMat,
      );
      plinth.position.set(bx + ox, 0.28, bz + 8);
      group.add(plinth);
    });

    const deskX = bx;
    const deskZ = bz - 3;
    makeZoneMarker(deskX, deskZ, 0x38bdf8, 2.4);

    const spawnX = bx;
    const spawnZ = bz + 17;
    makeZoneMarker(spawnX, spawnZ, 0x0ea5e9, 3.0);

    dealerships.push({
      id,
      name,
      deskX,
      deskZ,
      spawnX,
      spawnZ,
      spawnYaw: Math.PI,
    });
  };

  for (let bxIdx = 0; bxIdx < blockCenters.length; bxIdx++) {
    for (let bzIdx = 0; bzIdx < blockCenters.length; bzIdx++) {
      const bx = blockCenters[bxIdx];
      const bz = blockCenters[bzIdx];
      const seed = bxIdx * 17 + bzIdx * 31 + 7;

      const sw = new THREE.Mesh(sidewalkGeo, mats.sidewalk);
      sw.position.set(bx, 0.0, bz);
      sw.receiveShadow = true;
      group.add(sw);

      lampPositions.push(
        { x: bx - 30.2, z: bz - 22, rotY: Math.PI / 2 },
        { x: bx + 30.2, z: bz + 22, rotY: -Math.PI / 2 },
      );
      hydrantPositions.push({ x: bx - 29.8, z: bz + 26 });

      // Gun Stores
      if (bx === -120 && bz === 40) {
        buildGunStoreBlock('gun_west', 'Liberty Arms — West Side', bx, bz, 'west');
        continue;
      }
      if (bx === 120 && bz === 40) {
        buildGunStoreBlock('gun_east', 'Liberty Arms — East Midtown', bx, bz, 'west');
        continue;
      }
      if (bx === 200 && bz === 120) {
        buildGunStoreBlock('gun_marina', 'Liberty Arms — South Docks', bx, bz, 'west');
        continue;
      }

      // Gas Stations
      if (bx === -120 && bz === -40) {
        buildGasStationBlock('gas_west', 'Globe Oil — Suffolk West', bx, bz);
        continue;
      }
      if (bx === 120 && bz === -40) {
        buildGasStationBlock('gas_midtown', 'Globe Oil — Midtown North', bx, bz);
        continue;
      }
      if (bx === -40 && bz === 120) {
        buildGasStationBlock('gas_south', 'Globe Oil — South Avenue', bx, bz);
        continue;
      }
      if (bx === -200 && bz === -120) {
        buildGasStationBlock('gas_coast', 'Globe Oil — West Harbor', bx, bz);
        continue;
      }

      // Car & Marine Dealerships
      if (bx === -40 && bz === 40) {
        buildDealershipBlock('dealer_star', 'Auto Exotics — Star Junction', bx, bz);
        continue;
      }
      if (bx === 40 && bz === -120) {
        buildDealershipBlock('dealer_algonquin', 'Liberty Motors — Algonquin', bx, bz);
        continue;
      }
      if (bx === -200 && bz === 200) {
        buildDealershipBlock('dealer_marina', 'Bayshore Marina & Exotics', bx, bz);
        continue;
      }

      // Middle Park Plaza at (40, 40)
      if (bx === 40 && bz === 40) {
        const parkGrass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(56, 0.06, 56)),
          mats.grass,
        );
        parkGrass.position.set(bx, 0.14, bz);
        parkGrass.receiveShadow = true;
        group.add(parkGrass);

        const plaza = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(11, 11.5, 0.25, 24)),
          mats.sidewalk,
        );
        plaza.position.set(bx, 0.22, bz);
        plaza.receiveShadow = true;
        group.add(plaza);

        const basin = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(5.2, 5.6, 0.9, 20)),
          roofTrimMat,
        );
        basin.position.set(bx, 0.75, bz);
        basin.castShadow = true;
        group.add(basin);

        const waterDisk = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(4.6, 4.6, 0.15, 20)),
          mats.ocean,
        );
        waterDisk.position.set(bx, 1.15, bz);
        group.add(waterDisk);

        const spire = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.5, 1.1, 4.2, 12)),
          mats.chrome,
        );
        spire.position.set(bx, 2.8, bz);
        spire.castShadow = true;
        group.add(spire);

        colliders.push({
          minX: bx - 5.6,
          maxX: bx + 5.6,
          minZ: bz - 5.6,
          maxZ: bz + 5.6,
          height: 5,
          kind: 'prop',
        });

        [
          [-21, -21],
          [21, -21],
          [-21, 21],
          [21, 21],
          [-21, 0],
          [21, 0],
          [0, -21],
          [0, 21],
        ].forEach(([ox, oz], pIdx) => {
          cityTreePositions.push({
            x: bx + ox,
            y: 0.12,
            z: bz + oz,
            scale: 1.0 + seededRand(pIdx + 90) * 0.35,
            rot: pIdx * 1.1,
            isAutumn: pIdx % 3 === 0,
          });
        });
        continue;
      }

      // Industrial Docks & Stunt Yard at southern corners
      if ((bz === 120 || bz === 200) && (bx === -120 || bx === 120 || bx === 200)) {
        addBuilding(bx - 12, bz - 12, 26, 22, 12, 'warehouse');

        const containerColors = [0x8c2e25, 0x204d6b, 0x2b5d3f, 0x9e661e];
        for (let c = 0; c < 3; c++) {
          const cMat = trackMat(
            new THREE.MeshStandardMaterial({
              color: containerColors[(c + bxIdx) % containerColors.length],
              roughness: 0.6,
              metalness: 0.38,
            }),
          );
          const cx = bx + 14;
          const cz = bz - 16 + c * 9.5;
          const cont = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 4.2, 4.4)), cMat);
          cont.position.set(cx, 2.22, cz);
          cont.castShadow = true;
          cont.receiveShadow = true;
          group.add(cont);
          colliders.push({
            minX: cx - 7,
            maxX: cx + 7,
            minZ: cz - 2.2,
            maxZ: cz + 2.2,
            height: 4.2,
            kind: 'prop',
          });
        }

        if (bz === 120) {
          const ramp = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(9, 0.5, 16)),
            trackMat(new THREE.MeshStandardMaterial({ color: 0xc98a20, roughness: 0.62, metalness: 0.25 })),
          );
          ramp.position.set(bx - 12, 1.55, bz + 16);
          ramp.rotation.x = -0.22;
          ramp.castShadow = true;
          ramp.receiveShadow = true;
          group.add(ramp);
          colliders.push({
            minX: bx - 16.5,
            maxX: bx - 7.5,
            minZ: bz + 8,
            maxZ: bz + 24,
            height: 3.4,
            kind: 'ramp',
            rampDir: 'n',
          });
        }
        continue;
      }

      // Algonquin / Downtown Skyscrapers
      const isDowntown =
        (bx === -40 || bx === 40 || bx === 120) &&
        (bz === -200 || bz === -120 || bz === -40);
      if (isDowntown) {
        const subOffsets: [number, number, number, number][] = [
          [-14, -14, 22, 22],
          [14, -14, 22, 22],
          [-14, 14, 22, 22],
          [14, 14, 22, 22],
        ];
        subOffsets.forEach(([ox, oz, w, d], sIdx) => {
          const h = 30 + seededRand(seed + sIdx * 7) * 52;
          const style = sIdx % 2 === 0 ? 'glass' : 'concrete';
          const wantBillboard = sIdx === 3 && (bx === -40 || bx === 40) && bz === -40;
          addBuilding(bx + ox, bz + oz, w, d, h, style, h > 44, wantBillboard);
        });
      } else if (bx === -200 || bx === -120) {
        addBuilding(bx + 6, bz - 13, 34, 22, 17 + seededRand(seed) * 14, 'concrete');
        addBuilding(bx + 6, bz + 13, 32, 22, 14 + seededRand(seed + 3) * 12, 'brick');
        cityTreePositions.push(
          { x: bx - 24, y: 0.12, z: bz - 18, scale: 1.0, rot: seed, isAutumn: true },
          { x: bx - 24, y: 0.12, z: bz + 18, scale: 0.92, rot: seed + 1.5, isAutumn: false },
        );
      } else {
        const layout = [
          [-14, -14, 22, 22],
          [14, -13, 22, 24],
          [-13, 14, 24, 22],
          [14, 14, 20, 20],
        ];
        layout.forEach(([ox, oz, w, d], sIdx) => {
          const h = 13 + seededRand(seed + sIdx * 13) * 18;
          const style = sIdx === 0 ? 'brick' : sIdx === 1 ? 'concrete' : sIdx === 2 ? 'brick' : 'glass';
          addBuilding(bx + ox, bz + oz, w, d, h, style, false, sIdx === 2 && bx === 40 && bz === 120);
        });
      }
    }
  }

  // Coastal Palm / Avenue Trees along West & South Promenades
  for (let pz = -230; pz <= 230; pz += 28) {
    if (Math.abs(pz) < 18 || Math.abs(pz + 80) < 18) continue;
    cityTreePositions.push({
      x: -250,
      y: 0.12,
      z: pz,
      scale: 0.95 + seededRand(pz + 777) * 0.3,
      rot: pz * 0.4,
      isAutumn: Math.abs(pz) % 56 === 0,
    });
  }

  // Build 4 Offshore Ocean Islands
  const lighthouseBeacon = new THREE.Group();
  const lhRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 }));
  const lhWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }));

  for (const isl of OCEAN_ISLANDS) {
    // Sloped sandy island cone submerged beneath surf at outer edge
    const beachCone = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isl.flatRadius, isl.beachRadius, 2.5, 28)),
      mats.sand,
    );
    beachCone.position.set(isl.cx, -1.11, isl.cz);
    beachCone.receiveShadow = true;
    group.add(beachCone);

    const grassCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isl.flatRadius * 0.86, isl.flatRadius * 0.9, 0.12, 24)),
      mats.grass,
    );
    grassCap.position.set(isl.cx, 0.14, isl.cz);
    grassCap.receiveShadow = true;
    group.add(grassCap);

    // Coastal island trees around the perimeter
    for (let ti = 0; ti < 6; ti++) {
      const ang = (ti / 6) * Math.PI * 2 + 0.4;
      const dist = isl.flatRadius * 0.65;
      cityTreePositions.push({
        x: isl.cx + Math.cos(ang) * dist,
        y: 0.14,
        z: isl.cz + Math.sin(ang) * dist,
        scale: 1.05,
        rot: ang,
        isAutumn: false,
      });
    }

    if (isl.id === 'pelican_island') {
      // Striped Coastal Lighthouse + Beacon
      const lx = isl.cx - 14;
      const lz = isl.cz - 18;
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(3.2 - s * 0.3, 3.5 - s * 0.3, 5.2, 14)),
          s % 2 === 0 ? lhWhiteMat : lhRedMat,
        );
        seg.position.set(lx, 2.7 + s * 5.2, lz);
        seg.castShadow = true;
        group.add(seg);
      }
      const lanternRoom = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 2.8, 12)),
        mats.carGlass,
      );
      lanternRoom.position.set(lx, 27.6, lz);
      const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 2.2, 12)), lhRedMat);
      cap.position.set(lx, 30.0, lz);
      group.add(lanternRoom, cap);

      const beaconCore = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.9, 10, 10)),
        mats.neonAmber,
      );
      const beaconBeam = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(4.5, 22, 12, 1, true).rotateX(Math.PI / 2)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.16,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
      );
      beaconBeam.position.z = 11;
      lighthouseBeacon.add(beaconCore, beaconBeam);
      lighthouseBeacon.position.set(lx, 27.6, lz);
      group.add(lighthouseBeacon);

      colliders.push({
        minX: lx - 3.6,
        maxX: lx + 3.6,
        minZ: lz - 3.6,
        maxZ: lz + 3.6,
        height: 30,
        kind: 'building',
      });
      buildings.push({ x: lx, z: lz, w: 7.2, d: 7.2, h: 30 });
    } else if (isl.id === 'smugglers_atoll') {
      // Shipping Containers & Cargo Shed
      addBuilding(isl.cx - 8, isl.cz - 8, 16, 12, 8.5, 'warehouse');
      const cont = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(12, 4.0, 4.2)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x8c2e25, roughness: 0.6 })),
      );
      cont.position.set(isl.cx + 12, 2.1, isl.cz + 6);
      cont.castShadow = true;
      group.add(cont);
      colliders.push({
        minX: isl.cx + 6,
        maxX: isl.cx + 18,
        minZ: isl.cz + 3.9,
        maxZ: isl.cz + 8.1,
        height: 4,
        kind: 'prop',
      });
    } else if (isl.id === 'resort_island') {
      // Oceanfront Glass Resort Pavilion
      addBuilding(isl.cx, isl.cz + 4, 22, 14, 10.5, 'glass');
    } else if (isl.id === 'south_sandbar') {
      // Beach Stunt Jump Ramp
      const ramp = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8, 0.5, 14)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xc98a20, roughness: 0.62 })),
      );
      ramp.position.set(isl.cx, 1.4, isl.cz - 4);
      ramp.rotation.x = -0.22;
      ramp.castShadow = true;
      group.add(ramp);
      colliders.push({
        minX: isl.cx - 4,
        maxX: isl.cx + 4,
        minZ: isl.cz - 11,
        maxZ: isl.cz + 3,
        height: 3.1,
        kind: 'ramp',
        rampDir: 'n',
      });
    }
  }

  // Instanced Trees
  if (cityTreePositions.length > 0) {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.28, 3.6, 7));
    trunkGeo.translate(0, 1.8, 0);
    const trunkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x453529, roughness: 0.94 }),
    );
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, cityTreePositions.length);
    trunkInst.castShadow = true;

    const foliageGeo = trackGeo(new THREE.IcosahedronGeometry(2.1, 1));
    foliageGeo.translate(0, 4.6, 0);
    const foliageMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: false }),
    );
    const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, cityTreePositions.length);
    foliageInst.castShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    cityTreePositions.forEach((t, idx) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale * 1.12, t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      foliageInst.setMatrixAt(idx, dummy.matrix);

      if (t.isAutumn) {
        tint.setHSL(0.09 + seededRand(idx) * 0.05, 0.48, 0.32);
      } else {
        tint.setHSL(0.26 + (seededRand(idx) - 0.5) * 0.04, 0.35, 0.25 + seededRand(idx + 3) * 0.06);
      }
      foliageInst.setColorAt(idx, tint);
    });
    trunkInst.computeBoundingSphere();
    foliageInst.computeBoundingSphere();
    group.add(trunkInst, foliageInst);
  }

  // Instanced Fire Hydrants
  if (hydrantPositions.length > 0) {
    const hydGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 0.78, 8));
    hydGeo.translate(0, 0.39, 0);
    const hydMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xa61d1d, roughness: 0.45, metalness: 0.3 }),
    );
    const hydInst = new THREE.InstancedMesh(hydGeo, hydMat, hydrantPositions.length);
    const dummy = new THREE.Object3D();
    hydrantPositions.forEach((h, idx) => {
      dummy.position.set(h.x, 0.12, h.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      hydInst.setMatrixAt(idx, dummy.matrix);
    });
    hydInst.computeBoundingSphere();
    group.add(hydInst);
  }

  // Instanced Streetlights
  const streetLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffebc2,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
  );
  if (lampPositions.length > 0) {
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 6.4, 8));
    poleGeo.translate(0, 3.2, 0);
    const poleInst = new THREE.InstancedMesh(poleGeo, mats.darkTrim, lampPositions.length);
    poleInst.castShadow = !isSoftwareGl;

    const armGeo = trackGeo(new THREE.BoxGeometry(1.7, 0.1, 0.12));
    armGeo.translate(0.8, 6.25, 0);
    const armInst = new THREE.InstancedMesh(armGeo, mats.darkTrim, lampPositions.length);

    const bulbGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.16, 0.3));
    bulbGeo.translate(1.42, 6.16, 0);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, streetLampMat, lampPositions.length);

    const dummy = new THREE.Object3D();
    lampPositions.forEach((l, idx) => {
      dummy.position.set(l.x, 0.12, l.z);
      dummy.rotation.set(0, l.rotY, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);
      armInst.setMatrixAt(idx, dummy.matrix);
      bulbInst.setMatrixAt(idx, dummy.matrix);
    });
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    group.add(poleInst, armInst, bulbInst);
  }

  const streetLights: THREE.PointLight[] = [];
  const lightCoords: [number, number][] = [
    [0, 0],
    [-160, 0],
    [160, 0],
    [0, -160],
    [0, 160],
  ];
  lightCoords.forEach(([lx, lz]) => {
    const pl = new THREE.PointLight(0xffb563, 0, 56, 1.5);
    pl.position.set(lx + 9, 7.5, lz + 9);
    group.add(pl);
    streetLights.push(pl);
  });

  // Traffic Signals
  const trafficLights: TrafficLightNode[] = [];
  const signalIntersections: [number, number][] = [
    [0, 0],
    [-80, 0],
    [80, 0],
    [0, -80],
    [0, 80],
    [-160, -80],
    [160, 80],
    [-80, 160],
    [80, -160],
  ];
  signalIntersections.forEach(([ix, iz]) => {
    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 5.8, 8)),
      mats.darkTrim,
    );
    pole.position.set(ix + 9.2, 3.0, iz + 9.2);
    group.add(pole);

    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.14, 0.14)), mats.darkTrim);
    arm.position.set(ix + 6.5, 5.6, iz + 9.2);
    group.add(arm);

    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 1.35, 0.45)), mats.darkTrim);
    box.position.set(ix + 4.8, 5.2, iz + 9.2);
    group.add(box);

    const nsGreenMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: new THREE.Color(0x22c55e),
        emissiveIntensity: 1.5,
      }),
    );
    const nsRedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 0.05,
      }),
    );
    const ewGreenMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: new THREE.Color(0x22c55e),
        emissiveIntensity: 0.05,
      }),
    );
    const ewRedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 1.5,
      }),
    );

    const lensGeo = trackGeo(new THREE.SphereGeometry(0.16, 8, 8));
    const nsG = new THREE.Mesh(lensGeo, nsGreenMat);
    nsG.position.set(ix + 4.8, 4.9, iz + 9.45);
    const nsR = new THREE.Mesh(lensGeo, nsRedMat);
    nsR.position.set(ix + 4.8, 5.5, iz + 9.45);
    const ewG = new THREE.Mesh(lensGeo, ewGreenMat);
    ewG.position.set(ix + 4.5, 4.9, iz + 9.2);
    const ewR = new THREE.Mesh(lensGeo, ewRedMat);
    ewR.position.set(ix + 4.5, 5.5, iz + 9.2);

    group.add(nsG, nsR, ewG, ewR);
    trafficLights.push({ x: ix, z: iz, nsGreenMat, nsRedMat, ewGreenMat, ewRedMat });
  });

  const getTerrainHeight = (x: number, z: number): number => {
    for (const c of colliders) {
      if (c.kind === 'ramp' && x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
        const t = 1 - (z - c.minZ) / (c.maxZ - c.minZ);
        return Math.max(0.12, t * c.height);
      }
    }

    // Wooden Harbor & Island Piers
    for (const pier of OCEAN_PIERS) {
      if (x >= pier.minX && x <= pier.maxX && z >= pier.minZ && z <= pier.maxZ) {
        return pier.y;
      }
    }

    // Mainland City Grid ([-252, 252])
    if (Math.abs(x) <= 252 && Math.abs(z) <= 252) {
      const onNSRoad = ROAD_COORDS.some((rx) => Math.abs(x - rx) <= ROAD_WIDTH / 2);
      const onEWRoad = ROAD_COORDS.some((rz) => Math.abs(z - rz) <= ROAD_WIDTH / 2);
      if (onNSRoad || onEWRoad) return 0.02;
      return 0.12;
    }

    // Mainland Coastal Beaches (252 to 296)
    const maxCoord = Math.max(Math.abs(x), Math.abs(z));
    if (maxCoord <= 296) {
      const t = Math.min(1, Math.max(0, (maxCoord - 252) / 44));
      return 0.12 - t * 2.4;
    }

    // Offshore Ocean Islands
    for (const isl of OCEAN_ISLANDS) {
      const d = Math.hypot(x - isl.cx, z - isl.cz);
      if (d <= isl.flatRadius) return 0.14;
      if (d <= isl.beachRadius) {
        const t = (d - isl.flatRadius) / (isl.beachRadius - isl.flatRadius);
        return 0.14 - t * 2.4;
      }
    }

    // Open Ocean Seabed
    return -3.5;
  };

  const getBridgeDeckHeight = (x: number, z: number): number | null => {
    if (Math.abs(z + 80) > 8.2) return null;
    if (x >= -280 && x <= -248) {
      const t = (-248 - x) / 32;
      return 0.02 + t * 12.5;
    }
    if (x > -415 && x < -280) {
      return 12.5;
    }
    if (x >= -447 && x <= -415) {
      const t = (x + 447) / 32;
      return 0.14 + t * 12.4;
    }
    return null;
  };

  const getGroundHeight = (x: number, z: number, currentY?: number): number => {
    const bridgeH = getBridgeDeckHeight(x, z);
    if (bridgeH !== null) {
      // Allow boats/swimmers below the raised middle span (y < 4) while vehicles on top ride the deck
      if (currentY === undefined || currentY > 4.2 || bridgeH < 4.5) {
        return bridgeH;
      }
    }
    return getTerrainHeight(x, z);
  };

  const isWaterAt = (x: number, z: number, currentY?: number): boolean => {
    const gh = getGroundHeight(x, z, currentY);
    return gh < WATER_LEVEL - 0.15;
  };

  const getDistrictName = (x: number, z: number): string => {
    for (const isl of OCEAN_ISLANDS) {
      if (Math.hypot(x - isl.cx, z - isl.cz) <= isl.beachRadius + 16) {
        return isl.name;
      }
    }
    if (isWaterAt(x, z)) return 'Vale Bay Open Ocean';
    if (Math.abs(x) > 252 || Math.abs(z) > 252) {
      if (x < -252) return 'West Coast Beach & Pier';
      if (z > 252) return 'South Bay Marina Beach';
      return 'Vale Bay Coastline';
    }
    if (x < -160) return 'Suffolk West Coast';
    if (x < -80) return 'Suffolk West Side';
    if (z > 140) return 'South Bay Industrial & Marina';
    if (z > 80) return 'East Hook Docks';
    if (x >= -80 && x <= 140 && z <= 20) return 'Algonquin Financial Core';
    if (x > 20 && z > 20 && z <= 80) return 'Middle Park Plaza';
    return 'Star Junction Midtown';
  };

  const updateTrafficSignals = (timeSec: number): 'ns' | 'ew' => {
    const cycle = timeSec % 16;
    const phase: 'ns' | 'ew' = cycle < 8 ? 'ns' : 'ew';
    for (const tl of trafficLights) {
      if (phase === 'ns') {
        tl.nsGreenMat.emissiveIntensity = 1.65;
        tl.nsRedMat.emissiveIntensity = 0.04;
        tl.ewGreenMat.emissiveIntensity = 0.04;
        tl.ewRedMat.emissiveIntensity = 1.65;
      } else {
        tl.nsGreenMat.emissiveIntensity = 0.04;
        tl.nsRedMat.emissiveIntensity = 1.65;
        tl.ewGreenMat.emissiveIntensity = 1.65;
        tl.ewRedMat.emissiveIntensity = 0.04;
      }
    }
    return phase;
  };

  return {
    group,
    colliders,
    buildings,
    trafficLights,
    gunStores,
    gasStations,
    dealerships,
    fuelPumps,
    chopperGroup,
    chopperRotor: chopRotor,
    lighthouseBeacon,
    streetLampMat,
    streetLights,
    getGroundHeight,
    getTerrainHeight,
    isWaterAt,
    getDistrictName,
    updateTrafficSignals,
    dispose() {
      geometries.forEach((g) => g.dispose());
      localMaterials.forEach((m) => m.dispose());
    },
  };
}
