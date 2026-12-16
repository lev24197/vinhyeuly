import { useEffect, useRef, useState } from 'react';
import {
  AmbientLight,
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  Group,
  LatheGeometry,
  Mesh,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PointLight,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three';
import { getGoldTrimTexture, getWoodBoardTexture } from './ProceduralTextures';
import { ThreeStageManager } from './ThreeStageManager';
import {
  prefersReducedMotion,
  useEffectiveGraphicsProfile,
  usePrefersReducedMotion,
} from './quality';

export interface SpinBottle3DProps {
  spinning: boolean;
  targetAngleRad: number;
  onSpinComplete?: () => void;
  className?: string;
}

const SPIN_DURATION_SECONDS = 2.35;

let cachedBottleLabelTexture: CanvasTexture | null = null;

function getBottleHeartLabelTexture(): CanvasTexture {
  if (cachedBottleLabelTexture) return cachedBottleLabelTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFF7ED';
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.strokeStyle = 'rgba(225, 29, 72, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 224, 96);

    // Center crimson heart
    ctx.save();
    ctx.translate(128, 64);
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.moveTo(0, 24);
    ctx.bezierCurveTo(-36, -2, -32, -30, -14, -30);
    ctx.bezierCurveTo(-4, -30, 0, -20, 0, -14);
    ctx.bezierCurveTo(0, -20, 4, -30, 14, -30);
    ctx.bezierCurveTo(32, -30, 36, -2, 0, 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  cachedBottleLabelTexture = tex;
  return tex;
}

function createGlassBottleProfile(radialSegments: number): LatheGeometry {
  const points: Vector2[] = [
    new Vector2(0.0, -1.2),
    new Vector2(0.42, -1.2),
    new Vector2(0.48, -1.12),
    new Vector2(0.5, -0.95),
    new Vector2(0.5, 0.18),
    new Vector2(0.46, 0.42),
    new Vector2(0.32, 0.68),
    new Vector2(0.19, 0.92),
    new Vector2(0.175, 1.38),
    new Vector2(0.215, 1.44),
    new Vector2(0.215, 1.5),
    new Vector2(0.15, 1.5),
    new Vector2(0.14, 1.35),
  ];
  return new LatheGeometry(points, radialSegments);
}

function easeOutQuint(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv * inv * inv;
}

export function SpinBottle3D({
  spinning,
  targetAngleRad,
  onSpinComplete,
  className = '',
}: SpinBottle3DProps) {
  const profile = useEffectiveGraphicsProfile();
  const reducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<ThreeStageManager | null>(null);
  const snapBottleRef = useRef<((angleRad: number) => void) | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const onCompleteRef = useRef(onSpinComplete);
  useEffect(() => {
    onCompleteRef.current = onSpinComplete;
  }, [onSpinComplete]);

  // 2D fallback rotation state
  const [fallbackAngleDeg, setFallbackAngleDeg] = useState(() => (targetAngleRad * 180) / Math.PI);
  const fallbackBaseRef = useRef((targetAngleRad * 180) / Math.PI);

  // 3D animation state synced via ref
  const animStateRef = useRef({
    active: false,
    elapsed: 0,
    startAngle: targetAngleRad,
    endAngle: targetAngleRad,
    currentAngle: targetAngleRad,
    completedForSpin: false,
  });

  const prevSpinningRef = useRef(false);

  useEffect(() => {
    const startedNewSpin = spinning && !prevSpinningRef.current;
    prevSpinningRef.current = spinning;

    if (startedNewSpin) {
      if (reducedMotion || prefersReducedMotion()) {
        // Instant crisp settle onto exact targetAngleRad with 1 static 3D frame (0 long spin loop!)
        animStateRef.current = {
          active: false,
          elapsed: SPIN_DURATION_SECONDS,
          startAngle: targetAngleRad,
          endAngle: targetAngleRad,
          currentAngle: targetAngleRad,
          completedForSpin: true,
        };
        const targetDeg = (targetAngleRad * 180) / Math.PI;
        fallbackBaseRef.current = targetDeg;
        setFallbackAngleDeg(targetDeg);
        snapBottleRef.current?.(targetAngleRad);
        const timer = window.setTimeout(() => {
          onCompleteRef.current?.();
        }, 60);
        return () => window.clearTimeout(timer);
      }

      const start = animStateRef.current.currentAngle;
      const fullTurns = Math.PI * 2 * 5;
      const normalizedTarget = ((targetAngleRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const normalizedStart = ((start % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      let delta = normalizedTarget - normalizedStart;
      if (delta < 0) delta += Math.PI * 2;
      const end = start + fullTurns + delta;

      animStateRef.current = {
        active: true,
        elapsed: 0,
        startAngle: start,
        endAngle: end,
        currentAngle: start,
        completedForSpin: false,
      };

      // Trigger 2D fallback transition if in 2D mode
      const nextDeg = fallbackBaseRef.current + 1800 + (delta * 180) / Math.PI;
      fallbackBaseRef.current = nextDeg;
      setFallbackAngleDeg(nextDeg);

      if (!profile.enableInteractive3D || fallbackMode) {
        const timer = window.setTimeout(() => {
          onCompleteRef.current?.();
        }, Math.round(SPIN_DURATION_SECONDS * 1000));
        return () => window.clearTimeout(timer);
      }
      stageRef.current?.wake(Math.round(SPIN_DURATION_SECONDS * 1000) + 120);
    } else if (!spinning && !animStateRef.current.active) {
      animStateRef.current.currentAngle = targetAngleRad;
      animStateRef.current.endAngle = targetAngleRad;
      if (reducedMotion || prefersReducedMotion()) {
        const targetDeg = (targetAngleRad * 180) / Math.PI;
        fallbackBaseRef.current = targetDeg;
        setFallbackAngleDeg(targetDeg);
        snapBottleRef.current?.(targetAngleRad);
      } else {
        stageRef.current?.wake(80);
      }
    }
  }, [spinning, targetAngleRad, profile.enableInteractive3D, fallbackMode, reducedMotion]);

  useEffect(() => {
    if (!profile.enableInteractive3D) {
      setFallbackMode(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const stage = ThreeStageManager.create(container, {
      quality: profile.quality,
      fov: 38,
      alpha: true,
      pauseWhenOffscreen: true,
      toneMappingExposure: 1.12,
      onContextLost: () => setFallbackMode(true),
    });

    if (!stage) {
      setFallbackMode(true);
      return;
    }
    stageRef.current = stage;
    setFallbackMode(false);

    stage.camera.position.set(0, 6.2, 4.5);
    stage.camera.lookAt(0, -0.08, 0);

    // Lighting
    const ambient = new AmbientLight(0xffffff, 0.9);
    const keyLight = new DirectionalLight(0xfff7ed, 1.65);
    keyLight.position.set(3.5, 7.5, 4.5);

    const roseRim = new PointLight(0xfb7185, 2.2, 16);
    roseRim.position.set(-3.2, 2.5, -2.5);

    const goldRim = new PointLight(0xfde68a, 1.6, 15);
    goldRim.position.set(3.0, 2.0, 2.5);
    stage.scene.add(ambient, keyLight, roseRim, goldRim);

    const useLite = profile.useLiteMaterials;
    const radialSegs = useLite ? 20 : 32;

    // Wooden Coaster Base
    const wood = getWoodBoardTexture('walnut');
    const coasterMat = useLite
      ? new MeshLambertMaterial({ map: wood.map })
      : new MeshStandardMaterial({
          map: wood.map,
          bumpMap: wood.bumpMap,
          bumpScale: 0.03,
          roughness: 0.58,
          metalness: 0.08,
        });
    const coaster = new Mesh(new CylinderGeometry(2.18, 2.28, 0.22, useLite ? 28 : 48), coasterMat);
    coaster.position.y = -0.14;
    stage.scene.add(coaster);

    // Gold decorative compass ring on coaster
    const goldMat = useLite
      ? new MeshLambertMaterial({
          map: getGoldTrimTexture(),
          color: 0xfbbf24,
        })
      : new MeshStandardMaterial({
          map: getGoldTrimTexture(),
          color: 0xfbbf24,
          metalness: 0.78,
          roughness: 0.24,
        });
    const rimRing = new Mesh(new TorusGeometry(2.05, 0.045, 10, useLite ? 32 : 56), goldMat);
    rimRing.rotation.x = Math.PI * 0.5;
    rimRing.position.y = -0.02;
    stage.scene.add(rimRing);

    const tickGeom = new SphereGeometry(0.055, 8, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tick = new Mesh(tickGeom, goldMat);
      tick.position.set(Math.cos(a) * 1.88, -0.01, Math.sin(a) * 1.88);
      stage.scene.add(tick);
    }

    // Pivoting Horizontal 3D Glass Bottle
    const pivot = new Group();
    pivot.position.y = 0.48;
    stage.scene.add(pivot);

    const bottleGroup = new Group();
    // Lay bottle flat pointing along +X when pivot.rotation.y === 0
    bottleGroup.rotation.z = -Math.PI * 0.5;
    pivot.add(bottleGroup);

    const glassMat = useLite
      ? new MeshStandardMaterial({
          color: 0x0d9488,
          emissive: 0x042f2e,
          emissiveIntensity: 0.24,
          metalness: 0.14,
          roughness: 0.14,
          transparent: true,
          opacity: 0.78,
        })
      : new MeshPhysicalMaterial({
          color: 0x0d9488,
          emissive: 0x042f2e,
          emissiveIntensity: 0.22,
          metalness: 0.08,
          roughness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          transparent: true,
          opacity: 0.78,
        });
    const glassBody = new Mesh(createGlassBottleProfile(radialSegs), glassMat);
    bottleGroup.add(glassBody);

    // Warm rose-elixir inner glow inside lower half of bottle
    const liquidMat = new MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    const liquidMesh = new Mesh(new CylinderGeometry(0.41, 0.41, 0.96, radialSegs), liquidMat);
    liquidMesh.position.y = -0.58;
    bottleGroup.add(liquidMesh);

    // Romantic Heart Label around belly
    const labelMat = useLite
      ? new MeshLambertMaterial({ map: getBottleHeartLabelTexture() })
      : new MeshStandardMaterial({
          map: getBottleHeartLabelTexture(),
          roughness: 0.42,
          metalness: 0.06,
        });
    const labelMesh = new Mesh(new CylinderGeometry(0.508, 0.508, 0.56, radialSegs, 1, true), labelMat);
    labelMesh.position.y = -0.34;
    labelMesh.rotation.y = Math.PI * 0.5;
    bottleGroup.add(labelMesh);

    // Wooden Cork stopper
    const corkMat = new MeshLambertMaterial({ color: 0xc28a52 });
    const corkMesh = new Mesh(new CylinderGeometry(0.145, 0.125, 0.34, 16), corkMat);
    corkMesh.position.y = 1.56;
    bottleGroup.add(corkMesh);

    // Glowing gold tip ring around neck lip to emphasize pointing direction
    const neckRing = new Mesh(new TorusGeometry(0.2, 0.026, 8, radialSegs), goldMat);
    neckRing.rotation.x = Math.PI * 0.5;
    neckRing.position.y = 1.44;
    bottleGroup.add(neckRing);

    pivot.rotation.y = -animStateRef.current.currentAngle;

    snapBottleRef.current = (angleRad: number) => {
      bottleGroup.rotation.x = 0;
      pivot.position.y = 0.48;
      pivot.rotation.y = -angleRad;
      stage.renderOnce();
    };

    // On-demand 60fps spin loop: renders at 60fps while spinning, then sleeps at 0fps when settled!
    stage.startDemandLoop((dt, elapsed) => {
      const anim = animStateRef.current;

      if (anim.active) {
        if (prefersReducedMotion()) {
          anim.active = false;
          anim.currentAngle = anim.endAngle;
          bottleGroup.rotation.x = 0;
          pivot.position.y = 0.48;
          pivot.rotation.y = -anim.currentAngle;
          if (!anim.completedForSpin) {
            anim.completedForSpin = true;
            onCompleteRef.current?.();
          }
          return false;
        }
        anim.elapsed += dt;
        const progress = Math.min(1, anim.elapsed / SPIN_DURATION_SECONDS);
        const eased = easeOutQuint(progress);
        anim.currentAngle = anim.startAngle + (anim.endAngle - anim.startAngle) * eased;

        // Subtle tactile wobble while spinning fast
        const speedEnergy = 1 - progress;
        bottleGroup.rotation.x = Math.sin(elapsed * 24) * 0.055 * speedEnergy;
        pivot.position.y = 0.48 + Math.sin(progress * Math.PI) * 0.08;
        pivot.rotation.y = -anim.currentAngle;

        if (progress >= 1) {
          anim.active = false;
          anim.currentAngle = anim.endAngle;
          bottleGroup.rotation.x = 0;
          pivot.position.y = 0.48;
          pivot.rotation.y = -anim.currentAngle;
          if (!anim.completedForSpin) {
            anim.completedForSpin = true;
            onCompleteRef.current?.();
          }
          return false;
        }
        return true;
      }

      bottleGroup.rotation.x = 0;
      pivot.position.y = 0.48;
      // Three.js Y-rotation is counter-clockwise looking down; negate to match CSS/screen clockwise rad
      pivot.rotation.y = -anim.currentAngle;
      return false;
    });

    return () => {
      stageRef.current = null;
      snapBottleRef.current = null;
      stage.dispose();
    };
  }, [profile.enableInteractive3D, profile.quality, profile.useLiteMaterials]);

  const show2D = fallbackMode || !profile.enableInteractive3D;

  return (
    <div
      className={`relative select-none aspect-square w-full max-w-[260px] mx-auto ${className}`}
      role="img"
      aria-label="Chai thủy tinh xoay 3D"
    >
      {/* Keep WebGL mount node always attached so 2D -> 3D toggling cleanly recreates the canvas */}
      <div
        ref={containerRef}
        className={`h-full w-full ${show2D ? 'invisible pointer-events-none absolute inset-0' : ''}`}
      />

      {show2D && (
        <div className="relative flex h-full w-full items-center justify-center">
          {/* Wooden coaster circle */}
          <div className="h-[88%] w-[88%] rounded-full border-4 border-amber-400/80 bg-gradient-to-br from-amber-900 via-[#5A3219] to-amber-950 shadow-xl flex items-center justify-center">
            <div
              className="w-[78%] h-[30%] flex items-center justify-center"
              style={{
                transform: `rotate(${fallbackAngleDeg}deg)`,
                transition: reducedMotion
                  ? 'none'
                  : spinning
                    ? `transform ${SPIN_DURATION_SECONDS}s cubic-bezier(0.16, 1, 0.3, 1)`
                    : 'transform 0.35s ease-out',
              }}
            >
              <svg viewBox="0 0 220 72" className="w-full h-full drop-shadow-lg">
                {/* Cork */}
                <rect x="196" y="28" width="18" height="16" rx="3" fill="#C28A52" />
                {/* Glass bottle body */}
                <path
                  d="M16 14 H116 C136 14 148 24 166 25 H198 V47 H166 C148 48 136 58 116 58 H16 C10 58 6 53 6 47 V25 C6 19 10 14 16 14 Z"
                  fill="#0D9488"
                  fillOpacity="0.88"
                  stroke="#99F6E4"
                  strokeWidth="2.5"
                />
                {/* Rose elixir */}
                <rect x="14" y="20" width="70" height="32" rx="6" fill="#F43F5E" fillOpacity="0.65" />
                {/* Heart label */}
                <rect x="52" y="18" width="46" height="36" rx="4" fill="#FFF7ED" stroke="#F59E0B" strokeWidth="2" />
                <path
                  d="M75 46 C64 38 64 28 70 28 C73 28 75 31 75 32 C75 31 77 28 80 28 C86 28 86 38 75 46 Z"
                  fill="#E11D48"
                />
              </svg>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
