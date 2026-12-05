import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { ProceduralAudio } from './audio';
import {
  animateHumanoid,
  animateSwimming,
  createHumanoidRig,
  resetHumanoidPose,
  type HumanoidRig,
  type PedNpc,
  type RagdollState,
} from './character';
import { DISTRICT_SPAWNS } from './districts';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import {
  buildMissionStatus,
  createMissionTriggers,
  MISSION_CATALOG,
  type ActiveMissionState,
} from './missions';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  CameraMode,
  CashDeltaEvent,
  HudSnapshot,
  MinimapBlip,
  ShopKind,
  TimeOfDayPreset,
  VehicleKind,
  WeaponKind,
} from './types';
import { createVehicle, VEHICLE_SPECS, type VehicleInstance } from './vehicles';
import {
  buildCityWorld,
  getWaterHeight,
  ROAD_COORDS,
  WATER_LEVEL,
  WORLD_MAX,
  WORLD_MIN,
  type CityWorld,
} from './world';

const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _dir = new THREE.Vector3();

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
}

interface DroppedCash {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  amount: number;
  life: number;
  mesh: THREE.Group;
  ring: THREE.Mesh;
}

interface ActiveRobberyState {
  stationId: string;
  stationName: string;
  x: number;
  z: number;
  progress: number;
  lootEstimate: number;
  beepTimer: number;
}

interface SkyTheme {
  topColor: number;
  horizonColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
  envIntensity: number;
  windowGlow: number;
  streetGlow: number;
  headlightsOn: boolean;
  roadWetness: number;
}

const SKY_THEMES: Record<TimeOfDayPreset, SkyTheme> = {
  sunset: {
    topColor: 0x3b4859,
    horizonColor: 0xc29268,
    fogColor: 0x99806e,
    fogDensity: 0.00145,
    sunColor: 0xffba7a,
    sunIntensity: 2.35,
    sunPos: [-135, 44, -95],
    hemiSky: 0x7e92a8,
    hemiGround: 0x453b34,
    hemiIntensity: 0.88,
    exposure: 1.02,
    envIntensity: 0.72,
    windowGlow: 0.5,
    streetGlow: 0.85,
    headlightsOn: true,
    roadWetness: 0.75,
  },
  day: {
    topColor: 0x4f789c,
    horizonColor: 0xaab8c4,
    fogColor: 0x99a6b2,
    fogDensity: 0.0011,
    sunColor: 0xfff3de,
    sunIntensity: 2.65,
    sunPos: [95, 130, -65],
    hemiSky: 0x9db4cc,
    hemiGround: 0x4b4a45,
    hemiIntensity: 0.92,
    exposure: 1.04,
    envIntensity: 0.82,
    windowGlow: 0.1,
    streetGlow: 0.08,
    headlightsOn: false,
    roadWetness: 0.35,
  },
  dusk: {
    topColor: 0x162238,
    horizonColor: 0x6e4f4b,
    fogColor: 0x3b3842,
    fogDensity: 0.00175,
    sunColor: 0xe88d67,
    sunIntensity: 1.35,
    sunPos: [-155, 18, 60],
    hemiSky: 0x455a7d,
    hemiGround: 0x262124,
    hemiIntensity: 0.75,
    exposure: 0.98,
    envIntensity: 0.56,
    windowGlow: 1.15,
    streetGlow: 1.6,
    headlightsOn: true,
    roadWetness: 0.88,
  },
  night: {
    topColor: 0x070b12,
    horizonColor: 0x141d2b,
    fogColor: 0x0c111a,
    fogDensity: 0.00185,
    sunColor: 0x6b8cb8,
    sunIntensity: 0.85,
    sunPos: [80, 110, 80],
    hemiSky: 0x263854,
    hemiGround: 0x121417,
    hemiIntensity: 0.65,
    exposure: 1.0,
    envIntensity: 0.42,
    windowGlow: 1.65,
    streetGlow: 2.3,
    headlightsOn: true,
    roadWetness: 0.95,
  },
};

const LibertyColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uWasted: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uWasted;
    varying vec2 vUv;
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      float luma = dot(col.rgb, vec3(0.299, 0.587, 0.114));
      vec3 muted = mix(vec3(luma), col.rgb, 0.86);
      vec3 graded = muted * vec3(1.04, 1.0, 0.94);
      vec3 wastedTone = vec3(luma * 1.06, luma * 0.92, luma * 0.92);
      graded = mix(graded, wastedTone, uWasted * 0.92);
      vec2 uv = vUv - 0.5;
      float vig = smoothstep(0.85, 0.25 - uWasted * 0.12, dot(uv, uv) * (1.15 + uWasted * 0.45));
      gl_FragColor = vec4(graded * mix(0.82 - uWasted * 0.28, 1.0, vig), col.a);
    }
  `,
};

const CAR_PALETTE = [
  0xb91c1c,
  0x1d4ed8,
  0xe5e7eb,
  0x1f2937,
  0xd97706,
  0x0f766e,
  0x64748b,
];

const WEAPON_ORDER: WeaponKind[] = ['unarmed', 'pistol', 'smg', 'shotgun', 'rifle'];

export class ValeBayEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;

  private textures!: ProceduralTextureSet;
  private mats!: MaterialLibrary;
  private world!: CityWorld;
  private audio = new ProceduralAudio();

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private playerHeadlight!: THREE.SpotLight;
  private skyMesh!: THREE.Mesh;
  private skyMat!: THREE.MeshBasicMaterial;
  private skyCanvas!: HTMLCanvasElement;
  private skyCtx!: CanvasRenderingContext2D;
  private skyTex!: THREE.CanvasTexture;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private colorGradePass: ShaderPass | null = null;

  private playerRig!: HumanoidRig;
  private playerRagdoll: RagdollState | null = null;
  private lastHitDirX = 0;
  private lastHitDirZ = -1;
  private lastHitForce = 6.8;
  private vehicles: VehicleInstance[] = [];
  private peds: PedNpc[] = [];
  private activeVehicle: VehicleInstance | null = null;
  private missionSystem!: ReturnType<typeof createMissionTriggers>;
  private activeMission: ActiveMissionState | null = null;
  private completedMissions = new Set<string>();

  // Pooled FX
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private skidPool: THREE.Mesh[] = [];
  private skidCursor = 0;
  private skidGeo!: THREE.BufferGeometry;
  private skidMat!: THREE.MeshBasicMaterial;
  private tracers: TracerBeam[] = [];
  private tracerGeo!: THREE.BufferGeometry;
  private tracerMat!: THREE.MeshBasicMaterial;
  private droppedCash: DroppedCash[] = [];
  private cashBillGeo!: THREE.BufferGeometry;
  private cashBillMat!: THREE.MeshStandardMaterial;
  private cashBandGeo!: THREE.BufferGeometry;
  private cashBandMat!: THREE.MeshStandardMaterial;
  private cashRingGeo!: THREE.BufferGeometry;
  private cashRingMat!: THREE.MeshBasicMaterial;

  // Game & Economy State
  private started = false;
  private paused = false;
  private wasted = false;
  private previewFocus = { x: -35, y: 14, z: 10, radius: 132, height: 38 };
  private previewCamCur = { x: -35, y: 14, z: 10, radius: 132, height: 38 };
  private menuCamYaw = 0.62;
  private menuCamPitch = 0.24;
  private menuCamDistOffset = 0;
  private menuCamIdle = 2.0;
  private busted = false;
  private wastedReason = '';
  private wastedTimer = 0;
  private timeOfDay: TimeOfDayPreset = 'sunset';
  private cameraMode: CameraMode = 'chase';

  private playerX = -152;
  private playerY = 0.02;
  private playerZ = 38;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private playerWalkPhase = 0;
  private isSwimming = false;
  private swimPhase = 0;
  private swimRippleTimer = 0;
  private boatFireTimers = new Map<number, number>();
  private health = 100;
  private armor = 50;
  private cash = 2500;
  private cashDelta: CashDeltaEvent | null = null;
  private cashDeltaTimer = 0;
  private cashDeltaSeq = 1;

  private weapon: WeaponKind = 'pistol';
  private ownedWeapons = new Set<WeaponKind>(['unarmed', 'pistol']);
  private ammoByWeapon: Record<WeaponKind, number> = {
    unarmed: 0,
    pistol: 64,
    smg: 0,
    shotgun: 0,
    rifle: 0,
  };
  private ownedVehicles = new Set<VehicleKind>();
  private activeShop: ShopKind = null;
  private activeShopName = '';
  private activeDealerId: string | null = null;
  private activeRobbery: ActiveRobberyState | null = null;

  private shootCooldown = 0;
  private nitroPct = 100;
  private tripDriveDist = 0;
  private tripDriveTime = 0;

  private wantedLevel = 0;
  private wantedCooldown = 0;
  private bustedTimer = 0;
  private trafficPhase: 'ns' | 'ew' = 'ns';

  private bannerText: string | null = null;
  private bannerSubtext: string | null = null;
  private bannerTimer = 0;

  // Camera & Input State
  private camYaw = Math.PI;
  private camPitch = 0.24;
  private camDistOffset = 0;
  private camPos = new THREE.Vector3(-152, 6, 52);
  private camLook = new THREE.Vector3(-152, 1.5, 38);
  private camIdleTimer = 0;
  private pointerLocked = false;
  private isDraggingMouse = false;
  private isTouchDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private touchStartX = 0;
  private touchStartY = 0;
  private dragMovedDist = 0;
  private isAiming = false;
  private keys: Record<string, boolean> = {};
  private mouseDownLeft = false;

  // Loop & Timers
  private clock = new THREE.Clock();
  private frameId = 0;
  private hudThrottle = 0;
  private nextEntityId = 1;
  private contextLost = false;
  private disposed = false;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.init();
  }

  private detectSoftwareGl(): boolean {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private init() {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      64,
      this.container.clientWidth / Math.max(1, this.container.clientHeight),
      0.2,
      2200,
    );

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.72;
    pmremGenerator.dispose();

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createMaterialLibrary(this.textures, this.isSoftwareGl);

    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 32;
    this.skyCanvas.height = 256;
    this.skyCtx = this.skyCanvas.getContext('2d')!;
    this.skyTex = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    this.skyMat = new THREE.MeshBasicMaterial({ map: this.skyTex, side: THREE.BackSide, fog: false });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1550, 24, 16), this.skyMat);
    this.scene.add(this.skyMesh);

    this.camPos.set(
      this.previewCamCur.x + Math.cos(this.menuCamYaw) * this.previewCamCur.radius,
      this.previewCamCur.height,
      this.previewCamCur.z + Math.sin(this.menuCamYaw) * this.previewCamCur.radius,
    );
    this.camLook.set(this.previewCamCur.x, this.previewCamCur.y, this.previewCamCur.z);

    this.hemiLight = new THREE.HemisphereLight(0x7da4d4, 0x5c4636, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb36b, 2.8);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9ac5ff, 0.45);
    this.rimLight.position.set(120, 60, -140);
    this.scene.add(this.rimLight);

    this.playerHeadlight = new THREE.SpotLight(0xfff4d6, 0, 65, Math.PI / 4.8, 0.45, 1.4);
    this.scene.add(this.playerHeadlight);
    this.scene.add(this.playerHeadlight.target);

    this.world = buildCityWorld(this.mats, this.isSoftwareGl);
    this.scene.add(this.world.group);

    this.playerRig = createHumanoidRig(this.mats, {
      jacketColor: 0x3b3d30,
      pantsColor: 0x202632,
      skinColor: 0xd49c78,
      hairColor: 0x1c1714,
    });
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.scene.add(this.playerRig.group);

    this.spawnInitialVehicles();
    this.spawnPedestrians();
    this.missionSystem = createMissionTriggers(this.scene);
    this.applyTimeOfDay(this.timeOfDay);
    this.initPooledEffects();

    if (!this.isSoftwareGl) {
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.42, 0.88);
      this.composer.addPass(this.bloomPass);
      this.colorGradePass = new ShaderPass(LibertyColorGradeShader);
      this.composer.addPass(this.colorGradePass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.pushHud();
    this.tick();
  }

  private initPooledEffects() {
    const pCount = 120;
    const pGeo = new THREE.SphereGeometry(0.32, 6, 6);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, pCount);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    for (let i = 0; i < pCount; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }

    this.skidGeo = new THREE.PlaneGeometry(0.42, 1.35);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0c0e,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(this.skidGeo, this.skidMat);
      m.visible = false;
      this.scene.add(m);
      this.skidPool.push(m);
    }

    this.tracerGeo = new THREE.BoxGeometry(0.05, 0.05, 3.2);
    this.tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe082 });

    this.cashBillGeo = new THREE.BoxGeometry(0.38, 0.09, 0.2);
    this.cashBillMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: new THREE.Color(0x15803d),
      emissiveIntensity: 0.45,
      roughness: 0.5,
      metalness: 0.05,
    });
    this.cashBandGeo = new THREE.BoxGeometry(0.11, 0.1, 0.21);
    this.cashBandMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.4,
      metalness: 0.1,
    });
    this.cashRingGeo = new THREE.RingGeometry(0.42, 0.56, 20);
    this.cashRingGeo.rotateX(-Math.PI / 2);
    this.cashRingMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    maxLife: number,
    hex: number,
  ) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color.setHex(hex);
  }

  private spawnSkidmark(x: number, z: number, yaw: number) {
    const m = this.skidPool[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % this.skidPool.length;
    m.position.set(x, 0.038, z);
    m.rotation.y = yaw;
    m.visible = true;
  }

  private spawnInitialVehicles() {
    // Starter rides near player spawn
    this.spawnCar('sports', -154, 48, 0, false, false, 0xb91c1c);
    this.spawnCar('muscle', -164, 52, Math.PI, false, false, 0xd97706);
    this.spawnCar('suv', 40, 12, Math.PI / 2, false, false, 0x1f2937);

    // Coastal / Pier parked rides
    this.spawnCar('coupe', -246, 12, -Math.PI / 2, false, false, 0x2563eb);
    this.spawnCar('sports', -472, -80, -Math.PI / 2, false, false, 0xd97706);

    // Showroom Display Cars at Star Junction Auto Exotics (-40, 40)
    const show1 = this.spawnCar('supercar', -56, 48, 0.35, false, false, 0xdc2626);
    show1.y = 0.48;
    show1.group.position.y = 0.48;
    const show2 = this.spawnCar('coupe', -24, 48, -0.35, false, false, 0x2563eb);
    show2.y = 0.48;
    show2.group.position.y = 0.48;

    // Showroom Display Car at Algonquin Liberty Motors (40, -120)
    const show3 = this.spawnCar('sedan', 24, -112, 0.4, false, false, 0x0f766e);
    show3.y = 0.48;
    show3.group.position.y = 0.48;

    // Showroom Display Car at Bayshore Marina & Exotics (-200, 200)
    const show4 = this.spawnCar('supercar', -184, 208, -0.35, false, false, 0xe5e7eb);
    show4.y = 0.48;
    show4.group.position.y = 0.48;

    // Moored Drivable Boats around Harbor Piers & Offshore Islands
    this.spawnCar('speedboat', -318, 16, -Math.PI * 0.5, false, false, 0xb91c1c);
    this.spawnCar('patrolboat', -318, -16, -Math.PI * 0.5, false, false, 0x14171d);
    this.spawnCar('yacht', -64, 314, Math.PI * 0.15, false, false, 0xf8fafc);
    this.spawnCar('speedboat', -98, 316, 0.05, false, false, 0x0284c7);
    this.spawnCar('patrolboat', 316, 62, Math.PI * 0.5, false, false, 0x14171d);
    this.spawnCar('speedboat', 316, 98, Math.PI * 0.5, false, false, 0xd97706);
    this.spawnCar('speedboat', -422, -24, Math.PI * 0.45, false, false, 0x0f766e);
    this.spawnCar('speedboat', -366, 248, Math.PI * 0.35, false, false, 0xb91c1c);
    this.spawnCar('yacht', 136, -378, -Math.PI * 0.25, false, false, 0xf8fafc);
    this.spawnCar('speedboat', 338, 276, -Math.PI * 0.4, false, false, 0x2563eb);

    // AI Cruising Offshore Ocean Boats
    const oceanCruisers: { kind: VehicleKind; x: number; z: number; yaw: number; color: number }[] = [
      { kind: 'speedboat', x: -370, z: 110, yaw: 0.2, color: 0x0284c7 },
      { kind: 'yacht', x: 350, z: -180, yaw: -2.2, color: 0xf8fafc },
      { kind: 'speedboat', x: -60, z: -380, yaw: 1.5, color: 0xd97706 },
    ];
    oceanCruisers.forEach((b, idx) => {
      const boat = this.spawnCar(b.kind, b.x, b.z, b.yaw, true, false, b.color);
      boat.aiDir = idx % 2 === 0 ? 1 : -1;
      boat.aiSpeed = 12 + idx * 2;
      boat.y = WATER_LEVEL - 0.14;
      boat.group.position.y = boat.y;
    });

    const trafficSpecs: { kind: VehicleKind; axis: 'x' | 'z'; road: number; offset: number; dir: 1 | -1 }[] = [
      { kind: 'taxi', axis: 'z', road: -240, offset: -120, dir: 1 },
      { kind: 'taxi', axis: 'z', road: -160, offset: -90, dir: 1 },
      { kind: 'suv', axis: 'z', road: -80, offset: 40, dir: -1 },
      { kind: 'muscle', axis: 'z', road: 0, offset: -40, dir: 1 },
      { kind: 'sports', axis: 'z', road: 80, offset: 95, dir: -1 },
      { kind: 'sedan', axis: 'z', road: 160, offset: -130, dir: 1 },
      { kind: 'coupe', axis: 'z', road: 240, offset: 60, dir: -1 },
      { kind: 'taxi', axis: 'x', road: 0, offset: -110, dir: 1 },
      { kind: 'sedan', axis: 'x', road: -80, offset: 50, dir: -1 },
      { kind: 'suv', axis: 'x', road: -160, offset: -70, dir: 1 },
      { kind: 'coupe', axis: 'x', road: 80, offset: -60, dir: 1 },
      { kind: 'taxi', axis: 'x', road: 160, offset: 30, dir: -1 },
      { kind: 'muscle', axis: 'x', road: 240, offset: -140, dir: 1 },
    ];

    trafficSpecs.forEach((t, idx) => {
      const laneOffset = t.dir * 3.6;
      const x = t.axis === 'z' ? t.road + laneOffset : t.offset;
      const z = t.axis === 'z' ? t.offset : t.road - laneOffset;
      const yaw =
        t.axis === 'z'
          ? t.dir > 0
            ? 0
            : Math.PI
          : t.dir > 0
            ? Math.PI / 2
            : -Math.PI / 2;
      const color = CAR_PALETTE[(idx + 1) % CAR_PALETTE.length];
      const car = this.spawnCar(t.kind, x, z, yaw, true, false, color);
      car.aiAxis = t.axis;
      car.aiDir = t.dir;
      car.aiSpeed = 13 + (idx % 3) * 1.8;
    });
  }

  private spawnCar(
    kind: VehicleKind,
    x: number,
    z: number,
    yaw: number,
    isTraffic: boolean,
    isPolice: boolean,
    colorHex: number,
  ): VehicleInstance {
    const car = createVehicle(this.nextEntityId++, kind, colorHex, this.mats);
    car.x = x;
    car.z = z;
    car.y = car.spec.isBoat ? WATER_LEVEL - 0.14 : this.world.getGroundHeight(x, z);
    car.yaw = yaw;
    car.isTraffic = isTraffic;
    car.isPolice = isPolice;
    car.hasDriver = isTraffic || isPolice;
    car.sirenActive = isPolice;
    car.group.position.set(car.x, car.y, car.z);
    car.group.rotation.y = yaw;
    this.scene.add(car.group);
    this.vehicles.push(car);
    return car;
  }

  private spawnPedestrians() {
    const jackets = [0x991b1b, 0x1e40af, 0x065f46, 0x7c2d12, 0x4b5563, 0xbe185d];
    const skins = [0xe0ac88, 0xc6865c, 0x8d5524, 0xf1c27d];

    for (let i = 0; i < 24; i++) {
      const roadIdx = i % ROAD_COORDS.length;
      const road = ROAD_COORDS[roadIdx];
      const alongX = i % 2 === 0;
      const side = i % 4 < 2 ? 10.5 : -10.5;
      const posAlong = -210 + ((i * 53) % 420);
      const x = alongX ? posAlong : road + side;
      const z = alongX ? road + side : posAlong;

      const rig = createHumanoidRig(this.mats, {
        jacketColor: jackets[i % jackets.length],
        pantsColor: 0x22262e,
        skinColor: skins[i % skins.length],
        hairColor: 0x1b1614,
      });
      rig.group.position.set(x, 0.12, z);
      this.scene.add(rig.group);

      this.peds.push({
        id: this.nextEntityId++,
        rig,
        x,
        z,
        yaw: alongX ? Math.PI / 2 : 0,
        speed: 1.9 + (i % 3) * 0.35,
        walkPhase: i * 0.9,
        isPolice: false,
        isHostile: false,
        hp: 50,
        alive: true,
        fleeing: false,
        respawnTimer: 0,
        shootCooldown: 0,
        targetYaw: alongX ? Math.PI / 2 : 0,
        turnTimer: 3 + (i % 5),
        ragdoll: null,
      });
    }
  }

  private adjustCash(amount: number, label: string) {
    this.cash = Math.max(0, this.cash + amount);
    this.cashDelta = {
      id: this.cashDeltaSeq++,
      amount,
      label,
    };
    this.cashDeltaTimer = 2.6;
  }

  public applyTimeOfDay(preset: TimeOfDayPreset) {
    this.timeOfDay = preset;
    const t = SKY_THEMES[preset];

    const grad = this.skyCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#' + t.topColor.toString(16).padStart(6, '0'));
    grad.addColorStop(0.54, '#' + t.horizonColor.toString(16).padStart(6, '0'));
    grad.addColorStop(1, '#' + t.fogColor.toString(16).padStart(6, '0'));
    this.skyCtx.fillStyle = grad;
    this.skyCtx.fillRect(0, 0, 32, 256);
    this.skyTex.needsUpdate = true;

    this.scene.fog = new THREE.FogExp2(t.fogColor, t.fogDensity);
    this.scene.background = new THREE.Color(t.fogColor);

    this.sunLight.color.setHex(t.sunColor);
    this.sunLight.intensity = t.sunIntensity;
    this.sunLight.position.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]);

    this.hemiLight.color.setHex(t.hemiSky);
    this.hemiLight.groundColor.setHex(t.hemiGround);
    this.hemiLight.intensity = t.hemiIntensity;

    this.renderer.toneMappingExposure = t.exposure;
    this.scene.environmentIntensity = t.envIntensity;
    this.mats.setWindowEmissiveIntensity(t.windowGlow);
    this.mats.setRoadWetness(t.roadWetness);
    this.world.streetLampMat.emissiveIntensity = t.streetGlow;
    this.world.streetLights.forEach((pl) => {
      pl.intensity = preset === 'night' ? 18 : preset === 'dusk' ? 10 : 0;
    });
    this.vehicles.forEach((v) => {
      v.headlightMat.emissiveIntensity = t.headlightsOn ? 2.1 : 0.35;
    });
    this.pushHud();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.pushHud();
  }

  public setWeapon(w: WeaponKind) {
    if (!this.ownedWeapons.has(w)) return;
    this.weapon = w;
    this.pushHud();
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.pushHud();
    return next;
  }

  public closeShop() {
    this.activeShop = null;
    this.activeShopName = '';
    this.activeDealerId = null;
    this.pushHud();
  }

  public openDealershipMenu(dealerId?: string) {
    this.audio.unlock();
    const d = this.world.dealerships.find((dl) => dl.id === dealerId) ?? this.world.dealerships[0];
    this.activeShop = 'dealership';
    this.activeShopName = d ? d.name : 'Auto Exotics Dealership';
    this.activeDealerId = d ? d.id : null;
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.pushHud();
  }

  public openGunStoreMenu(storeId?: string) {
    this.audio.unlock();
    const s = this.world.gunStores.find((gs) => gs.id === storeId) ?? this.world.gunStores[0];
    this.activeShop = 'gunstore';
    this.activeShopName = s ? s.name : 'Liberty Arms';
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.pushHud();
  }

  public buyGunStoreItem(
    itemId: 'pistol_ammo' | 'smg' | 'shotgun' | 'rifle' | 'armor' | 'health',
  ): boolean {
    this.audio.unlock();
    if (itemId === 'pistol_ammo') {
      if (this.cash < 120) {
        this.showBanner('INSUFFICIENT FUNDS', 'Need $120 for 9mm ammo');
        this.pushHud();
        return false;
      }
      this.adjustCash(-120, '9mm Ammo');
      this.ownedWeapons.add('pistol');
      this.ammoByWeapon.pistol += 48;
      this.weapon = 'pistol';
      this.audio.playCashRegister();
    } else if (itemId === 'smg') {
      const owned = this.ownedWeapons.has('smg');
      const cost = owned ? 220 : 1100;
      if (this.cash < cost) {
        this.showBanner('INSUFFICIENT FUNDS', `Need $${cost.toLocaleString()}`);
        this.pushHud();
        return false;
      }
      this.adjustCash(-cost, owned ? 'SMG Ammo' : 'Tactical SMG');
      this.ownedWeapons.add('smg');
      this.ammoByWeapon.smg += 120;
      this.weapon = 'smg';
      this.audio.playCashRegister();
    } else if (itemId === 'shotgun') {
      const owned = this.ownedWeapons.has('shotgun');
      const cost = owned ? 200 : 1650;
      if (this.cash < cost) {
        this.showBanner('INSUFFICIENT FUNDS', `Need $${cost.toLocaleString()}`);
        this.pushHud();
        return false;
      }
      this.adjustCash(-cost, owned ? '12G Shells' : 'Pump Shotgun');
      this.ownedWeapons.add('shotgun');
      this.ammoByWeapon.shotgun += 24;
      this.weapon = 'shotgun';
      this.audio.playCashRegister();
    } else if (itemId === 'rifle') {
      const owned = this.ownedWeapons.has('rifle');
      const cost = owned ? 260 : 2200;
      if (this.cash < cost) {
        this.showBanner('INSUFFICIENT FUNDS', `Need $${cost.toLocaleString()}`);
        this.pushHud();
        return false;
      }
      this.adjustCash(-cost, owned ? '5.56 Ammo' : 'Carbine Rifle');
      this.ownedWeapons.add('rifle');
      this.ammoByWeapon.rifle += 90;
      this.weapon = 'rifle';
      this.audio.playCashRegister();
    } else if (itemId === 'armor') {
      if (this.cash < 450) {
        this.showBanner('INSUFFICIENT FUNDS', 'Need $450 for Kevlar Vest');
        this.pushHud();
        return false;
      }
      this.adjustCash(-450, 'Body Armor');
      this.armor = 100;
      this.audio.playCashRegister();
    } else if (itemId === 'health') {
      if (this.cash < 250) {
        this.showBanner('INSUFFICIENT FUNDS', 'Need $250 for Trauma Kit');
        this.pushHud();
        return false;
      }
      this.adjustCash(-250, 'Trauma Kit');
      this.health = 100;
      this.audio.playCashRegister();
    }
    this.pushHud();
    return true;
  }

  public buyOrSummonVehicle(kind: VehicleKind, paintHex: number, sitInside: boolean): boolean {
    this.audio.unlock();
    const spec = VEHICLE_SPECS[kind];
    const alreadyOwned = this.ownedVehicles.has(kind);
    const cost = alreadyOwned ? 0 : spec.price;

    if (this.cash < cost) {
      this.showBanner('INSUFFICIENT FUNDS', `Need $${cost.toLocaleString()} for ${spec.displayName}`);
      this.pushHud();
      return false;
    }

    if (cost > 0) {
      this.adjustCash(-cost, spec.displayName);
      this.ownedVehicles.add(kind);
    }

    // Determine spawn point: boats go to nearest harbor dock water; land vehicles go to dealer bay or curbside
    let sx: number;
    let sz: number;
    let yaw: number;
    const dealer = this.world.dealerships.find((d) => d.id === this.activeDealerId);
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    if (spec.isBoat) {
      const boatDocks = [
        { x: -318, z: 22, yaw: -Math.PI * 0.5 },
        { x: -102, z: 318, yaw: 0.05 },
        { x: 318, z: 58, yaw: Math.PI * 0.5 },
        { x: -420, z: -20, yaw: Math.PI * 0.45 },
        { x: 138, z: -378, yaw: -Math.PI * 0.2 },
      ];
      let bestDock = boatDocks[0];
      let bestDist = Infinity;
      for (const dk of boatDocks) {
        const d2 = (dk.x - px) ** 2 + (dk.z - pz) ** 2;
        if (d2 < bestDist) {
          bestDist = d2;
          bestDock = dk;
        }
      }
      sx = bestDock.x + (Math.random() - 0.5) * 4;
      sz = bestDock.z + (Math.random() - 0.5) * 4;
      yaw = bestDock.yaw;
    } else if (dealer && Math.hypot(dealer.deskX - px, dealer.deskZ - pz) < 35) {
      sx = dealer.spawnX;
      sz = dealer.spawnZ;
      yaw = dealer.spawnYaw;
    } else {
      const baseYaw = this.activeVehicle ? this.activeVehicle.yaw : this.playerYaw;
      sx = THREE.MathUtils.clamp(px + Math.sin(baseYaw + Math.PI / 2) * 5.2, WORLD_MIN + 8, WORLD_MAX - 8);
      sz = THREE.MathUtils.clamp(pz + Math.cos(baseYaw + Math.PI / 2) * 5.2, WORLD_MIN + 8, WORLD_MAX - 8);
      yaw = baseYaw;
    }

    const car = this.spawnCar(kind, sx, sz, yaw, false, kind === 'police' || kind === 'patrolboat', paintHex);
    car.hasDriver = false;
    car.sirenActive = false;
    car.isOwnedByPlayer = true;
    car.headlightMat.emissiveIntensity = SKY_THEMES[this.timeOfDay].headlightsOn ? 2.1 : 0.65;

    this.activeShop = null;
    this.activeShopName = '';
    this.activeDealerId = null;
    this.audio.playCashRegister();

    if (sitInside) {
      if (this.activeVehicle) {
        this.activeVehicle.isPlayer = false;
        this.activeVehicle.hasDriver = false;
      }
      car.isPlayer = true;
      car.hasDriver = true;
      car.sirenActive = car.isPolice;
      this.activeVehicle = car;
      this.isSwimming = false;
      this.tripDriveDist = 0;
      this.tripDriveTime = 0;
      this.playerRig.group.visible = false;
      this.playerX = car.x;
      this.playerY = car.y;
      this.playerZ = car.z;
      this.playerYaw = car.yaw;
      this.camYaw = car.yaw + Math.PI;
      this.showBanner(
        spec.displayName,
        alreadyOwned
          ? spec.isBoat
            ? 'Launched at harbor — Now piloting'
            : 'Delivered — Now Driving'
          : spec.isBoat
            ? 'Purchased — Set sail on Vale Bay!'
            : 'Purchased — Enjoy the ride',
      );
    } else {
      this.showBanner(
        spec.displayName,
        spec.isBoat
          ? 'Moored at the nearest harbor pier — Head to the dock & press F'
          : alreadyOwned
            ? 'Delivered outside — Press F to enter'
            : 'Purchased! Walk up and press F to drive',
      );
    }

    this.pushHud();
    return true;
  }

  public repairAtGasStation() {
    if (!this.activeVehicle) return;
    if (this.cash < 250) {
      this.showBanner('INSUFFICIENT FUNDS', 'Need $250 for Pay n Spray');
      this.pushHud();
      return;
    }
    this.adjustCash(-250, 'Pay n Spray');
    this.activeVehicle.hp = 100;
    this.activeVehicle.destroyed = false;
    if (this.wantedLevel > 0) {
      this.wantedLevel = Math.max(0, this.wantedLevel - 3);
      if (this.wantedLevel === 0) {
        this.bustedTimer = 0;
        for (const v of this.vehicles) {
          if (v.isPolice && !v.isPlayer) v.sirenActive = false;
        }
      }
    }
    this.audio.playCashRegister();
    this.showBanner('REPAIRED & RESPRAYED', 'Vehicle 100% · Police heat cooled');
    this.pushHud();
  }

  public startGame(districtId?: string) {
    this.audio.unlock();
    this.started = true;
    this.paused = false;

    if (districtId && !this.activeVehicle) {
      const dist = DISTRICT_SPAWNS.find((d) => d.id === districtId);
      if (dist) {
        this.playerX = dist.spawnX;
        this.playerZ = dist.spawnZ;
        this.playerY = this.world.getGroundHeight(this.playerX, this.playerZ);
        this.playerVy = 0;
        this.playerYaw = dist.spawnYaw;
        this.camYaw = dist.spawnYaw + Math.PI;
        this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerRig.group.rotation.y = this.playerYaw;
        this.showBanner(dist.name.toUpperCase(), dist.summary);
        this.pushHud();
        return;
      }
    }

    this.showBanner('VALE BAY', 'Rob gas stations, buy weapons & supercars, or run city contracts');
    this.pushHud();
  }

  public setMenuPreviewDistrict(districtId: string | null) {
    this.menuCamDistOffset = 0;
    this.menuCamIdle = 0;
    if (!districtId || districtId === 'overview') {
      this.previewFocus = { x: -35, y: 14, z: 10, radius: 132, height: 38 };
      this.menuCamPitch = 0.24;
      return;
    }
    const dist = DISTRICT_SPAWNS.find((d) => d.id === districtId);
    if (dist) {
      this.previewFocus = {
        x: dist.camFocusX,
        y: dist.camFocusY,
        z: dist.camFocusZ,
        radius: dist.camRadius,
        height: dist.camHeight,
      };
      this.menuCamPitch = THREE.MathUtils.clamp(
        Math.atan2(dist.camHeight - dist.camFocusY, dist.camRadius),
        0.1,
        0.55,
      );
    }
  }

  public togglePaused() {
    if (!this.started || this.wasted || this.busted) return;
    this.setPaused(!this.paused);
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.keys = {};
      this.mouseDownLeft = false;
      this.isAiming = false;
      this.isDraggingMouse = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.pushHud();
  }

  public fastTravelToDistrict(districtId: string): boolean {
    const dist = DISTRICT_SPAWNS.find((d) => d.id === districtId);
    if (!dist) return false;
    if (this.wantedLevel > 0) {
      this.showBanner('POLICE PURSUIT ACTIVE', 'Lose the LCPD before fast traveling across Vale Bay');
      this.paused = false;
      this.pushHud();
      return false;
    }
    if (this.activeRobbery) {
      this.showBanner('HOLD-UP IN PROGRESS', 'Finish or step away from the counter first');
      this.paused = false;
      this.pushHud();
      return false;
    }
    if (this.activeVehicle) {
      this.activeVehicle.isPlayer = false;
      this.activeVehicle.hasDriver = false;
      this.activeVehicle = null;
      this.tripDriveDist = 0;
      this.tripDriveTime = 0;
      this.playerHeadlight.intensity = 0;
      this.playerRig.group.visible = true;
    }
    this.playerX = dist.spawnX;
    this.playerZ = dist.spawnZ;
    this.playerY = this.world.getGroundHeight(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerYaw = dist.spawnYaw;
    this.camYaw = dist.spawnYaw + Math.PI;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.paused = false;
    this.showBanner(dist.name.toUpperCase(), 'Arrived in district');
    this.pushHud();
    return true;
  }

  public returnToTitleMenu() {
    this.paused = false;
    this.started = false;
    this.keys = {};
    this.mouseDownLeft = false;
    this.isAiming = false;
    this.isDraggingMouse = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.setMenuPreviewDistrict(null);
    this.pushHud();
  }

  public requestPointerLock() {
    if (!this.started || this.paused || this.wasted || this.busted || this.activeShop) return;
    try {
      const res = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Fallback to drag-to-look
    }
  }

  public respawnPlayer() {
    const wasWasted = this.wasted;
    this.wasted = false;
    this.busted = false;
    this.wastedReason = '';
    this.wastedTimer = 0;
    this.playerRagdoll = null;
    resetHumanoidPose(this.playerRig);
    if (this.colorGradePass) {
      this.colorGradePass.uniforms.uWasted.value = 0;
    }

    if (wasWasted && this.cash > 0) {
      const fee = Math.min(150, this.cash);
      this.adjustCash(-fee, 'Medical Fee');
    }

    this.health = 100;
    this.armor = 50;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.bustedTimer = 0;
    this.activeRobbery = null;
    this.ammoByWeapon.pistol = Math.max(this.ammoByWeapon.pistol, 48);

    if (this.activeVehicle) {
      this.activeVehicle.isPlayer = false;
      this.activeVehicle.hasDriver = false;
      this.activeVehicle = null;
    }
    this.tripDriveDist = 0;
    this.tripDriveTime = 0;

    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.isPolice && !v.isPlayer) {
        this.scene.remove(v.group);
        v.dispose();
        this.vehicles.splice(i, 1);
      }
    }

    for (let i = this.peds.length - 1; i >= 0; i--) {
      if (this.peds[i].isPolice) {
        this.scene.remove(this.peds[i].rig.group);
        this.peds[i].rig.dispose();
        this.peds.splice(i, 1);
      }
    }

    this.playerX = -152;
    this.playerZ = 38;
    this.playerY = this.world.getGroundHeight(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.24;
    this.camera.rotation.z = 0;
    this.showBanner('SUFFOLK HOSPITAL', 'Discharged and back on the streets');
    this.pushHud();
  }

  private showBanner(title: string, subtext = '') {
    this.bannerText = title;
    this.bannerSubtext = subtext;
    this.bannerTimer = 3.5;
  }

  private addWanted(stars: number) {
    const prev = this.wantedLevel;
    this.wantedLevel = Math.min(5, Math.max(this.wantedLevel, stars));
    if (stars > 0 && this.wantedLevel < 5 && prev >= stars) {
      if (Math.random() < 0.35) this.wantedLevel = Math.min(5, this.wantedLevel + 1);
    }
    this.wantedCooldown = 14;
    if (prev === 0 && this.wantedLevel > 0) {
      this.showBanner('WANTED', 'LCPD units dispatched to your location');
    }
  }

  private bindEvents() {
    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.composer) this.composer.setSize(w, h);
      if (this.bloomPass) this.bloomPass.resolution.set(w, h);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys[e.code] = true;
      this.audio.unlock();

      if (!this.started) {
        if (e.code === 'Enter') this.startGame();
        return;
      }
      if (this.wasted || this.busted) {
        if (e.code === 'Space' || e.code === 'Enter') this.respawnPlayer();
        return;
      }
      if (this.activeShop) {
        if (e.code === 'Escape') this.closeShop();
        return;
      }
      if (e.code === 'KeyP' || (e.code === 'Escape' && !this.pointerLocked)) {
        this.togglePaused();
        return;
      }
      if (this.paused) {
        return;
      }

      if (e.code === 'KeyE') {
        if (!this.pickupNearestCash()) {
          this.handleContextInteract();
        }
      } else if (e.code === 'KeyF') {
        this.handleContextInteract();
      } else if (e.code === 'KeyR' && this.activeVehicle && this.getNearestServiceBay()) {
        this.repairAtGasStation();
      } else if (e.code === 'Digit1') {
        this.setWeapon('unarmed');
      } else if (e.code === 'Digit2') {
        this.setWeapon('pistol');
      } else if (e.code === 'Digit3') {
        this.setWeapon('smg');
      } else if (e.code === 'Digit4') {
        this.setWeapon('shotgun');
      } else if (e.code === 'Digit5') {
        this.setWeapon('rifle');
      } else if (e.code === 'KeyQ') {
        const owned = WEAPON_ORDER.filter((w) => this.ownedWeapons.has(w));
        const idx = owned.indexOf(this.weapon);
        this.setWeapon(owned[(idx + 1) % owned.length]);
      } else if (e.code === 'KeyC') {
        const modes: CameraMode[] = ['chase', 'cinematic', 'hood'];
        this.setCameraMode(modes[(modes.indexOf(this.cameraMode) + 1) % modes.length]);
      } else if ((e.code === 'KeyH' || e.code === 'KeyG') && this.activeVehicle) {
        this.audio.playHorn();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };

    const applyLookDelta = (dx: number, dy: number) => {
      if (!this.started) {
        this.menuCamYaw += dx * 0.0055;
        this.menuCamPitch = THREE.MathUtils.clamp(this.menuCamPitch + dy * 0.0035, 0.06, 0.72);
        this.menuCamIdle = 0;
        return;
      }
      this.camYaw -= dx * 0.005;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0038, -0.14, 1.02);
      this.camIdleTimer = 0;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.paused || this.activeShop) return;
      if (this.started && this.pointerLocked) {
        const dx = e.movementX || 0;
        const dy = e.movementY || 0;
        if (dx !== 0 || dy !== 0) applyLookDelta(dx, dy);
        return;
      }
      if (this.isDraggingMouse) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.dragMovedDist += Math.hypot(dx, dy);
        if (dx !== 0 || dy !== 0) applyLookDelta(dx, dy);
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.target !== this.renderer.domElement) return;
      this.audio.unlock();
      if (this.paused || this.activeShop) return;

      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.dragMovedDist = 0;
      this.isDraggingMouse = true;
      this.renderer.domElement.style.cursor = 'grabbing';

      if (!this.started) return;

      if (e.button === 0) {
        this.mouseDownLeft = true;
        if (!this.activeVehicle && this.weapon !== 'unarmed' && (this.pointerLocked || this.isAiming)) {
          this.fireWeapon();
        }
      } else if (e.button === 2) {
        this.isAiming = true;
        // Aiming near a gas station register triggers a hold-up!
        if (!this.activeVehicle && !this.activeRobbery) {
          const nearGas = this.getNearestGasRegister();
          if (nearGas && nearGas.cooldown <= 0) {
            this.startRobbery(nearGas);
          }
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        if (
          this.mouseDownLeft &&
          !this.pointerLocked &&
          !this.isAiming &&
          !this.activeShop &&
          this.dragMovedDist < 6 &&
          !this.activeVehicle &&
          this.weapon !== 'unarmed' &&
          this.started
        ) {
          this.fireWeapon();
        }
        this.mouseDownLeft = false;
      } else if (e.button === 2) {
        this.isAiming = false;
      }
      if (e.buttons === 0) {
        this.isDraggingMouse = false;
        this.renderer.domElement.style.cursor = 'grab';
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (this.paused || this.activeShop) return;
      e.preventDefault();
      if (!this.started) {
        this.menuCamDistOffset = THREE.MathUtils.clamp(
          this.menuCamDistOffset + e.deltaY * 0.06,
          -42,
          95,
        );
        this.menuCamIdle = 0;
        return;
      }
      this.camDistOffset = THREE.MathUtils.clamp(this.camDistOffset + e.deltaY * 0.004, -2.0, 6.5);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.target !== this.renderer.domElement || this.paused || this.activeShop || e.touches.length === 0) return;
      this.audio.unlock();
      this.isTouchDragging = true;
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!this.isTouchDragging || this.paused || this.activeShop || e.touches.length === 0) return;
      const dx = e.touches[0].clientX - this.touchStartX;
      const dy = e.touches[0].clientY - this.touchStartY;
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
      applyLookDelta(dx * 1.25, dy * 1.25);
    };

    const onTouchEnd = () => {
      this.isTouchDragging = false;
    };

    const onBlur = () => {
      this.isDraggingMouse = false;
      this.isTouchDragging = false;
      this.mouseDownLeft = false;
      this.isAiming = false;
      this.keys = {};
      this.renderer.domElement.style.cursor = 'grab';
    };

    const onContextMenu = (e: MouseEvent) => {
      if (e.target === this.renderer.domElement) e.preventDefault();
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.renderer.domElement.style.cursor = this.pointerLocked ? 'crosshair' : 'grab';
      this.pushHud();
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };

    const onContextRestored = () => {
      this.contextLost = false;
    };

    this.renderer.domElement.style.cursor = 'grab';
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('contextmenu', onContextMenu);
    this.renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    this.renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    this.renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: true });
    this.renderer.domElement.addEventListener('touchend', onTouchEnd);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    this.cleanupListeners = () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('contextmenu', onContextMenu);
      this.renderer.domElement.removeEventListener('wheel', onWheel);
      this.renderer.domElement.removeEventListener('touchstart', onTouchStart);
      this.renderer.domElement.removeEventListener('touchmove', onTouchMove);
      this.renderer.domElement.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      this.renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
    };
  }

  private cleanupListeners: () => void = () => {};

  private getNearestGunStore() {
    if (!this.world) return null;
    for (const gs of this.world.gunStores) {
      const dx = gs.x - this.playerX;
      const dz = gs.z - this.playerZ;
      if (dx * dx + dz * dz < 4.8 * 4.8) return gs;
    }
    return null;
  }

  private getNearestDealership() {
    if (!this.world) return null;
    for (const dl of this.world.dealerships) {
      const dx = dl.deskX - this.playerX;
      const dz = dl.deskZ - this.playerZ;
      if (dx * dx + dz * dz < 5.0 * 5.0) return dl;
    }
    return null;
  }

  private getNearestGasRegister() {
    if (!this.world) return null;
    for (const gs of this.world.gasStations) {
      const dx = gs.registerX - this.playerX;
      const dz = gs.registerZ - this.playerZ;
      if (dx * dx + dz * dz < 4.8 * 4.8) return gs;
    }
    return null;
  }

  private getNearestServiceBay() {
    if (!this.world || !this.activeVehicle) return null;
    for (const gs of this.world.gasStations) {
      const dx = gs.repairX - this.activeVehicle.x;
      const dz = gs.repairZ - this.activeVehicle.z;
      if (dx * dx + dz * dz < 5.6 * 5.6) return gs;
    }
    return null;
  }

  private getNearestCashDrop(): DroppedCash | null {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    let best: DroppedCash | null = null;
    let bestDistSq = 4.0 * 4.0;
    for (const d of this.droppedCash) {
      const dx = d.x - px;
      const dz = d.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = d;
      }
    }
    return best;
  }

  public pickupNearestCash(): boolean {
    const drop = this.getNearestCashDrop();
    if (!drop) return false;
    this.audio.unlock();
    const idx = this.droppedCash.indexOf(drop);
    if (idx !== -1) this.droppedCash.splice(idx, 1);
    this.scene.remove(drop.mesh);
    this.adjustCash(drop.amount, 'Cash Pickup');
    this.audio.playCashRegister();
    for (let i = 0; i < 6; i++) {
      this.spawnParticle(
        drop.x + (Math.random() - 0.5) * 0.4,
        drop.y + 0.3,
        drop.z + (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 2.2,
        2.5 + Math.random() * 2.2,
        (Math.random() - 0.5) * 2.2,
        0.28,
        0.45,
        0x22c55e,
      );
    }
    this.pushHud();
    return true;
  }

  private spawnCashDrop(x: number, z: number, amount: number, impulseX: number, impulseZ: number) {
    const group = new THREE.Group();
    const bill = new THREE.Mesh(this.cashBillGeo, this.cashBillMat);
    bill.position.y = 0.05;
    bill.castShadow = !this.isSoftwareGl;
    const band = new THREE.Mesh(this.cashBandGeo, this.cashBandMat);
    band.position.y = 0.052;
    const ring = new THREE.Mesh(this.cashRingGeo, this.cashRingMat);
    ring.position.y = 0.015;
    group.add(bill, band, ring);

    const gy = this.world.getGroundHeight(x, z);
    group.position.set(x, gy + 0.55, z);
    group.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(group);

    this.droppedCash.push({
      id: this.nextEntityId++,
      x,
      y: gy + 0.55,
      z,
      vx: impulseX * 0.24 + (Math.random() - 0.5) * 1.8,
      vy: 3.4 + Math.random() * 1.4,
      vz: impulseZ * 0.24 + (Math.random() - 0.5) * 1.8,
      amount,
      life: 60,
      mesh: group,
      ring,
    });
  }

  private createRagdollState(
    impulseX: number,
    impulseZ: number,
    impulseY: number,
    yaw: number,
  ): RagdollState {
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const hitDot = impulseX * fwdX + impulseZ * fwdZ;
    const fallBackward = hitDot <= 0;
    const targetPitch = fallBackward ? -Math.PI * 0.49 : Math.PI * 0.49;
    const sideSign = Math.random() > 0.5 ? 1 : -1;

    return {
      vx: THREE.MathUtils.clamp(impulseX, -18, 18),
      vy: THREE.MathUtils.clamp(impulseY, 1.0, 9.5),
      vz: THREE.MathUtils.clamp(impulseZ, -18, 18),
      bodyY: 0.88,
      fallPitch: 0,
      targetPitch,
      pitchVel: (fallBackward ? -1 : 1) * (4.2 + Math.random() * 2.8),
      fallRoll: 0,
      targetRoll: sideSign * (0.22 + Math.random() * 0.45),
      rollVel: sideSign * (2.2 + Math.random() * 2.5),
      spinYawVel: (Math.random() - 0.5) * 6.5,
      lArmX: -0.4 - Math.random() * 1.2,
      lArmZ: -0.45 - Math.random() * 0.75,
      rArmX: -0.3 - Math.random() * 1.3,
      rArmZ: 0.45 + Math.random() * 0.75,
      lLegX: (Math.random() - 0.5) * 0.55,
      lLegZ: -0.15 - Math.random() * 0.28,
      rLegX: (Math.random() - 0.5) * 0.55,
      rLegZ: 0.15 + Math.random() * 0.28,
      headX: fallBackward ? -0.45 : 0.45,
      bounces: 0,
      settled: false,
    };
  }

  private stepRagdoll(
    r: RagdollState,
    entity: { x: number; z: number; yaw: number },
    rig: HumanoidRig,
    dt: number,
  ) {
    if (r.settled) return;

    r.vy -= 24 * dt;
    r.bodyY += r.vy * dt;

    const nx = entity.x + r.vx * dt;
    const nz = entity.z + r.vz * dt;
    const [rx, rz, hitWall] = this.resolveCircleVsWorld(nx, nz, 0.45);
    entity.x = rx;
    entity.z = rz;
    if (hitWall) {
      r.vx *= -0.3;
      r.vz *= -0.3;
    }

    if (r.bodyY <= 0.18) {
      r.bodyY = 0.18;
      if (Math.abs(r.vy) > 2.2 && r.bounces < 2) {
        r.vy = -r.vy * 0.28;
        r.bounces += 1;
        r.vx *= 0.65;
        r.vz *= 0.65;
      } else {
        r.vy = 0;
        r.vx *= Math.exp(-8.5 * dt);
        r.vz *= Math.exp(-8.5 * dt);
      }
    }

    const pitchDiff = r.targetPitch - r.fallPitch;
    r.pitchVel += pitchDiff * 24 * dt;
    r.pitchVel *= Math.exp(-5.5 * dt);
    r.fallPitch += r.pitchVel * dt;
    r.fallPitch = THREE.MathUtils.clamp(r.fallPitch, -Math.PI * 0.52, Math.PI * 0.52);

    const rollDiff = r.targetRoll - r.fallRoll;
    r.rollVel += rollDiff * 18 * dt;
    r.rollVel *= Math.exp(-5.5 * dt);
    r.fallRoll += r.rollVel * dt;

    entity.yaw += r.spinYawVel * dt;
    r.spinYawVel *= Math.exp(-4.5 * dt);

    const gy = this.world.getGroundHeight(entity.x, entity.z);
    rig.group.position.set(entity.x, gy, entity.z);
    rig.group.rotation.y = entity.yaw;
    rig.bodyRoot.position.y = r.bodyY;
    rig.bodyRoot.rotation.set(r.fallPitch, 0, r.fallRoll);
    rig.shadowPlane.scale.set(1.35, 1.0, 1.85);

    const poseBlend = 1 - Math.exp(-9 * dt);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, r.lArmX, poseBlend);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, r.lArmZ, poseBlend);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, r.rArmX, poseBlend);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, r.rArmZ, poseBlend);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, r.lLegX, poseBlend);
    rig.leftLeg.rotation.z = THREE.MathUtils.lerp(rig.leftLeg.rotation.z, r.lLegZ, poseBlend);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, r.rLegX, poseBlend);
    rig.rightLeg.rotation.z = THREE.MathUtils.lerp(rig.rightLeg.rotation.z, r.rLegZ, poseBlend);
    rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, r.headX, poseBlend);

    if (
      r.bodyY <= 0.185 &&
      Math.hypot(r.vx, r.vz) < 0.08 &&
      Math.abs(r.pitchVel) < 0.08 &&
      Math.abs(r.targetPitch - r.fallPitch) < 0.06
    ) {
      r.settled = true;
    }
  }

  private killPed(
    p: PedNpc,
    impulseX: number,
    impulseZ: number,
    impulseY: number,
    commitCrime: boolean,
  ) {
    if (!p.alive) return;
    p.alive = false;
    p.hp = 0;
    p.fleeing = false;
    p.respawnTimer = p.isMissionTarget || p.isPolice ? 9999 : 22;
    p.ragdoll = this.createRagdollState(impulseX, impulseZ, impulseY, p.yaw);

    const dropAmount = p.isHostile
      ? 180 + Math.floor(Math.random() * 180)
      : p.isPolice
        ? 120 + Math.floor(Math.random() * 100)
        : 65 + Math.floor(Math.random() * 105);
    this.spawnCashDrop(p.x, p.z, dropAmount, impulseX, impulseZ);

    if (commitCrime) {
      this.addWanted(p.isPolice ? 2 : 1);
    }
  }

  private startRobbery(gs: CityWorld['gasStations'][number]) {
    if (gs.cooldown > 0 || this.activeRobbery) return;
    this.activeRobbery = {
      stationId: gs.id,
      stationName: gs.name,
      x: gs.registerX,
      z: gs.registerZ,
      progress: 0,
      lootEstimate: 1400 + Math.floor(Math.random() * 1100),
      beepTimer: 0,
    };
    this.addWanted(2);
    this.audio.playAlarmBeep();
    this.showBanner('ROBBERY IN PROGRESS', `Hold position at ${gs.name} counter`);
    this.pushHud();
  }

  public handleContextInteract() {
    // 1. Exit vehicle or boat if driving
    if (this.activeVehicle) {
      const car = this.activeVehicle;
      car.isPlayer = false;
      car.hasDriver = false;

      if (car.spec.isBoat) {
        // Prefer stepping onto a nearby pier/shore if within reach, otherwise drop cleanly into swim
        const sideOffset = car.spec.width * 0.5 + 1.3;
        const candidates: [number, number][] = [
          [car.x - Math.cos(car.yaw) * sideOffset, car.z + Math.sin(car.yaw) * sideOffset],
          [car.x + Math.cos(car.yaw) * sideOffset, car.z - Math.sin(car.yaw) * sideOffset],
          [car.x - Math.sin(car.yaw) * (car.spec.length * 0.6), car.z - Math.cos(car.yaw) * (car.spec.length * 0.6)],
        ];
        let exitX = candidates[0][0];
        let exitZ = candidates[0][1];
        for (const [cx, cz] of candidates) {
          if (!this.world.isWaterAt(cx, cz)) {
            exitX = cx;
            exitZ = cz;
            break;
          }
        }
        this.playerX = THREE.MathUtils.clamp(exitX, WORLD_MIN + 4, WORLD_MAX - 4);
        this.playerZ = THREE.MathUtils.clamp(exitZ, WORLD_MIN + 4, WORLD_MAX - 4);
        const gh = this.world.getGroundHeight(this.playerX, this.playerZ);
        if (gh < WATER_LEVEL - 0.3) {
          this.isSwimming = true;
          this.playerY = getWaterHeight(this.playerX, this.playerZ, this.clock.elapsedTime) - 1.1;
        } else {
          this.isSwimming = false;
          this.playerY = gh;
        }
      } else {
        const exitX = car.x - Math.cos(car.yaw) * (car.spec.width * 0.5 + 0.9);
        const exitZ = car.z + Math.sin(car.yaw) * (car.spec.width * 0.5 + 0.9);
        this.playerX = THREE.MathUtils.clamp(exitX, WORLD_MIN + 2, WORLD_MAX - 2);
        this.playerZ = THREE.MathUtils.clamp(exitZ, WORLD_MIN + 2, WORLD_MAX - 2);
        this.playerY = this.world.getGroundHeight(this.playerX, this.playerZ, car.y);
      }

      this.playerYaw = car.yaw;
      this.playerRig.group.visible = true;
      this.activeVehicle = null;
      this.tripDriveDist = 0;
      this.tripDriveTime = 0;
      this.playerHeadlight.intensity = 0;
      this.pushHud();
      return;
    }

    // 2. Check Gun Store
    const nearGunStore = this.getNearestGunStore();
    if (nearGunStore) {
      this.openGunStoreMenu(nearGunStore.id);
      return;
    }

    // 3. Check Car Dealership
    const nearDealer = this.getNearestDealership();
    if (nearDealer) {
      this.openDealershipMenu(nearDealer.id);
      return;
    }

    // 4. Check Gas Station Register Robbery
    const nearGas = this.getNearestGasRegister();
    if (nearGas && nearGas.cooldown <= 0 && !this.activeRobbery) {
      this.startRobbery(nearGas);
      return;
    }

    // 5. Check Mission Trigger
    const nearTrigger = this.getNearestMissionTrigger();
    if (nearTrigger && !this.activeMission) {
      this.startMission(nearTrigger.id);
      return;
    }

    // 6. Enter Nearest Vehicle or Boat
    const nearest = this.getNearestVehicle();
    if (nearest && !nearest.destroyed) {
      if (nearest.hasDriver && !nearest.isOwnedByPlayer) {
        this.addWanted(nearest.isPolice ? 2 : 1);
      }
      nearest.isTraffic = false;
      nearest.hasDriver = true;
      nearest.isPlayer = true;
      nearest.sirenActive = nearest.isPolice;
      this.activeVehicle = nearest;
      this.isSwimming = false;
      this.tripDriveDist = 0;
      this.tripDriveTime = 0;
      this.playerRig.group.visible = false;
      this.showBanner(
        nearest.spec.displayName,
        nearest.isOwnedByPlayer
          ? nearest.spec.isBoat
            ? 'Personal Watercraft'
            : 'Personal Vehicle'
          : nearest.isPolice
            ? nearest.spec.isBoat
              ? 'LCPD Coast Guard Vessel'
              : 'LCPD Patrol Unit'
            : nearest.spec.isBoat
              ? 'Vessel Hijacked'
              : 'Vehicle Hijacked',
      );
      this.pushHud();
    }
  }

  private getNearestVehicle(): VehicleInstance | null {
    let best: VehicleInstance | null = null;
    let bestDistSq = Infinity;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const maxRange = v.spec.isBoat ? 6.6 : 4.6;
      const dx = v.x - this.playerX;
      const dz = v.z - this.playerZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < maxRange * maxRange && d2 < bestDistSq) {
        bestDistSq = d2;
        best = v;
      }
    }
    return best;
  }

  private getNearestMissionTrigger() {
    if (!this.missionSystem) return null;
    for (const tr of this.missionSystem.triggers) {
      const dx = tr.x - (this.activeVehicle ? this.activeVehicle.x : this.playerX);
      const dz = tr.z - (this.activeVehicle ? this.activeVehicle.z : this.playerZ);
      if (dx * dx + dz * dz < 4.8 * 4.8) return tr;
    }
    return null;
  }

  private clearMissionEntities() {
    for (let i = this.peds.length - 1; i >= 0; i--) {
      if (this.peds[i].isMissionTarget) {
        this.scene.remove(this.peds[i].rig.group);
        this.peds[i].rig.dispose();
        this.peds.splice(i, 1);
      }
    }
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      if (this.vehicles[i].isMissionTarget && !this.vehicles[i].isPlayer) {
        this.scene.remove(this.vehicles[i].group);
        this.vehicles[i].dispose();
        this.vehicles.splice(i, 1);
      }
    }
  }

  public startMission(id: string) {
    this.audio.unlock();
    this.audio.playChime();
    this.clearMissionEntities();

    const def = MISSION_CATALOG.find((m) => m.id === id) ?? MISSION_CATALOG[0];

    if (id === 'street_run') {
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'checkpoints',
        phase: 0,
        totalTargets: 5,
        remainingTargets: 5,
        timeLeft: 80,
        checkpoints: [
          { x: -160, z: -80 },
          { x: 0, z: -80 },
          { x: 80, z: 0 },
          { x: 0, z: 80 },
          { x: -160, z: 80 },
        ],
        objective: 'Race through all 5 coastal & downtown checkpoints',
        rewardCash: def.rewardCash,
      };
    } else if (id === 'dock_heist') {
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'checkpoints',
        phase: 0,
        totalTargets: 3,
        remainingTargets: 3,
        timeLeft: 95,
        checkpoints: [
          { x: 0, z: -80 },
          { x: 80, z: 0 },
          { x: 120, z: 120 },
        ],
        objective: 'Deliver hot contraband to East Hook Terminal Docks',
        rewardCash: def.rewardCash,
      };
      this.addWanted(2);
    } else if (id === 'bridge_blitz') {
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'checkpoints',
        phase: 0,
        totalTargets: 4,
        remainingTargets: 4,
        timeLeft: 85,
        checkpoints: [
          { x: -240, z: -80 },
          { x: -458, z: -80 },
          { x: -240, z: -80 },
          { x: -80, z: 0 },
        ],
        objective: 'Cross Liberty Suspension Bridge to Pelican Island and race back downtown',
        rewardCash: def.rewardCash,
      };
    } else if (id === 'algonquin_takedown') {
      // Spawn 5 armed Syndicate enforcers in Middle Park Plaza (40, 40)
      const spots: [number, number][] = [
        [28, 28],
        [52, 28],
        [28, 52],
        [52, 52],
        [40, 24],
      ];
      spots.forEach(([sx, sz], idx) => {
        const rig = createHumanoidRig(this.mats, {
          jacketColor: 0x18181b,
          pantsColor: 0x111827,
          skinColor: 0xd49c78,
          hairColor: 0x1c1714,
          isHostile: true,
        });
        rig.group.position.set(sx, 0.14, sz);
        this.scene.add(rig.group);
        this.peds.push({
          id: this.nextEntityId++,
          rig,
          x: sx,
          z: sz,
          yaw: Math.PI,
          speed: 3.1,
          walkPhase: idx,
          isPolice: false,
          isHostile: true,
          isMissionTarget: true,
          hp: 75,
          alive: true,
          fleeing: false,
          respawnTimer: 0,
          shootCooldown: 0.6 + idx * 0.25,
          targetYaw: Math.PI,
          turnTimer: 2,
          ragdoll: null,
        });
      });

      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'eliminate_enemies',
        phase: 0,
        totalTargets: spots.length,
        remainingTargets: spots.length,
        timeLeft: 120,
        checkpoints: [{ x: 40, z: 40 }],
        objective: 'Eliminate all 5 Syndicate enforcers in Middle Park Plaza',
        rewardCash: def.rewardCash,
      };
    } else if (id === 'armored_intercept') {
      const spawns: { x: number; z: number; axis: 'x' | 'z'; dir: 1 | -1 }[] = [
        { x: -80, z: -120, axis: 'z', dir: 1 },
        { x: 80, z: 40, axis: 'z', dir: -1 },
      ];
      spawns.forEach((sp) => {
        const v = this.spawnCar('muscle', sp.x, sp.z, sp.dir > 0 ? 0 : Math.PI, true, false, 0x7e22ce);
        v.isMissionTarget = true;
        v.aiAxis = sp.axis;
        v.aiDir = sp.dir;
        v.aiSpeed = 20;
        v.hp = 85;
      });
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'destroy_vehicles',
        phase: 0,
        totalTargets: 2,
        remainingTargets: 2,
        timeLeft: 130,
        checkpoints: [{ x: spawns[0].x, z: spawns[0].z }],
        objective: 'Ram or shoot both purple Syndicate getaway cars until destroyed',
        rewardCash: def.rewardCash,
      };
    } else if (id === 'vip_chauffeur') {
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'checkpoints',
        phase: 0,
        totalTargets: 3,
        remainingTargets: 3,
        timeLeft: 95,
        checkpoints: [
          { x: 40, z: 24 },
          { x: -160, z: 0 },
          { x: -308, z: 0 },
        ],
        objective: 'Pick up the VIP at Middle Park and drive to West Harbor Pier',
        rewardCash: def.rewardCash,
      };
    } else if (id === 'convoy_smash') {
      const spawns: { x: number; z: number; axis: 'x' | 'z'; dir: 1 | -1 }[] = [
        { x: 0, z: -80, axis: 'x', dir: 1 },
        { x: 80, z: -80, axis: 'z', dir: 1 },
        { x: 80, z: 80, axis: 'x', dir: -1 },
      ];
      spawns.forEach((sp) => {
        const v = this.spawnCar('suv', sp.x, sp.z, 0, true, false, 0xbe123c);
        v.isMissionTarget = true;
        v.aiAxis = sp.axis;
        v.aiDir = sp.dir;
        v.aiSpeed = 16;
        v.hp = 95;
      });
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'destroy_vehicles',
        phase: 0,
        totalTargets: 3,
        remainingTargets: 3,
        timeLeft: 150,
        checkpoints: [{ x: spawns[0].x, z: spawns[0].z }],
        objective: 'Intercept and destroy all 3 crimson Syndicate convoy SUVs',
        rewardCash: def.rewardCash,
      };
      this.addWanted(1);
    } else if (id === 'bay_smuggler_run') {
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'checkpoints',
        phase: 0,
        totalTargets: 5,
        remainingTargets: 5,
        timeLeft: 120,
        checkpoints: [
          { x: -375, z: 80 },
          { x: -355, z: 255 },
          { x: -110, z: 360 },
          { x: 325, z: 280 },
          { x: 355, z: 75 },
        ],
        objective: 'Board a boat at the pier and race through all 5 offshore bay buoys',
        rewardCash: def.rewardCash,
      };
    } else if (id === 'coastline_interceptor') {
      const boatSpawns: { x: number; z: number; yaw: number }[] = [
        { x: -195, z: 365, yaw: -1.4 },
        { x: 80, z: 375, yaw: 1.5 },
        { x: 360, z: 165, yaw: 0.1 },
      ];
      boatSpawns.forEach((sp, idx) => {
        const b = this.spawnCar('speedboat', sp.x, sp.z, sp.yaw, true, false, 0x7e22ce);
        b.isMissionTarget = true;
        b.aiDir = idx % 2 === 0 ? 1 : -1;
        b.aiSpeed = 16;
        b.hp = 75;
      });
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'destroy_vehicles',
        phase: 0,
        totalTargets: 3,
        remainingTargets: 3,
        timeLeft: 160,
        checkpoints: [{ x: boatSpawns[0].x, z: boatSpawns[0].z }],
        objective: 'Ram or gun down all 3 purple Syndicate smuggling speedboats in the bay',
        rewardCash: def.rewardCash,
      };
      this.addWanted(1);
    } else {
      // stunt_showdown
      this.activeMission = {
        id,
        title: def.title,
        category: def.category,
        mode: 'checkpoints',
        phase: 0,
        totalTargets: 4,
        remainingTargets: 4,
        timeLeft: 95,
        checkpoints: [
          { x: 108, z: 132 },
          { x: 0, z: 160 },
          { x: -132, z: 132 },
          { x: -240, z: 0 },
        ],
        objective: 'Hit the South Bay stunt ramps and race west to West Harbor Approach',
        rewardCash: def.rewardCash,
      };
    }

    this.showBanner(this.activeMission.title, this.activeMission.objective);
    this.pushHud();
  }

  private fireWeapon() {
    if (this.shootCooldown > 0 || this.weapon === 'unarmed') return;
    if (this.ammoByWeapon[this.weapon] <= 0) {
      this.showBanner('OUT OF AMMO', 'Visit Liberty Arms to restock');
      this.shootCooldown = 0.4;
      return;
    }

    this.ammoByWeapon[this.weapon] -= 1;
    this.shootCooldown =
      this.weapon === 'smg'
        ? 0.09
        : this.weapon === 'rifle'
          ? 0.13
          : this.weapon === 'shotgun'
            ? 0.68
            : 0.32;
    this.audio.playGunshot(this.weapon);

    this.playerYaw = this.camYaw + Math.PI;
    const originX = this.playerX;
    const originY = this.playerY + 1.45;
    const originZ = this.playerZ;

    const pellets = this.weapon === 'shotgun' ? 5 : 1;
    const dmgPed =
      this.weapon === 'shotgun' ? 24 : this.weapon === 'rifle' ? 32 : this.weapon === 'smg' ? 22 : 38;
    const dmgVeh =
      this.weapon === 'shotgun' ? 11 : this.weapon === 'rifle' ? 15 : this.weapon === 'smg' ? 9 : 18;
    const maxRange = this.weapon === 'shotgun' ? 34 : 72;

    this.spawnParticle(
      originX - Math.sin(this.camYaw) * 0.7,
      originY,
      originZ - Math.cos(this.camYaw) * 0.7,
      0,
      0.5,
      0,
      this.weapon === 'shotgun' ? 0.75 : 0.52,
      0.08,
      0xffe066,
    );

    let committedCrime = false;

    for (let pIdx = 0; pIdx < pellets; pIdx++) {
      const spreadYaw =
        pellets > 1 ? (pIdx - 2) * 0.045 + (Math.random() - 0.5) * 0.02 : (Math.random() - 0.5) * 0.015;
      const yaw = this.camYaw + spreadYaw;
      _dir
        .set(-Math.sin(yaw), -Math.sin(this.camPitch - 0.15) * 0.45, -Math.cos(yaw))
        .normalize();

      const tracer = new THREE.Mesh(this.tracerGeo, this.tracerMat);
      tracer.position.set(originX + _dir.x * 6, originY, originZ + _dir.z * 6);
      tracer.lookAt(originX + _dir.x * 20, originY + _dir.y * 20, originZ + _dir.z * 20);
      this.scene.add(tracer);
      this.tracers.push({ mesh: tracer, life: 0.08 });

      let hitDist = maxRange;
      let hitPed: PedNpc | null = null;
      let hitVeh: VehicleInstance | null = null;
      let hitPump: CityWorld['fuelPumps'][number] | null = null;

      for (const p of this.peds) {
        if (!p.alive) continue;
        const toX = p.x - originX;
        const toZ = p.z - originZ;
        const proj = toX * _dir.x + toZ * _dir.z;
        if (proj > 0 && proj < hitDist) {
          const perpSq = toX * toX + toZ * toZ - proj * proj;
          if (perpSq < 0.75 * 0.75) {
            hitDist = proj;
            hitPed = p;
            hitVeh = null;
            hitPump = null;
          }
        }
      }

      for (const v of this.vehicles) {
        if (v.isPlayer || v.destroyed) continue;
        const toX = v.x - originX;
        const toZ = v.z - originZ;
        const proj = toX * _dir.x + toZ * _dir.z;
        if (proj > 0 && proj < hitDist) {
          const perpSq = toX * toX + toZ * toZ - proj * proj;
          if (perpSq < 1.75 * 1.75) {
            hitDist = proj;
            hitVeh = v;
            hitPed = null;
            hitPump = null;
          }
        }
      }

      for (const fp of this.world.fuelPumps) {
        if (fp.exploded) continue;
        const toX = fp.x - originX;
        const toZ = fp.z - originZ;
        const proj = toX * _dir.x + toZ * _dir.z;
        if (proj > 0 && proj < hitDist) {
          const perpSq = toX * toX + toZ * toZ - proj * proj;
          if (perpSq < 1.15 * 1.15) {
            hitDist = proj;
            hitPump = fp;
            hitPed = null;
            hitVeh = null;
          }
        }
      }

      if (hitPed) {
        hitPed.hp -= dmgPed;
        this.spawnParticle(hitPed.x, 1.2, hitPed.z, 0, 2, 0, 0.4, 0.3, 0xef4444);
        if (hitPed.hp <= 0 && hitPed.alive) {
          const knock =
            this.weapon === 'shotgun' ? 10.5 : this.weapon === 'rifle' ? 7.2 : this.weapon === 'pistol' ? 5.2 : 4.2;
          this.killPed(hitPed, _dir.x * knock, _dir.z * knock, 2.2, !hitPed.isHostile);
        } else if (!hitPed.isHostile) {
          committedCrime = true;
        }
      } else if (hitVeh) {
        hitVeh.hp -= dmgVeh;
        this.spawnParticle(
          hitVeh.x,
          1.1,
          hitVeh.z,
          (Math.random() - 0.5) * 4,
          3,
          (Math.random() - 0.5) * 4,
          0.45,
          0.25,
          0xfbbf24,
        );
        if (hitVeh.hp <= 0) {
          this.explodeVehicle(hitVeh);
        }
        if (!hitVeh.isMissionTarget) committedCrime = true;
      } else if (hitPump) {
        hitPump.hp -= dmgVeh * 2;
        this.spawnParticle(hitPump.x, 1.3, hitPump.z, 0, 3, 0, 0.5, 0.3, 0xf59e0b);
        if (hitPump.hp <= 0) {
          this.explodeFuelPump(hitPump);
        }
        committedCrime = true;
      }
    }

    if (committedCrime) {
      this.addWanted(1);
    }

    for (const p of this.peds) {
      if (!p.alive || p.isPolice || p.isHostile) continue;
      const d2 = (p.x - originX) ** 2 + (p.z - originZ) ** 2;
      if (d2 < 36 * 36) {
        p.fleeing = true;
        p.targetYaw = Math.atan2(p.x - originX, p.z - originZ);
      }
    }
  }

  private explodeFuelPump(fp: CityWorld['fuelPumps'][number]) {
    if (fp.exploded) return;
    fp.exploded = true;
    fp.respawnTimer = 45;
    fp.mesh.visible = false;
    this.audio.playExplosion();
    this.addWanted(2);

    for (let i = 0; i < 24; i++) {
      this.spawnParticle(
        fp.x + (Math.random() - 0.5) * 3,
        1.0 + Math.random() * 2.2,
        fp.z + (Math.random() - 0.5) * 3,
        (Math.random() - 0.5) * 14,
        4 + Math.random() * 11,
        (Math.random() - 0.5) * 14,
        0.95 + Math.random() * 1.1,
        0.75 + Math.random() * 0.5,
        i % 2 === 0 ? 0xf97316 : 0x333333,
      );
    }

    // Blast damage to nearby vehicles & NPCs
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const dist = Math.hypot(v.x - fp.x, v.z - fp.z);
      if (dist < 14) {
        v.hp -= (1 - dist / 14) * 110;
        if (v.hp <= 0) this.explodeVehicle(v);
      }
    }
    for (const p of this.peds) {
      if (!p.alive) continue;
      const dx = p.x - fp.x;
      const dz = p.z - fp.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 14) {
        const force = (1 - dist / 14) * 16 + 3;
        const nx = dist > 0.01 ? dx / dist : 1;
        const nz = dist > 0.01 ? dz / dist : 0;
        this.killPed(p, nx * force, nz * force, 5.5 + (1 - dist / 14) * 4, !p.isHostile);
      }
    }
    this.showBanner('FUEL PUMP DETONATED', 'Chain explosion!');
  }

  private explodeVehicle(v: VehicleInstance) {
    if (v.destroyed) return;
    v.destroyed = true;
    v.hp = 0;
    v.hasDriver = false;
    v.isTraffic = false;
    v.sirenActive = false;
    this.audio.playExplosion();
    if (!v.isMissionTarget) this.addWanted(2);
    else this.adjustCash(450, 'Target Wrecked');

    for (let i = 0; i < 18; i++) {
      this.spawnParticle(
        v.x + (Math.random() - 0.5) * 2,
        v.y + 0.8 + Math.random() * 1.5,
        v.z + (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 11,
        4 + Math.random() * 9,
        (Math.random() - 0.5) * 11,
        0.8 + Math.random() * 0.9,
        0.65 + Math.random() * 0.5,
        i % 2 === 0 ? 0xf97316 : 0x262626,
      );
    }

    for (const p of this.peds) {
      if (!p.alive) continue;
      const dx = p.x - v.x;
      const dz = p.z - v.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 11) {
        const force = (1 - dist / 11) * 14 + 3;
        const nx = dist > 0.01 ? dx / dist : 1;
        const nz = dist > 0.01 ? dz / dist : 0;
        this.killPed(p, nx * force, nz * force, 4.5 + (1 - dist / 11) * 3.5, !p.isHostile);
      }
    }

    if (v.isPlayer) {
      this.lastHitDirX = (Math.random() - 0.5) * 1.2;
      this.lastHitDirZ = (Math.random() - 0.5) * 1.2;
      this.lastHitForce = 9.5;
      this.triggerWasted('WASTED', 'Your vehicle exploded');
    }
  }

  private triggerWasted(title: 'WASTED' | 'BUSTED', reason: string) {
    if (this.wasted || this.busted) return;
    this.wasted = title === 'WASTED';
    this.busted = title === 'BUSTED';
    this.wastedReason = reason;
    this.wastedTimer = 0;
    this.activeMission = null;
    this.activeRobbery = null;
    this.activeShop = null;
    this.clearMissionEntities();
    this.audio.updateContinuous(false, 0, 0, 0, 0, 0);

    if (this.wasted) {
      this.audio.playWastedStinger();
      if (this.activeVehicle) {
        const car = this.activeVehicle;
        car.isPlayer = false;
        car.hasDriver = false;
        this.playerX = THREE.MathUtils.clamp(
          car.x - Math.cos(car.yaw) * (car.spec.width * 0.5 + 0.95),
          WORLD_MIN,
          WORLD_MAX,
        );
        this.playerZ = THREE.MathUtils.clamp(
          car.z + Math.sin(car.yaw) * (car.spec.width * 0.5 + 0.95),
          WORLD_MIN,
          WORLD_MAX,
        );
        this.playerY = this.world.getGroundHeight(this.playerX, this.playerZ);
        this.playerYaw = car.yaw;
        this.playerRig.group.visible = true;
        this.activeVehicle = null;
        this.playerHeadlight.intensity = 0;
      }
      this.playerRagdoll = this.createRagdollState(
        this.lastHitDirX * this.lastHitForce,
        this.lastHitDirZ * this.lastHitForce,
        this.lastHitForce > 8 ? 6.2 : 3.2,
        this.playerYaw,
      );
      this.spawnParticle(this.playerX, this.playerY + 1.15, this.playerZ, 0, 2.5, 0, 0.55, 0.45, 0xef4444);
    }

    this.pushHud();
  }

  private resolveCircleVsWorld(x: number, z: number, radius: number): [number, number, boolean] {
    let rx = THREE.MathUtils.clamp(x, WORLD_MIN, WORLD_MAX);
    let rz = THREE.MathUtils.clamp(z, WORLD_MIN, WORLD_MAX);
    let collided = rx !== x || rz !== z;

    for (const c of this.world.colliders) {
      if (c.kind === 'ramp') continue;
      const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          const dl = Math.abs(rx - c.minX);
          const dr = Math.abs(c.maxX - rx);
          const dt = Math.abs(rz - c.minZ);
          const db = Math.abs(c.maxZ - rz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) rx = c.minX - radius;
          else if (m === dr) rx = c.maxX + radius;
          else if (m === dt) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }
    return [rx, rz, collided];
  }

  private updatePlayerOnFoot(dt: number, elapsed: number) {
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (
      !this.isSwimming &&
      this.mouseDownLeft &&
      (this.weapon === 'rifle' || this.weapon === 'smg') &&
      (this.pointerLocked || this.isAiming) &&
      !this.activeShop
    ) {
      this.fireWeapon();
    }

    let moveF = 0;
    let moveR = 0;
    if (!this.activeShop) {
      if (this.keys['KeyW'] || this.keys['ArrowUp']) moveF += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) moveF -= 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveR -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) moveR += 1;
    }

    const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const preGroundY = this.world.getGroundHeight(this.playerX, this.playerZ, this.playerY);
    const waterY = getWaterHeight(this.playerX, this.playerZ, elapsed);
    const inDeepWater = waterY - preGroundY > 0.78;
    const maxMoveSpeed = inDeepWater ? (sprinting ? 6.8 : 4.4) : sprinting ? 9.6 : 5.4;

    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    let dirX = -sinY * moveF + cosY * moveR;
    let dirZ = -cosY * moveF - sinY * moveR;
    const mag = Math.hypot(dirX, dirZ);

    let speedNorm = 0;
    if (mag > 0.01) {
      dirX /= mag;
      dirZ /= mag;
      const nx = this.playerX + dirX * maxMoveSpeed * dt;
      const nz = this.playerZ + dirZ * maxMoveSpeed * dt;
      const [rx, rz] = this.resolveCircleVsWorld(nx, nz, 0.45);
      this.playerX = rx;
      this.playerZ = rz;

      const targetYaw = !inDeepWater && this.isAiming ? this.camYaw + Math.PI : Math.atan2(dirX, dirZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * (inDeepWater ? 8 : 14));
      speedNorm = sprinting ? 1.15 : 0.75;
      if (inDeepWater) {
        this.swimPhase += dt * (sprinting ? 10.5 : 7.0);
      } else {
        this.playerWalkPhase += dt * (sprinting ? 14 : 9);
      }
    } else if (!inDeepWater && this.isAiming) {
      this.playerYaw = this.camYaw + Math.PI;
    } else if (inDeepWater) {
      this.swimPhase += dt * 3.0;
    }

    const groundY = this.world.getGroundHeight(this.playerX, this.playerZ, this.playerY);
    const nowWaterY = getWaterHeight(this.playerX, this.playerZ, elapsed);
    const nowWaterDepth = nowWaterY - groundY;

    if (nowWaterDepth > 0.78) {
      this.isSwimming = true;
      const floatY = nowWaterY - 1.12;
      this.playerVy = 0;
      this.playerY = THREE.MathUtils.damp(this.playerY, floatY, 7, dt);

      // Gentle splash particles while swimming
      this.swimRippleTimer -= dt;
      if (this.swimRippleTimer <= 0) {
        this.swimRippleTimer = mag > 0.01 ? 0.14 : 0.45;
        this.spawnParticle(
          this.playerX + (Math.random() - 0.5) * 0.6,
          nowWaterY + 0.08,
          this.playerZ + (Math.random() - 0.5) * 0.6,
          (Math.random() - 0.5) * 1.1,
          0.9,
          (Math.random() - 0.5) * 1.1,
          mag > 0.01 ? 0.46 : 0.28,
          0.42,
          0xe0f2fe,
        );
      }

      // Climb-out assist near shallow beach or pier edge when pressing Space
      if (!this.activeShop && this.keys['Space']) {
        const aheadX = this.playerX + Math.sin(this.playerYaw) * 1.8;
        const aheadZ = this.playerZ + Math.cos(this.playerYaw) * 1.8;
        const aheadH = this.world.getGroundHeight(aheadX, aheadZ, this.playerY + 2.5);
        if (aheadH >= WATER_LEVEL - 0.35) {
          this.playerX = aheadX;
          this.playerZ = aheadZ;
          this.playerY = aheadH + 0.15;
          this.playerVy = 3.2;
          this.isSwimming = false;
        }
      }
    } else {
      if (this.isSwimming) {
        this.isSwimming = false;
        this.playerY = Math.max(this.playerY, groundY);
      }
      if (!this.activeShop && this.keys['Space'] && this.playerY <= groundY + 0.05) {
        this.playerVy = 6.5;
      }
      this.playerVy -= 18 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= groundY) {
        this.playerY = groundY;
        this.playerVy = 0;
      }
    }

    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw;
    if (this.isSwimming) {
      animateSwimming(this.playerRig, this.swimPhase, mag > 0.01 ? speedNorm : 0);
    } else {
      animateHumanoid(this.playerRig, this.playerWalkPhase, speedNorm, this.weapon, this.isAiming);
    }
  }

  private updateVehiclePhysics(v: VehicleInstance, dt: number, elapsed: number) {
    if (v.destroyed) {
      v.vx *= Math.exp(-3 * dt);
      v.vz *= Math.exp(-3 * dt);
      v.x += v.vx * dt;
      v.z += v.vz * dt;
      v.group.position.set(v.x, v.y, v.z);
      return;
    }

    const isBoat = Boolean(v.spec.isBoat);
    let throttle = 0;
    let steer = 0;
    let handbrake = false;
    let nitro = false;

    if (v.isPlayer && !this.activeShop) {
      if (this.keys['KeyW'] || this.keys['ArrowUp']) throttle += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) throttle -= 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) steer += 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) steer -= 1;
      handbrake = Boolean(this.keys['Space']);
      nitro = Boolean((this.keys['ShiftLeft'] || this.keys['ShiftRight']) && this.nitroPct > 2 && throttle > 0);
      if (nitro) {
        this.nitroPct = Math.max(0, this.nitroPct - dt * 28);
      } else {
        this.nitroPct = Math.min(100, this.nitroPct + dt * 10);
      }
    } else if (v.isPolice && v.hasDriver && !v.copDeployed && this.wantedLevel > 0) {
      const tx = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const tz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      const dx = tx - v.x;
      const dz = tz - v.z;
      const desiredYaw = Math.atan2(dx, dz);
      let angleDiff = desiredYaw - v.yaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      steer = THREE.MathUtils.clamp(angleDiff * 1.8, -1, 1);
      const dist = Math.hypot(dx, dz);
      const curSpd = Math.hypot(v.vx, v.vz);

      if (isBoat) {
        throttle = dist > 26 ? 0.92 : curSpd > 4 ? -0.4 : 0;
        // Coast Guard boat fires at wanted player on ocean
        if (dist < 48 && !this.wasted && !this.busted) {
          const nextShot = (this.boatFireTimers.get(v.id) ?? 1.0) - dt;
          if (nextShot <= 0) {
            this.boatFireTimers.set(v.id, 0.75 + Math.random() * 0.45);
            this.audio.playGunshot('smg');
            const dirX = dist > 0.01 ? dx / dist : 0;
            const dirZ = dist > 0.01 ? dz / dist : 1;
            const tracer = new THREE.Mesh(this.tracerGeo, this.tracerMat);
            tracer.position.set(v.x + dirX * 5, v.y + 1.9, v.z + dirZ * 5);
            tracer.lookAt(v.x + dirX * 26, v.y + 1.6, v.z + dirZ * 26);
            this.scene.add(tracer);
            this.tracers.push({ mesh: tracer, life: 0.1 });
            if (Math.random() < 0.42) {
              const dmg = this.activeVehicle ? 4 : 7;
              if (this.armor > 0) this.armor = Math.max(0, this.armor - dmg);
              else this.health = Math.max(0, this.health - dmg);
              this.lastHitDirX = dirX;
              this.lastHitDirZ = dirZ;
              this.lastHitForce = 7.2;
              if (this.health <= 0) {
                this.triggerWasted('WASTED', 'Sunk by LCPD Coast Guard');
                return;
              }
            }
          } else {
            this.boatFireTimers.set(v.id, nextShot);
          }
        }
      } else {
        const bailDist = this.activeVehicle ? 19 : 22;
        if (dist < bailDist) {
          throttle = curSpd > 3.2 ? -0.95 : 0;
          if (dist < bailDist - 1 && curSpd < 10.5) {
            this.deployCopsFromCruiser(v);
          }
        } else {
          throttle = 0.96;
        }
      }
      v.sirenActive = true;
    } else if (v.isPolice && !v.hasDriver) {
      throttle = 0;
      steer = 0;
    } else if (v.isTraffic && isBoat) {
      // Offshore AI cruising / mission target boats circling bay ring around city
      const orbitR = v.isMissionTarget ? 372 : 385 + (v.id % 3) * 42;
      const curAngle = Math.atan2(v.z, v.x);
      const nextAngle = curAngle + v.aiDir * 0.28;
      const targetX = Math.cos(nextAngle) * orbitR;
      const targetZ = Math.sin(nextAngle) * orbitR;
      const desiredYaw = Math.atan2(targetX - v.x, targetZ - v.z);
      let diff = desiredYaw - v.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = THREE.MathUtils.clamp(diff * 1.6, -1, 1);
      const curSpeed = Math.hypot(v.vx, v.vz);
      throttle = curSpeed < v.aiSpeed ? 0.72 : 0.1;
    } else if (v.isTraffic) {
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      let blocked = false;

      if (!v.isMissionTarget) {
        for (const rc of ROAD_COORDS) {
          if (v.aiAxis === 'z' && this.trafficPhase === 'ew') {
            const distToStop = (rc - v.aiDir * 11 - v.z) * v.aiDir;
            if (distToStop > 0 && distToStop < 11) blocked = true;
          } else if (v.aiAxis === 'x' && this.trafficPhase === 'ns') {
            const distToStop = (rc - v.aiDir * 11 - v.x) * v.aiDir;
            if (distToStop > 0 && distToStop < 11) blocked = true;
          }
        }
      }

      for (const other of this.vehicles) {
        if (other.id === v.id) continue;
        const ox = other.x - v.x;
        const oz = other.z - v.z;
        const ahead = ox * fwdX + oz * fwdZ;
        const side = Math.abs(ox * fwdZ - oz * fwdX);
        if (ahead > 2 && ahead < 13 && side < 3.0) {
          blocked = true;
          break;
        }
      }
      if (!this.activeVehicle && !v.isMissionTarget) {
        const ox = this.playerX - v.x;
        const oz = this.playerZ - v.z;
        const ahead = ox * fwdX + oz * fwdZ;
        const side = Math.abs(ox * fwdZ - oz * fwdX);
        if (ahead > 1 && ahead < 10 && side < 2.5) blocked = true;
      }

      const curSpeed = Math.hypot(v.vx, v.vz);
      throttle = !blocked && curSpeed < v.aiSpeed ? 0.58 : blocked ? -0.4 : 0;

      if (v.x > 256 && v.aiDir > 0) v.x = -256;
      if (v.x < -256 && v.aiDir < 0) v.x = 256;
      if (v.z > 256 && v.aiDir > 0) v.z = -256;
      if (v.z < -256 && v.aiDir < 0) v.z = 256;
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);

    let forwardSpeed = v.vx * fwdX + v.vz * fwdZ;
    let lateralSpeed = v.vx * rightX + v.vz * rightZ;

    const maxSpd = v.spec.maxSpeed * (nitro ? 1.24 : 1);
    const acc = v.spec.accel * (nitro ? 1.45 : 1);
    if (throttle > 0) {
      forwardSpeed += throttle * acc * dt;
    } else if (throttle < 0) {
      if (forwardSpeed > 1) {
        forwardSpeed += throttle * acc * 1.45 * dt;
      } else {
        forwardSpeed += throttle * acc * 0.55 * dt;
      }
    } else {
      forwardSpeed *= Math.exp((isBoat ? -0.85 : -1.1) * dt);
    }
    if (handbrake) {
      forwardSpeed *= Math.exp(-1.9 * dt);
    }
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, isBoat ? -9 : -12, maxSpd);

    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steer * 0.45, 10, dt);
    const steerFactor = isBoat
      ? THREE.MathUtils.clamp(0.25 + Math.abs(forwardSpeed) / 7.0, 0.25, 1)
      : THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 7.5, 0, 1);
    const reverseFlip = forwardSpeed >= -0.3 ? 1 : -1;
    v.yaw += steer * v.spec.turnSpeed * steerFactor * reverseFlip * dt * (handbrake ? 1.32 : 1);

    const grip = handbrake ? v.spec.grip * 0.24 : v.spec.grip;
    lateralSpeed *= Math.exp(-grip * dt);

    const newFwdX = Math.sin(v.yaw);
    const newFwdZ = Math.cos(v.yaw);
    const newRightX = Math.cos(v.yaw);
    const newRightZ = -Math.sin(v.yaw);

    v.vx = newFwdX * forwardSpeed + newRightX * lateralSpeed;
    v.vz = newFwdZ * forwardSpeed + newRightZ * lateralSpeed;

    const prevX = v.x;
    const prevZ = v.z;

    if (isBoat) {
      const candX = THREE.MathUtils.clamp(v.x + v.vx * dt, WORLD_MIN + 12, WORLD_MAX - 12);
      const candZ = THREE.MathUtils.clamp(v.z + v.vz * dt, WORLD_MIN + 12, WORLD_MAX - 12);
      const [rx, rz, wallHit] = this.resolveCircleVsWorld(candX, candZ, v.spec.width * 0.56);
      const terrainH = this.world.getTerrainHeight(rx, rz);

      if (terrainH > WATER_LEVEL - 0.16) {
        // Beached / hit pier or shoreline — keep boat in navigable water
        const speed = Math.hypot(v.vx, v.vz);
        if (speed > 7 && v.isPlayer) {
          this.audio.playImpact(speed / 28);
          v.hp = Math.max(0, v.hp - speed * 0.3);
        }
        v.vx *= -0.25;
        v.vz *= -0.25;
        if (!v.isPlayer) v.yaw += 0.7;
      } else {
        v.x = rx;
        v.z = rz;
        if (wallHit) {
          v.vx *= 0.45;
          v.vz *= 0.45;
        }
      }

      const waveY = getWaterHeight(v.x, v.z, elapsed);
      v.y = THREE.MathUtils.damp(v.y, waveY - 0.14, 7.5, dt);
      v.vy = 0;

      // Spin rear propellers
      const propSpin = dt * (3.5 + Math.abs(forwardSpeed) * 1.45);
      for (const w of v.wheels) w.rotation.z += propSpin;

      // Wave roll + planing pitch
      const targetRoll = THREE.MathUtils.clamp(
        -steer * (Math.abs(forwardSpeed) / 26) * 0.16 + Math.cos(elapsed * 1.8 + v.id) * 0.022,
        -0.2,
        0.2,
      );
      const targetPitch = THREE.MathUtils.clamp(
        Math.sin(elapsed * 2.1 + v.id) * 0.025 - throttle * 0.065 * Math.min(1, Math.abs(forwardSpeed) / 14),
        -0.1,
        0.1,
      );
      v.bodyGroup.rotation.z = THREE.MathUtils.damp(v.bodyGroup.rotation.z, targetRoll, 7, dt);
      v.bodyGroup.rotation.x = THREE.MathUtils.damp(v.bodyGroup.rotation.x, targetPitch, 7, dt);

      // Wake foam spray behind stern
      if (Math.abs(forwardSpeed) > 3.0 && Math.random() < 0.72) {
        const sternX = v.x - newFwdX * (v.spec.length * 0.52);
        const sternZ = v.z - newFwdZ * (v.spec.length * 0.52);
        this.spawnParticle(
          sternX + (Math.random() - 0.5) * 0.9,
          waveY + 0.12,
          sternZ + (Math.random() - 0.5) * 0.9,
          (Math.random() - 0.5) * 1.6,
          0.9 + Math.random() * 0.6,
          (Math.random() - 0.5) * 1.6,
          0.45 + Math.min(0.45, Math.abs(forwardSpeed) * 0.015),
          0.52,
          0xe0f2fe,
        );
      }
    } else {
      const [rx, rz, wallHit] = this.resolveCircleVsWorld(v.x + v.vx * dt, v.z + v.vz * dt, v.spec.width * 0.56);
      v.x = rx;
      v.z = rz;

      if (wallHit) {
        const impactSpeed = Math.hypot(v.vx, v.vz);
        if (impactSpeed > 8 && v.isPlayer) {
          this.audio.playImpact(impactSpeed / 30);
          v.hp = Math.max(0, v.hp - impactSpeed * 0.45);
          this.spawnParticle(v.x, v.y + 0.8, v.z, 0, 3, 0, 0.5, 0.25, 0xfbbf24);
        }
        v.vx *= 0.45;
        v.vz *= 0.45;
        if ((v.isPolice || v.isMissionTarget) && !v.isPlayer) {
          v.yaw += 0.6;
        }
      }

      const groundY = this.world.getGroundHeight(v.x, v.z, v.y);
      if (groundY > v.y && groundY - v.y < 1.2) {
        const slopeVy = (groundY - v.y) / Math.max(0.01, dt);
        v.y = groundY;
        v.vy = Math.min(14, slopeVy * 0.85);
      } else {
        v.vy -= 22 * dt;
        v.y += v.vy * dt;
        if (v.y <= groundY) {
          v.y = groundY;
          v.vy = 0;
        }
      }

      // Land car plunged into deep water -> stall & eject player safely into swimming
      if (groundY < WATER_LEVEL - 0.92 && v.y <= WATER_LEVEL - 0.55) {
        v.vx *= Math.exp(-4.5 * dt);
        v.vz *= Math.exp(-4.5 * dt);
        v.hp = 0;
        v.destroyed = true;
        v.hasDriver = false;
        this.spawnParticle(v.x, WATER_LEVEL + 0.2, v.z, 0, 3.2, 0, 0.9, 0.55, 0xe0f2fe);
        if (v.isPlayer) {
          v.isPlayer = false;
          this.activeVehicle = null;
          this.isSwimming = true;
          this.playerX = v.x;
          this.playerZ = v.z;
          this.playerY = getWaterHeight(v.x, v.z, elapsed) - 1.1;
          this.playerRig.group.visible = true;
          this.playerHeadlight.intensity = 0;
          this.showBanner('VEHICLE FLOODED', 'Swim back to shore or climb onto a pier');
        }
      }

      v.frontLeftPivot.rotation.y = v.steerAngle;
      v.frontRightPivot.rotation.y = v.steerAngle;
      const rollDelta = (forwardSpeed * dt) / v.spec.wheelRadius;
      for (const w of v.wheels) w.rotation.x += rollDelta;

      const targetRoll = THREE.MathUtils.clamp(-steer * (Math.abs(forwardSpeed) / 36) * 0.08, -0.09, 0.09);
      const targetPitch = THREE.MathUtils.clamp(-throttle * 0.032, -0.05, 0.05);
      v.bodyGroup.rotation.z = THREE.MathUtils.damp(v.bodyGroup.rotation.z, targetRoll, 9, dt);
      v.bodyGroup.rotation.x = THREE.MathUtils.damp(v.bodyGroup.rotation.x, targetPitch, 9, dt);

      const skid = Math.abs(lateralSpeed) > 4.2 || (handbrake && Math.abs(forwardSpeed) > 6);
      if (skid && v.y <= groundY + 0.12 && v.isPlayer) {
        if (Math.random() < 0.7) {
          const rearX = v.x - newFwdX * v.spec.wheelBase;
          const rearZ = v.z - newFwdZ * v.spec.wheelBase;
          this.spawnSkidmark(rearX - newRightX * 0.75, rearZ - newRightZ * 0.75, v.yaw);
          this.spawnSkidmark(rearX + newRightX * 0.75, rearZ + newRightZ * 0.75, v.yaw);
          this.spawnParticle(rearX, v.y + 0.25, rearZ, 0, 1.1, 0, 0.65, 0.45, 0xd4d4d8);
        }
      }
    }

    v.taillightMat.emissiveIntensity = throttle < -0.1 || handbrake ? 2.4 : 0.45;

    if (v.sirenRedMat && v.sirenBlueMat) {
      if (v.sirenActive) {
        const flash = Math.sin(elapsed * 18) > 0;
        v.sirenRedMat.emissiveIntensity = flash ? 3.2 : 0.15;
        v.sirenBlueMat.emissiveIntensity = flash ? 0.15 : 3.2;
      } else {
        v.sirenRedMat.emissiveIntensity = 0.15;
        v.sirenBlueMat.emissiveIntensity = 0.15;
      }
    }

    if (v.hp < 40 && Math.random() < 0.35) {
      this.spawnParticle(
        v.x + newFwdX * 1.4,
        v.y + 1.0,
        v.z + newFwdZ * 1.4,
        0,
        2.2,
        0,
        0.55,
        0.65,
        v.hp < 20 ? 0x262626 : 0x737373,
      );
    }

    if (v.hp <= 0 && !v.destroyed) {
      this.explodeVehicle(v);
    }

    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.y = v.yaw;

    if (v.isPlayer) {
      this.playerX = v.x;
      this.playerY = v.y;
      this.playerZ = v.z;
      this.playerYaw = v.yaw;
      const moveDist = Math.hypot(v.x - prevX, v.z - prevZ);
      if (moveDist > 0.001) this.camIdleTimer += dt;
      if (Math.hypot(v.vx, v.vz) > 0.4 || moveDist > 0.005) {
        this.tripDriveDist += moveDist;
        this.tripDriveTime += dt;
      }

      const hlOn = SKY_THEMES[this.timeOfDay].headlightsOn;
      this.playerHeadlight.intensity = hlOn ? 18 : 0;
      this.playerHeadlight.position.set(v.x + newFwdX * 2.1, v.y + 0.9, v.z + newFwdZ * 2.1);
      this.playerHeadlight.target.position.set(v.x + newFwdX * 22, v.y + 0.1, v.z + newFwdZ * 22);

      const skidIntensity = !isBoat && (Math.abs(lateralSpeed) > 4.2 || (handbrake && Math.abs(forwardSpeed) > 6))
        ? Math.min(1, Math.abs(lateralSpeed) / 10 + (handbrake ? 0.5 : 0))
        : 0;
      const spdNorm = Math.min(1, Math.abs(forwardSpeed) / v.spec.maxSpeed);
      let sirenProx = 0;
      for (const cop of this.vehicles) {
        if (cop.isPolice && cop.sirenActive && !cop.destroyed) {
          const dist = Math.hypot(cop.x - v.x, cop.z - v.z);
          sirenProx = Math.max(sirenProx, Math.max(0, 1 - dist / 90));
        }
      }
      this.audio.updateContinuous(true, spdNorm, Math.max(0, throttle), skidIntensity, sirenProx, elapsed);
    }
  }

  private resolveVehicleCollisions() {
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minDist = 2.65;
        const d2 = dx * dx + dz * dz;
        if (d2 < minDist * minDist && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const nz = dz / d;
          const overlap = (minDist - d) * 0.5;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          const relVx = a.vx - b.vx;
          const relVz = a.vz - b.vz;
          const sepVel = relVx * nx + relVz * nz;
          if (sepVel > 0) {
            const totalMass = a.spec.mass + b.spec.mass;
            const impulse = (sepVel * 1.15) / totalMass;
            a.vx -= impulse * b.spec.mass * nx;
            a.vz -= impulse * b.spec.mass * nz;
            b.vx += impulse * a.spec.mass * nx;
            b.vz += impulse * a.spec.mass * nz;

            if (sepVel > 6.5) {
              if (a.isPlayer || b.isPlayer) {
                this.audio.playImpact(sepVel / 24);
                this.spawnParticle((a.x + b.x) * 0.5, 0.9, (a.z + b.z) * 0.5, 0, 3, 0, 0.5, 0.25, 0xfbbf24);
                const dmgA = a.isMissionTarget ? sepVel * 0.9 : sepVel * 0.4;
                const dmgB = b.isMissionTarget ? sepVel * 0.9 : sepVel * 0.4;
                a.hp = Math.max(0, a.hp - dmgA);
                b.hp = Math.max(0, b.hp - dmgB);
                if (a.hp <= 0) this.explodeVehicle(a);
                if (b.hp <= 0) this.explodeVehicle(b);
                if ((a.isPlayer && b.isPolice) || (b.isPlayer && a.isPolice)) {
                  this.addWanted(2);
                }
              }
            }
          }
        }
      }
    }
  }

  private updatePedestrians(dt: number) {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const playerSpeed = this.activeVehicle ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz) : 0;

    for (const p of this.peds) {
      if (!p.alive) {
        if (p.ragdoll && !p.ragdoll.settled) {
          this.stepRagdoll(p.ragdoll, p, p.rig, dt);
        }

        if (!p.isMissionTarget && !p.isPolice) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            p.alive = true;
            p.hp = 50;
            p.fleeing = false;
            p.ragdoll = null;
            resetHumanoidPose(p.rig);
            const gy = this.world.getGroundHeight(p.x, p.z);
            p.rig.group.position.set(p.x, gy, p.z);
          }
        }
        continue;
      }

      if (this.activeVehicle && playerSpeed > 5.5) {
        const dx = p.x - px;
        const dz = p.z - pz;
        if (dx * dx + dz * dz < 1.9 * 1.9) {
          this.audio.playImpact(0.5);
          this.spawnParticle(p.x, 1.0, p.z, 0, 2.4, 0, 0.45, 0.35, 0xef4444);
          this.killPed(
            p,
            this.activeVehicle.vx * 0.92,
            this.activeVehicle.vz * 0.92,
            4.2 + Math.min(4.8, playerSpeed * 0.22),
            !p.isHostile,
          );
          continue;
        }
      }

      // Hostile LCPD officers & Syndicate enforcers shoot at player
      if (p.isHostile) {
        if (p.isPolice && this.wantedLevel <= 0) {
          p.isHostile = false;
          p.weapon = 'unarmed';
          continue;
        }
        const dx = px - p.x;
        const dz = pz - p.z;
        const dist = Math.hypot(dx, dz);
        p.targetYaw = Math.atan2(dx, dz);
        let diff = p.targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 10);

        const activeWeapon: WeaponKind = p.weapon ?? 'pistol';
        let moving = false;
        if (!this.wasted && !this.busted && dist > 10 && dist < 75) {
          const moveSpd = p.isPolice ? 4.4 : p.speed;
          const nx = p.x + Math.sin(p.yaw) * moveSpd * dt;
          const nz = p.z + Math.cos(p.yaw) * moveSpd * dt;
          const [rx, rz] = this.resolveCircleVsWorld(nx, nz, 0.4);
          p.x = rx;
          p.z = rz;
          p.walkPhase += dt * moveSpd * 3.1;
          moving = true;
        }

        p.shootCooldown -= dt;
        if (
          activeWeapon !== 'unarmed' &&
          !this.wasted &&
          !this.busted &&
          dist < 44 &&
          p.shootCooldown <= 0 &&
          !this.activeShop
        ) {
          p.shootCooldown =
            activeWeapon === 'smg'
              ? 0.28 + Math.random() * 0.22
              : activeWeapon === 'rifle'
                ? 0.36 + Math.random() * 0.28
                : activeWeapon === 'shotgun'
                  ? 1.05 + Math.random() * 0.4
                  : 0.72 + Math.random() * 0.48;

          this.audio.playGunshot(activeWeapon);
          const gyShoot = this.world.getGroundHeight(p.x, p.z);
          const dirX = dist > 0.01 ? dx / dist : 0;
          const dirZ = dist > 0.01 ? dz / dist : 1;

          this.spawnParticle(
            p.x + dirX * 0.65,
            gyShoot + 1.32,
            p.z + dirZ * 0.65,
            dirX * 1.5,
            0.4,
            dirZ * 1.5,
            0.42,
            0.09,
            0xffe066,
          );

          const tracerCount = activeWeapon === 'shotgun' ? 3 : 1;
          for (let ti = 0; ti < tracerCount; ti++) {
            const spread = (ti - (tracerCount - 1) * 0.5) * 0.07 + (Math.random() - 0.5) * 0.04;
            const aimYaw = p.yaw + spread;
            const tx = Math.sin(aimYaw);
            const tz = Math.cos(aimYaw);
            const tracer = new THREE.Mesh(this.tracerGeo, this.tracerMat);
            tracer.position.set(p.x + tx * 4.5, gyShoot + 1.32, p.z + tz * 4.5);
            tracer.lookAt(p.x + tx * 24, gyShoot + 1.25, p.z + tz * 24);
            this.scene.add(tracer);
            this.tracers.push({ mesh: tracer, life: 0.1 });
          }

          const hitAccuracy =
            (p.isPolice ? 0.58 : 0.45) * (playerSpeed > 12 ? 0.45 : 1.0);
          if (Math.random() < hitAccuracy) {
            const baseDmg =
              activeWeapon === 'shotgun'
                ? 14
                : activeWeapon === 'rifle'
                  ? 9
                  : activeWeapon === 'smg'
                    ? 5
                    : 8;
            const dmg = this.activeVehicle ? Math.max(2, Math.round(baseDmg * 0.45)) : baseDmg;
            if (this.armor > 0) this.armor = Math.max(0, this.armor - dmg);
            else this.health = Math.max(0, this.health - dmg);

            this.lastHitDirX = dirX;
            this.lastHitDirZ = dirZ;
            this.lastHitForce = activeWeapon === 'shotgun' ? 11.5 : 7.5;

            const pyHit = this.activeVehicle ? this.activeVehicle.y + 1.15 : this.playerY + 1.25;
            this.spawnParticle(px, pyHit, pz, dirX * 2.5, 2.2, dirZ * 2.5, 0.38, 0.25, 0xef4444);

            if (this.health <= 0) {
              this.triggerWasted(
                'WASTED',
                p.isPolice ? 'Gunned down by LCPD' : 'Taken down by Syndicate enforcers',
              );
              return;
            }
          }
        }
        const gy = this.world.getGroundHeight(p.x, p.z);
        p.rig.group.position.set(p.x, gy, p.z);
        p.rig.group.rotation.y = p.yaw;
        animateHumanoid(
          p.rig,
          p.walkPhase,
          moving ? 0.95 : 0.0,
          activeWeapon,
          !this.wasted && !this.busted && dist < 44,
        );
        continue;
      }

      p.turnTimer -= dt;
      if (p.turnTimer <= 0) {
        p.fleeing = false;
        p.targetYaw += (Math.random() > 0.5 ? 1 : -1) * (Math.PI / 2);
        p.turnTimer = 5 + Math.random() * 6;
      }

      let diff = p.targetYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 6);

      const spd = p.fleeing ? p.speed * 2.4 : p.speed;
      const nx = p.x + Math.sin(p.yaw) * spd * dt;
      const nz = p.z + Math.cos(p.yaw) * spd * dt;
      const [rx, rz, hit] = this.resolveCircleVsWorld(nx, nz, 0.4);
      if (this.world.isWaterAt(rx, rz)) {
        p.targetYaw += Math.PI * 0.85;
      } else {
        p.x = rx;
        p.z = rz;
        if (hit || Math.abs(p.x) > 250 || Math.abs(p.z) > 250) {
          p.targetYaw += Math.PI * 0.75;
        }
      }

      p.walkPhase += dt * spd * 3.1;
      const gy = this.world.getGroundHeight(p.x, p.z);
      p.rig.group.position.set(p.x, gy, p.z);
      p.rig.group.rotation.y = p.yaw;
      animateHumanoid(p.rig, p.walkPhase, p.fleeing ? 1.1 : 0.65, 'unarmed', false);
    }
  }

  private deployCopsFromCruiser(copCar: VehicleInstance) {
    if (copCar.copDeployed) return;
    copCar.copDeployed = true;
    copCar.hasDriver = false;
    copCar.sirenActive = true;

    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const rightX = Math.cos(copCar.yaw);
    const rightZ = -Math.sin(copCar.yaw);

    const officerCount = this.wantedLevel >= 2 ? 2 : 1;
    for (let i = 0; i < officerCount; i++) {
      const side = i === 0 ? -1 : 1;
      const rawX = copCar.x + rightX * side * 1.45;
      const rawZ = copCar.z + rightZ * side * 1.45;
      const [sx, sz] = this.resolveCircleVsWorld(rawX, rawZ, 0.45);
      const gy = this.world.getGroundHeight(sx, sz);
      const aimYaw = Math.atan2(px - sx, pz - sz);

      const weapon: WeaponKind =
        i === 0
          ? this.wantedLevel >= 4
            ? 'rifle'
            : this.wantedLevel >= 3
              ? 'shotgun'
              : 'pistol'
          : this.wantedLevel >= 3
            ? 'smg'
            : 'pistol';

      const rig = createHumanoidRig(this.mats, {
        jacketColor: 0x16243b,
        pantsColor: 0x0f172a,
        skinColor: i === 0 ? 0xd49c78 : 0x9e6945,
        hairColor: 0x1b1614,
        isPolice: true,
        isHostile: true,
      });
      rig.group.position.set(sx, gy, sz);
      rig.group.rotation.y = aimYaw;
      this.scene.add(rig.group);

      this.peds.push({
        id: this.nextEntityId++,
        rig,
        x: sx,
        z: sz,
        yaw: aimYaw,
        speed: 4.4,
        walkPhase: i * 1.2,
        isPolice: true,
        isHostile: true,
        weapon,
        hp: 70 + this.wantedLevel * 10,
        alive: true,
        fleeing: false,
        respawnTimer: 9999,
        shootCooldown: 0.45 + i * 0.35,
        targetYaw: aimYaw,
        turnTimer: 2,
        ragdoll: null,
      });
    }
  }

  private updateWantedAndPolice(dt: number, elapsed: number) {
    if (this.wantedLevel <= 0) return;

    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    // Clean up far-away deployed empty cruisers so fresh units keep pursuing
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.isPolice && !v.isPlayer && v.copDeployed && Math.hypot(v.x - px, v.z - pz) > 74) {
        this.scene.remove(v.group);
        v.dispose();
        this.vehicles.splice(i, 1);
      }
    }

    const desiredCops = Math.min(4, this.wantedLevel);
    const activeCruisers = this.vehicles.filter(
      (v) => v.isPolice && !v.isPlayer && !v.destroyed && !v.copDeployed,
    );
    const activeOfficers = this.peds.filter((p) => p.isPolice && p.isHostile && p.alive);

    if (activeCruisers.length + Math.floor(activeOfficers.length / 2) < desiredCops) {
      const playerOnWater = this.world.isWaterAt(
        px,
        pz,
        this.activeVehicle ? this.activeVehicle.y : this.playerY,
      );
      if (playerOnWater || this.activeVehicle?.spec.isBoat) {
        for (let attempt = 0; attempt < 6; attempt++) {
          const angle = Math.random() * Math.PI * 2;
          const sx = THREE.MathUtils.clamp(px + Math.cos(angle) * 68, WORLD_MIN + 24, WORLD_MAX - 24);
          const sz = THREE.MathUtils.clamp(pz + Math.sin(angle) * 68, WORLD_MIN + 24, WORLD_MAX - 24);
          if (this.world.getTerrainHeight(sx, sz) < WATER_LEVEL - 0.5) {
            const yaw = Math.atan2(px - sx, pz - sz);
            this.spawnCar('patrolboat', sx, sz, yaw, false, true, 0x14171d);
            break;
          }
        }
      } else {
        const angle = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(px + Math.cos(angle) * 64, -242, 242);
        const sz = THREE.MathUtils.clamp(pz + Math.sin(angle) * 64, -242, 242);
        const yaw = Math.atan2(px - sx, pz - sz);
        this.spawnCar('police', sx, sz, yaw, false, true, 0x14171d);
      }
    }

    let closestThreat = Infinity;
    for (const cop of this.vehicles) {
      if (!cop.isPolice || cop.isPlayer || cop.destroyed) continue;
      const dist = Math.hypot(cop.x - px, cop.z - pz);
      if (dist < closestThreat) closestThreat = dist;
    }
    for (const off of activeOfficers) {
      const dist = Math.hypot(off.x - px, off.z - pz);
      if (dist < closestThreat) closestThreat = dist;
    }

    if (closestThreat > 58) {
      this.wantedCooldown -= dt;
      if (this.wantedCooldown <= 0) {
        this.wantedLevel = 0;
        this.bustedTimer = 0;
        this.showBanner('ESCAPED', 'Wanted level cleared');
        for (const cop of this.vehicles) {
          if (cop.isPolice && !cop.isPlayer) cop.sirenActive = false;
        }
      }
    } else {
      this.wantedCooldown = 14;
      if (
        this.wantedLevel === 1 &&
        this.weapon === 'unarmed' &&
        !this.activeVehicle &&
        closestThreat < 4.5 &&
        !this.activeShop
      ) {
        this.bustedTimer += dt;
        if (this.bustedTimer > 4.2) {
          this.triggerWasted('BUSTED', 'Apprehended by LCPD');
        }
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - dt * 1.5);
      }
    }

    if (!this.activeVehicle) {
      const sirenProx = closestThreat < 95 ? Math.max(0, 1 - closestThreat / 95) : 0;
      this.audio.updateContinuous(false, 0, 0, 0, sirenProx, elapsed);
    }
  }

  private updateGasStationsAndRobbery(dt: number) {
    // Cooldowns on gas stations and respawning fuel pumps
    for (const gs of this.world.gasStations) {
      if (gs.cooldown > 0) {
        gs.cooldown = Math.max(0, gs.cooldown - dt);
      }
      gs.ringMesh.visible = gs.cooldown <= 0;
    }

    for (const fp of this.world.fuelPumps) {
      if (fp.exploded) {
        fp.respawnTimer -= dt;
        if (fp.respawnTimer <= 0) {
          fp.exploded = false;
          fp.hp = 40;
          fp.mesh.visible = true;
        }
      }
    }

    if (!this.activeRobbery) return;

    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const dist = Math.hypot(px - this.activeRobbery.x, pz - this.activeRobbery.z);

    if (dist > 10.5 || this.activeVehicle) {
      // Player left counter early
      if (this.activeRobbery.progress >= 0.35) {
        const cut = Math.round(this.activeRobbery.lootEstimate * this.activeRobbery.progress * 0.7);
        this.adjustCash(cut, 'Partial Heist');
        this.audio.playCashRegister();
        this.showBanner(`+$${cut.toLocaleString()}`, 'Grabbed partial register cash — Lose the cops!');
      } else {
        this.showBanner('ROBBERY ABORTED', 'Moved away from the register');
      }
      const st = this.world.gasStations.find((g) => g.id === this.activeRobbery?.stationId);
      if (st) st.cooldown = 45;
      this.activeRobbery = null;
      return;
    }

    this.activeRobbery.progress = Math.min(1, this.activeRobbery.progress + dt / 5.5);
    this.activeRobbery.beepTimer -= dt;
    if (this.activeRobbery.beepTimer <= 0) {
      this.activeRobbery.beepTimer = 0.85;
      this.audio.playAlarmBeep();
    }

    if (this.activeRobbery.progress >= 1) {
      const payout = this.activeRobbery.lootEstimate;
      this.adjustCash(payout, 'Gas Station Heist');
      this.audio.playCashRegister();
      for (let i = 0; i < 10; i++) {
        this.spawnParticle(
          this.activeRobbery.x,
          1.4,
          this.activeRobbery.z,
          (Math.random() - 0.5) * 4,
          3 + Math.random() * 4,
          (Math.random() - 0.5) * 4,
          0.4,
          0.6,
          0x22c55e,
        );
      }
      const st = this.world.gasStations.find((g) => g.id === this.activeRobbery?.stationId);
      if (st) st.cooldown = 60;
      this.showBanner(`+$${payout.toLocaleString()}`, 'Register emptied! Get to a car and escape LCPD');
      this.activeRobbery = null;
    }
  }

  private updateMissionsAndPickups(dt: number, elapsed: number) {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    for (let i = this.droppedCash.length - 1; i >= 0; i--) {
      const d = this.droppedCash[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.droppedCash.splice(i, 1);
        continue;
      }
      const gy = this.world.getGroundHeight(d.x, d.z);
      if (d.y > gy + 0.04 || d.vy > 0) {
        d.vy -= 18 * dt;
        d.y += d.vy * dt;
        d.x += d.vx * dt;
        d.z += d.vz * dt;
        const [rx, rz] = this.resolveCircleVsWorld(d.x, d.z, 0.35);
        d.x = rx;
        d.z = rz;
        if (d.y <= gy + 0.04) {
          d.y = gy + 0.04;
          d.vy = 0;
          d.vx = 0;
          d.vz = 0;
        }
      }
      d.mesh.position.set(d.x, d.y + Math.sin(elapsed * 3.5 + d.id) * 0.04, d.z);
      d.mesh.rotation.y = elapsed * 1.6 + d.id;
    }

    for (const pk of this.missionSystem.pickups) {
      if (pk.cooldown > 0) {
        pk.cooldown -= dt;
        pk.mesh.visible = pk.cooldown <= 0;
        continue;
      }
      pk.mesh.rotation.y = elapsed * 2.2;
      pk.mesh.position.y = 0.15 + Math.sin(elapsed * 3.5 + pk.id) * 0.16;
      const d2 = (pk.x - px) ** 2 + (pk.z - pz) ** 2;
      if (d2 < 2.6 * 2.6) {
        pk.cooldown = 30;
        pk.mesh.visible = false;
        this.audio.playChime();
        if (pk.kind === 'cash') {
          this.adjustCash(500, 'Street Stash');
          this.showBanner('+$500', 'Street stash collected');
        } else if (pk.kind === 'health') {
          this.health = 100;
          this.showBanner('HEALTH RESTORED', 'Medkit collected');
        } else if (pk.kind === 'ammo') {
          this.ammoByWeapon.pistol += 30;
          if (this.ownedWeapons.has('smg')) this.ammoByWeapon.smg += 60;
          if (this.ownedWeapons.has('shotgun')) this.ammoByWeapon.shotgun += 12;
          if (this.ownedWeapons.has('rifle')) this.ammoByWeapon.rifle += 45;
          this.showBanner('AMMO CRATE', 'Weapons restocked');
        } else {
          this.armor = 100;
          this.showBanner('ARMOR EQUIPPED', 'Body armor 100%');
        }
      }
    }

    for (const tr of this.missionSystem.triggers) {
      tr.beacon.visible = !this.activeMission;
      tr.beacon.rotation.y = elapsed * 1.2;
    }

    if (this.activeMission) {
      this.activeMission.timeLeft -= dt;

      if (this.activeMission.mode === 'checkpoints') {
        const cp = this.activeMission.checkpoints[this.activeMission.phase];
        if (cp) {
          this.missionSystem.targetBeacon.visible = true;
          const cpGround = this.world.getGroundHeight(cp.x, cp.z);
          const beaconY = cpGround < WATER_LEVEL - 0.2 ? getWaterHeight(cp.x, cp.z, elapsed) + 0.1 : cpGround + 0.06;
          this.missionSystem.targetBeacon.position.set(cp.x, beaconY, cp.z);
          this.missionSystem.targetBeacon.rotation.y = elapsed * 1.8;

          const hitR = this.activeVehicle?.spec.isBoat || cpGround < WATER_LEVEL - 0.2 ? 9.5 : 5.8;
          const distSq = (cp.x - px) ** 2 + (cp.z - pz) ** 2;
          if (distSq < hitR * hitR) {
            this.audio.playChime();
            this.activeMission.phase += 1;
            if (this.activeMission.phase >= this.activeMission.checkpoints.length) {
              this.completeActiveMission();
            }
          }
        }
      } else if (this.activeMission.mode === 'eliminate_enemies') {
        const aliveTargets = this.peds.filter((p) => p.isMissionTarget && p.alive);
        this.activeMission.remainingTargets = aliveTargets.length;
        if (aliveTargets.length > 0) {
          const t = aliveTargets[0];
          this.activeMission.checkpoints[0] = { x: t.x, z: t.z };
          this.missionSystem.targetBeacon.visible = true;
          this.missionSystem.targetBeacon.position.set(t.x, 0.05, t.z);
        } else {
          this.completeActiveMission();
        }
      } else if (this.activeMission.mode === 'destroy_vehicles') {
        const aliveVehs = this.vehicles.filter((v) => v.isMissionTarget && !v.destroyed);
        this.activeMission.remainingTargets = aliveVehs.length;
        if (aliveVehs.length > 0) {
          const t = aliveVehs[0];
          this.activeMission.checkpoints[0] = { x: t.x, z: t.z };
          this.missionSystem.targetBeacon.visible = true;
          this.missionSystem.targetBeacon.position.set(t.x, t.y + 0.2, t.z);
        } else {
          this.completeActiveMission();
        }
      }

      if (this.activeMission && this.activeMission.timeLeft <= 0) {
        this.showBanner('CONTRACT FAILED', 'Time expired');
        this.activeMission = null;
        this.clearMissionEntities();
        this.missionSystem.targetBeacon.visible = false;
      }
    } else {
      this.missionSystem.targetBeacon.visible = false;
    }
  }

  private completeActiveMission() {
    if (!this.activeMission) return;
    const reward = this.activeMission.rewardCash;
    this.completedMissions.add(this.activeMission.id);
    this.adjustCash(reward, this.activeMission.title);
    this.audio.playCashRegister();
    this.showBanner('CONTRACT COMPLETE', `Earned $${reward.toLocaleString()}!`);
    this.activeMission = null;
    this.clearMissionEntities();
    this.missionSystem.targetBeacon.visible = false;
  }

  private updateCamera(dt: number, elapsed: number) {
    if (!this.started) {
      // Allow keyboard IJKL rotation on the Title Screen too
      let kbMenu = false;
      if (this.keys['KeyJ']) {
        this.menuCamYaw -= 1.15 * dt;
        kbMenu = true;
      }
      if (this.keys['KeyL']) {
        this.menuCamYaw += 1.15 * dt;
        kbMenu = true;
      }
      if (this.keys['KeyI']) {
        this.menuCamPitch = THREE.MathUtils.clamp(this.menuCamPitch - 0.7 * dt, 0.06, 0.72);
        kbMenu = true;
      }
      if (this.keys['KeyK']) {
        this.menuCamPitch = THREE.MathUtils.clamp(this.menuCamPitch + 0.7 * dt, 0.06, 0.72);
        kbMenu = true;
      }
      if (kbMenu) {
        this.menuCamIdle = 0;
      } else if (!this.isDraggingMouse && !this.isTouchDragging) {
        this.menuCamIdle += dt;
        if (this.menuCamIdle > 1.6) {
          this.menuCamYaw += dt * 0.075;
        }
      }

      const k = 1 - Math.exp(-3.4 * dt);
      this.previewCamCur.x = THREE.MathUtils.lerp(this.previewCamCur.x, this.previewFocus.x, k);
      this.previewCamCur.y = THREE.MathUtils.lerp(this.previewCamCur.y, this.previewFocus.y, k);
      this.previewCamCur.z = THREE.MathUtils.lerp(this.previewCamCur.z, this.previewFocus.z, k);
      this.previewCamCur.radius = THREE.MathUtils.lerp(this.previewCamCur.radius, this.previewFocus.radius, k);
      this.previewCamCur.height = THREE.MathUtils.lerp(this.previewCamCur.height, this.previewFocus.height, k);

      const orbitDist = THREE.MathUtils.clamp(
        this.previewCamCur.radius + this.menuCamDistOffset,
        34,
        220,
      );
      const pitchElev = Math.sin(this.menuCamPitch) * orbitDist * 0.92;
      const horizDist = Math.cos(this.menuCamPitch) * orbitDist;
      const desiredY = Math.max(
        6,
        this.previewCamCur.y + pitchElev + Math.sin(elapsed * 0.28) * 1.8,
      );

      _camDesired.set(
        this.previewCamCur.x + Math.cos(this.menuCamYaw) * horizDist,
        desiredY,
        this.previewCamCur.z + Math.sin(this.menuCamYaw) * horizDist,
      );
      _camTarget.set(this.previewCamCur.x, this.previewCamCur.y, this.previewCamCur.z);

      this.camPos.lerp(_camDesired, 1 - Math.exp(-6.5 * dt));
      this.camLook.lerp(_camTarget, 1 - Math.exp(-7.5 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.rotation.z = 0;
      return;
    }

    if (this.paused) {
      const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const py = this.activeVehicle ? this.activeVehicle.y : this.playerY;
      const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      const orbitAngle = this.camYaw + elapsed * 0.18;
      _camDesired.set(
        px + Math.sin(orbitAngle) * 7.8,
        py + 3.2,
        pz + Math.cos(orbitAngle) * 7.8,
      );
      _camTarget.set(px, py + 1.2, pz);
      this.camPos.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
      this.camLook.lerp(_camTarget, 1 - Math.exp(-5.0 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.rotation.z = 0;
      return;
    }

    if (this.wasted) {
      this.camYaw += dt * 0.28;
      const dist = 4.6 + Math.min(4.4, this.wastedTimer * 1.35);
      const height = 2.0 + Math.min(4.8, this.wastedTimer * 1.45);
      _camDesired.set(
        this.playerX + Math.sin(this.camYaw) * dist,
        this.playerY + height,
        this.playerZ + Math.cos(this.camYaw) * dist,
      );
      _camTarget.set(this.playerX, this.playerY + 0.35, this.playerZ);
      this.camPos.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
      this.camLook.lerp(_camTarget, 1 - Math.exp(-5.0 * dt));
      const camGround = this.world.getGroundHeight(this.camPos.x, this.camPos.z);
      if (this.camPos.y < camGround + 0.8) this.camPos.y = camGround + 0.8;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 52, 4, dt);
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.rotation.z = Math.sin(Math.min(Math.PI * 0.5, this.wastedTimer * 0.85)) * 0.09;
      return;
    }

    this.camera.rotation.z = 0;

    const camSpeed = 2.2;
    let kbCamMoved = false;
    if (!this.activeShop) {
      if (this.keys['KeyJ']) {
        this.camYaw += camSpeed * dt;
        kbCamMoved = true;
      }
      if (this.keys['KeyL']) {
        this.camYaw -= camSpeed * dt;
        kbCamMoved = true;
      }
      if (this.keys['KeyI']) {
        this.camPitch = THREE.MathUtils.clamp(this.camPitch - camSpeed * 0.65 * dt, -0.14, 1.02);
        kbCamMoved = true;
      }
      if (this.keys['KeyK']) {
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + camSpeed * 0.65 * dt, -0.14, 1.02);
        kbCamMoved = true;
      }
    }
    if (kbCamMoved) {
      this.camIdleTimer = 0;
    } else if (!this.isDraggingMouse && !this.isTouchDragging && !this.pointerLocked) {
      this.camIdleTimer += dt;
    }

    if (this.activeVehicle) {
      const v = this.activeVehicle;
      const speed = Math.hypot(v.vx, v.vz);

      if (!this.pointerLocked && !this.isDraggingMouse && !this.isTouchDragging && speed > 4 && this.camIdleTimer > 2.8) {
        const targetYaw = v.yaw + Math.PI;
        let diff = targetYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 2.2);
      }

      if (this.cameraMode === 'hood') {
        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        _camDesired.set(v.x + fwdX * 0.55, v.y + v.spec.height + 0.14, v.z + fwdZ * 0.55);
        _camTarget.set(v.x + fwdX * 25, v.y + 1.1, v.z + fwdZ * 25);
        this.camPos.lerp(_camDesired, 1 - Math.exp(-18 * dt));
        this.camLook.lerp(_camTarget, 1 - Math.exp(-18 * dt));
      } else if (this.cameraMode === 'cinematic') {
        const angle = this.camYaw + Math.sin(elapsed * 0.35) * 0.45;
        const dist = THREE.MathUtils.clamp(10.5 + this.camDistOffset, 5.5, 17);
        _camDesired.set(
          v.x + Math.sin(angle) * dist,
          v.y + 3.4 + Math.sin(this.camPitch) * 2.5,
          v.z + Math.cos(angle) * dist,
        );
        _camTarget.set(v.x, v.y + 1.1, v.z);
        this.camPos.lerp(_camDesired, 1 - Math.exp(-4.5 * dt));
        this.camLook.lerp(_camTarget, 1 - Math.exp(-7 * dt));
      } else {
        const dist = THREE.MathUtils.clamp(6.2 + (speed / 55) * 1.9 + this.camDistOffset, 3.8, 13.5);
        const height = 1.95 + Math.sin(this.camPitch) * 3.4;
        _camDesired.set(
          v.x + Math.sin(this.camYaw) * dist,
          v.y + height,
          v.z + Math.cos(this.camYaw) * dist,
        );
        _camTarget.set(v.x, v.y + 1.12, v.z);
        this.camPos.lerp(_camDesired, 1 - Math.exp(-9.5 * dt));
        this.camLook.lerp(_camTarget, 1 - Math.exp(-13 * dt));
      }

      const targetFov = this.cameraMode === 'hood' ? 72 : 58 + (speed / 55) * 14;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    } else {
      const baseDist = this.isAiming ? 2.45 : 4.6;
      const dist = THREE.MathUtils.clamp(baseDist + this.camDistOffset * 0.5, 2.0, 9.0);
      const sideOffset = this.isAiming ? 0.65 : 0.35;
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      _camDesired.set(
        this.playerX + Math.sin(this.camYaw) * dist + rightX * sideOffset,
        this.playerY + 1.55 + Math.sin(this.camPitch) * dist * 0.68,
        this.playerZ + Math.cos(this.camYaw) * dist + rightZ * sideOffset,
      );
      _camTarget.set(
        this.playerX + rightX * (sideOffset * 0.6),
        this.playerY + 1.48,
        this.playerZ + rightZ * (sideOffset * 0.6),
      );
      this.camPos.lerp(_camDesired, 1 - Math.exp(-12 * dt));
      this.camLook.lerp(_camTarget, 1 - Math.exp(-14 * dt));

      const targetFov = this.isAiming ? 46 : 60;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
      this.camera.updateProjectionMatrix();
    }

    const camGround = this.world.getGroundHeight(this.camPos.x, this.camPos.z);
    if (this.camPos.y < camGround + 0.7) this.camPos.y = camGround + 0.7;

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateEffects(dt: number) {
    let anyParticle = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticle = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 4.5 * dt;
      const frac = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.size * (0.4 + (1 - frac) * 0.9));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyParticle) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].mesh);
        this.tracers.splice(i, 1);
      }
    }
  }

  private pushHud() {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const spd = this.activeVehicle ? Math.hypot(this.activeVehicle.vx, this.activeVehicle.vz) : 0;
    const mph = Math.round(spd * 2.237);
    const kmh = Math.round(spd * 3.6);
    const avgSpeedMph =
      this.activeVehicle && this.tripDriveTime > 0.4
        ? Math.round((this.tripDriveDist / this.tripDriveTime) * 2.237)
        : mph;
    const topSpeedMph = this.activeVehicle ? Math.round(this.activeVehicle.spec.maxSpeed * 2.237) : 75;

    const nearVeh = !this.activeVehicle ? this.getNearestVehicle() : null;
    const nearMission = !this.activeMission ? this.getNearestMissionTrigger() : null;
    const nearGunStore = !this.activeVehicle ? this.getNearestGunStore() : null;
    const nearDealer = !this.activeVehicle ? this.getNearestDealership() : null;
    const nearGas = !this.activeVehicle ? this.getNearestGasRegister() : null;
    const nearBay = this.activeVehicle ? this.getNearestServiceBay() : null;
    const nearCash = this.getNearestCashDrop();

    let nearInteractionPrompt: string | null = null;
    if (nearGunStore) {
      nearInteractionPrompt = `Press F to shop at ${nearGunStore.name}`;
    } else if (nearDealer) {
      nearInteractionPrompt = `Press F to browse ${nearDealer.name}`;
    } else if (nearGas && !this.activeRobbery) {
      nearInteractionPrompt =
        nearGas.cooldown > 0
          ? `${nearGas.name} restocking (${Math.ceil(nearGas.cooldown)}s)`
          : `Press F or Aim to rob ${nearGas.name}`;
    }

    const blips: MinimapBlip[] = [];
    for (const v of this.vehicles) {
      if (v.isPlayer || v.destroyed) continue;
      if (v.isMissionTarget) {
        blips.push({ x: v.x, z: v.z, type: 'target' });
      } else if (v.isPolice && this.wantedLevel > 0) {
        blips.push({ x: v.x, z: v.z, type: 'police' });
      } else if (v.isOwnedByPlayer) {
        blips.push({ x: v.x, z: v.z, type: 'owned' });
      } else if (v.spec.isBoat) {
        blips.push({ x: v.x, z: v.z, type: 'boat' });
      } else if (!v.isTraffic) {
        blips.push({ x: v.x, z: v.z, type: 'vehicle' });
      }
    }

    if (this.world) {
      for (const gs of this.world.gunStores) {
        blips.push({ x: gs.x, z: gs.z, type: 'gunstore' });
      }
      for (const st of this.world.gasStations) {
        blips.push({ x: st.registerX, z: st.registerZ, type: 'gasstation' });
      }
      for (const dl of this.world.dealerships) {
        blips.push({ x: dl.deskX, z: dl.deskZ, type: 'dealership' });
      }
    }

    for (const dc of this.droppedCash) {
      blips.push({ x: dc.x, z: dc.z, type: 'pickup' });
    }

    if (this.missionSystem) {
      for (const tr of this.missionSystem.triggers) {
        if (!this.activeMission) {
          blips.push({ x: tr.x, z: tr.z, type: 'mission' });
        }
      }
      for (const pk of this.missionSystem.pickups) {
        if (pk.cooldown <= 0) blips.push({ x: pk.x, z: pk.z, type: 'pickup' });
      }
    }

    if (this.activeMission) {
      if (this.activeMission.mode === 'checkpoints') {
        const cp = this.activeMission.checkpoints[this.activeMission.phase];
        if (cp) blips.push({ x: cp.x, z: cp.z, type: 'target' });
      } else {
        for (const p of this.peds) {
          if (p.isMissionTarget && p.alive) blips.push({ x: p.x, z: p.z, type: 'target' });
        }
      }
    }

    let gear = 'N';
    if (this.activeVehicle) {
      const fwd =
        this.activeVehicle.vx * Math.sin(this.activeVehicle.yaw) +
        this.activeVehicle.vz * Math.cos(this.activeVehicle.yaw);
      if (fwd < -0.5) gear = 'R';
      else if (mph < 1) gear = 'N';
      else if (mph < 16) gear = '1';
      else if (mph < 32) gear = '2';
      else if (mph < 48) gear = '3';
      else if (mph < 66) gear = '4';
      else gear = '5';
    }

    this.onHudUpdate({
      started: this.started,
      paused: this.paused,
      wasted: this.wasted,
      busted: this.busted,
      wastedReason: this.wastedReason,
      wastedTimer: this.wastedTimer,
      health: Math.round(this.health),
      armor: Math.round(this.armor),
      cash: this.cash,
      cashDelta: this.cashDeltaTimer > 0 ? this.cashDelta : null,
      wantedLevel: this.wantedLevel,
      wantedFlashing: this.wantedLevel > 0 && Math.floor(this.clock.elapsedTime * 4) % 2 === 0,
      wantedCooldownPct: this.wantedLevel > 0 ? Math.max(0, this.wantedCooldown / 14) : 0,
      weapon: this.weapon,
      ownedWeapons: WEAPON_ORDER.filter((w) => this.ownedWeapons.has(w)),
      ammoByWeapon: { ...this.ammoByWeapon },
      ammo: this.ammoByWeapon[this.weapon],
      inVehicle: Boolean(this.activeVehicle),
      isInBoat: Boolean(this.activeVehicle?.spec.isBoat),
      isSwimming: this.isSwimming,
      vehicleName: this.activeVehicle ? this.activeVehicle.spec.displayName : '',
      speedMph: mph,
      speedKmh: kmh,
      avgSpeedMph,
      topSpeedMph,
      gear,
      vehicleHealth: this.activeVehicle ? Math.round(this.activeVehicle.hp) : 100,
      nitroPct: Math.round(this.nitroPct),
      nearVehiclePrompt: nearVeh
        ? `Press F to ${nearVeh.spec.isBoat ? 'board' : 'enter'} ${nearVeh.spec.displayName}`
        : null,
      nearMissionPrompt: nearMission ? `Press F to start ${nearMission.title} ($${nearMission.rewardCash.toLocaleString()})` : null,
      nearInteractionPrompt,
      nearServicePrompt: nearBay ? 'Press R to Repair & Clear Heat ($250)' : null,
      nearCashPrompt: nearCash ? `Press E to pick up $${nearCash.amount.toLocaleString()}` : null,
      activeShop: this.activeShop,
      activeShopName: this.activeShopName,
      ownedVehicles: Array.from(this.ownedVehicles),
      robbery: this.activeRobbery
        ? {
            stationName: this.activeRobbery.stationName,
            progress: this.activeRobbery.progress,
            lootEstimate: this.activeRobbery.lootEstimate,
          }
        : null,
      availableMissions: MISSION_CATALOG.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        category: m.category,
        rewardCash: m.rewardCash,
        completed: this.completedMissions.has(m.id),
      })),
      completedMissionCount: this.completedMissions.size,
      districtName: this.world.getDistrictName(px, pz),
      timeOfDay: this.timeOfDay,
      cameraMode: this.cameraMode,
      muted: this.audio.isMuted(),
      pointerLocked: this.pointerLocked,
      playerX: px,
      playerZ: pz,
      playerYaw: this.activeVehicle ? this.activeVehicle.yaw : this.playerYaw,
      blips,
      mission: buildMissionStatus(this.activeMission),
      bannerText: this.bannerTimer > 0 ? this.bannerText : null,
      bannerSubtext: this.bannerTimer > 0 ? this.bannerSubtext : null,
    });
  }

  public getBuildingsForMinimap() {
    return this.world.buildings;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    if (!this.contextLost) {
      this.mats.oceanUniforms.uTime.value = elapsed;
      this.trafficPhase = this.world.updateTrafficSignals(elapsed);

      // Animate overhead Liberty City patrol chopper & Pelican Lighthouse beacon
      const chopAngle = elapsed * 0.16;
      this.world.chopperGroup.position.set(
        Math.cos(chopAngle) * 145,
        88 + Math.sin(elapsed * 0.8) * 3,
        Math.sin(chopAngle) * 145,
      );
      this.world.chopperGroup.rotation.y = -chopAngle;
      this.world.chopperRotor.rotation.y = elapsed * 24;
      this.world.lighthouseBeacon.rotation.y = elapsed * 0.9;

      if (this.bannerTimer > 0) this.bannerTimer -= dt;
      if (this.cashDeltaTimer > 0) this.cashDeltaTimer -= dt;

      if (this.started && !this.paused && !this.wasted && !this.busted) {
        if (!this.activeVehicle) {
          this.updatePlayerOnFoot(dt, elapsed);
        }
        for (const v of this.vehicles) {
          this.updateVehiclePhysics(v, dt, elapsed);
        }
        this.resolveVehicleCollisions();
        this.updatePedestrians(dt);
        this.updateWantedAndPolice(dt, elapsed);
        this.updateGasStationsAndRobbery(dt);
        this.updateMissionsAndPickups(dt, elapsed);
        this.updateEffects(dt);
      } else if (this.wasted) {
        this.wastedTimer += rawDt;
        const slowScale = THREE.MathUtils.lerp(0.32, 0.14, Math.min(1, this.wastedTimer / 1.8));
        const slowDt = dt * slowScale;
        if (this.playerRagdoll) {
          const pPos = { x: this.playerX, z: this.playerZ, yaw: this.playerYaw };
          this.stepRagdoll(this.playerRagdoll, pPos, this.playerRig, slowDt);
          this.playerX = pPos.x;
          this.playerZ = pPos.z;
          this.playerYaw = pPos.yaw;
          this.playerY = this.world.getGroundHeight(this.playerX, this.playerZ);
        }
        for (const v of this.vehicles) {
          this.updateVehiclePhysics(v, slowDt, elapsed);
        }
        this.updatePedestrians(slowDt);
        this.updateEffects(slowDt);
        if (this.colorGradePass) {
          this.colorGradePass.uniforms.uWasted.value = Math.min(1, this.wastedTimer * 1.45);
        }
        this.audio.updateContinuous(false, 0, 0, 0, 0, elapsed);
      } else if (!this.started) {
        // Keep street traffic and pedestrians alive in the background flyover
        for (const v of this.vehicles) {
          if (v.isTraffic) this.updateVehiclePhysics(v, dt, elapsed);
        }
        this.updatePedestrians(dt);
        this.updateEffects(dt);
        this.audio.updateContinuous(false, 0, 0, 0, 0, elapsed);
      } else {
        this.audio.updateContinuous(false, 0, 0, 0, 0, elapsed);
      }

      this.updateCamera(dt, elapsed);

      const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      const theme = SKY_THEMES[this.timeOfDay];
      this.sunLight.target.position.set(px, 0, pz);
      this.sunLight.position.set(px + theme.sunPos[0], theme.sunPos[1], pz + theme.sunPos[2]);
      this.skyMesh.position.set(px, 0, pz);

      if (this.composer && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      this.hudThrottle += rawDt;
      if (this.hudThrottle >= 0.065) {
        this.hudThrottle = 0;
        this.pushHud();
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    this.audio.dispose();
    this.playerRig.dispose();
    this.vehicles.forEach((v) => v.dispose());
    this.peds.forEach((p) => p.rig.dispose());
    this.missionSystem.dispose();
    this.world.dispose();
    this.mats.dispose();
    this.textures.dispose();
    this.skyTex.dispose();
    this.skyMat.dispose();
    this.skyMesh.geometry.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
    this.tracerGeo.dispose();
    this.tracerMat.dispose();
    this.droppedCash.forEach((d) => this.scene.remove(d.mesh));
    this.droppedCash = [];
    this.cashBillGeo.dispose();
    this.cashBillMat.dispose();
    this.cashBandGeo.dispose();
    this.cashBandMat.dispose();
    this.cashRingGeo.dispose();
    this.cashRingMat.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
