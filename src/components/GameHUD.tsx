import { useState } from 'react';
import {
  Briefcase,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  HelpCircle,
  Menu,
  Moon,
  RotateCcw,
  ShoppingBag,
  Star,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { VEHICLE_SPECS } from '../game/vehicles';
import type {
  BuildingFootprint,
  CameraMode,
  HudSnapshot,
  TimeOfDayPreset,
  VehicleKind,
  WeaponKind,
} from '../game/types';
import { CityMenu } from './CityMenu';
import { Minimap } from './Minimap';

interface GameHUDProps {
  hud: HudSnapshot;
  buildings: BuildingFootprint[];
  onStart: (districtId?: string) => void;
  onPreviewDistrict: (districtId: string | null) => void;
  onTogglePause: () => void;
  onFastTravel: (districtId: string) => void;
  onReturnToTitle: () => void;
  onRespawn: () => void;
  onSetTimeOfDay: (preset: TimeOfDayPreset) => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onBuyOrSummonVehicle: (kind: VehicleKind, paintHex: number, sitInside: boolean) => void;
  onBuyGunStoreItem: (item: 'pistol_ammo' | 'smg' | 'shotgun' | 'rifle' | 'armor' | 'health') => void;
  onOpenDealership: () => void;
  onOpenGunStore: () => void;
  onCloseShop: () => void;
  onStartMission: (id: string) => void;
  onRepairVehicle: () => void;
  onInteract: () => void;
  onPickupCash: () => void;
  onSetWeapon: (weapon: WeaponKind) => void;
  onToggleMute: () => void;
  onRequestPointerLock: () => void;
}

const DEALERSHIP_COLORS: { name: string; hex: number; css: string }[] = [
  { name: 'Crimson', hex: 0xb91c1c, css: '#b91c1c' },
  { name: 'Cobalt', hex: 0x1d4ed8, css: '#1d4ed8' },
  { name: 'Pearl White', hex: 0xe5e7eb, css: '#e5e7eb' },
  { name: 'Obsidian', hex: 0x18181b, css: '#18181b' },
  { name: 'Amber Gold', hex: 0xd97706, css: '#d97706' },
  { name: 'Emerald', hex: 0x0f766e, css: '#0f766e' },
  { name: 'Titanium', hex: 0x64748b, css: '#64748b' },
];

const DEALERSHIP_CATALOG: VehicleKind[] = [
  'taxi',
  'sedan',
  'suv',
  'muscle',
  'coupe',
  'sports',
  'police',
  'supercar',
  'speedboat',
  'patrolboat',
  'yacht',
];

const WEAPON_LABELS: Record<WeaponKind, string> = {
  unarmed: 'Fists',
  pistol: 'Pistol',
  smg: 'SMG',
  shotgun: 'Shotgun',
  rifle: 'Rifle',
};

export function GameHUD({
  hud,
  buildings,
  onStart,
  onPreviewDistrict,
  onTogglePause,
  onFastTravel,
  onReturnToTitle,
  onRespawn,
  onSetTimeOfDay,
  onSetCameraMode,
  onBuyOrSummonVehicle,
  onBuyGunStoreItem,
  onOpenDealership,
  onOpenGunStore,
  onCloseShop,
  onStartMission,
  onRepairVehicle,
  onInteract,
  onPickupCash,
  onSetWeapon,
  onToggleMute,
  onRequestPointerLock,
}: GameHUDProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showMissions, setShowMissions] = useState(false);
  const [selectedColorHex, setSelectedColorHex] = useState<number>(0xb91c1c);

  const timeOptions: { id: TimeOfDayPreset; label: string; icon: typeof Sun }[] = [
    { id: 'sunset', label: 'Sunset', icon: Sunset },
    { id: 'day', label: 'Noon', icon: Sun },
    { id: 'dusk', label: 'Dusk', icon: Sunset },
    { id: 'night', label: 'Night', icon: Moon },
  ];

  const cameraOptions: { id: CameraMode; label: string }[] = [
    { id: 'chase', label: 'Chase' },
    { id: 'cinematic', label: 'Cinematic' },
    { id: 'hood', label: 'Hood' },
  ];

  if (!hud.started) {
    return (
      <CityMenu
        mode="title"
        hud={hud}
        onStart={onStart}
        onPreviewDistrict={onPreviewDistrict}
        onResume={onTogglePause}
        onFastTravel={onFastTravel}
        onReturnToTitle={onReturnToTitle}
        onSetTimeOfDay={onSetTimeOfDay}
        onSetCameraMode={onSetCameraMode}
        onToggleMute={onToggleMute}
      />
    );
  }

  if (hud.paused && !hud.wasted && !hud.busted) {
    return (
      <CityMenu
        mode="pause"
        hud={hud}
        onStart={onStart}
        onPreviewDistrict={onPreviewDistrict}
        onResume={onTogglePause}
        onFastTravel={onFastTravel}
        onReturnToTitle={onReturnToTitle}
        onSetTimeOfDay={onSetTimeOfDay}
        onSetCameraMode={onSetCameraMode}
        onToggleMute={onToggleMute}
      />
    );
  }

  return (
    <div className="absolute inset-0 z-10 pointer-events-none">
      {/* Top-Left: District, Menu Button & Active Mission */}
      <div className="absolute top-4 left-4 flex flex-col gap-2 max-w-sm">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onTogglePause}
            className="bg-neutral-950/90 hover:bg-neutral-900 border border-white/15 rounded px-3 py-2 flex items-center gap-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors"
            aria-label="Open City Menu"
          >
            <Menu className="w-3.5 h-3.5 text-amber-400" />
            <span>Menu</span>
          </button>
          <div className="bg-neutral-950/88 border border-white/12 rounded px-3.5 py-2 flex items-center gap-2.5 text-xs text-neutral-200">
            <span className="font-display font-bold text-white tracking-wide">VALE BAY</span>
            <span className="text-neutral-500" aria-hidden="true">·</span>
            <span className="text-neutral-300 truncate">{hud.districtName}</span>
          </div>
        </div>

        {hud.mission && (
          <div className="bg-neutral-950/90 border border-amber-500/45 rounded px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display font-bold text-amber-400">{hud.mission.title}</span>
              {hud.mission.timeLeft !== null && (
                <span className="font-display font-bold text-white tabular-nums">
                  {hud.mission.timeLeft}s
                </span>
              )}
            </div>
            <p className="mt-1 text-neutral-300 leading-snug">{hud.mission.objective}</p>
            <div className="mt-1 text-neutral-400 tabular-nums">
              Progress: {hud.mission.progressText}
            </div>
          </div>
        )}

        {hud.robbery && (
          <div className="bg-neutral-950/92 border border-red-500/60 rounded px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 text-red-400 font-display font-bold">
              <span>HOLD-UP: {hud.robbery.stationName}</span>
              <span className="tabular-nums">{Math.round(hud.robbery.progress * 100)}%</span>
            </div>
            <div className="mt-2 w-full h-2 bg-neutral-800 rounded overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-100"
                style={{ width: `${Math.round(hud.robbery.progress * 100)}%` }}
              />
            </div>
            <div className="mt-1.5 text-neutral-300 tabular-nums">
              Stay at counter · Est. loot ${hud.robbery.lootEstimate.toLocaleString()}
            </div>
          </div>
        )}
      </div>

      {/* Top-Right: Prominent GTA Money Counter, Wanted Stars & Weapon/Vehicle Status */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
        <div className="bg-neutral-950/90 border border-white/15 rounded px-4 py-2 flex items-center gap-4 shadow-lg">
          <div className="flex items-center gap-1" aria-label={`Wanted level ${hud.wantedLevel} of 5`}>
            {[1, 2, 3, 4, 5].map((starIdx) => {
              const active = starIdx <= hud.wantedLevel;
              return (
                <Star
                  key={starIdx}
                  className={`w-4 h-4 ${
                    active
                      ? hud.wantedFlashing
                        ? 'text-blue-400 fill-blue-400'
                        : 'text-amber-400 fill-amber-400'
                      : 'text-neutral-700'
                  }`}
                />
              );
            })}
          </div>

          <div className="h-5 w-px bg-white/15" />

          <div className="flex flex-col items-end">
            <div className="font-display font-bold text-2xl text-emerald-400 tabular-nums leading-none tracking-tight">
              ${hud.cash.toLocaleString()}
            </div>
            {hud.cashDelta && (
              <div
                key={hud.cashDelta.id}
                className={`text-xs font-semibold tabular-nums mt-0.5 ${
                  hud.cashDelta.amount >= 0 ? 'text-emerald-300' : 'text-red-400'
                }`}
              >
                {hud.cashDelta.amount >= 0 ? '+' : '-'}${Math.abs(hud.cashDelta.amount).toLocaleString()} · {hud.cashDelta.label}
              </div>
            )}
          </div>
        </div>

        <div className="bg-neutral-950/88 border border-white/12 rounded px-3 py-1.5 flex items-center gap-1.5 text-xs text-neutral-200 pointer-events-auto">
          {!hud.inVehicle ? (
            hud.isSwimming ? (
              <div className="flex items-center gap-2 text-cyan-300">
                <span className="font-medium">Swimming in Vale Bay</span>
                <span className="text-neutral-500">·</span>
                <span className="text-neutral-300">Shift Fast Swim · Space Climb Pier</span>
              </div>
            ) : (
              <>
                {hud.ownedWeapons.map((w, idx) => (
                  <button
                    key={w}
                    onClick={() => onSetWeapon(w)}
                    className={`px-2 py-0.5 rounded text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      hud.weapon === w
                        ? 'bg-amber-500 text-neutral-950 font-semibold'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {idx + 1}. {WEAPON_LABELS[w]}
                  </button>
                ))}
                {hud.weapon !== 'unarmed' && (
                  <span className="ml-1 text-neutral-300 tabular-nums border-l border-white/15 pl-2">
                    {hud.ammo} rds
                  </span>
                )}
              </>
            )
          ) : (
            <div className="flex items-center gap-2">
              <Car className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-medium text-white">{hud.vehicleName}</span>
              <span className="text-neutral-500">·</span>
              <span className="text-neutral-300 tabular-nums">Hull {hud.vehicleHealth}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Center Crosshair when on foot with firearm */}
      {!hud.inVehicle && hud.weapon !== 'unarmed' && !hud.wasted && !hud.busted && !hud.activeShop && !showMissions && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Crosshair className="w-5 h-5 text-white/75" />
        </div>
      )}

      {/* Center-Top Dynamic Banner */}
      {hud.bannerText && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 text-center bg-neutral-950/90 border border-white/15 rounded px-6 py-2.5">
          <div className="font-display text-lg font-bold tracking-wide text-amber-400">
            {hud.bannerText}
          </div>
          {hud.bannerSubtext && (
            <div className="text-xs text-neutral-200 mt-0.5">{hud.bannerSubtext}</div>
          )}
        </div>
      )}

      {/* Context Interaction Prompt (above bottom dock) */}
      {(hud.nearCashPrompt ||
        hud.nearServicePrompt ||
        hud.nearInteractionPrompt ||
        hud.nearMissionPrompt ||
        hud.nearVehiclePrompt) &&
        !hud.wasted &&
        !hud.busted &&
        !hud.activeShop && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 flex items-center gap-2 pointer-events-auto">
            {hud.nearCashPrompt && (
              <button
                onClick={onPickupCash}
                className="bg-emerald-950/95 hover:bg-emerald-900 border border-emerald-400/60 rounded px-4 py-1.5 text-xs font-semibold text-emerald-200 whitespace-nowrap cursor-pointer shadow-lg"
              >
                {hud.nearCashPrompt}
              </button>
            )}
            {hud.nearServicePrompt && (
              <button
                onClick={onRepairVehicle}
                className="bg-emerald-950/95 hover:bg-emerald-900 border border-emerald-400/50 rounded px-4 py-1.5 text-xs font-medium text-emerald-200 whitespace-nowrap cursor-pointer flex items-center gap-1.5"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>{hud.nearServicePrompt}</span>
              </button>
            )}
            {(hud.nearInteractionPrompt || hud.nearMissionPrompt || hud.nearVehiclePrompt) && (
              <button
                onClick={onInteract}
                className="bg-neutral-950/95 hover:bg-neutral-900 border border-amber-500/50 rounded px-4 py-1.5 text-xs font-medium text-white whitespace-nowrap cursor-pointer"
              >
                {hud.nearInteractionPrompt || hud.nearMissionPrompt || hud.nearVehiclePrompt}
              </button>
            )}
          </div>
        )}

      {/* Bottom-Left: Circular GTA IV GPS Radar */}
      <div className="hidden sm:block absolute bottom-4 left-4">
        <Minimap
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerYaw={hud.playerYaw}
          health={hud.health}
          armor={hud.armor}
          nitroPct={hud.nitroPct}
          inVehicle={hud.inVehicle}
          blips={hud.blips}
          buildings={buildings}
        />
      </div>

      {/* Bottom-Right: Speedometer when driving or boating */}
      {hud.inVehicle && (
        <div className="absolute bottom-4 right-4 bg-neutral-950/90 border border-white/15 rounded-lg px-4 py-2.5 min-w-[208px] shadow-xl">
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 truncate max-w-[130px]">
              {hud.vehicleName}
            </span>
            <span className="text-[10px] font-semibold text-amber-400 tabular-nums whitespace-nowrap">
              AVG {hud.avgSpeedMph} MPH
            </span>
          </div>
          <div className="flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <div className="font-display text-3xl font-bold text-white tabular-nums leading-none">
                {hud.isInBoat ? Math.round(hud.speedMph * 0.869) : hud.speedMph}
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-[10px] font-semibold text-neutral-300">
                  {hud.isInBoat ? 'KTS' : 'MPH'}
                </span>
                <span className="text-[10px] text-neutral-500 tabular-nums">
                  {hud.isInBoat ? `${hud.speedMph} MPH` : `${hud.speedKmh} KM/H`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-px bg-white/15" />
              <div className="text-center min-w-[28px]">
                <div className="font-display text-xl font-bold text-amber-400 tabular-nums leading-none">
                  {hud.isInBoat ? (hud.gear === 'R' ? 'R' : hud.speedMph > 0 ? 'F' : 'N') : hud.gear}
                </div>
                <div className="text-[9px] text-neutral-400 mt-0.5 tracking-wider">
                  {hud.isInBoat ? 'THROT' : 'GEAR'}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-2 h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                hud.speedMph >= hud.topSpeedMph * 0.9 ? 'bg-red-500' : hud.isInBoat ? 'bg-cyan-400' : 'bg-amber-400'
              }`}
              style={{ width: `${Math.min(100, Math.round((hud.speedMph / Math.max(1, hud.topSpeedMph)) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom-Center Collapsible Control Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-auto max-w-[94vw]">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="px-3 py-1 bg-neutral-950/88 hover:bg-neutral-900 border border-b-0 border-white/15 rounded-t text-[11px] font-medium text-neutral-300 hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div className="bg-neutral-950/92 border border-white/15 rounded-lg px-3 py-2 flex flex-wrap items-center justify-center gap-2 shadow-xl">
            {/* Time of Day */}
            <div className="flex items-center gap-1 bg-neutral-900 rounded p-0.5">
              {timeOptions.map((opt) => {
                const Icon = opt.icon;
                const active = hud.timeOfDay === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => onSetTimeOfDay(opt.id)}
                    className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'bg-amber-500 text-neutral-950' : 'text-neutral-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="h-5 w-px bg-white/10 hidden sm:block" />

            {/* Camera View */}
            <div className="flex items-center gap-1 bg-neutral-900 rounded p-0.5">
              <Camera className="w-3.5 h-3.5 text-neutral-400 ml-1.5 mr-0.5" />
              {cameraOptions.map((cam) => (
                <button
                  key={cam.id}
                  onClick={() => onSetCameraMode(cam.id)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    hud.cameraMode === cam.id
                      ? 'bg-neutral-100 text-neutral-950'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            <div className="h-5 w-px bg-white/10 hidden sm:block" />

            {/* City Shops & Contracts */}
            <div className="flex items-center gap-1 bg-neutral-900 rounded p-0.5">
              <button
                onClick={() => setShowMissions((m) => !m)}
                className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  showMissions
                    ? 'bg-amber-500 text-neutral-950'
                    : 'text-amber-300 hover:text-white hover:bg-neutral-800'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Jobs ({hud.completedMissionCount}/{hud.availableMissions.length})</span>
              </button>
              <button
                onClick={onOpenDealership}
                className="px-2.5 py-1 rounded text-xs font-medium text-sky-300 hover:text-white hover:bg-neutral-800 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Car className="w-3.5 h-3.5" />
                <span>Car Lot</span>
              </button>
              <button
                onClick={onOpenGunStore}
                className="px-2.5 py-1 rounded text-xs font-medium text-red-300 hover:text-white hover:bg-neutral-800 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Gun Shop</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10" />

            {/* Mouselook, Mute, Help */}
            <div className="flex items-center gap-1">
              <button
                onClick={onRequestPointerLock}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  hud.pointerLocked
                    ? 'bg-emerald-500 text-neutral-950'
                    : 'bg-neutral-900 text-neutral-200 hover:bg-neutral-800 border border-white/10'
                }`}
              >
                {hud.pointerLocked ? 'Mouselook On' : 'Mouselook'}
              </button>

              <button
                onClick={onToggleMute}
                className="p-1.5 rounded bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-white/10 cursor-pointer"
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>

              <button
                onClick={() => setShowHelp((h) => !h)}
                className={`p-1.5 rounded border border-white/10 cursor-pointer ${
                  showHelp ? 'bg-amber-500 text-neutral-950' : 'bg-neutral-900 text-neutral-200 hover:bg-neutral-800'
                }`}
                aria-label="Toggle controls guide"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Liberty Arms Gun Store Modal */}
      {hud.activeShop === 'gunstore' && (
        <div className="absolute inset-0 z-30 bg-black/65 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-2xl bg-neutral-950 border border-white/15 rounded-lg shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h2 className="font-display text-xl font-bold text-white">{hud.activeShopName}</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Licensed firearms, body armor, and trauma supplies · Cash ${hud.cash.toLocaleString()}
                </p>
              </div>
              <button
                onClick={onCloseShop}
                className="p-2 rounded bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
                aria-label="Close Gun Store"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[70vh] overflow-y-auto">
              {[
                {
                  id: 'pistol_ammo' as const,
                  title: '9mm Pistol Ammo',
                  desc: '+48 rounds for your Combat Pistol',
                  price: 120,
                  owned: true,
                  ammo: hud.ammoByWeapon.pistol,
                },
                {
                  id: 'smg' as const,
                  title: hud.ownedWeapons.includes('smg') ? 'Tactical SMG Ammo' : 'Tactical SMG',
                  desc: hud.ownedWeapons.includes('smg')
                    ? '+120 high-rate 9mm rounds'
                    : 'Compact automatic SMG + 120 rounds',
                  price: hud.ownedWeapons.includes('smg') ? 220 : 1100,
                  owned: hud.ownedWeapons.includes('smg'),
                  ammo: hud.ammoByWeapon.smg,
                },
                {
                  id: 'shotgun' as const,
                  title: hud.ownedWeapons.includes('shotgun') ? '12G Buckshot Shells' : 'Pump Shotgun',
                  desc: hud.ownedWeapons.includes('shotgun')
                    ? '+24 buckshot shells'
                    : '5-pellet heavy close-quarters blaster + 24 shells',
                  price: hud.ownedWeapons.includes('shotgun') ? 200 : 1650,
                  owned: hud.ownedWeapons.includes('shotgun'),
                  ammo: hud.ammoByWeapon.shotgun,
                },
                {
                  id: 'rifle' as const,
                  title: hud.ownedWeapons.includes('rifle') ? '5.56 Rifle Ammo' : 'Carbine Rifle',
                  desc: hud.ownedWeapons.includes('rifle')
                    ? '+90 5.56mm rounds'
                    : 'Long-range automatic assault rifle + 90 rounds',
                  price: hud.ownedWeapons.includes('rifle') ? 260 : 2200,
                  owned: hud.ownedWeapons.includes('rifle'),
                  ammo: hud.ammoByWeapon.rifle,
                },
                {
                  id: 'armor' as const,
                  title: 'Kevlar Body Armor',
                  desc: `Restores body armor to 100% (Current: ${hud.armor}%)`,
                  price: 450,
                  owned: false,
                  ammo: null,
                },
                {
                  id: 'health' as const,
                  title: 'Trauma Medkit',
                  desc: `Restores health to 100% (Current: ${hud.health}%)`,
                  price: 250,
                  owned: false,
                  ammo: null,
                },
              ].map((item) => {
                const canAfford = hud.cash >= item.price;
                return (
                  <div
                    key={item.id}
                    className="bg-neutral-900/90 border border-white/10 rounded-lg p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm text-white">{item.title}</span>
                        {item.ammo !== null && (
                          <span className="text-[11px] text-neutral-400 tabular-nums">
                            {item.ammo} rds
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-400 mt-1">{item.desc}</p>
                    </div>
                    <button
                      onClick={() => onBuyGunStoreItem(item.id)}
                      disabled={!canAfford}
                      className={`w-full py-2 px-3 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                        canAfford
                          ? 'bg-red-600 hover:bg-red-500 text-white cursor-pointer'
                          : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                      }`}
                    >
                      {item.owned && item.id !== 'pistol_ammo' ? 'Buy Ammo' : 'Purchase'} · ${item.price.toLocaleString()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Auto Exotics Car Dealership Modal */}
      {hud.activeShop === 'dealership' && (
        <div className="absolute inset-0 z-30 bg-black/65 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-3xl bg-neutral-950 border border-white/15 rounded-lg shadow-2xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-white/10">
              <div>
                <h2 className="font-display text-xl font-bold text-white">{hud.activeShopName}</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Buy vehicles to own permanently, sit right in the driver seat, and cruise Vale Bay · Cash ${hud.cash.toLocaleString()}
                </p>
              </div>
              <button
                onClick={onCloseShop}
                className="p-2 rounded bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
                aria-label="Close Dealership"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Paint Finish Selector */}
            <div className="px-6 py-3 bg-neutral-900/60 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-neutral-300">Showroom Paint Finish</span>
              <div className="flex items-center gap-2">
                {DEALERSHIP_COLORS.map((col) => {
                  const active = selectedColorHex === col.hex;
                  return (
                    <button
                      key={col.name}
                      onClick={() => setSelectedColorHex(col.hex)}
                      title={col.name}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                        active ? 'border-white scale-110' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: col.css }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[62vh] overflow-y-auto">
              {DEALERSHIP_CATALOG.map((kind) => {
                const spec = VEHICLE_SPECS[kind];
                const owned = hud.ownedVehicles.includes(kind);
                const price = owned ? 0 : spec.price;
                const canAfford = hud.cash >= price;
                const topMph = Math.round(spec.maxSpeed * 2.237);

                return (
                  <div
                    key={kind}
                    className="bg-neutral-900/90 border border-white/10 rounded-lg p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-base text-white">{spec.displayName}</span>
                        <span className="text-xs font-semibold tabular-nums text-emerald-400">
                          {owned ? 'OWNED' : `$${spec.price.toLocaleString()}`}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 mt-1">{spec.tagline}</p>
                      <div className="mt-2 flex items-center gap-3 text-[11px] text-neutral-300 tabular-nums">
                        <span>Top Speed {topMph} MPH</span>
                        <span className="text-neutral-600">·</span>
                        <span>{spec.isBoat ? 'Watercraft · Harbor Delivery' : `Grip ${spec.grip.toFixed(1)}`}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onBuyOrSummonVehicle(kind, selectedColorHex, true)}
                        disabled={!canAfford}
                        className={`flex-1 py-2 px-3 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                          canAfford
                            ? 'bg-sky-500 hover:bg-sky-400 text-neutral-950 cursor-pointer'
                            : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                        }`}
                      >
                        {owned ? (spec.isBoat ? 'Launch & Pilot' : 'Deliver & Sit In') : spec.isBoat ? 'Buy & Sail' : 'Buy & Drive'}
                      </button>
                      <button
                        onClick={() => onBuyOrSummonVehicle(kind, selectedColorHex, false)}
                        disabled={!canAfford}
                        className={`py-2 px-3 rounded text-xs font-medium border border-white/15 transition-colors whitespace-nowrap ${
                          canAfford
                            ? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200 cursor-pointer'
                            : 'bg-neutral-900 text-neutral-600 cursor-not-allowed'
                        }`}
                      >
                        {spec.isBoat ? 'Moor at Dock' : 'Park Outside'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Contracts / Missions Dispatch Modal */}
      {showMissions && (
        <div className="absolute inset-0 z-30 bg-black/65 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-2xl bg-neutral-950 border border-white/15 rounded-lg shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h2 className="font-display text-xl font-bold text-white">City Contracts</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Accept any contract directly or drive to its street beacon · Completed {hud.completedMissionCount}/{hud.availableMissions.length}
                </p>
              </div>
              <button
                onClick={() => setShowMissions(false)}
                className="p-2 rounded bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
                aria-label="Close Contracts"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[65vh] overflow-y-auto">
              {hud.availableMissions.map((m) => (
                <div
                  key={m.id}
                  className="bg-neutral-900/90 border border-white/10 rounded-lg p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                        {m.completed && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                        <span>{m.title}</span>
                      </span>
                      <span className="text-xs font-semibold text-emerald-400 tabular-nums">
                        +${m.rewardCash.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-400 mt-0.5">{m.category}</div>
                    <p className="text-xs text-neutral-400 mt-1.5">{m.description}</p>
                  </div>
                  <button
                    onClick={() => {
                      onStartMission(m.id);
                      setShowMissions(false);
                    }}
                    className="w-full py-2 px-3 rounded bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    {m.completed ? 'Replay Contract' : 'Accept Contract'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Compact Controls Popover */}
      {showHelp && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-neutral-950/95 border border-white/15 rounded-lg p-4 w-80 text-xs text-neutral-300 pointer-events-auto shadow-2xl">
          <div className="flex items-center justify-between mb-2 pb-2 border-b border-white/10">
            <span className="font-display font-bold text-white">Controls</span>
            <button onClick={() => setShowHelp(false)} className="text-neutral-400 hover:text-white cursor-pointer">
              Close
            </button>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between"><span>Move / Swim / Drive</span><span className="text-white font-medium">WASD / Arrows</span></div>
            <div className="flex justify-between"><span>Car, Boat, Shop, Mission</span><span className="text-white font-medium">F or E</span></div>
            <div className="flex justify-between"><span>Pay n Spray Repair</span><span className="text-white font-medium">R (at gas bay)</span></div>
            <div className="flex justify-between"><span>Jump / Climb Pier / Drift</span><span className="text-white font-medium">Space</span></div>
            <div className="flex justify-between"><span>Sprint / Fast Swim / Nitro</span><span className="text-white font-medium">Shift</span></div>
            <div className="flex justify-between"><span>Rotate Camera</span><span className="text-white font-medium">Drag Mouse / I J K L</span></div>
            <div className="flex justify-between"><span>Zoom / Mouselook</span><span className="text-white font-medium">Scroll / Mouselook</span></div>
            <div className="flex justify-between"><span>Fire / Aim Weapon</span><span className="text-white font-medium">Click / Right-Click</span></div>
            <div className="flex justify-between"><span>Switch Weapons</span><span className="text-white font-medium">1–5 or Q</span></div>
          </div>
        </div>
      )}

      {/* WASTED / BUSTED Cinematic Slow-Mo Overlay */}
      {(hud.wasted || hud.busted) && (() => {
        const t = hud.wastedTimer;
        const flashOpacity = hud.wasted ? Math.max(0, 0.48 - t * 1.1) : 0;
        const vignetteOpacity = hud.wasted ? Math.min(1, t / 0.65) : 0.9;
        const letterboxPct = hud.wasted ? Math.min(1, t / 0.45) : 1;
        const bannerVisible = hud.busted || t >= 0.45;
        const bannerOpacity = hud.busted ? 1 : Math.min(1, Math.max(0, (t - 0.45) / 0.45));
        const bannerScale = hud.busted ? 1 : 1.24 - 0.24 * Math.min(1, Math.max(0, (t - 0.45) / 0.5));
        const actionOpacity = hud.busted ? 1 : Math.min(1, Math.max(0, (t - 1.1) / 0.45));
        const hospitalFee = hud.wasted ? Math.min(150, hud.cash) : 0;

        return (
          <div className="absolute inset-0 z-30 pointer-events-auto overflow-hidden flex flex-col justify-between">
            {/* Radial noir vignette leaving center open for slow-mo ragdoll */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: vignetteOpacity,
                background: hud.busted
                  ? 'radial-gradient(circle at center, rgba(6,12,24,0.22) 25%, rgba(4,8,16,0.9) 100%)'
                  : 'radial-gradient(circle at center, rgba(16,8,10,0.14) 22%, rgba(5,5,8,0.92) 95%)',
              }}
            />

            {/* Impact crimson flash on fatal hit */}
            {flashOpacity > 0.01 && (
              <div
                className="absolute inset-0 pointer-events-none bg-red-600"
                style={{ opacity: flashOpacity }}
              />
            )}

            {/* Top 2.39:1 Cinema Letterbox Bar */}
            <div
              className="relative z-10 w-full h-14 md:h-20 bg-neutral-950 border-b border-white/10"
              style={{
                transform: `translateY(${(letterboxPct - 1) * 100}%)`,
              }}
            />

            {/* Center Iconic Horizontal WASTED / BUSTED Banner */}
            <div className="relative z-10 flex flex-col items-center justify-center px-4">
              {bannerVisible && (
                <div
                  className={`w-full max-w-4xl bg-neutral-950/90 border-y py-6 md:py-8 px-6 text-center shadow-2xl ${
                    hud.busted ? 'border-sky-500/50' : 'border-red-600/55'
                  }`}
                  style={{
                    opacity: bannerOpacity,
                    transform: `scale(${bannerScale.toFixed(3)})`,
                  }}
                >
                  <div
                    className={`font-display text-6xl md:text-8xl font-bold tracking-[0.2em] leading-none ${
                      hud.busted ? 'text-sky-400' : 'text-red-500'
                    }`}
                  >
                    {hud.busted ? 'BUSTED' : 'WASTED'}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs md:text-sm text-neutral-300">
                    <span className="font-medium text-neutral-100">{hud.wastedReason}</span>
                    {hospitalFee > 0 && (
                      <>
                        <span className="text-neutral-600" aria-hidden="true">·</span>
                        <span className="text-neutral-400 tabular-nums">
                          Hospital Discharge -${hospitalFee}
                        </span>
                      </>
                    )}
                  </div>

                  <div
                    className="mt-6 flex flex-col items-center gap-2"
                    style={{ opacity: actionOpacity }}
                  >
                    <button
                      onClick={onRespawn}
                      className="px-7 py-2.5 bg-white hover:bg-neutral-200 text-neutral-950 font-display font-bold text-sm rounded flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 shadow-lg"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Respawn at Suffolk Hospital</span>
                    </button>
                    <span className="text-[11px] text-neutral-400">
                      Press Space or Enter to continue
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom 2.39:1 Cinema Letterbox Bar */}
            <div
              className="relative z-10 w-full h-14 md:h-20 bg-neutral-950 border-t border-white/10"
              style={{
                transform: `translateY(${(1 - letterboxPct) * 100}%)`,
              }}
            />
          </div>
        );
      })()}
    </div>
  );
}
