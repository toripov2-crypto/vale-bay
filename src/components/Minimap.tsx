import { useEffect, useRef } from 'react';
import type { BuildingFootprint, MinimapBlip } from '../game/types';
import { OCEAN_ISLANDS, OCEAN_PIERS, ROAD_COORDS } from '../game/world';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  health: number;
  armor: number;
  nitroPct: number;
  inVehicle: boolean;
  blips: MinimapBlip[];
  buildings: BuildingFootprint[];
}

export function Minimap({
  playerX,
  playerZ,
  playerYaw,
  health,
  armor,
  nitroPct,
  inVehicle,
  blips,
  buildings,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 184;
    const scale = 0.56;
    const half = size / 2;
    const mapRadius = half - 14;

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, mapRadius, 0, Math.PI * 2);
    ctx.clip();

    // Open ocean backdrop surrounding the entire map
    ctx.fillStyle = '#0b2334';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(playerYaw - Math.PI);

    const toMapX = (wx: number) => (wx - playerX) * scale;
    const toMapY = (wz: number) => (wz - playerZ) * scale;

    // Sandy coastal beaches around mainland ([-286..286])
    ctx.fillStyle = '#474234';
    ctx.fillRect(toMapX(-286), toMapY(-286), 572 * scale, 572 * scale);

    // Mainland concrete island base ([-252..252])
    ctx.fillStyle = '#15181e';
    ctx.fillRect(toMapX(-252), toMapY(-252), 504 * scale, 504 * scale);

    // Offshore Ocean Islands
    for (const isl of OCEAN_ISLANDS) {
      ctx.fillStyle = '#474234';
      ctx.beginPath();
      ctx.arc(toMapX(isl.cx), toMapY(isl.cz), isl.beachRadius * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1d3024';
      ctx.beginPath();
      ctx.arc(toMapX(isl.cx), toMapY(isl.cz), isl.flatRadius * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wooden Harbor & Island Piers
    ctx.fillStyle = '#6c533c';
    for (const pier of OCEAN_PIERS) {
      ctx.fillRect(
        toMapX(pier.minX),
        toMapY(pier.minZ),
        (pier.maxX - pier.minX) * scale,
        (pier.maxZ - pier.minZ) * scale,
      );
    }

    // Liberty Suspension Bridge to Pelican Island
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(toMapX(-447), toMapY(-88), 199 * scale, 16 * scale);

    // Mainland 7x7 Road Grid
    ctx.fillStyle = '#2d333d';
    const roadHalfW = 8 * scale;
    for (const rx of ROAD_COORDS) {
      const mx = toMapX(rx);
      ctx.fillRect(mx - roadHalfW, toMapY(-250), roadHalfW * 2, 500 * scale);
    }
    for (const rz of ROAD_COORDS) {
      const my = toMapY(rz);
      ctx.fillRect(toMapX(-250), my - roadHalfW, 500 * scale, roadHalfW * 2);
    }

    // Middle Park Plaza
    ctx.fillStyle = '#203324';
    ctx.fillRect(toMapX(12), toMapY(12), 56 * scale, 56 * scale);

    // Buildings
    ctx.fillStyle = '#3e4552';
    for (const b of buildings) {
      const bx = toMapX(b.x - b.w / 2);
      const bz = toMapY(b.z - b.d / 2);
      ctx.fillRect(bx, bz, b.w * scale, b.d * scale);
    }

    // Blips
    for (const blip of blips) {
      let bx = toMapX(blip.x);
      let bz = toMapY(blip.z);

      const cosR = Math.cos(playerYaw - Math.PI);
      const sinR = Math.sin(playerYaw - Math.PI);
      const rx = bx * cosR - bz * sinR;
      const rz = bx * sinR + bz * cosR;
      const dist = Math.hypot(rx, rz);
      if (dist > mapRadius - 7) {
        const s = (mapRadius - 7) / dist;
        bx = rx * s * Math.cos(-(playerYaw - Math.PI)) - rz * s * Math.sin(-(playerYaw - Math.PI));
        bz = rx * s * Math.sin(-(playerYaw - Math.PI)) + rz * s * Math.cos(-(playerYaw - Math.PI));
      }

      ctx.beginPath();
      if (blip.type === 'police') {
        ctx.fillStyle = '#ef4444';
        ctx.arc(bx, bz, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3b82f6';
        ctx.arc(bx + 2, bz, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.type === 'target') {
        ctx.fillStyle = '#facc15';
        ctx.arc(bx, bz, 5.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090b0f';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (blip.type === 'gunstore') {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx - 4, bz - 4, 8, 8);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 4, bz - 4, 8, 8);
      } else if (blip.type === 'gasstation') {
        ctx.fillStyle = '#f97316';
        ctx.moveTo(bx, bz - 4.5);
        ctx.lineTo(bx + 4.5, bz);
        ctx.lineTo(bx, bz + 4.5);
        ctx.lineTo(bx - 4.5, bz);
        ctx.closePath();
        ctx.fill();
      } else if (blip.type === 'dealership') {
        ctx.fillStyle = '#38bdf8';
        ctx.arc(bx, bz, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (blip.type === 'boat') {
        ctx.fillStyle = '#22d3ee';
        ctx.moveTo(bx, bz - 4.5);
        ctx.lineTo(bx + 3.5, bz + 3.5);
        ctx.lineTo(bx - 3.5, bz + 3.5);
        ctx.closePath();
        ctx.fill();
      } else if (blip.type === 'owned') {
        ctx.fillStyle = '#10b981';
        ctx.fillRect(bx - 3, bz - 3, 6, 6);
      } else if (blip.type === 'mission') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bx - 3.5, bz - 3.5, 7, 7);
      } else if (blip.type === 'pickup') {
        ctx.fillStyle = '#22c55e';
        ctx.arc(bx, bz, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(bx - 2, bz - 2, 4, 4);
      }
    }

    ctx.restore();

    // Player Arrow
    ctx.save();
    ctx.translate(half, half);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 2.6);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer Health / Armor / Nitro ring
    const ringR = mapRadius + 5.5;
    ctx.lineWidth = 5;
    ctx.lineCap = 'butt';

    ctx.strokeStyle = 'rgba(12, 14, 18, 0.92)';
    ctx.beginPath();
    ctx.arc(half, half, ringR, 0, Math.PI * 2);
    ctx.stroke();

    const hpFrac = Math.max(0, Math.min(1, health / 100));
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.22)';
    ctx.beginPath();
    ctx.arc(half, half, ringR, Math.PI * 0.54, Math.PI * 1.46);
    ctx.stroke();
    if (hpFrac > 0) {
      ctx.strokeStyle = health < 28 ? '#ef4444' : '#22c55e';
      ctx.beginPath();
      ctx.arc(half, half, ringR, Math.PI * 0.54, Math.PI * 0.54 + hpFrac * (Math.PI * 0.92));
      ctx.stroke();
    }

    const secVal = inVehicle ? nitroPct : armor;
    const secFrac = Math.max(0, Math.min(1, secVal / 100));
    ctx.strokeStyle = inVehicle ? 'rgba(245, 158, 11, 0.2)' : 'rgba(56, 189, 248, 0.2)';
    ctx.beginPath();
    ctx.arc(half, half, ringR, -Math.PI * 0.46, Math.PI * 0.46);
    ctx.stroke();
    if (secFrac > 0) {
      ctx.strokeStyle = inVehicle ? '#f59e0b' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(half, half, ringR, Math.PI * 0.46 - secFrac * (Math.PI * 0.92), Math.PI * 0.46);
      ctx.stroke();
    }

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(half, half, mapRadius, 0, Math.PI * 2);
    ctx.stroke();
  }, [playerX, playerZ, playerYaw, health, armor, nitroPct, inVehicle, blips, buildings]);

  return (
    <div className="flex flex-col items-start gap-1">
      <canvas
        ref={canvasRef}
        width={184}
        height={184}
        className="block w-[184px] h-[184px]"
      />
      <div className="flex items-center gap-2 text-[10px] text-neutral-300 bg-neutral-950/80 px-2 py-0.5 rounded border border-white/10">
        <span className="text-red-400">■ Guns</span>
        <span className="text-orange-400">◆ Gas</span>
        <span className="text-sky-400">● Cars</span>
        <span className="text-cyan-300">▲ Boats</span>
        <span className="text-amber-400">■ Jobs</span>
      </div>
    </div>
  );
}
