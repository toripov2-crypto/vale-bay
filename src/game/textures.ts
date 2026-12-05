import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  roadStripeMap: THREE.CanvasTexture;
  intersectionMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  glassTowerMap: THREE.CanvasTexture;
  glassTowerEmissive: THREE.CanvasTexture;
  concreteBuildingMap: THREE.CanvasTexture;
  concreteBuildingEmissive: THREE.CanvasTexture;
  concreteBuildingBump: THREE.CanvasTexture;
  brickBuildingMap: THREE.CanvasTexture;
  brickBuildingEmissive: THREE.CanvasTexture;
  brickBuildingBump: THREE.CanvasTexture;
  warehouseMap: THREE.CanvasTexture;
  billboardMaps: THREE.CanvasTexture[];
  gunStoreSignMap: THREE.CanvasTexture;
  gasStationSignMap: THREE.CanvasTexture;
  dealershipSignMap: THREE.CanvasTexture;
  garageBaySignMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededNoise(x: number, y: number, seed = 1337): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothValueNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  const fx = sx - ix;
  const fy = sy - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = seededNoise(ix, iy, seed);
  const b = seededNoise(ix + 1, iy, seed);
  const c = seededNoise(ix, iy + 1, seed);
  const d = seededNoise(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(maxAnisotropy || 4, 16);

  // 1. GTA IV Wet-Sheen Asphalt + Puddle Roughness + Bump
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const [asphRC, asphRCtx] = makeCanvas(512, 512);
  const [asphBC, asphBCtx] = makeCanvas(512, 512);

  asphCtx.fillStyle = '#202226';
  asphCtx.fillRect(0, 0, 512, 512);
  asphRCtx.fillStyle = '#d0d0d0';
  asphRCtx.fillRect(0, 0, 512, 512);
  asphBCtx.fillStyle = '#808080';
  asphBCtx.fillRect(0, 0, 512, 512);

  // Damp/puddle specular patches (GTA IV signature wet road reflections)
  for (let py = 0; py < 512; py += 4) {
    for (let px = 0; px < 512; px += 4) {
      const n =
        smoothValueNoise(px, py, 95, 31) * 0.65 +
        smoothValueNoise(px, py, 36, 71) * 0.35;
      if (n > 0.6) {
        const wet = Math.min(1, (n - 0.6) / 0.25);
        const rVal = Math.round(205 - wet * 168); // down to ~37 (0.14 roughness)
        asphRCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        asphRCtx.fillRect(px, py, 4, 4);
        // Slightly darker wet asphalt albedo
        const dark = Math.round(32 - wet * 11);
        asphCtx.fillStyle = `rgb(${dark},${dark + 1},${dark + 3})`;
        asphCtx.fillRect(px, py, 4, 4);
      }
    }
  }

  // Fine mineral aggregate grain
  for (let i = 0; i < 24000; i++) {
    const x = Math.floor(seededNoise(i, 1, 11) * 512);
    const y = Math.floor(seededNoise(i, 2, 17) * 512);
    const v = 26 + Math.floor(seededNoise(i, 3, 23) * 28);
    asphCtx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.65)`;
    asphCtx.fillRect(x, y, 2, 2);

    const bv = 100 + Math.floor(seededNoise(i, 4, 29) * 60);
    asphBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    asphBCtx.fillRect(x, y, 2, 2);
  }

  // Tar repair cracks & manhole cover
  asphCtx.strokeStyle = 'rgba(12, 13, 15, 0.75)';
  asphCtx.lineWidth = 2.5;
  for (let s = 0; s < 6; s++) {
    asphCtx.beginPath();
    let sx = seededNoise(s, 9, 41) * 512;
    let sy = 0;
    asphCtx.moveTo(sx, sy);
    for (let step = 0; step < 12; step++) {
      sx += (seededNoise(s, step, 55) - 0.5) * 32;
      sy += 46;
      asphCtx.lineTo(sx, sy);
    }
    asphCtx.stroke();
  }
  // Cast-iron manhole cover
  asphCtx.fillStyle = '#33363b';
  asphCtx.beginPath();
  asphCtx.arc(178, 256, 14, 0, Math.PI * 2);
  asphCtx.fill();
  asphCtx.strokeStyle = '#181a1d';
  asphCtx.lineWidth = 2;
  asphCtx.stroke();

  const asphaltMap = finalizeTexture(asphC, true, aniso, 1, 1);
  const asphaltRoughness = finalizeTexture(asphRC, false, aniso, 1, 1);
  const asphaltBump = finalizeTexture(asphBC, false, aniso, 1, 1);

  // 2. Road Strip with Double Yellow Center & Dashed White Lane Lines
  const [roadC, roadCtx] = makeCanvas(512, 512);
  roadCtx.drawImage(asphC, 0, 0);
  const gradL = roadCtx.createLinearGradient(95, 0, 215, 0);
  gradL.addColorStop(0, 'rgba(10,11,13,0)');
  gradL.addColorStop(0.5, 'rgba(10,11,13,0.34)');
  gradL.addColorStop(1, 'rgba(10,11,13,0)');
  roadCtx.fillStyle = gradL;
  roadCtx.fillRect(95, 0, 120, 512);
  roadCtx.fillRect(297, 0, 120, 512);

  // Gutter edge lines
  roadCtx.fillStyle = 'rgba(210, 214, 220, 0.82)';
  roadCtx.fillRect(16, 0, 7, 512);
  roadCtx.fillRect(489, 0, 7, 512);
  // Double amber-yellow center line
  roadCtx.fillStyle = 'rgba(222, 166, 38, 0.9)';
  roadCtx.fillRect(247, 0, 7, 512);
  roadCtx.fillRect(258, 0, 7, 512);
  // Dashed lane dividers
  roadCtx.fillStyle = 'rgba(225, 228, 232, 0.85)';
  for (let y = 16; y < 512; y += 64) {
    roadCtx.fillRect(130, y, 6, 30);
    roadCtx.fillRect(376, y, 6, 30);
  }
  const roadStripeMap = finalizeTexture(roadC, true, aniso, 1, 1);

  // 3. Intersection Asphalt with Zebra Crosswalks & Stop Bars
  const [intC, intCtx] = makeCanvas(512, 512);
  intCtx.drawImage(asphC, 0, 0);
  intCtx.fillStyle = 'rgba(222, 225, 230, 0.86)';
  for (let i = 48; i < 464; i += 32) {
    intCtx.fillRect(i, 12, 16, 44);
    intCtx.fillRect(i, 456, 16, 44);
    intCtx.fillRect(12, i, 44, 16);
    intCtx.fillRect(456, i, 44, 16);
  }
  const intersectionMap = finalizeTexture(intC, true, aniso, 1, 1);

  // 4. Sidewalk Concrete Slabs + Grime + Bump
  const [swC, swCtx] = makeCanvas(512, 512);
  const [swBC, swBCtx] = makeCanvas(512, 512);
  swCtx.fillStyle = '#7e8082';
  swCtx.fillRect(0, 0, 512, 512);
  swBCtx.fillStyle = '#909090';
  swBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = Math.floor(seededNoise(i, 5, 71) * 512);
    const y = Math.floor(seededNoise(i, 6, 73) * 512);
    const c = 110 + Math.floor(seededNoise(i, 7, 79) * 34);
    swCtx.fillStyle = `rgb(${c},${c - 1},${c - 3})`;
    swCtx.fillRect(x, y, 2, 2);
  }
  swCtx.strokeStyle = 'rgba(42, 44, 48, 0.78)';
  swCtx.lineWidth = 3;
  swBCtx.strokeStyle = '#303030';
  swBCtx.lineWidth = 4;
  for (let g = 0; g <= 512; g += 128) {
    swCtx.beginPath();
    swCtx.moveTo(g, 0);
    swCtx.lineTo(g, 512);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, g);
    swCtx.lineTo(512, g);
    swCtx.stroke();

    swBCtx.beginPath();
    swBCtx.moveTo(g, 0);
    swBCtx.lineTo(g, 512);
    swBCtx.stroke();
    swBCtx.beginPath();
    swBCtx.moveTo(0, g);
    swBCtx.lineTo(512, g);
    swBCtx.stroke();
  }
  const sidewalkMap = finalizeTexture(swC, true, aniso, 4, 4);
  const sidewalkBump = finalizeTexture(swBC, false, aniso, 4, 4);

  // 5. Sand & Park Grass
  const [sandC, sandCtx] = makeCanvas(512, 512);
  sandCtx.fillStyle = '#bfa984';
  sandCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const x = Math.floor(seededNoise(i, 1, 91) * 512);
    const y = Math.floor(seededNoise(i, 2, 97) * 512);
    const d = Math.floor((seededNoise(i, 3, 101) - 0.5) * 28);
    sandCtx.fillStyle = `rgb(${191 + d},${169 + d},${132 + d})`;
    sandCtx.fillRect(x, y, 2, 2);
  }
  const sandMap = finalizeTexture(sandC, true, aniso, 12, 12);

  const [grassC, grassCtx] = makeCanvas(512, 512);
  grassCtx.fillStyle = '#385231';
  grassCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = Math.floor(seededNoise(i, 1, 111) * 512);
    const y = Math.floor(seededNoise(i, 2, 113) * 512);
    const g = 65 + Math.floor(seededNoise(i, 3, 127) * 38);
    grassCtx.fillStyle = `rgb(${Math.floor(g * 0.65)},${g},${Math.floor(g * 0.5)})`;
    grassCtx.fillRect(x, y, 2, 3);
  }
  const grassMap = finalizeTexture(grassC, true, aniso, 6, 6);

  // 6. Glass Curtain-Wall Skyscraper Facade (Liberty City Algonquin style)
  const [glC, glCtx] = makeCanvas(512, 512);
  const [glEC, glECtx] = makeCanvas(512, 512);
  glCtx.fillStyle = '#1e2730';
  glCtx.fillRect(0, 0, 512, 512);
  glECtx.fillStyle = '#000000';
  glECtx.fillRect(0, 0, 512, 512);

  const cols = 10;
  const rows = 14;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = seededNoise(c, r, 211);
      const x = c * cw + 3;
      const y = r * ch + 3;
      const w = cw - 6;
      const h = ch - 6;

      const grad = glCtx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, lit > 0.65 ? '#4c677d' : '#263847');
      grad.addColorStop(0.65, '#192633');
      grad.addColorStop(1, '#2f4557');
      glCtx.fillStyle = grad;
      glCtx.fillRect(x, y, w, h);

      // Office interior ceiling/blinds
      if (lit > 0.38) {
        glCtx.fillStyle = 'rgba(215, 222, 230, 0.14)';
        glCtx.fillRect(x, y, w, h * 0.36);
      }

      if (lit > 0.56) {
        const warm = seededNoise(c, r, 223) > 0.28;
        glECtx.fillStyle = warm ? '#ffd89b' : '#b7d7ff';
        glECtx.fillRect(x + 1, y + 1, w - 2, h - 2);
      }
    }
  }
  glCtx.fillStyle = '#38414a';
  for (let c = 0; c <= cols; c++) glCtx.fillRect(c * cw - 2, 0, 4, 512);
  for (let r = 0; r <= rows; r++) glCtx.fillRect(0, r * ch - 2, 512, 5);

  const glassTowerMap = finalizeTexture(glC, true, aniso, 1, 2);
  const glassTowerEmissive = finalizeTexture(glEC, true, aniso, 1, 2);

  // 7. Limestone / Pre-War NYC Concrete Office & Apartment Facade + Bump
  const [conC, conCtx] = makeCanvas(512, 512);
  const [conEC, conECtx] = makeCanvas(512, 512);
  const [conBC, conBCtx] = makeCanvas(512, 512);
  conCtx.fillStyle = '#9b9488';
  conCtx.fillRect(0, 0, 512, 512);
  conECtx.fillStyle = '#000000';
  conECtx.fillRect(0, 0, 512, 512);
  conBCtx.fillStyle = '#b0b0b0';
  conBCtx.fillRect(0, 0, 512, 512);

  // Masonry stone courses
  for (let y = 0; y < 512; y += 16) {
    conCtx.fillStyle = 'rgba(55,50,44,0.22)';
    conCtx.fillRect(0, y, 512, 2);
    conBCtx.fillStyle = '#707070';
    conBCtx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 8000; i++) {
    const x = Math.floor(seededNoise(i, 1, 307) * 512);
    const y = Math.floor(seededNoise(i, 2, 311) * 512);
    const v = 132 + Math.floor(seededNoise(i, 3, 313) * 32);
    conCtx.fillStyle = `rgba(${v},${v - 5},${v - 11},0.5)`;
    conCtx.fillRect(x, y, 2, 2);
  }
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 6; c++) {
      const x = c * (512 / 6) + 14;
      const y = r * 64 + 12;
      const w = 512 / 6 - 28;
      const h = 40;
      // Stone lintel & sill
      conCtx.fillStyle = '#b7b0a4';
      conCtx.fillRect(x - 4, y - 5, w + 8, 5);
      conCtx.fillRect(x - 4, y + h, w + 8, 5);
      conBCtx.fillStyle = '#ffffff';
      conBCtx.fillRect(x - 4, y - 5, w + 8, 5);
      conBCtx.fillRect(x - 4, y + h, w + 8, 5);

      // Recessed window frame
      conCtx.fillStyle = '#293038';
      conCtx.fillRect(x, y, w, h);
      conBCtx.fillStyle = '#242424';
      conBCtx.fillRect(x, y, w, h);
      // Mullion cross
      conCtx.fillStyle = '#525860';
      conCtx.fillRect(x + w / 2 - 1, y, 2, h);
      conCtx.fillRect(x, y + h / 2 - 1, w, 2);

      if (seededNoise(c, r, 331) > 0.48) {
        conECtx.fillStyle = '#ffcb82';
        conECtx.fillRect(x + 2, y + 2, w - 4, h - 4);
      }
    }
  }
  const concreteBuildingMap = finalizeTexture(conC, true, aniso, 1, 1);
  const concreteBuildingEmissive = finalizeTexture(conEC, true, aniso, 1, 1);
  const concreteBuildingBump = finalizeTexture(conBC, false, aniso, 1, 1);

  // 8. Brownstone / Red Brick NYC Tenement Facade + Fire Escape Shadow + Bump
  const [brC, brCtx] = makeCanvas(512, 512);
  const [brEC, brECtx] = makeCanvas(512, 512);
  const [brBC, brBCtx] = makeCanvas(512, 512);
  brCtx.fillStyle = '#6b3b30';
  brCtx.fillRect(0, 0, 512, 512);
  brECtx.fillStyle = '#000000';
  brECtx.fillRect(0, 0, 512, 512);
  brBCtx.fillStyle = '#666666';
  brBCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 64; row++) {
    const y = row * 8;
    const offset = (row % 2) * 16;
    for (let col = -1; col < 17; col++) {
      const x = col * 32 + offset;
      const shade = Math.floor((seededNoise(col, row, 401) - 0.5) * 28);
      brCtx.fillStyle = `rgb(${112 + shade},${60 + Math.floor(shade * 0.6)},${48 + Math.floor(shade * 0.5)})`;
      brCtx.fillRect(x + 1, y + 1, 30, 6);
      brBCtx.fillStyle = '#b4b4b4';
      brBCtx.fillRect(x + 1, y + 1, 30, 6);
    }
  }
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const x = c * (512 / 5) + 18;
      const y = r * (512 / 6) + 16;
      const w = 512 / 5 - 36;
      const h = 512 / 6 - 30;
      brCtx.fillStyle = '#a3998c';
      brCtx.fillRect(x - 4, y - 5, w + 8, 5);
      brCtx.fillRect(x - 4, y + h, w + 8, 5);
      brCtx.fillStyle = '#1b2229';
      brCtx.fillRect(x, y, w, h);
      brBCtx.fillStyle = '#202020';
      brBCtx.fillRect(x, y, w, h);
      if (seededNoise(c, r, 419) > 0.44) {
        brECtx.fillStyle = '#ffc778';
        brECtx.fillRect(x + 2, y + 2, w - 4, h - 4);
      }
    }
  }
  const brickBuildingMap = finalizeTexture(brC, true, aniso, 1, 1);
  const brickBuildingEmissive = finalizeTexture(brEC, true, aniso, 1, 1);
  const brickBuildingBump = finalizeTexture(brBC, false, aniso, 1, 1);

  // 9. Industrial Warehouse Corrugated Metal
  const [whC, whCtx] = makeCanvas(256, 256);
  whCtx.fillStyle = '#535b63';
  whCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    whCtx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.18)';
    whCtx.fillRect(x, 0, 4, 256);
  }
  whCtx.fillStyle = 'rgba(72, 52, 38, 0.38)';
  whCtx.fillRect(0, 198, 256, 58);
  const warehouseMap = finalizeTexture(whC, true, aniso, 2, 1);

  // 10. Illuminated City Billboards (Star Junction / Times Square style)
  const billboardDefs = [
    { bg1: '#0b3b24', bg2: '#15803d', title: 'SPRUNK', sub: 'THE ESSENCE OF LIFE', accent: '#bef264' },
    { bg1: '#451a03', bg2: '#b45309', title: 'PIßWASSER', sub: 'EXPORT LAGER · LIBERTY', accent: '#fde047' },
    { bg1: '#0f172a', bg2: '#1e3a8a', title: 'BANK OF LIBERTY', sub: 'TRUSTED SINCE 1898', accent: '#93c5fd' },
  ];
  const billboardMaps = billboardDefs.map((b) => {
    const [bc, bctx] = makeCanvas(512, 256);
    const g = bctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, b.bg1);
    g.addColorStop(1, b.bg2);
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, 512, 256);
    bctx.strokeStyle = b.accent;
    bctx.lineWidth = 8;
    bctx.strokeRect(10, 10, 492, 236);
    bctx.fillStyle = '#ffffff';
    bctx.font = 'bold 62px sans-serif';
    bctx.textAlign = 'center';
    bctx.fillText(b.title, 256, 134);
    bctx.fillStyle = b.accent;
    bctx.font = 'bold 24px sans-serif';
    bctx.fillText(b.sub, 256, 184);
    return finalizeTexture(bc, true, aniso, 1, 1);
  });

  // 11. Commercial Storefront & Service Signage
  const makeSignTex = (
    bgTop: string,
    bgBot: string,
    border: string,
    title: string,
    sub: string,
    subColor: string,
  ) => {
    const [sc, sctx] = makeCanvas(512, 160);
    const g = sctx.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, bgTop);
    g.addColorStop(1, bgBot);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 512, 160);
    sctx.strokeStyle = border;
    sctx.lineWidth = 8;
    sctx.strokeRect(8, 8, 496, 144);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 52px sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText(title, 256, 86);
    sctx.fillStyle = subColor;
    sctx.font = 'bold 24px sans-serif';
    sctx.fillText(sub, 256, 128);
    return finalizeTexture(sc, true, aniso, 1, 1);
  };

  const gunStoreSignMap = makeSignTex(
    '#2a0909',
    '#140404',
    '#ef4444',
    'LIBERTY ARMS',
    'FIREARMS · BODY ARMOR · AMMO',
    '#fca5a5',
  );
  const gasStationSignMap = makeSignTex(
    '#7c2d12',
    '#271204',
    '#f59e0b',
    'GLOBE OIL 24/7',
    'FUEL · MART · CASH REGISTER',
    '#fde047',
  );
  const dealershipSignMap = makeSignTex(
    '#082f49',
    '#041320',
    '#38bdf8',
    'AUTO EXOTICS',
    'LUXURY IMPORTS · BUY & DRIVE',
    '#7dd3fc',
  );
  const garageBaySignMap = makeSignTex(
    '#064e3b',
    '#022c22',
    '#34d399',
    'PAY N SPRAY',
    'REPAIR & RESPRAY · $250',
    '#6ee7b7',
  );

  // 12. Tire Tread & Contact Shadow
  const [tireC, tireCtx] = makeCanvas(128, 128);
  tireCtx.fillStyle = '#151719';
  tireCtx.fillRect(0, 0, 128, 128);
  tireCtx.fillStyle = '#090a0b';
  for (let y = 0; y < 128; y += 16) {
    tireCtx.fillRect(14, y, 22, 8);
    tireCtx.fillRect(92, y, 22, 8);
    tireCtx.fillRect(50, y + 8, 28, 6);
  }
  const tireTreadMap = finalizeTexture(tireC, true, aniso, 1, 4);

  const [shC, shCtx] = makeCanvas(128, 128);
  const rad = shCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
  rad.addColorStop(0, 'rgba(0,0,0,0.9)');
  rad.addColorStop(0.55, 'rgba(0,0,0,0.52)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = rad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  return {
    asphaltMap,
    asphaltRoughness,
    asphaltBump,
    roadStripeMap,
    intersectionMap,
    sidewalkMap,
    sidewalkBump,
    sandMap,
    grassMap,
    glassTowerMap,
    glassTowerEmissive,
    concreteBuildingMap,
    concreteBuildingEmissive,
    concreteBuildingBump,
    brickBuildingMap,
    brickBuildingEmissive,
    brickBuildingBump,
    warehouseMap,
    billboardMaps,
    gunStoreSignMap,
    gasStationSignMap,
    dealershipSignMap,
    garageBaySignMap,
    tireTreadMap,
    contactShadowMap,
    dispose() {
      asphaltMap.dispose();
      asphaltRoughness.dispose();
      asphaltBump.dispose();
      roadStripeMap.dispose();
      intersectionMap.dispose();
      sidewalkMap.dispose();
      sidewalkBump.dispose();
      sandMap.dispose();
      grassMap.dispose();
      glassTowerMap.dispose();
      glassTowerEmissive.dispose();
      concreteBuildingMap.dispose();
      concreteBuildingEmissive.dispose();
      concreteBuildingBump.dispose();
      brickBuildingMap.dispose();
      brickBuildingEmissive.dispose();
      brickBuildingBump.dispose();
      warehouseMap.dispose();
      billboardMaps.forEach((m) => m.dispose());
      gunStoreSignMap.dispose();
      gasStationSignMap.dispose();
      dealershipSignMap.dispose();
      garageBaySignMap.dispose();
      tireTreadMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
