import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Compass,
  Crosshair,
  Car,
  Gamepad2,
  MapPin,
  Moon,
  Play,
  Shield,
  Star,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DISTRICT_SPAWNS } from '../game/districts';
import type { CameraMode, HudSnapshot, TimeOfDayPreset, VehicleKind, WeaponKind } from '../game/types';
import { VEHICLE_SPECS } from '../game/vehicles';

type MenuTab = 'overview' | 'districts' | 'fleet' | 'controls';

interface CityMenuProps {
  mode: 'title' | 'pause';
  hud: HudSnapshot;
  onStart: (districtId?: string) => void;
  onPreviewDistrict: (districtId: string | null) => void;
  onResume: () => void;
  onFastTravel: (districtId: string) => void;
  onReturnToTitle: () => void;
  onSetTimeOfDay: (preset: TimeOfDayPreset) => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onToggleMute: () => void;
}

const VEHICLE_ORDER: VehicleKind[] = [
  'taxi',
  'suv',
  'sedan',
  'muscle',
  'police',
  'coupe',
  'sports',
  'supercar',
  'speedboat',
  'patrolboat',
  'yacht',
];

const ARSENAL_PREVIEW: { id: WeaponKind; name: string; summary: string; price: string }[] = [
  { id: 'pistol', name: 'Combat Pistol', summary: 'Standard semi-auto sidearm · Included at spawn', price: 'Starter' },
  { id: 'smg', name: 'Tactical SMG', summary: 'High-rate automatic submachine gun for street chases', price: '$1,100' },
  { id: 'shotgun', name: 'Pump Shotgun', summary: '5-pellet close-range stopper for roadblocks', price: '$1,650' },
  { id: 'rifle', name: 'Carbine Rifle', summary: 'Long-range precision automatic carbine', price: '$2,200' },
];

export function CityMenu({
  mode,
  hud,
  onStart,
  onPreviewDistrict,
  onResume,
  onFastTravel,
  onReturnToTitle,
  onSetTimeOfDay,
  onSetCameraMode,
  onToggleMute,
}: CityMenuProps) {
  const [activeTab, setActiveTab] = useState<MenuTab>('overview');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('suffolk');
  const [overviewCameraMode, setOverviewCameraMode] = useState<boolean>(true);

  const selectedDistrict =
    DISTRICT_SPAWNS.find((d) => d.id === selectedDistrictId) ?? DISTRICT_SPAWNS[0];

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

  const handleSelectDistrict = (districtId: string) => {
    setSelectedDistrictId(districtId);
    setOverviewCameraMode(false);
    if (mode === 'title') {
      onPreviewDistrict(districtId);
    }
  };

  const handleCityOverview = () => {
    setOverviewCameraMode(true);
    onPreviewDistrict(null);
  };

  const tabs: { id: MenuTab; label: string; icon: typeof Compass }[] = [
    { id: 'overview', label: mode === 'title' ? 'Play' : 'Dossier', icon: Play },
    { id: 'districts', label: mode === 'title' ? 'Districts' : 'Travel', icon: MapPin },
    { id: 'fleet', label: 'Fleet & Gear', icon: Car },
    { id: 'controls', label: 'Controls', icon: Gamepad2 },
  ];

  return (
    <div className="absolute inset-0 z-30 flex pointer-events-none overflow-hidden">
      {/* Directional gradient scrim letting the live 3D city shine through on the right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,9,13,0.94) 0%, rgba(7,9,13,0.86) 38%, rgba(7,9,13,0.28) 68%, rgba(7,9,13,0.12) 100%)',
        }}
      />

      {/* Left Architectural Command Rail */}
      <aside className="relative z-10 w-full lg:w-[540px] h-full flex flex-col justify-between bg-[#080a0f]/82 border-r border-white/10 pointer-events-auto">
        {/* Header / Brand Zone */}
        <div className="px-6 md:px-8 pt-6 pb-5 border-b border-white/10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-amber-400/90 tracking-wide">
                Pacific Coast Metropolis · Open-World Action
              </div>
              <h1 className="font-display text-4xl md:text-5xl font-bold tracking-[0.04em] text-white mt-1 leading-none">
                VALE BAY
              </h1>
            </div>
            {mode === 'pause' && (
              <div className="text-right">
                <div className="text-[11px] text-neutral-400">Cash on Hand</div>
                <div className="font-display text-xl font-bold text-emerald-400 tabular-nums">
                  ${hud.cash.toLocaleString()}
                </div>
              </div>
            )}
          </div>

          {/* Primary Navigation Tabs */}
          <nav className="mt-5 grid grid-cols-4 gap-1 bg-neutral-900/90 p-1 rounded-md border border-white/10">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-2 rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-500 text-neutral-950'
                      : 'text-neutral-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto px-6 md:px-8 py-5 space-y-6">
          {activeTab === 'overview' && (
            <>
              {mode === 'title' ? (
                <>
                  <div>
                    <p className="text-sm text-neutral-300 leading-relaxed">
                      Explore a massive coastal metropolis surrounded by navigable oceans and offshore islands. Swim out from sandy beaches, pilot speedboats and yachts, rob Globe Oil stations, and outrun LCPD patrols by land or sea.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-neutral-400 tabular-nums">
                      <span>8 Districts & Islands</span>
                      <span aria-hidden="true">·</span>
                      <span>11 Cars & Boats</span>
                      <span aria-hidden="true">·</span>
                      <span>10 Contracts</span>
                    </div>
                  </div>

                  {/* Live Time of Day Switcher */}
                  <div className="border-t border-white/10 pt-5">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold text-neutral-200">
                        City Atmosphere
                      </span>
                      <span className="text-[11px] text-neutral-400">
                        Updates live 3D skyline
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 bg-neutral-900/90 p-1 rounded-md border border-white/10">
                      {timeOptions.map((opt) => {
                        const Icon = opt.icon;
                        const active = hud.timeOfDay === opt.id;
                        return (
                          <button
                            key={opt.id}
                            onClick={() => onSetTimeOfDay(opt.id)}
                            className={`py-2 px-2 rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-white text-neutral-950 font-semibold'
                                : 'text-neutral-300 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Starting District Picker */}
                  <div className="border-t border-white/10 pt-5">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold text-neutral-200">
                        Starting Neighborhood
                      </span>
                      <button
                        onClick={handleCityOverview}
                        className="text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                      >
                        City Flyover View
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {DISTRICT_SPAWNS.slice(0, 6).map((d) => {
                        const selected = selectedDistrictId === d.id && !overviewCameraMode;
                        return (
                          <button
                            key={d.id}
                            onClick={() => handleSelectDistrict(d.id)}
                            className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-amber-500/15 border-amber-400/70'
                                : 'bg-neutral-900/70 border-white/10 hover:border-white/25 hover:bg-neutral-900'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-sm text-white truncate">
                                {d.name}
                              </span>
                            </div>
                            <div className="text-[11px] text-neutral-400 mt-0.5 truncate">
                              {d.zoneLabel} · {d.landmarks[0]}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Pause Mode: Player Status Dossier */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-neutral-900/80 border border-white/10 rounded-md p-3.5">
                      <div className="text-[11px] text-neutral-400">Current District</div>
                      <div className="font-display font-bold text-sm text-white mt-1 truncate">
                        {hud.districtName}
                      </div>
                    </div>
                    <div className="bg-neutral-900/80 border border-white/10 rounded-md p-3.5">
                      <div className="text-[11px] text-neutral-400">Police Heat</div>
                      <div className="mt-1.5 flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((starIdx) => (
                          <Star
                            key={starIdx}
                            className={`w-4 h-4 ${
                              starIdx <= hud.wantedLevel
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-neutral-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="bg-neutral-900/80 border border-white/10 rounded-md p-3.5">
                      <div className="flex items-center justify-between text-[11px] text-neutral-400">
                        <span>Health & Armor</span>
                        <span className="tabular-nums text-neutral-200">
                          {hud.health}% / {hud.armor}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${hud.health}%` }}
                        />
                      </div>
                    </div>
                    <div className="bg-neutral-900/80 border border-white/10 rounded-md p-3.5">
                      <div className="text-[11px] text-neutral-400">Career Progress</div>
                      <div className="mt-1 text-xs text-neutral-200 tabular-nums">
                        {hud.completedMissionCount}/{hud.availableMissions.length} Contracts · {hud.ownedVehicles.length}/11 Fleet
                      </div>
                    </div>
                  </div>

                  {/* Time of Day & Camera Switcher */}
                  <div className="border-t border-white/10 pt-5 space-y-4">
                    <div>
                      <div className="text-xs font-semibold text-neutral-200 mb-2">
                        Time of Day
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 bg-neutral-900/90 p-1 rounded-md border border-white/10">
                        {timeOptions.map((opt) => {
                          const Icon = opt.icon;
                          const active = hud.timeOfDay === opt.id;
                          return (
                            <button
                              key={opt.id}
                              onClick={() => onSetTimeOfDay(opt.id)}
                              className={`py-2 px-2 rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-amber-500 text-neutral-950 font-semibold'
                                  : 'text-neutral-300 hover:text-white hover:bg-white/5'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-neutral-200 mb-2 flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-neutral-400" />
                        <span>Camera View</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 bg-neutral-900/90 p-1 rounded-md border border-white/10">
                        {cameraOptions.map((cam) => (
                          <button
                            key={cam.id}
                            onClick={() => onSetCameraMode(cam.id)}
                            className={`py-2 px-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              hud.cameraMode === cam.id
                                ? 'bg-white text-neutral-950 font-semibold'
                                : 'text-neutral-300 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            {cam.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {activeTab === 'districts' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-neutral-400 pb-1">
                <span>
                  {mode === 'title'
                    ? 'Select a district to preview its skyline, then deploy directly.'
                    : hud.wantedLevel > 0
                      ? 'Clear your LCPD wanted stars before fast traveling.'
                      : 'Select any neighborhood to fast travel across Vale Bay.'}
                </span>
              </div>

              {DISTRICT_SPAWNS.map((d) => {
                const selected = selectedDistrictId === d.id;
                return (
                  <div
                    key={d.id}
                    onClick={() => handleSelectDistrict(d.id)}
                    className={`p-3.5 rounded-md border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-neutral-900 border-amber-400/70'
                        : 'bg-neutral-900/60 border-white/10 hover:border-white/25 hover:bg-neutral-900/90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-display font-bold text-sm text-white">
                          {d.name}
                        </div>
                        <div className="text-[11px] text-amber-400/90 mt-0.5">
                          {d.zoneLabel}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (mode === 'title') {
                            onStart(d.id);
                          } else {
                            onFastTravel(d.id);
                          }
                        }}
                        disabled={mode === 'pause' && hud.wantedLevel > 0}
                        className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          mode === 'pause' && hud.wantedLevel > 0
                            ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                            : 'bg-amber-500 hover:bg-amber-400 text-neutral-950 cursor-pointer'
                        }`}
                      >
                        {mode === 'title' ? 'Deploy Here' : 'Travel Here'}
                      </button>
                    </div>
                    <p className="text-xs text-neutral-300 mt-2 leading-snug">
                      {d.summary}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                      {d.landmarks.map((lm, i) => (
                        <span key={lm} className="inline-flex items-center gap-1.5">
                          {i > 0 && <span aria-hidden="true">·</span>}
                          <span>{lm}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'fleet' && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-sm font-bold text-white">
                    Showroom & Street Vehicles
                  </h2>
                  <span className="text-[11px] text-neutral-400 tabular-nums">
                    Auto Exotics & Liberty Motors
                  </span>
                </div>
                <div className="space-y-2">
                  {VEHICLE_ORDER.map((kind) => {
                    const spec = VEHICLE_SPECS[kind];
                    const topMph = Math.round(spec.maxSpeed * 2.237);
                    const owned = hud.ownedVehicles.includes(kind);
                    const speedPct = Math.min(100, Math.round((topMph / 100) * 100));
                    return (
                      <div
                        key={kind}
                        className="p-3 rounded-md bg-neutral-900/75 border border-white/10"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-white">
                            {spec.displayName}
                          </span>
                          <span className="text-xs font-semibold tabular-nums text-emerald-400 flex items-center gap-1">
                            {owned ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Owned</span>
                              </>
                            ) : (
                              `$${spec.price.toLocaleString()}`
                            )}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-neutral-400 tabular-nums">
                          <span>Top Speed {topMph} MPH · Grip {spec.grip.toFixed(1)}</span>
                        </div>
                        <div className="mt-2 h-1 w-full bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400"
                            style={{ width: `${speedPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-white/10 pt-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-red-400" />
                    <span>Liberty Arms Arsenal</span>
                  </h2>
                  <span className="text-[11px] text-neutral-400">Keys 1–5 / Q</span>
                </div>
                <div className="space-y-2">
                  {ARSENAL_PREVIEW.map((w) => {
                    const owned = hud.ownedWeapons.includes(w.id);
                    return (
                      <div
                        key={w.id}
                        className="p-3 rounded-md bg-neutral-900/75 border border-white/10 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-display font-bold text-xs text-white flex items-center gap-1.5">
                            <span>{w.name}</span>
                            {owned && (
                              <span className="text-[11px] font-medium text-emerald-400">
                                · Equipped
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-neutral-400 mt-0.5">
                            {w.summary}
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-neutral-200 tabular-nums whitespace-nowrap">
                          {w.price}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'controls' && (
            <div className="space-y-5 text-xs">
              <div>
                <h2 className="font-display text-sm font-bold text-white mb-2.5 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  <span>On Foot & Combat</span>
                </h2>
                <div className="divide-y divide-white/10 border border-white/10 rounded-md bg-neutral-900/70">
                  {[
                    ['Move / Swim', 'W A S D / Arrow Keys'],
                    ['Sprint / Swim Fast', 'Shift'],
                    ['Jump / Climb onto Pier', 'Space'],
                    ['Car, Boat, Shop, Mission', 'F'],
                    ['Pick Up Dropped Cash', 'E'],
                    ['Aim / Fire Weapon', 'Right-Click / Left-Click'],
                    ['Switch Weapons', '1–5 or Q'],
                  ].map(([action, key]) => (
                    <div key={action} className="flex items-center justify-between px-3.5 py-2.5">
                      <span className="text-neutral-300">{action}</span>
                      <span className="font-semibold text-white tabular-nums">{key}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="font-display text-sm font-bold text-white mb-2.5 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-sky-400" />
                  <span>Driving & Services</span>
                </h2>
                <div className="divide-y divide-white/10 border border-white/10 rounded-md bg-neutral-900/70">
                  {[
                    ['Accelerate / Brake & Reverse', 'W / S'],
                    ['Steer Left / Right', 'A / D'],
                    ['Handbrake Drift', 'Space'],
                    ['Nitro Boost', 'Shift'],
                    ['Horn', 'H or G'],
                    ['Pay n Spray Repair & Respray', 'R (inside gas bay)'],
                  ].map(([action, key]) => (
                    <div key={action} className="flex items-center justify-between px-3.5 py-2.5">
                      <span className="text-neutral-300">{action}</span>
                      <span className="font-semibold text-white tabular-nums">{key}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="font-display text-sm font-bold text-white mb-2.5 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Camera & City Menu</span>
                </h2>
                <div className="divide-y divide-white/10 border border-white/10 rounded-md bg-neutral-900/70">
                  {[
                    ['Orbit Camera', 'Drag Mouse / I J K L'],
                    ['Zoom Camera', 'Mouse Wheel'],
                    ['Cycle Camera View', 'C'],
                    ['Pause / City Menu', 'P or Esc'],
                  ].map(([action, key]) => (
                    <div key={action} className="flex items-center justify-between px-3.5 py-2.5">
                      <span className="text-neutral-300">{action}</span>
                      <span className="font-semibold text-white tabular-nums">{key}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pinned Bottom Action Bar */}
        <div className="px-6 md:px-8 py-4 border-t border-white/10 bg-[#07090d]/95 flex flex-wrap items-center justify-between gap-3">
          {mode === 'title' ? (
            <button
              onClick={() => onStart(overviewCameraMode ? undefined : selectedDistrictId)}
              className="flex-1 min-w-[180px] py-3 px-6 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-display font-bold text-sm tracking-wide rounded flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
            >
              <span>
                {overviewCameraMode ? 'Enter City' : `Enter at ${selectedDistrict.name}`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onResume}
              className="flex-1 min-w-[160px] py-3 px-6 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-display font-bold text-sm tracking-wide rounded flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
            >
              <span>Resume City</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={onToggleMute}
              className="py-3 px-4 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-white/15 text-xs font-medium rounded transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{hud.muted ? 'Muted' : 'Audio'}</span>
            </button>

            {mode === 'pause' && (
              <button
                onClick={onReturnToTitle}
                className="py-3 px-4 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-white/15 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                Title Screen
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Right Open 3D City Viewport Framing */}
      <div className="hidden lg:flex flex-1 flex-col justify-between p-8 pointer-events-none">
        <div className="flex flex-col items-end gap-2">
          <div className="bg-[#080a0f]/80 border border-white/12 rounded-md px-4 py-2 text-xs text-neutral-200 flex items-center gap-2.5 pointer-events-auto">
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-medium text-white">
              {mode === 'title'
                ? overviewCameraMode
                  ? 'Vale Bay Aerial Flyover'
                  : selectedDistrict.name
                : hud.districtName}
            </span>
            <span className="text-neutral-500" aria-hidden="true">·</span>
            <span className="text-neutral-300 capitalize">{hud.timeOfDay}</span>
            {mode === 'title' && !overviewCameraMode && (
              <>
                <span className="text-neutral-500" aria-hidden="true">·</span>
                <button
                  onClick={handleCityOverview}
                  className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer whitespace-nowrap"
                >
                  Reset Camera
                </button>
              </>
            )}
          </div>
          {mode === 'title' && (
            <div className="bg-[#080a0f]/75 border border-white/10 rounded px-3 py-1 text-[11px] text-neutral-300">
              Drag sky to rotate camera · Scroll to zoom
            </div>
          )}
        </div>

        {/* Bottom-Right Live District Spotlight */}
        <div className="self-end max-w-sm bg-[#080a0f]/85 border border-white/12 rounded-md p-5 pointer-events-auto">
          <div className="text-[11px] font-medium text-amber-400">
            {mode === 'title' ? 'Featured District' : 'Quick Travel Target'}
          </div>
          <div className="font-display text-xl font-bold text-white mt-0.5">
            {selectedDistrict.name}
          </div>
          <p className="text-xs text-neutral-300 mt-1.5 leading-relaxed">
            {selectedDistrict.summary}
          </p>
          <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            <span className="text-[11px] text-neutral-400 truncate">
              {selectedDistrict.landmarks.join(' · ')}
            </span>
            <button
              onClick={() =>
                mode === 'title'
                  ? onStart(selectedDistrict.id)
                  : onFastTravel(selectedDistrict.id)
              }
              disabled={mode === 'pause' && hud.wantedLevel > 0}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'pause' && hud.wantedLevel > 0
                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                  : 'bg-white hover:bg-neutral-200 text-neutral-950 cursor-pointer'
              }`}
            >
              {mode === 'title' ? 'Spawn Here' : 'Travel'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
