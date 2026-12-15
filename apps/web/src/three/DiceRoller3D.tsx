import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AmbientLight,
  BoxGeometry,
  DirectionalLight,
  Euler,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  Quaternion,
  RingGeometry,
  DoubleSide,
} from 'three';
import { Lock } from 'lucide-react';
import {
  BAUCUA_SYMBOLS,
  getBauCuaFaceTextures,
  getDicePipFaceTextures,
} from './ProceduralTextures';
import { ThreeStageManager } from './ThreeStageManager';
import { useGraphicsQuality } from './quality';

export interface DiceRoller3DProps {
  values: number[];
  faceMode?: 'pips' | 'baucua';
  rolling?: boolean;
  heldIndices?: number[];
  onToggleHold?: (index: number) => void;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Exact target Euler rotations bringing each face index (0..5) to point directly toward +Z (viewer)
 * with upright texture orientation.
 * Material slot layout on BoxGeometry:
 *   0 (+X) -> face 2
 *   1 (-X) -> face 3
 *   2 (+Y) -> face 1
 *   3 (-Y) -> face 4
 *   4 (+Z) -> face 0
 *   5 (-Z) -> face 5
 */
const FACE_INDEX_TO_QUATERNION: readonly Quaternion[] = [
  new Quaternion().setFromEuler(new Euler(0, 0, 0)), // 0 -> +Z (slot 4)
  new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0)), // 1 -> +Y (slot 2)
  new Quaternion().setFromEuler(new Euler(0, -Math.PI / 2, 0)), // 2 -> +X (slot 0)
  new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0)), // 3 -> -X (slot 1)
  new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)), // 4 -> -Y (slot 3)
  new Quaternion().setFromEuler(new Euler(0, Math.PI, 0)), // 5 -> -Z (slot 5)
];

function valueToFaceIndex(value: number, faceMode: 'pips' | 'baucua'): number {
  if (faceMode === 'baucua') {
    const clamped = Math.round(value);
    return ((clamped % 6) + 6) % 6;
  }
  const clamped = Math.min(6, Math.max(1, Math.round(value)));
  return clamped - 1;
}

const PIP_2D_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function Dice2DFallbackFace({
  value,
  faceMode,
  rolling,
  held,
  size,
}: {
  value: number;
  faceMode: 'pips' | 'baucua';
  rolling: boolean;
  held: boolean;
  size: 'sm' | 'md';
}) {
  const faceIdx = valueToFaceIndex(value, faceMode);
  const dimClass =
    size === 'sm'
      ? 'h-full max-h-12 aspect-square rounded-xl'
      : 'h-full max-h-16 aspect-square rounded-2xl';

  if (faceMode === 'baucua') {
    const meta = BAUCUA_SYMBOLS[faceIdx] ?? BAUCUA_SYMBOLS[0];
    return (
      <div
        className={`${dimClass} flex flex-col items-center justify-center border-2 shadow-md transition-transform ${
          rolling && !held ? 'animate-dice-roll' : ''
        } ${held ? 'ring-2 ring-amber-400 border-amber-400 scale-95' : 'border-amber-500/80'}`}
        style={{ backgroundColor: meta.bgTint }}
      >
        <span
          className="px-1.5 py-0.5 rounded-md text-white font-black tracking-wide"
          style={{
            backgroundColor: meta.accent,
            fontSize: size === 'sm' ? '11px' : '13px',
          }}
        >
          {meta.label}
        </span>
      </div>
    );
  }

  const pipVal = faceIdx + 1;
  const pips = PIP_2D_POSITIONS[pipVal] ?? PIP_2D_POSITIONS[1];
  const isRed = pipVal === 1 || pipVal === 4;

  return (
    <div
      className={`${dimClass} relative bg-gradient-to-br from-[#FFFDF9] to-[#EDE2CE] border-2 shadow-md transition-transform ${
        rolling && !held ? 'animate-dice-roll' : ''
      } ${held ? 'ring-2 ring-amber-400 border-amber-400 scale-95' : 'border-amber-200/90'}`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={pipVal === 1 ? 13 : 9.5}
            fill={isRed ? '#E11D48' : '#1E1B2E'}
          />
        ))}
      </svg>
    </div>
  );
}

export function DiceRoller3D({
  values,
  faceMode = 'pips',
  rolling = false,
  heldIndices = [],
  onToggleHold,
  size = 'md',
  className = '',
}: DiceRoller3DProps) {
  const [quality] = useGraphicsQuality();
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const clampedValues = useMemo(() => {
    const sliced = values.slice(0, 5);
    return sliced.length > 0 ? sliced : [faceMode === 'baucua' ? 0 : 1];
  }, [values, faceMode]);

  const diceCount = clampedValues.length;

  const stateRef = useRef({
    values: clampedValues,
    rolling,
    heldSet: new Set(heldIndices),
    faceMode,
  });

  useEffect(() => {
    stateRef.current = {
      values: clampedValues,
      rolling,
      heldSet: new Set(heldIndices),
      faceMode,
    };
  }, [clampedValues, rolling, heldIndices, faceMode]);

  useEffect(() => {
    if (quality === 'off') {
      setFallbackMode(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const stage = ThreeStageManager.create(container, {
      quality,
      fov: 34,
      alpha: true,
      toneMappingExposure: 1.08,
      onContextLost: () => setFallbackMode(true),
    });

    if (!stage) {
      setFallbackMode(true);
      return;
    }
    setFallbackMode(false);

    const spacing = diceCount >= 5 ? 1.48 : diceCount >= 4 ? 1.56 : 1.68;
    const totalSpan = (diceCount - 1) * spacing + 1.5;

    const updateCameraFit = (width: number, height: number) => {
      const aspect = Math.max(0.4, width / Math.max(1, height));
      const vFovRad = (stage.camera.fov * Math.PI) / 180;
      const distForWidth = (totalSpan * 0.56) / (Math.tan(vFovRad / 2) * aspect);
      const distForHeight = 1.25 / Math.tan(vFovRad / 2);
      const zDist = Math.max(distForWidth, distForHeight, 4.1);
      stage.camera.position.set(0, zDist * 0.14, zDist);
      stage.camera.lookAt(0, 0, 0);
    };
    const { width, height } = stage.getSize();
    updateCameraFit(width, height);

    // Studio dice lighting
    const ambient = new AmbientLight(0xffffff, 1.05);
    const keyLight = new DirectionalLight(0xfffbeb, 1.35);
    keyLight.position.set(2.8, 5.2, 5.5);
    const fillLight = new PointLight(0xfde68a, 1.1, 16);
    fillLight.position.set(-3.5, -1.5, 4.2);
    stage.scene.add(ambient, keyLight, fillLight);

    const textures = faceMode === 'baucua' ? getBauCuaFaceTextures() : getDicePipFaceTextures();
    // Map slot order matching FACE_INDEX_TO_QUATERNION: [2, 3, 1, 4, 0, 5]
    const slotOrder = [2, 3, 1, 4, 0, 5];
    const diceMaterials = slotOrder.map(
      (texIdx) =>
        new MeshStandardMaterial({
          map: textures[texIdx],
          roughness: faceMode === 'baucua' ? 0.34 : 0.24,
          metalness: 0.06,
        }),
    );

    const cubeGeom = new BoxGeometry(1.06, 1.06, 1.06);
    const haloGeom = new RingGeometry(0.66, 0.78, 32);

    const diceNodes = Array.from({ length: diceCount }, (_, idx) => {
      const baseX = (idx - (diceCount - 1) / 2) * spacing;
      const mesh = new Mesh(cubeGeom, diceMaterials);
      mesh.position.set(baseX, 0, 0);
      const initialFaceIdx = valueToFaceIndex(stateRef.current.values[idx] ?? 0, faceMode);
      mesh.quaternion.copy(FACE_INDEX_TO_QUATERNION[initialFaceIdx]);
      stage.scene.add(mesh);

      const haloMat = new MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        side: DoubleSide,
        transparent: true,
        opacity: 0.88,
      });
      const halo = new Mesh(haloGeom, haloMat);
      halo.position.set(baseX, 0, -0.58);
      halo.visible = stateRef.current.heldSet.has(idx);
      stage.scene.add(halo);

      return {
        mesh,
        halo,
        baseX,
        spinSpeed: {
          x: 9.5 + (idx % 3) * 2.1,
          y: 11.2 + ((idx + 1) % 3) * 1.9,
          z: 6.4 + ((idx + 2) % 3) * 1.6,
        },
        bouncePhase: idx * 1.15,
        settleEnergy: 0,
      };
    });

    const spinDeltaQuat = new Quaternion();
    const spinEuler = new Euler();
    let wasRolling = stateRef.current.rolling;

    const handleResize = () => {
      const s = stage.getSize();
      updateCameraFit(s.width, s.height);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(container);

    stage.startLoop((dt, elapsed) => {
      const { values: curValues, rolling: isRolling, heldSet, faceMode: curMode } = stateRef.current;

      if (wasRolling && !isRolling) {
        for (const node of diceNodes) {
          node.settleEnergy = 1;
        }
      }
      wasRolling = isRolling;

      for (let i = 0; i < diceNodes.length; i++) {
        const node = diceNodes[i];
        const isHeld = heldSet.has(i);
        node.halo.visible = isHeld;

        if (isHeld) {
          node.halo.rotation.z = elapsed * 1.4;
        }

        const faceIdx = valueToFaceIndex(curValues[i] ?? 0, curMode);
        const targetQuat = FACE_INDEX_TO_QUATERNION[faceIdx];

        if (isRolling && !isHeld) {
          spinEuler.set(
            node.spinSpeed.x * dt,
            node.spinSpeed.y * dt,
            node.spinSpeed.z * dt,
          );
          spinDeltaQuat.setFromEuler(spinEuler);
          node.mesh.quaternion.premultiply(spinDeltaQuat).normalize();
          node.mesh.position.y = Math.abs(Math.sin(elapsed * 11 + node.bouncePhase)) * 0.28;
          node.mesh.position.z = Math.sin(elapsed * 8 + node.bouncePhase) * 0.14;
        } else {
          // Smooth spring-settle to exact face quaternion
          const slerpFactor = Math.min(1, dt * 11.5);
          node.mesh.quaternion.slerp(targetQuat, slerpFactor);

          if (node.settleEnergy > 0.005) {
            node.settleEnergy *= Math.max(0, 1 - dt * 6.5);
            node.mesh.position.y = Math.abs(Math.sin(elapsed * 16 + node.bouncePhase)) * 0.18 * node.settleEnergy;
          } else {
            node.settleEnergy = 0;
            const targetY = isHeld ? 0.06 : Math.sin(elapsed * 2.2 + i) * 0.025;
            node.mesh.position.y += (targetY - node.mesh.position.y) * Math.min(1, dt * 10);
          }

          const targetZ = isHeld ? 0.16 : 0;
          node.mesh.position.z += (targetZ - node.mesh.position.z) * Math.min(1, dt * 10);
        }
      }
    });

    return () => {
      ro?.disconnect();
      stage.dispose();
    };
  }, [diceCount, faceMode, quality]);

  const heightClass = size === 'sm' ? 'h-16 min-w-[160px]' : 'h-24 min-w-[210px]';
  const show2D = fallbackMode || quality === 'off';

  return (
    <div
      className={`relative select-none ${heightClass} ${className}`}
      role="group"
      aria-label={faceMode === 'baucua' ? 'Xúc xắc Bầu Cua 3D' : 'Xúc xắc 3D'}
    >
      {/* Keep WebGL mount node always attached so 2D -> 3D toggling cleanly recreates the canvas */}
      <div
        ref={containerRef}
        className={`h-full w-full ${show2D ? 'invisible pointer-events-none absolute inset-0' : ''}`}
      />

      {show2D ? (
        <div className="relative flex h-full w-full items-center justify-center gap-2.5 px-2">
          {clampedValues.map((val, idx) => {
            const held = heldIndices.includes(idx);
            const Interactive = onToggleHold ? 'button' : 'div';
            return (
              <Interactive
                key={idx}
                {...(onToggleHold
                  ? {
                      type: 'button' as const,
                      onClick: () => onToggleHold(idx),
                      'aria-pressed': held,
                    }
                  : {})}
                className={`relative flex flex-col items-center justify-center ${
                  onToggleHold ? 'cursor-pointer focus:outline-none' : ''
                }`}
              >
                <Dice2DFallbackFace
                  value={val}
                  faceMode={faceMode}
                  rolling={rolling}
                  held={held}
                  size={size}
                />
                {held && (
                  <span className="mt-0.5 inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-amber-950 shadow-xs">
                    <Lock className="h-2.5 w-2.5" />
                    GIỮ
                  </span>
                )}
              </Interactive>
            );
          })}
        </div>
      ) : (
        <>
          {/* Transparent hit-button overlay for accessible Yahtzee hold toggles */}
          {(onToggleHold || heldIndices.length > 0) && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className="grid h-full w-full max-w-[92%]"
                style={{ gridTemplateColumns: `repeat(${diceCount}, minmax(0, 1fr))` }}
              >
                {clampedValues.map((val, idx) => {
                  const held = heldIndices.includes(idx);
                  const faceIdx = valueToFaceIndex(val, faceMode);
                  const label =
                    faceMode === 'baucua'
                      ? BAUCUA_SYMBOLS[faceIdx]?.label ?? 'BẦU'
                      : `${faceIdx + 1} nút`;

                  return onToggleHold ? (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onToggleHold(idx)}
                      aria-pressed={held}
                      aria-label={`Xúc xắc ${idx + 1}: ${label}${held ? ' (đang giữ)' : ''}`}
                      className="pointer-events-auto relative flex h-full w-full flex-col items-center justify-end pb-0.5 cursor-pointer rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                    >
                      {held && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/95 px-1.5 py-0.5 text-[9px] font-black text-amber-950 shadow-sm">
                          <Lock className="h-2.5 w-2.5" />
                          GIỮ
                        </span>
                      )}
                    </button>
                  ) : (
                    <div key={idx} className="flex h-full w-full flex-col items-center justify-end pb-0.5">
                      {held && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/95 px-1.5 py-0.5 text-[9px] font-black text-amber-950 shadow-sm">
                          <Lock className="h-2.5 w-2.5" />
                          GIỮ
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
