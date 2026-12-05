import * as THREE from 'three';
import type { AvailableMissionInfo, MissionStatus } from './types';

export interface WorldPickup {
  id: number;
  kind: 'cash' | 'health' | 'armor' | 'ammo';
  x: number;
  z: number;
  mesh: THREE.Group;
  cooldown: number;
}

export interface MissionTrigger {
  id: string;
  title: string;
  description: string;
  category: AvailableMissionInfo['category'];
  rewardCash: number;
  x: number;
  z: number;
  color: number;
  beacon: THREE.Group;
}

export interface ActiveMissionState {
  id: string;
  title: string;
  category: AvailableMissionInfo['category'];
  mode: 'checkpoints' | 'eliminate_enemies' | 'destroy_vehicles';
  phase: number;
  totalTargets: number;
  remainingTargets: number;
  timeLeft: number;
  checkpoints: { x: number; z: number }[];
  objective: string;
  rewardCash: number;
}

export const MISSION_CATALOG: Omit<MissionTrigger, 'beacon'>[] = [
  {
    id: 'street_run',
    title: 'Pacific Sprint',
    description: 'High-speed checkpoint circuit along the coastal highway & downtown avenues',
    category: 'Race',
    rewardCash: 2500,
    x: -154,
    z: 24,
    color: 0xf59e0b,
  },
  {
    id: 'dock_heist',
    title: 'Dockside Courier',
    description: 'Run hot cargo across Midtown to East Hook Terminal with LCPD on your tail',
    category: 'Courier',
    rewardCash: 4000,
    x: 24,
    z: -154,
    color: 0x06b6d4,
  },
  {
    id: 'bridge_blitz',
    title: 'Liberty Bridge Blitz',
    description: 'Blaze across the massive Liberty Suspension Bridge to Pelican Lighthouse Island & back',
    category: 'Race',
    rewardCash: 3800,
    x: -168,
    z: -70,
    color: 0xf97316,
  },
  {
    id: 'algonquin_takedown',
    title: 'Algonquin Takedown',
    description: 'Neutralize 5 armed Syndicate enforcers holding Middle Park Plaza',
    category: 'Combat',
    rewardCash: 4800,
    x: -12,
    z: -68,
    color: 0xef4444,
  },
  {
    id: 'armored_intercept',
    title: 'Syndicate Intercept',
    description: 'Hunt down and wreck 2 fleeing cartel getaway cars through downtown',
    category: 'Intercept',
    rewardCash: 5500,
    x: -68,
    z: -12,
    color: 0xd946ef,
  },
  {
    id: 'vip_chauffeur',
    title: 'Middle Park VIP Run',
    description: 'Pick up the VIP at Middle Park and escort them safely to West Harbor Pier',
    category: 'Courier',
    rewardCash: 3900,
    x: 22,
    z: 62,
    color: 0x10b981,
  },
  {
    id: 'convoy_smash',
    title: 'Harbor Convoy Smash',
    description: 'Ambush and destroy 3 armored Syndicate SUVs before they vanish',
    category: 'Intercept',
    rewardCash: 6500,
    x: 70,
    z: 70,
    color: 0xf43f5e,
  },
  {
    id: 'stunt_showdown',
    title: 'East Hook Stunt Run',
    description: 'Chain together South Bay stunt ramps & harbor straightaways for a stunt bonus',
    category: 'Stunt',
    rewardCash: 4500,
    x: 92,
    z: 108,
    color: 0xeab308,
  },
  {
    id: 'bay_smuggler_run',
    title: 'Offshore Smuggler Run',
    description: "Pilot a boat across open ocean buoys linking West Pier, Smuggler's Atoll, and South Sandbar",
    category: 'Race',
    rewardCash: 5800,
    x: -260,
    z: 0,
    color: 0x38bdf8,
  },
  {
    id: 'coastline_interceptor',
    title: 'Coastline Interceptor',
    description: 'Board a watercraft at South Marina and sink 3 rogue Syndicate speedboats in the bay',
    category: 'Intercept',
    rewardCash: 7200,
    x: -80,
    z: 262,
    color: 0x22d3ee,
  },
];

export function createMissionTriggers(scene: THREE.Scene): {
  triggers: MissionTrigger[];
  pickups: WorldPickup[];
  targetBeacon: THREE.Group;
  dispose: () => void;
} {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const makeBeacon = (color: number, radius = 2.4) => {
    const g = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(radius - 0.35, radius, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const colGeo = new THREE.CylinderGeometry(radius * 0.45, radius * 0.75, 16, 18, 1, true);
    const colMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    geos.push(ringGeo, colGeo);
    mats.push(ringMat, colMat);

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.08;
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.y = 8;
    g.add(ring, col);
    return g;
  };

  const triggers: MissionTrigger[] = MISSION_CATALOG.map((def) => {
    const beacon = makeBeacon(def.color, 2.5);
    const baseY = def.z === 0 && def.x <= -252 ? 1.45 : def.z >= 252 ? 1.45 : 0.05;
    beacon.position.set(def.x, baseY, def.z);
    scene.add(beacon);
    return { ...def, beacon };
  });

  const targetBeacon = makeBeacon(0xfacc15, 3.8);
  targetBeacon.visible = false;
  scene.add(targetBeacon);

  const pickupDefs: { kind: WorldPickup['kind']; x: number; z: number; y?: number }[] = [
    { kind: 'cash', x: 40, z: 22 },
    { kind: 'health', x: 58, z: 40 },
    { kind: 'armor', x: -325, z: 0, y: 1.5 },
    { kind: 'cash', x: -120, z: 138 },
    { kind: 'health', x: 120, z: 138 },
    { kind: 'armor', x: 0, z: -18 },
    { kind: 'ammo', x: -145, z: 20 },
    { kind: 'ammo', x: 96, z: 20 },
    { kind: 'cash', x: 0, z: 80 },
    { kind: 'health', x: -80, z: -80 },
    // Island & Marina Stashes
    { kind: 'cash', x: -492, z: -64, y: 0.2 },
    { kind: 'ammo', x: -428, z: 274, y: 0.2 },
    { kind: 'cash', x: 120, z: -425, y: 0.2 },
    { kind: 'armor', x: 390, z: 295, y: 0.2 },
    { kind: 'health', x: -80, z: 325, y: 1.5 },
  ];

  const pickups: WorldPickup[] = pickupDefs.map((p, idx) => {
    const g = new THREE.Group();
    const color =
      p.kind === 'cash'
        ? 0x22c55e
        : p.kind === 'health'
          ? 0xef4444
          : p.kind === 'ammo'
            ? 0xf59e0b
            : 0x3b82f6;
    const boxGeo = new THREE.BoxGeometry(0.68, 0.68, 0.68);
    const boxMat = new THREE.MeshStandardMaterial({
      color,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.4,
    });
    geos.push(boxGeo);
    mats.push(boxMat);
    const mesh = new THREE.Mesh(boxGeo, boxMat);
    mesh.position.y = 1.0;
    g.add(mesh);
    g.position.set(p.x, p.y ?? 0.1, p.z);
    scene.add(g);
    return { id: idx, kind: p.kind, x: p.x, z: p.z, mesh: g, cooldown: 0 };
  });

  return {
    triggers,
    pickups,
    targetBeacon,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function buildMissionStatus(active: ActiveMissionState | null): MissionStatus | null {
  if (!active) return null;
  if (active.mode === 'checkpoints') {
    const cp = active.checkpoints[active.phase];
    return {
      active: true,
      id: active.id,
      title: active.title,
      objective: active.objective,
      progressText: `${active.phase + 1}/${active.checkpoints.length}`,
      timeLeft: Math.ceil(active.timeLeft),
      targetX: cp ? cp.x : null,
      targetZ: cp ? cp.z : null,
    };
  }
  const done = active.totalTargets - active.remainingTargets;
  return {
    active: true,
    id: active.id,
    title: active.title,
    objective: active.objective,
    progressText: `${done}/${active.totalTargets} targets`,
    timeLeft: Math.ceil(active.timeLeft),
    targetX: active.checkpoints[0]?.x ?? null,
    targetZ: active.checkpoints[0]?.z ?? null,
  };
}
