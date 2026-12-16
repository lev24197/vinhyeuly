import { useEffect, useRef, useState } from 'react';
import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  RingGeometry,
  TorusGeometry,
} from 'three';
import { getCasinoFeltTexture, getGoldTrimTexture, getSoftParticleTexture } from './ProceduralTextures';
import { ThreeStageManager } from './ThreeStageManager';
import { useEffectiveGraphicsProfile, usePrefersReducedMotion } from './quality';

export type TableBackdropPreset =
  | 'casino_emerald'
  | 'casino_crimson'
  | 'casino_sapphire'
  | 'casino_purple'
  | 'wood_royal'
  | 'ocean_radar'
  | 'neon_arena'
  | 'pastel_sakura';

export interface GameTable3DBackdropProps {
  preset: TableBackdropPreset;
  celebrate?: boolean;
  className?: string;
}

interface PresetVisualConfig {
  bgCss: string;
  sceneBgHex: number;
  ringStrokeCss: string;
  spotlightColor: number;
  rimColor: number;
  particleColor: number;
  accentHex: number;
  roughness: number;
  ringStyle: 'gold' | 'radar' | 'neon' | 'sakura';
}

const PRESET_CONFIGS: Record<TableBackdropPreset, PresetVisualConfig> = {
  casino_emerald: {
    bgCss:
      'radial-gradient(ellipse 80% 65% at 50% 42%, #0F766E 0%, #065F46 46%, #022C22 100%)',
    sceneBgHex: 0x022c22,
    ringStrokeCss: 'rgba(253, 230, 138, 0.24)',
    spotlightColor: 0xfff7ed,
    rimColor: 0xfbbf24,
    particleColor: 0xfde68a,
    accentHex: 0xf59e0b,
    roughness: 0.86,
    ringStyle: 'gold',
  },
  casino_crimson: {
    bgCss:
      'radial-gradient(ellipse 80% 65% at 50% 42%, #9F1239 0%, #7F1D1D 48%, #3B0714 100%)',
    sceneBgHex: 0x3b0714,
    ringStrokeCss: 'rgba(251, 191, 36, 0.24)',
    spotlightColor: 0xffe4e6,
    rimColor: 0xfbbf24,
    particleColor: 0xfda4af,
    accentHex: 0xfbbf24,
    roughness: 0.86,
    ringStyle: 'gold',
  },
  casino_sapphire: {
    bgCss:
      'radial-gradient(ellipse 80% 65% at 50% 42%, #1D4ED8 0%, #1E3A8A 48%, #0B1938 100%)',
    sceneBgHex: 0x0b1938,
    ringStrokeCss: 'rgba(56, 189, 248, 0.26)',
    spotlightColor: 0xe0f2fe,
    rimColor: 0x38bdf8,
    particleColor: 0x93c5fd,
    accentHex: 0x38bdf8,
    roughness: 0.82,
    ringStyle: 'gold',
  },
  casino_purple: {
    bgCss:
      'radial-gradient(ellipse 80% 65% at 50% 42%, #6D28D9 0%, #4C1D95 48%, #1E1038 100%)',
    sceneBgHex: 0x1e1038,
    ringStrokeCss: 'rgba(244, 114, 182, 0.25)',
    spotlightColor: 0xf3e8ff,
    rimColor: 0xf472b6,
    particleColor: 0xd8b4fe,
    accentHex: 0xe879f9,
    roughness: 0.84,
    ringStyle: 'gold',
  },
  wood_royal: {
    bgCss:
      'radial-gradient(ellipse 80% 65% at 50% 42%, #78350F 0%, #582810 52%, #2B1307 100%)',
    sceneBgHex: 0x2b1307,
    ringStrokeCss: 'rgba(251, 191, 36, 0.24)',
    spotlightColor: 0xfef3c7,
    rimColor: 0xd97706,
    particleColor: 0xfde68a,
    accentHex: 0xf59e0b,
    roughness: 0.62,
    ringStyle: 'gold',
  },
  ocean_radar: {
    bgCss:
      'radial-gradient(ellipse 80% 65% at 50% 42%, #0E4D7A 0%, #082F49 54%, #031525 100%)',
    sceneBgHex: 0x031525,
    ringStrokeCss: 'rgba(34, 211, 238, 0.28)',
    spotlightColor: 0xe0f2fe,
    rimColor: 0x22d3ee,
    particleColor: 0x67e8f9,
    accentHex: 0x22d3ee,
    roughness: 0.72,
    ringStyle: 'radar',
  },
  neon_arena: {
    bgCss:
      'radial-gradient(ellipse 80% 65% at 50% 42%, #2E1065 0%, #17153B 52%, #070617 100%)',
    sceneBgHex: 0x070617,
    ringStrokeCss: 'rgba(236, 72, 153, 0.28)',
    spotlightColor: 0x22d3ee,
    rimColor: 0xec4899,
    particleColor: 0x38bdf8,
    accentHex: 0xec4899,
    roughness: 0.55,
    ringStyle: 'neon',
  },
  pastel_sakura: {
    bgCss:
      'radial-gradient(ellipse 80% 65% at 50% 42%, #9D466D 0%, #6D2749 52%, #351025 100%)',
    sceneBgHex: 0x351025,
    ringStrokeCss: 'rgba(249, 168, 212, 0.26)',
    spotlightColor: 0xffe4e6,
    rimColor: 0xf9a8d4,
    particleColor: 0xfbcfe8,
    accentHex: 0xf472b6,
    roughness: 0.82,
    ringStyle: 'sakura',
  },
};

interface ConfettiPiece {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
}

export function GameTable3DBackdrop({
  preset,
  celebrate = false,
  className = '',
}: GameTable3DBackdropProps) {
  const profile = useEffectiveGraphicsProfile();
  const reducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const celebrateTriggerRef = useRef<(() => void) | null>(null);
  const prevCelebrateRef = useRef<boolean>(false);

  useEffect(() => {
    if (celebrate && !prevCelebrateRef.current) {
      celebrateTriggerRef.current?.();
    }
    prevCelebrateRef.current = celebrate;
  }, [celebrate]);

  useEffect(() => {
    if (!profile.enableAmbient3D) {
      setFallbackMode(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const stage = ThreeStageManager.create(container, {
      quality: profile.quality,
      fov: 46,
      alpha: false,
      maxFps: profile.ambientMaxFps,
      pauseWhenOffscreen: true,
      toneMappingExposure: 1.05,
      onContextLost: () => setFallbackMode(true),
    });

    if (!stage) {
      setFallbackMode(true);
      return;
    }
    setFallbackMode(false);

    const cfg = PRESET_CONFIGS[preset] ?? PRESET_CONFIGS.casino_emerald;
    stage.scene.background = new Color(cfg.sceneBgHex);
    stage.camera.position.set(0, 3.6, 5.4);
    stage.camera.lookAt(0, -0.35, 0);

    // Warm tabletop lights
    const ambient = new AmbientLight(0xffffff, 0.78);
    const overhead = new DirectionalLight(cfg.spotlightColor, 1.35);
    overhead.position.set(1.5, 8.5, 4.2);

    const accentPoint = new PointLight(cfg.rimColor, 2.1, 22);
    accentPoint.position.set(-4.5, 2.4, 2.6);

    const counterPoint = new PointLight(cfg.accentHex, 1.35, 20);
    counterPoint.position.set(4.5, 2.2, -1.8);

    stage.scene.add(ambient, overhead, accentPoint, counterPoint);

    // 3D Tabletop Plane with procedural felt/wood texture
    const felt = getCasinoFeltTexture(preset);
    const tableGeom = new PlaneGeometry(22, 14);
    const tableMat = profile.useLiteMaterials
      ? new MeshLambertMaterial({
          map: felt.map,
        })
      : new MeshStandardMaterial({
          map: felt.map,
          bumpMap: felt.bumpMap,
          bumpScale: 0.035,
          roughness: cfg.roughness,
          metalness: preset === 'neon_arena' ? 0.25 : 0.06,
        });
    const tableMesh = new Mesh(tableGeom, tableMat);
    tableMesh.rotation.x = -Math.PI * 0.5;
    tableMesh.position.y = -0.65;
    stage.scene.add(tableMesh);

    // Decorative tabletop inlays
    const trimMat =
      cfg.ringStyle === 'gold' && !profile.useLiteMaterials
        ? new MeshStandardMaterial({
            map: getGoldTrimTexture(),
            color: 0xfde68a,
            metalness: 0.72,
            roughness: 0.28,
            transparent: true,
            opacity: 0.65,
          })
        : new MeshBasicMaterial({
            color: new Color(cfg.rimColor),
            transparent: true,
            opacity: cfg.ringStyle === 'neon' ? 0.55 : 0.38,
            side: DoubleSide,
          });

    const outerRing = new Mesh(new RingGeometry(3.45, 3.55, 48), trimMat);
    outerRing.rotation.x = -Math.PI * 0.5;
    outerRing.position.y = -0.635;
    stage.scene.add(outerRing);

    const innerRing = new Mesh(
      new RingGeometry(2.05, 2.1, 48),
      new MeshBasicMaterial({
        color: new Color(cfg.accentHex),
        transparent: true,
        opacity: 0.25,
        side: DoubleSide,
      }),
    );
    innerRing.rotation.x = -Math.PI * 0.5;
    innerRing.position.y = -0.632;
    stage.scene.add(innerRing);

    // Ambient floating bokeh particles (zero per-frame GPU buffer uploads during normal play)
    const particleCount = profile.useLiteMaterials ? 20 : 42;
    const pPos = new Float32Array(particleCount * 3);
    const pPhase = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 14;
      pPos[i * 3 + 1] = Math.random() * 4.2 - 0.2;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 9;
      pPhase[i] = Math.random() * Math.PI * 2;
    }
    const pGeom = new BufferGeometry();
    pGeom.setAttribute('position', new BufferAttribute(pPos, 3));
    const pMat = new PointsMaterial({
      color: new Color(cfg.particleColor),
      map: getSoftParticleTexture(),
      size: profile.useLiteMaterials ? 0.2 : 0.24,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const bokeh = new Points(pGeom, pMat);
    stage.scene.add(bokeh);

    // Celebration 3D Golden Confetti & Firework Ring Burst
    const burstGroup = new Group();
    burstGroup.visible = false;
    stage.scene.add(burstGroup);

    const fireworkRingMat = new MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      blending: AdditiveBlending,
    });
    const fireworkRing = new Mesh(new TorusGeometry(0.6, 0.055, 8, 32), fireworkRingMat);
    fireworkRing.rotation.x = Math.PI * 0.5;
    burstGroup.add(fireworkRing);

    const confettiCount = profile.useLiteMaterials ? 28 : 54;
    const confettiGeom = new PlaneGeometry(0.18, 0.1);
    const confettiPalette = [0xfbbf24, 0xfde047, 0xfb7185, 0x38bdf8, 0x34d399, 0xffffff];
    const confettiMats = confettiPalette.map(
      (hex) =>
        new MeshBasicMaterial({
          color: hex,
          side: DoubleSide,
        }),
    );

    const confettiPieces: ConfettiPiece[] = [];
    for (let i = 0; i < confettiCount; i++) {
      const mesh = new Mesh(confettiGeom, confettiMats[i % confettiMats.length]);
      burstGroup.add(mesh);
      confettiPieces.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
      });
    }

    let burstTimer = -1;
    const triggerBurst = () => {
      burstTimer = 0;
      burstGroup.visible = true;
      fireworkRing.scale.setScalar(0.35);
      fireworkRing.position.set(0, 0.35, 0);
      fireworkRingMat.opacity = 0.95;

      for (const piece of confettiPieces) {
        const theta = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 3.8;
        piece.mesh.position.set(
          (Math.random() - 0.5) * 0.5,
          0.35 + Math.random() * 0.4,
          (Math.random() - 0.5) * 0.5,
        );
        piece.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        piece.vx = Math.cos(theta) * speed;
        piece.vy = 2.8 + Math.random() * 3.2;
        piece.vz = Math.sin(theta) * speed * 0.85;
        piece.rx = (Math.random() - 0.5) * 10;
        piece.ry = (Math.random() - 0.5) * 10;
        piece.rz = (Math.random() - 0.5) * 10;
      }
    };

    if (reducedMotion) {
      // Static crisp 3D tabletop frame on mount/resize (ResizeObserver re-renders cleanly) — 0 RAF loop!
      celebrateTriggerRef.current = null;
      stage.renderOnce();
      return () => {
        celebrateTriggerRef.current = null;
        stage.dispose();
      };
    }

    celebrateTriggerRef.current = triggerBurst;
    if (celebrate) {
      triggerBurst();
    }

    stage.startLoop(
      (dt, elapsed) => {
        // Gentle breathing overhead spotlight & rings
        accentPoint.position.x = Math.cos(elapsed * 0.35) * 4.4;
        accentPoint.position.z = Math.sin(elapsed * 0.35) * 3.2;
        outerRing.rotation.z = elapsed * (cfg.ringStyle === 'radar' ? 0.35 : 0.05);
        innerRing.rotation.z = -elapsed * (cfg.ringStyle === 'neon' ? 0.28 : 0.08);

        // GPU-cheap rigid bokeh float — only mutate particle vertex buffer during celebrate burst
        if (burstTimer >= 0) {
          const posAttr = pGeom.getAttribute('position') as BufferAttribute;
          for (let i = 0; i < particleCount; i++) {
            let y = posAttr.getY(i) + dt * 0.28;
            if (y > 4.2) y = -0.3;
            posAttr.setY(i, y);
            posAttr.setX(i, posAttr.getX(i) + Math.sin(elapsed * 0.8 + pPhase[i]) * dt * 0.14);
          }
          posAttr.needsUpdate = true;

          burstTimer += dt;
          const ringScale = 0.35 + burstTimer * 4.4;
          fireworkRing.scale.setScalar(ringScale);
          fireworkRingMat.opacity = Math.max(0, 0.95 - burstTimer * 0.72);

          for (const piece of confettiPieces) {
            piece.vy -= 5.2 * dt;
            piece.mesh.position.x += piece.vx * dt;
            piece.mesh.position.y += piece.vy * dt;
            piece.mesh.position.z += piece.vz * dt;
            piece.mesh.rotation.x += piece.rx * dt;
            piece.mesh.rotation.y += piece.ry * dt;
            piece.mesh.rotation.z += piece.rz * dt;
          }

          if (burstTimer > 2.8) {
            burstTimer = -1;
            burstGroup.visible = false;
          }
        } else {
          bokeh.rotation.y = elapsed * 0.035;
          bokeh.position.y = Math.sin(elapsed * 0.45) * 0.18;
        }
      },
      { maxFps: profile.ambientMaxFps },
    );

    return () => {
      celebrateTriggerRef.current = null;
      stage.dispose();
    };
  }, [preset, profile.enableAmbient3D, profile.quality, profile.ambientMaxFps, profile.useLiteMaterials, reducedMotion]);

  const cfg = PRESET_CONFIGS[preset] ?? PRESET_CONFIGS.casino_emerald;
  const showCssBackdrop = fallbackMode || !profile.enableAmbient3D;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      style={{ background: cfg.bgCss }}
    >
      {/* Keep WebGL mount node always attached so 2D/Smooth -> 3D toggling cleanly creates the canvas */}
      <div
        ref={containerRef}
        className={`h-full w-full ${showCssBackdrop ? 'invisible absolute inset-0' : ''}`}
      />
      {showCssBackdrop && (
        <>
          {/* Tactile felt/wood grain pattern */}
          <div
            className="absolute inset-0 opacity-50"
            style={{
              backgroundImage:
                preset === 'wood_royal'
                  ? 'url(./assets/textures/wood-grain.svg)'
                  : 'url(./assets/textures/felt-noise.svg)',
              backgroundSize: preset === 'wood_royal' ? '240px 120px' : '120px 120px',
            }}
          />
          {/* Rich overhead spotlight & luxury tabletop inlaid rings (0 WebGL, 0 GPU cost) */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 58% at 50% 42%, rgba(255,255,255,0.09) 0%, transparent 62%), radial-gradient(ellipse 100% 100% at 50% 50%, transparent 56%, rgba(2,6,23,0.48) 100%)',
            }}
          />
          <svg
            viewBox="0 0 1000 500"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full opacity-80"
          >
            <ellipse
              cx="500"
              cy="250"
              rx="410"
              ry="200"
              fill="none"
              stroke={cfg.ringStrokeCss}
              strokeWidth="2.5"
            />
            <ellipse
              cx="500"
              cy="250"
              rx="320"
              ry="148"
              fill="none"
              stroke={cfg.ringStrokeCss}
              strokeWidth="1.2"
              strokeDasharray={cfg.ringStyle === 'radar' ? '8 8' : undefined}
            />
          </svg>
        </>
      )}
      {celebrate && showCssBackdrop && (
        <div
          className={`absolute inset-0 ${reducedMotion ? '' : 'animate-pulse'} bg-[radial-gradient(circle_at_50%_40%,rgba(253,224,71,0.3),transparent_60%)]`}
        />
      )}
    </div>
  );
}
