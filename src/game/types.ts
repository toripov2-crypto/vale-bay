export type TimeOfDayPreset = 'sunset' | 'day' | 'dusk' | 'night';

export type CameraMode = 'chase' | 'cinematic' | 'hood';

export type VehicleKind =
  | 'sports'
  | 'muscle'
  | 'suv'
  | 'police'
  | 'taxi'
  | 'supercar'
  | 'coupe'
  | 'sedan'
  | 'speedboat'
  | 'patrolboat'
  | 'yacht';

export type WeaponKind = 'unarmed' | 'pistol' | 'smg' | 'shotgun' | 'rifle';

export type ShopKind = 'gunstore' | 'dealership' | null;

export interface MinimapBlip {
  x: number;
  z: number;
  type:
    | 'police'
    | 'vehicle'
    | 'boat'
    | 'mission'
    | 'target'
    | 'pickup'
    | 'gunstore'
    | 'gasstation'
    | 'dealership'
    | 'owned';
  color?: string;
}

export interface MissionStatus {
  active: boolean;
  id: string;
  title: string;
  objective: string;
  progressText: string;
  timeLeft: number | null;
  targetX: number | null;
  targetZ: number | null;
}

export interface AvailableMissionInfo {
  id: string;
  title: string;
  description: string;
  category: 'Race' | 'Courier' | 'Combat' | 'Intercept' | 'Stunt';
  rewardCash: number;
  completed: boolean;
}

export interface RobberyHudState {
  stationName: string;
  progress: number; // 0 to 1
  lootEstimate: number;
}

export interface CashDeltaEvent {
  id: number;
  amount: number;
  label: string;
}

export interface HudSnapshot {
  started: boolean;
  paused: boolean;
  wasted: boolean;
  busted: boolean;
  wastedReason: string;
  wastedTimer: number;
  health: number;
  armor: number;
  cash: number;
  cashDelta: CashDeltaEvent | null;
  wantedLevel: number;
  wantedFlashing: boolean;
  wantedCooldownPct: number;
  weapon: WeaponKind;
  ownedWeapons: WeaponKind[];
  ammoByWeapon: Record<WeaponKind, number>;
  ammo: number;
  inVehicle: boolean;
  isInBoat: boolean;
  isSwimming: boolean;
  vehicleName: string;
  speedMph: number;
  speedKmh: number;
  avgSpeedMph: number;
  topSpeedMph: number;
  gear: string;
  vehicleHealth: number;
  nitroPct: number;
  nearVehiclePrompt: string | null;
  nearMissionPrompt: string | null;
  nearInteractionPrompt: string | null;
  nearServicePrompt: string | null;
  nearCashPrompt: string | null;
  activeShop: ShopKind;
  activeShopName: string;
  ownedVehicles: VehicleKind[];
  robbery: RobberyHudState | null;
  availableMissions: AvailableMissionInfo[];
  completedMissionCount: number;
  districtName: string;
  timeOfDay: TimeOfDayPreset;
  cameraMode: CameraMode;
  muted: boolean;
  pointerLocked: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: MinimapBlip[];
  mission: MissionStatus | null;
  bannerText: string | null;
  bannerSubtext: string | null;
}

export interface WorldBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind: 'building' | 'prop' | 'ramp';
  rampDir?: 'n' | 's' | 'e' | 'w';
}

export interface BuildingFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}
