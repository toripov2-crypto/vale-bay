import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface MaterialLibrary {
  asphalt: THREE.MeshStandardMaterial;
  roadStripe: THREE.MeshStandardMaterial;
  intersection: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  sand: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  glassTower: THREE.MeshStandardMaterial;
  concreteBuilding: THREE.MeshStandardMaterial;
  brickBuilding: THREE.MeshStandardMaterial;
  warehouse: THREE.MeshStandardMaterial;
  storefrontGlass: THREE.MeshPhysicalMaterial;
  billboards: THREE.MeshStandardMaterial[];
  gunStoreSign: THREE.MeshStandardMaterial;
  gasStationSign: THREE.MeshStandardMaterial;
  dealershipSign: THREE.MeshStandardMaterial;
  garageBaySign: THREE.MeshStandardMaterial;
  neonRed: THREE.MeshStandardMaterial;
  neonAmber: THREE.MeshStandardMaterial;
  neonCyan: THREE.MeshStandardMaterial;
  ocean: THREE.MeshPhysicalMaterial;
  oceanUniforms: { uTime: { value: number } };
  chrome: THREE.MeshStandardMaterial;
  darkTrim: THREE.MeshStandardMaterial;
  steelBridge: THREE.MeshStandardMaterial;
  tire: THREE.MeshStandardMaterial;
  alloyRim: THREE.MeshStandardMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  brakeCaliper: THREE.MeshStandardMaterial;
  carGlass: THREE.MeshPhysicalMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  setWindowEmissiveIntensity: (val: number) => void;
  setRoadWetness: (wetness: number) => void;
  createCarPaint: (hex: number) => THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): MaterialLibrary {
  const disposableMaterials: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };

  const asphalt = track(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      roughnessMap: textures.asphaltRoughness,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.85,
      metalness: 0.12,
    }),
  );

  const roadStripe = track(
    new THREE.MeshStandardMaterial({
      map: textures.roadStripeMap,
      roughnessMap: textures.asphaltRoughness,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.12,
      envMapIntensity: 1.25,
    }),
  );

  const intersection = track(
    new THREE.MeshStandardMaterial({
      map: textures.intersectionMap,
      roughnessMap: textures.asphaltRoughness,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.84,
      metalness: 0.12,
      envMapIntensity: 1.25,
    }),
  );

  const sidewalk = track(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalkMap,
      bumpMap: textures.sidewalkBump,
      bumpScale: 0.05,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const sand = track(
    new THREE.MeshStandardMaterial({
      map: textures.sandMap,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const grass = track(
    new THREE.MeshStandardMaterial({
      map: textures.grassMap,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const glassTower = track(
    new THREE.MeshStandardMaterial({
      map: textures.glassTowerMap,
      emissiveMap: textures.glassTowerEmissive,
      emissive: new THREE.Color(0xffe7bd),
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.82,
      envMapIntensity: 1.35,
    }),
  );

  const concreteBuilding = track(
    new THREE.MeshStandardMaterial({
      map: textures.concreteBuildingMap,
      bumpMap: textures.concreteBuildingBump,
      bumpScale: 0.12,
      emissiveMap: textures.concreteBuildingEmissive,
      emissive: new THREE.Color(0xffd296),
      emissiveIntensity: 0.25,
      roughness: 0.82,
      metalness: 0.08,
    }),
  );

  const brickBuilding = track(
    new THREE.MeshStandardMaterial({
      map: textures.brickBuildingMap,
      bumpMap: textures.brickBuildingBump,
      bumpScale: 0.14,
      emissiveMap: textures.brickBuildingEmissive,
      emissive: new THREE.Color(0xffc982),
      emissiveIntensity: 0.25,
      roughness: 0.86,
      metalness: 0.06,
    }),
  );

  const warehouse = track(
    new THREE.MeshStandardMaterial({
      map: textures.warehouseMap,
      roughness: 0.64,
      metalness: 0.48,
    }),
  );

  const storefrontGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x16222c,
      emissive: new THREE.Color(0x4a3b26),
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
    }),
  );

  const billboards = textures.billboardMaps.map((map) =>
    track(
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        roughness: 0.3,
      }),
    ),
  );

  const makeSignMat = (map: THREE.CanvasTexture) =>
    track(
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.9,
        roughness: 0.25,
      }),
    );

  const gunStoreSign = makeSignMat(textures.gunStoreSignMap);
  const gasStationSign = makeSignMat(textures.gasStationSignMap);
  const dealershipSign = makeSignMat(textures.dealershipSignMap);
  const garageBaySign = makeSignMat(textures.garageBaySignMap);

  const neonRed = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );
  const neonAmber = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );
  const neonCyan = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );

  const oceanUniforms = { uTime: { value: 0 } };
  const ocean = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x0c3445),
      roughness: 0.12,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      ior: 1.333,
      reflectivity: 0.92,
    }),
  );
  ocean.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float w1 = sin(position.x * 0.08 + uTime * 1.3) * cos(position.y * 0.06 + uTime * 0.9);
         float w2 = sin((position.x + position.y) * 0.14 - uTime * 1.8) * 0.5;
         transformed.z += (w1 + w2) * 0.32;
        `,
      );
  };

  const chrome = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce2e8,
      roughness: 0.14,
      metalness: 0.94,
    }),
  );

  const darkTrim = track(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.65,
      metalness: 0.25,
    }),
  );

  const steelBridge = track(
    new THREE.MeshStandardMaterial({
      color: 0x454c54,
      roughness: 0.52,
      metalness: 0.65,
    }),
  );

  const tire = track(
    new THREE.MeshStandardMaterial({
      map: textures.tireTreadMap,
      roughness: 0.86,
      metalness: 0.05,
    }),
  );

  const alloyRim = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4dae0,
      roughness: 0.18,
      metalness: 0.92,
    }),
  );

  const brakeDisc = track(
    new THREE.MeshStandardMaterial({
      color: 0x7a8088,
      roughness: 0.34,
      metalness: 0.85,
    }),
  );

  const brakeCaliper = track(
    new THREE.MeshStandardMaterial({
      color: 0xc81e1e,
      roughness: 0.35,
      metalness: 0.4,
    }),
  );

  const carGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c131a,
      roughness: 0.05,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.72,
      ior: 1.52,
    }),
  );

  const contactShadow = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.64,
    }),
  );

  const createCarPaint = (hex: number) =>
    track(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        metalness: 0.72,
        roughness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.45,
      }),
    );

  return {
    asphalt,
    roadStripe,
    intersection,
    sidewalk,
    sand,
    grass,
    glassTower,
    concreteBuilding,
    brickBuilding,
    warehouse,
    storefrontGlass,
    billboards,
    gunStoreSign,
    gasStationSign,
    dealershipSign,
    garageBaySign,
    neonRed,
    neonAmber,
    neonCyan,
    ocean,
    oceanUniforms,
    chrome,
    darkTrim,
    steelBridge,
    tire,
    alloyRim,
    brakeDisc,
    brakeCaliper,
    carGlass,
    contactShadow,
    setWindowEmissiveIntensity(val: number) {
      glassTower.emissiveIntensity = val;
      concreteBuilding.emissiveIntensity = val * 0.85;
      brickBuilding.emissiveIntensity = val * 0.85;
      storefrontGlass.emissiveIntensity = Math.max(0.25, val * 0.9);
      const signVal = Math.max(0.65, val * 1.15);
      gunStoreSign.emissiveIntensity = signVal;
      gasStationSign.emissiveIntensity = signVal;
      dealershipSign.emissiveIntensity = signVal;
      garageBaySign.emissiveIntensity = signVal;
      billboards.forEach((b) => {
        b.emissiveIntensity = Math.max(0.55, val * 0.95);
      });
    },
    setRoadWetness(wetness: number) {
      const r = THREE.MathUtils.lerp(0.95, 0.45, wetness);
      roadStripe.roughness = r;
      intersection.roughness = r;
      asphalt.roughness = r;
      roadStripe.envMapIntensity = THREE.MathUtils.lerp(0.9, 1.85, wetness);
      intersection.envMapIntensity = THREE.MathUtils.lerp(0.9, 1.85, wetness);
    },
    createCarPaint,
    dispose() {
      disposableMaterials.forEach((m) => m.dispose());
    },
  };
}
