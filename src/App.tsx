import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { ValeBayEngine } from './game/engine';
import type { BuildingFootprint, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  started: false,
  paused: false,
  wasted: false,
  busted: false,
  wastedReason: '',
  wastedTimer: 0,
  health: 100,
  armor: 50,
  cash: 2500,
  cashDelta: null,
  wantedLevel: 0,
  wantedFlashing: false,
  wantedCooldownPct: 0,
  weapon: 'pistol',
  ownedWeapons: ['unarmed', 'pistol'],
  ammoByWeapon: {
    unarmed: 0,
    pistol: 64,
    smg: 0,
    shotgun: 0,
    rifle: 0,
  },
  ammo: 64,
  inVehicle: false,
  isInBoat: false,
  isSwimming: false,
  vehicleName: '',
  speedMph: 0,
  speedKmh: 0,
  avgSpeedMph: 0,
  topSpeedMph: 75,
  gear: 'N',
  vehicleHealth: 100,
  nitroPct: 100,
  nearVehiclePrompt: null,
  nearMissionPrompt: null,
  nearInteractionPrompt: null,
  nearServicePrompt: null,
  nearCashPrompt: null,
  activeShop: null,
  activeShopName: '',
  ownedVehicles: [],
  robbery: null,
  availableMissions: [],
  completedMissionCount: 0,
  districtName: 'Suffolk West Side',
  timeOfDay: 'sunset',
  cameraMode: 'chase',
  muted: false,
  pointerLocked: false,
  playerX: -152,
  playerZ: 38,
  playerYaw: Math.PI,
  blips: [],
  mission: null,
  bannerText: null,
  bannerSubtext: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ValeBayEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [buildings, setBuildings] = useState<BuildingFootprint[]>([]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new ValeBayEngine(mountEl, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    setBuildings(engine.getBuildingsForMinimap());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-neutral-950">
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />
      <GameHUD
        hud={hud}
        buildings={buildings}
        onStart={(districtId) => engineRef.current?.startGame(districtId)}
        onPreviewDistrict={(districtId) => engineRef.current?.setMenuPreviewDistrict(districtId)}
        onTogglePause={() => engineRef.current?.togglePaused()}
        onFastTravel={(districtId) => engineRef.current?.fastTravelToDistrict(districtId)}
        onReturnToTitle={() => engineRef.current?.returnToTitleMenu()}
        onRespawn={() => engineRef.current?.respawnPlayer()}
        onSetTimeOfDay={(preset) => engineRef.current?.applyTimeOfDay(preset)}
        onSetCameraMode={(mode) => engineRef.current?.setCameraMode(mode)}
        onBuyOrSummonVehicle={(kind, paintHex, sitInside) =>
          engineRef.current?.buyOrSummonVehicle(kind, paintHex, sitInside)
        }
        onBuyGunStoreItem={(item) => engineRef.current?.buyGunStoreItem(item)}
        onOpenDealership={() => engineRef.current?.openDealershipMenu()}
        onOpenGunStore={() => engineRef.current?.openGunStoreMenu()}
        onCloseShop={() => engineRef.current?.closeShop()}
        onStartMission={(id) => engineRef.current?.startMission(id)}
        onRepairVehicle={() => engineRef.current?.repairAtGasStation()}
        onInteract={() => engineRef.current?.handleContextInteract()}
        onPickupCash={() => engineRef.current?.pickupNearestCash()}
        onSetWeapon={(w) => engineRef.current?.setWeapon(w)}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
      />
    </main>
  );
}
